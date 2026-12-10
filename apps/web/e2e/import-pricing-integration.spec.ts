import { test, expect } from '@playwright/test';

test('CSV import refreshes active pricing filters and recipe search, then pricing restores recipe costs', async ({ page }) => {
  await page.goto('/');
  const kitchen = page.locator('#restaurant-setup');
  await kitchen.getByLabel('Active kitchen').selectOption('');
  await kitchen.getByLabel('Restaurant name').fill('Integrated Kitchen ' + Date.now());
  await kitchen.getByRole('button', { name: 'Create restaurant', exact: true }).click();
  await expect(page.locator('#import-preview')).toBeVisible();
  const id = await kitchen.getByLabel('Active kitchen').inputValue();
  const root = 'http://localhost:3000/api/v1/restaurants/' + id;
  const seed = await page.request.post(root + '/imports/preview', { data: {
    ingredients_csv: 'name,purchase_unit,purchase_quantity,purchase_price\nExisting oil,lb,1,5',
    recipes_csv: 'recipe_name,instructions,yield_quantity,yield_unit,ingredient_name,quantity,unit\nExisting sauce,Mix.,1,portion,Existing oil,1,lb'
  } });
  const seedPlan = await seed.json(); expect(seedPlan.can_commit).toBe(true);
  expect((await page.request.post(root + '/imports/' + seedPlan.import_id + '/commit', { data: { confirm: true } })).status()).toBe(201);
  await page.reload();
  const catalog = page.locator('#ingredients'); const recipes = page.locator('#recipes');
  const filter = catalog.getByRole('checkbox', { name: /Show only unpriced ingredients/ });
  await filter.check();
  await expect(catalog.getByText('All ingredients have a price.', { exact: false })).toBeVisible();
  await recipes.getByLabel('Search recipes').fill('Imported dough');
  await expect(recipes.getByRole('status').filter({ hasText: 'recipes match' })).toHaveText('0 of 1 recipes match.');
  const panel = page.locator('#import-preview');
  await panel.getByLabel('Ingredient CSV', { exact: true }).setInputFiles({ name: 'ingredients.csv', mimeType: 'text/csv', buffer: Buffer.from('name,purchase_unit,purchase_quantity,purchase_price\nImported flour,lb,25,\nImported water,gal,1,0') });
  await panel.getByLabel('Recipe CSV', { exact: true }).setInputFiles({ name: 'recipes.csv', mimeType: 'text/csv', buffer: Buffer.from('recipe_name,instructions,yield_quantity,yield_unit,ingredient_name,quantity,unit\nImported dough,Mix.,2,portion,Imported flour,16,oz') });
  await panel.getByRole('button', { name: 'Preview files' }).click();
  await expect(panel.getByRole('status')).toContainText('Preview ready for review');
  await panel.getByRole('button', { name: 'Confirm import', exact: true }).click();
  await expect(panel.getByLabel('Import receipt')).toBeVisible();
  await expect(filter).toBeChecked();
  await expect(filter).toHaveAccessibleName('Show only unpriced ingredients (1)');
  await expect(catalog.getByRole('cell', { name: 'Imported flour', exact: true })).toBeVisible();
  await expect(catalog.getByRole('cell', { name: 'Imported water', exact: true })).toHaveCount(0);
  await expect(recipes.getByLabel('Search recipes')).toHaveValue('Imported dough');
  await expect(recipes.getByRole('status').filter({ hasText: 'recipes match' })).toHaveText('1 of 2 recipes match.');
  await recipes.getByLabel('Saved recipes').selectOption({ label: 'Imported dough — 2.0000 portion' });
  await expect(recipes.getByText('Batch cost: Unavailable', { exact: true })).toBeVisible();
  await expect(recipes.getByRole('cell', { name: '16.0000 oz', exact: true })).toBeVisible();
  await catalog.getByRole('button', { name: 'Edit Imported flour', exact: true }).click();
  await catalog.getByLabel('Purchase price ($, optional)').fill('25');
  await catalog.getByRole('button', { name: 'Save ingredient', exact: true }).click();
  await expect(filter).toHaveAccessibleName('Show only unpriced ingredients (0)');
  await expect(catalog.getByRole('cell', { name: 'Imported flour', exact: true })).toHaveCount(0);
  await expect(recipes.getByText('Batch cost: $1.00', { exact: true })).toBeVisible();
  await expect(recipes.getByText('Cost per portion: $0.50', { exact: true })).toBeVisible();
  await page.reload();
  await recipes.getByLabel('Saved recipes').selectOption({ label: 'Imported dough — 2.0000 portion' });
  await expect(recipes.getByText('Batch cost: $1.00', { exact: true })).toBeVisible();
  await expect(recipes.getByRole('cell', { name: '16.0000 oz', exact: true })).toBeVisible();
  expect((await (await page.request.get(root + '/ingredients')).json()).ingredients).toHaveLength(3);
  expect((await (await page.request.get(root + '/recipes')).json()).recipes).toHaveLength(2);
});
