import { test, expect } from '@playwright/test';

test('batch planning scales original measures and distinguishes unknown from free without saving', async ({ page }) => {
  await page.goto('/');
  const kitchen = page.locator('#restaurant-setup');
  await kitchen.getByLabel('Active kitchen').selectOption('');
  await kitchen.getByLabel('Restaurant name').fill('Batch Plan Kitchen ' + Date.now());
  await kitchen.getByRole('button', { name: 'Create restaurant', exact: true }).click();
  const recipes = page.locator('#recipes'); await expect(recipes).toBeVisible();
  const root = 'http://localhost:3000/api/v1/restaurants/' + await kitchen.getByLabel('Active kitchen').inputValue();
  const recipeIds: string[] = [];
  for (const [name, unit, quantity, price, recipeName, yieldQuantity, lineQuantity, lineUnit] of [
    ['Plan flour', 'lb', 25, 18.50, 'Plan dough', 8, 16, 'oz'],
    ['Plan oil', 'l', 5, null, 'Unpriced dressing', 2, 1, 'l'],
    ['Plan water', 'gal', 1, 0, 'Free water batch', 4, 2, 'cup']
  ]) {
    const response = await page.request.post(root + '/ingredients', { data: { name, purchase_unit: unit, purchase_quantity: quantity, purchase_price: price } });
    expect(response.status()).toBe(201);
    const ingredientId = (await response.json()).ingredient.ingredient_id;
    const recipeResponse = await page.request.post(root + '/recipes', { data: { name: recipeName, instructions: 'Keep the saved instructions.', yield_quantity: yieldQuantity, yield_unit: 'portion', ingredients: [{ ingredient_id: ingredientId, quantity: lineQuantity, unit: lineUnit }] } });
    expect(recipeResponse.status()).toBe(201); recipeIds.push((await recipeResponse.json()).recipe.recipe_id);
  }
  const originals = await Promise.all(recipeIds.map(async id => (await (await page.request.get(root + '/recipes/' + id)).json()).recipe));
  let writes = 0;
  page.on('request', request => { if (request.url().startsWith(root) && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method())) writes++; });
  await page.reload();
  await recipes.getByLabel('Saved recipes').selectOption(recipeIds[0]);
  const planner = recipes.getByRole('region', { name: 'Batch planner' });
  const target = planner.getByLabel('Planned batch yield');
  await expect(target).toHaveValue('8.0000');
  await target.fill('16');
  await expect(planner.getByRole('row', { name: 'Plan flour 32 oz', exact: true })).toBeVisible();
  await expect(planner.getByText('Planned batch cost: $1.48', { exact: true })).toBeVisible();
  await expect(recipes.getByRole('cell', { name: '16.0000 oz', exact: true })).toBeVisible();
  await expect(recipes.getByText('Batch yield: 8.0000 portion', { exact: true })).toBeVisible();
  await target.fill('3');
  await expect(planner.getByRole('row', { name: 'Plan flour 6 oz', exact: true })).toBeVisible();
  await expect(planner.getByText('Planned batch cost: $0.28', { exact: true })).toBeVisible();
  for (const value of ['0', '', '1.00001']) {
    await target.fill(value);
    await expect(planner.getByRole('status')).toContainText('Enter a yield');
    await expect(planner.getByRole('table')).toHaveCount(0);
  }
  await planner.getByRole('button', { name: 'Reset to saved yield' }).click();
  await expect(target).toHaveValue('8.0000');
  await expect(planner.getByText('Planned batch cost: $0.74', { exact: true })).toBeVisible();
  await recipes.getByLabel('Saved recipes').selectOption(recipeIds[1]);
  await expect(target).toHaveValue('2.0000');
  await target.fill('4');
  await expect(planner.getByRole('row', { name: 'Plan oil 2 l', exact: true })).toBeVisible();
  await expect(planner.getByText('Planned batch cost: Unavailable', { exact: true })).toBeVisible();
  await recipes.getByLabel('Saved recipes').selectOption(recipeIds[2]);
  await expect(target).toHaveValue('4.0000');
  await target.fill('0.0001');
  await expect(planner.getByRole('cell', { name: '<0.0001', exact: true })).toBeVisible();
  await target.fill('8');
  await expect(planner.getByRole('row', { name: 'Plan water 4 cup', exact: true })).toBeVisible();
  await expect(planner.getByText('Planned batch cost: $0.00', { exact: true })).toBeVisible();
  await page.reload();
  await recipes.getByLabel('Saved recipes').selectOption(recipeIds[0]);
  await expect(target).toHaveValue('8.0000');
  for (let i = 0; i < recipeIds.length; i++) {
    const saved = (await (await page.request.get(root + '/recipes/' + recipeIds[i])).json()).recipe;
    expect(saved).toEqual(originals[i]);
  }
  expect(writes).toBe(0);
});
