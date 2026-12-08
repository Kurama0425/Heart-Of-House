import { test, expect, type Page } from '@playwright/test';

const ingredients = 'name,purchase_unit,purchase_quantity,purchase_price\nConfirm Flour,lb,25,\nConfirm Water,gal,1,0\nConfirm Flour,lb,25,';
const recipes = 'recipe_name,instructions,yield_quantity,yield_unit,ingredient_name,quantity,unit\nConfirm Dough,Mix gently.,2,portion,Confirm Flour,16,oz';
async function chooseFiles(page: Page) {
  const panel = page.locator('#import-preview');
  await panel.getByLabel('Ingredient CSV', { exact: true }).setInputFiles({ name: 'ingredients.csv', mimeType: 'text/csv', buffer: Buffer.from(ingredients) });
  await panel.getByLabel('Recipe CSV', { exact: true }).setInputFiles({ name: 'recipes.csv', mimeType: 'text/csv', buffer: Buffer.from(recipes) });
}
async function createKitchen(page: Page) {
  await page.goto('/');
  const kitchen = page.locator('#restaurant-setup');
  await kitchen.getByLabel('Active kitchen').selectOption('');
  await kitchen.getByLabel('Restaurant name').fill('Confirm Kitchen ' + Date.now());
  await kitchen.getByRole('button', { name: 'Create restaurant', exact: true }).click();
  await expect(page.locator('#import-preview')).toBeVisible();
  return 'http://localhost:3000/api/v1/restaurants/' + await kitchen.getByLabel('Active kitchen').inputValue();
}

