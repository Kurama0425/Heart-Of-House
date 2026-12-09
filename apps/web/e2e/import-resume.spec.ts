import { test, expect } from '@playwright/test';

test('saved previews reopen after reload for review, read failures retry, and only explicit consent imports', async ({ page }) => {
  await page.goto('/');
  const kitchen = page.locator('#restaurant-setup');
  await kitchen.getByLabel('Active kitchen').selectOption('');
  await kitchen.getByLabel('Restaurant name').fill('Resume Kitchen ' + Date.now());
  await kitchen.getByRole('button', { name: 'Create restaurant', exact: true }).click();
  const panel = page.locator('#import-preview');
  await expect(panel).toBeVisible();
  const id = await kitchen.getByLabel('Active kitchen').inputValue();
  const root = 'http://localhost:3000/api/v1/restaurants/' + id;
  const response = await page.request.post(root + '/imports/preview', { data: {
    ingredients_csv: 'name,purchase_unit,purchase_quantity,purchase_price\nResume Flour,lb,25,',
    recipes_csv: 'recipe_name,instructions,yield_quantity,yield_unit,ingredient_name,quantity,unit\nResume Dough,Mix.,2,portion,Resume Flour,16,oz'
  } });
  expect(response.ok()).toBeTruthy();
  const plan = await response.json(); expect(plan.can_commit).toBe(true);
  await page.reload();
  const history = page.locator('#import-history');
  const entry = history.locator('details').filter({ hasText: 'Reference: ' + plan.import_id });
  await entry.locator('summary').click();
  await page.route(root + '/imports/' + plan.import_id, route => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Saved preview unavailable' }) }));
  await entry.getByRole('button', { name: 'Review saved preview' }).click();
  await expect(panel.getByRole('alert')).toContainText('Saved preview unavailable');
  await expect(panel.getByRole('button', { name: 'Confirm import', exact: true })).toHaveCount(0);
  await page.unrouteAll();
  await entry.getByRole('button', { name: 'Review saved preview' }).click();
  await expect(panel.getByRole('status')).toContainText('Preview ready for review');
  await expect(panel.getByText('Preview reference: ' + plan.import_id)).toBeVisible();
  await expect(panel.getByText('Resume Flour: original 16 oz · for costing 1 lb', { exact: true })).toBeVisible();
  await expect(panel.getByText('Resume Flour: 25 lb · Unknown price', { exact: true })).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Preview files' })).toBeDisabled();
  expect((await (await page.request.get(root + '/ingredients')).json()).ingredients).toEqual([]);
  expect((await (await page.request.get(root + '/recipes')).json()).recipes).toEqual([]);
  await panel.getByRole('button', { name: 'Confirm import', exact: true }).click();
  await expect(panel.getByLabel('Import receipt')).toContainText('Receipt reference: ' + plan.import_id);
  await expect(page.locator('#ingredients').getByRole('row', { name: /Resume Flour/ })).toBeVisible();
  await expect(page.locator('#recipes').getByLabel('Saved recipes')).toContainText('Resume Dough');
  await page.reload();
  await expect(history.locator('summary')).toContainText('Imported');
  expect((await (await page.request.get(root + '/recipes')).json()).recipes).toHaveLength(1);
});

test('expired saved previews remain readable without offering a commit action', async ({ page }) => {
  await page.goto('/');
  const kitchen = page.locator('#restaurant-setup');
  await kitchen.getByLabel('Active kitchen').selectOption('');
  await kitchen.getByLabel('Restaurant name').fill('Expired Preview Kitchen ' + Date.now());
  await kitchen.getByRole('button', { name: 'Create restaurant', exact: true }).click();
  const panel = page.locator('#import-preview'); await expect(panel).toBeVisible();
  const id = await kitchen.getByLabel('Active kitchen').inputValue();
  const root = 'http://localhost:3000/api/v1/restaurants/' + id;
  const response = await page.request.post(root + '/imports/preview', { data: { ingredients_csv: 'name,purchase_unit,purchase_quantity,purchase_price\nExpired Flour,lb,25,10' } });
  const plan = await response.json(); expect(plan.can_commit).toBe(true);
  // Model the server's expired detail contract without changing the DB clock/data.
  const expires_at = '2020-01-01T00:00:00Z';
  await page.route(root + '/imports', async route => {
    const original = await route.fetch(); const body = await original.json();
    await route.fulfill({ response: original, json: { imports: body.imports.map((item: any) => ({ ...item, expires_at })) } });
  });
  await page.route(root + '/imports/' + plan.import_id, route => route.fulfill({ json: { ...plan, expires_at, expired: true, can_commit: false } }));
  let writes = 0;
  await page.route(url => url.pathname.endsWith('/commit'), route => { writes++; return route.abort(); });
  const history = page.locator('#import-history');
  await history.getByRole('button', { name: 'Refresh import history' }).click();
  await expect(history.locator('summary')).toContainText('Expired preview');
  await history.locator('summary').click();
  await history.getByRole('button', { name: 'Review saved preview' }).click();
  await expect(panel.getByRole('status')).toContainText('Preview expired');
  await expect(panel.getByText('Expired Flour: 25 lb · $10.00', { exact: true })).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Confirm import', exact: true })).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Retry confirmation' })).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Preview files' })).toBeDisabled();
  expect(writes).toBe(0);
  expect((await (await page.request.get(root + '/ingredients')).json()).ingredients).toEqual([]);
});
