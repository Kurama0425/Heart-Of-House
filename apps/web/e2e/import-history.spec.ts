import { test, expect } from '@playwright/test';

test('import history separates previews from durable receipts and retries failed reads', async ({ page }) => {
  await page.goto('/');
  const kitchen = page.locator('#restaurant-setup');
  await kitchen.getByLabel('Active kitchen').selectOption('');
  await kitchen.getByLabel('Restaurant name').fill('History Kitchen ' + Date.now());
  await kitchen.getByRole('button', { name: 'Create restaurant', exact: true }).click();
  const history = page.locator('#import-history');
  await expect(history.getByText('No imports recorded for this kitchen.')).toBeVisible();
  const id = await kitchen.getByLabel('Active kitchen').inputValue();
  const root = 'http://localhost:3000/api/v1/restaurants/' + id;
  const previewResponse = await page.request.post(root + '/imports/preview', { data: {
    ingredients_csv: 'name,purchase_unit,purchase_quantity,purchase_price\nHistory Flour,lb,25,18.50'
  } });
  expect(previewResponse.ok()).toBeTruthy();
  const plan = await previewResponse.json();
  expect(plan.can_commit).toBe(true);
  await history.getByRole('button', { name: 'Refresh import history' }).click();
  await history.locator('summary').click();
  await expect(history.getByText('Reference: ' + plan.import_id)).toBeVisible();
  await expect(history.getByText(/No kitchen records saved by this preview/)).toBeVisible();
  const commit = await page.request.post(root + '/imports/' + plan.import_id + '/commit', { data: { confirm: true } });
  expect(commit.status()).toBe(201);
  await history.getByRole('button', { name: 'Refresh import history' }).click();
  await expect(history.locator('summary')).toContainText('Imported');
  await history.locator('summary').click();
  await expect(history.getByText('Ingredient: History Flour', { exact: true })).toBeVisible();
  await expect(history.getByText(/1 ingredients imported/)).toBeVisible();
  await page.route(url => url.pathname.endsWith('/imports'), route => route.fulfill({
    status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'History unavailable' })
  }));
  await history.getByRole('button', { name: 'Refresh import history' }).click();
  await expect(history.getByRole('alert')).toContainText('History unavailable');
  await expect(history.getByText('No imports recorded for this kitchen.')).toHaveCount(0);
  await page.unrouteAll();
  await history.getByRole('button', { name: 'Refresh import history' }).click();
  await expect(history.locator('summary')).toContainText('Imported');
  await page.reload();
  await expect(history.locator('summary')).toContainText('Imported');
});