test('explicit confirmation recovers a lost response after reload using the same ID without duplicates', async ({ page }) => {
  const root = await createKitchen(page);
  const panel = page.locator('#import-preview');
  await chooseFiles(page);
  await panel.getByRole('button', { name: 'Preview files' }).click();
  await expect(panel.getByRole('status')).toContainText('Preview ready for review');
  const id = (await panel.getByText(/^Preview reference:/).innerText()).replace('Preview reference: ', '');
  expect((await (await page.request.get(root + '/ingredients')).json()).ingredients).toEqual([]);
  expect((await (await page.request.get(root + '/recipes')).json()).recipes).toEqual([]);
  const writes: string[] = [];
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const commitUrl = (url: URL) => url.pathname.endsWith('/commit');
  await page.route(commitUrl, async route => {
    writes.push(route.request().url());
    expect(route.request().postDataJSON()).toEqual({ confirm: true });
    await gate;
    const response = await route.fetch();
    expect(response.status()).toBe(201);
    // The transaction succeeds, but its response is unreadable to the browser.
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{truncated' });
  });
  await panel.getByRole('button', { name: 'Confirm import', exact: true }).click();
  await expect.poll(() => writes.length).toBe(1);
  await expect(panel.getByLabel('Ingredient CSV', { exact: true })).toBeDisabled();
  await expect(panel.getByRole('button', { name: 'Confirming…' })).toBeDisabled();
  await expect(page.locator('#import-history button').filter({ hasText: 'Review saved preview' })).toBeDisabled();
  release();
  await expect(panel.getByRole('alert')).toContainText('Retry the same import reference');
  await expect(panel.getByLabel('Import receipt')).toHaveCount(0);
  await page.unrouteAll();
  await page.reload();
  await expect(panel.getByRole('status')).toContainText(id);
  await expect(panel.getByLabel('Ingredient CSV', { exact: true })).toBeDisabled();
  await page.route(commitUrl, route => { writes.push(route.request().url()); return route.continue(); });
  await panel.getByRole('button', { name: 'Retry confirmation' }).click();
  await expect(panel.getByLabel('Import receipt')).toContainText('2 ingredients imported · 1 recipes imported · 1 ingredient rows skipped');
  await expect(panel.getByLabel('Import receipt')).toContainText('Receipt reference: ' + id);
  await expect(panel.getByLabel('Import receipt')).toContainText('UNKNOWN_PRICE');
  expect(writes).toEqual([root + '/imports/' + id + '/commit', root + '/imports/' + id + '/commit']);
  await expect(page.locator('#ingredients').getByRole('row', { name: /Confirm Flour/ })).toContainText('Not priced');
  await expect(page.locator('#ingredients').getByRole('row', { name: /Confirm Water/ })).toContainText('$0.00');
  await expect(page.locator('#recipes').getByLabel('Saved recipes')).toContainText('Confirm Dough');
  const savedIngredients = (await (await page.request.get(root + '/ingredients')).json()).ingredients;
  const savedRecipes = (await (await page.request.get(root + '/recipes')).json()).recipes;
  expect(savedIngredients).toHaveLength(2); expect(savedRecipes).toHaveLength(1);
  const detail = (await (await page.request.get(root + '/recipes/' + savedRecipes[0].recipe_id)).json()).recipe;
  expect(Number(detail.ingredients[0].original_quantity)).toBe(16);
  expect(detail.ingredients[0].original_unit).toBe('oz');
  expect(Number(detail.ingredients[0].quantity)).toBe(1);
  expect(detail.ingredients[0].unit).toBe('lb');
  await chooseFiles(page);
  await panel.getByRole('button', { name: 'Preview files' }).click();
  await expect(panel.getByLabel('Import receipt')).toContainText('Receipt reference: ' + id);
  await expect(panel.getByRole('button', { name: 'Confirm import', exact: true })).toHaveCount(0);
  expect(writes).toHaveLength(2);
  await page.reload();
  await expect(panel.getByRole('button', { name: 'Retry confirmation' })).toHaveCount(0);
  const history = page.locator('#import-history');
  await expect(history.locator('summary')).toContainText('Imported');
  await history.locator('summary').click();
  await expect(history.getByText(/ingredients row 2 · UNKNOWN_PRICE/)).toBeVisible();
  expect((await (await page.request.get(root + '/ingredients')).json()).ingredients).toHaveLength(2);
});

test('a changed kitchen blocks stale confirmation until a fresh preview is reviewed', async ({ page }) => {
  const root = await createKitchen(page);
  const panel = page.locator('#import-preview');
  await chooseFiles(page);
  await panel.getByRole('button', { name: 'Preview files' }).click();
  await expect(panel.getByRole('status')).toContainText('Preview ready for review');
  const oldReference = await panel.getByText(/^Preview reference:/).innerText();
  const external = await page.request.post(root + '/ingredients', { data: { name: 'Later salt', purchase_unit: 'lb', purchase_quantity: 1, purchase_price: 2 } });
  expect(external.status()).toBe(201);
  await panel.getByRole('button', { name: 'Confirm import', exact: true }).click();
  await expect(panel.getByRole('alert')).toContainText('Kitchen data changed');
  await expect(panel.getByRole('status')).toContainText('A fresh preview is required');
  await expect(panel.getByRole('button', { name: 'Confirm import', exact: true })).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Retry confirmation' })).toHaveCount(0);
  expect((await (await page.request.get(root + '/ingredients')).json()).ingredients).toHaveLength(1);
  expect((await (await page.request.get(root + '/recipes')).json()).recipes).toEqual([]);
  await panel.getByRole('button', { name: 'Preview files' }).click();
  await expect(panel.getByRole('status')).toContainText('Preview ready for review');
  await expect(panel.getByText(/^Preview reference:/)).not.toHaveText(oldReference);
  await panel.getByRole('button', { name: 'Confirm import', exact: true }).click();
  await expect(panel.getByLabel('Import receipt')).toBeVisible();
  await expect(page.locator('#ingredients').getByRole('row', { name: /Confirm Flour/ })).toBeVisible();
  await expect(page.locator('#recipes').getByLabel('Saved recipes')).toContainText('Confirm Dough');
});
