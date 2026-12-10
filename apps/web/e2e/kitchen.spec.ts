import { test, expect } from '@playwright/test';
test('kitchen, ingredient, recipe and shift workflows persist', async ({ page }) => {
  await page.goto('/');
  const kitchen = page.locator('#restaurant-setup');
  await expect(kitchen.getByLabel('Active kitchen')).toBeVisible();
  await kitchen.getByLabel('Active kitchen').selectOption('');
  const name = `Browser Kitchen ${Date.now()}`;
  await kitchen.getByLabel('Restaurant name').fill(name);
  await kitchen.getByRole('button', { name: 'Create restaurant', exact: true }).click();
  await expect(kitchen.getByLabel('Active kitchen')).toContainText(name);
  const ingredients = page.locator('#ingredients');
  await ingredients.getByLabel('Name', { exact: true }).fill('Flour');
  await ingredients.getByLabel('Purchase unit', { exact: true }).fill('lb');
  await ingredients.getByLabel('Purchase quantity').fill('25');
  await ingredients.getByLabel('Purchase price ($, optional)').fill('18.50');
  await page.route('**/ingredients', async route => {
    if (route.request().method() === 'POST') {
      await route.fulfill({ status: 200, contentType: 'text/html', body: '<html>Unexpected gateway page</html>' });
    } else { await route.continue(); }
  }, { times: 1 });
  await ingredients.getByRole('button', { name: 'Save ingredient' }).click();
  await expect(ingredients.getByRole('alert')).toContainText('Unexpected API response');
  await expect(ingredients.getByLabel('Name', { exact: true })).toHaveValue('Flour');
  await expect(ingredients.getByRole('cell', { name: 'Flour', exact: true })).toHaveCount(0);
  await expect(ingredients.getByText('Ingredient saved.', { exact: true })).toHaveCount(0);
  await ingredients.getByRole('button', { name: 'Save ingredient' }).click();
  await expect(ingredients.getByRole('cell', { name: 'Flour', exact: true })).toBeVisible();
  const recipes = page.locator('#recipes');
  await recipes.getByLabel('Recipe name').fill('Dough');
  await recipes.getByLabel('Batch yield').fill('8');
  await recipes.getByLabel('Instructions').fill('Mix and knead.');
  await recipes.getByRole('button', { name: 'Add ingredient', exact: true }).click();
  await recipes.getByLabel('Ingredient 1', { exact: true }).selectOption({ label: 'Flour' });
  await recipes.getByLabel('Quantity', { exact: true }).fill('16');
  await recipes.getByLabel('Unit', { exact: true }).fill('oz');
  await recipes.getByRole('button', { name: 'Save recipe', exact: true }).click();
  await expect(recipes.getByText('Batch cost: $0.74', { exact: true })).toBeVisible();
  await recipes.getByRole('button', { name: 'Edit recipe', exact: true }).click();
  await recipes.getByLabel('Quantity', { exact: true }).fill('2');
  await recipes.getByLabel('Unit', { exact: true }).fill('lb');
  await recipes.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(recipes.getByText('Batch cost: $1.48', { exact: true })).toBeVisible();
  await ingredients.getByRole('button', { name: 'Edit Flour', exact: true }).click();
  await ingredients.getByLabel('Purchase price ($, optional)').fill('25');
  await ingredients.getByRole('button', { name: 'Save ingredient' }).click();
  await expect(recipes.getByText('Batch cost: $2.00', { exact: true })).toBeVisible();
  await kitchen.getByLabel('Restaurant name').fill(name + ' Updated');
  await kitchen.getByRole('button', { name: 'Save kitchen', exact: true }).click();
  await recipes.getByLabel('Search recipes').fill('  dOuGh  ');
  await expect(recipes.getByRole('status').filter({ hasText: 'recipes match' })).toHaveText('1 of 1 recipes match.');
  await expect(recipes.getByLabel('Saved recipes').locator('option')).toHaveCount(2);
  await recipes.getByLabel('Search recipes').fill('no matching recipe');
  await expect(recipes.getByRole('status').filter({ hasText: 'recipes match' })).toContainText('0 of 1 recipes match; selected recipe remains available');
  await expect(recipes.getByLabel('Saved recipes').locator('option:checked')).toContainText('Dough');
  await expect(recipes.getByText('Batch cost: $2.00', { exact: true })).toBeVisible();
  await recipes.getByLabel('Saved recipes').selectOption('');
  await expect(recipes.getByLabel('Saved recipes').locator('option')).toHaveCount(1);
  await recipes.getByLabel('Search recipes').fill('');
  await expect(recipes.getByLabel('Saved recipes').locator('option')).toHaveCount(2);
  const prep = page.locator('#prep');
  await prep.getByLabel('Tasks—one per line').fill('Portion dough');
  await prep.getByRole('button', { name: 'Create prep list', exact: true }).click();
  await prep.getByRole('checkbox', { name: 'Portion dough' }).check();
  await expect(prep.getByRole('checkbox')).toBeEnabled();
  // Editing never changes completion, and failed saves keep the draft for retry.
  await prep.getByRole('button', { name: 'Edit task', exact: true }).click();
  await prep.getByLabel('Task wording').fill('Discard this edit');
  await prep.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(prep.getByRole('checkbox', { name: 'Portion dough', exact: true })).toBeChecked();
  await prep.getByRole('button', { name: 'Edit task', exact: true }).click();
  await prep.getByLabel('Task wording').fill('Portion dough balls');
  await page.route('**/prep-lists/tasks/*', route => route.fulfill({
    status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Test save unavailable' })
  }), { times: 1 });
  await prep.getByRole('button', { name: 'Save task', exact: true }).click();
  await expect(prep.getByRole('alert')).toContainText('Test save unavailable');
  await expect(prep.getByLabel('Task wording')).toHaveValue('Portion dough balls');
  await prep.getByRole('button', { name: 'Save task', exact: true }).click();
  await expect(prep.getByRole('checkbox', { name: 'Portion dough balls', exact: true })).toBeChecked();
  await expect(prep.getByRole('alert')).toHaveCount(0);
  const checklists = page.locator('#checklists');
  await checklists.getByLabel('Tasks—one per line').fill('Stock line');
  await checklists.getByRole('button', { name: 'Save template', exact: true }).click();
  await checklists.getByRole('button', { name: 'Start fresh checklist', exact: true }).click();
  await checklists.getByRole('checkbox', { name: 'Stock line' }).check();
  await expect(checklists.getByRole('checkbox')).toBeEnabled();
  await page.reload();
  await expect(kitchen.getByLabel('Restaurant name')).toHaveValue(name + ' Updated');
  await expect(prep.getByRole('checkbox', { name: 'Portion dough balls', exact: true })).toBeChecked();
  await expect(checklists.getByRole('checkbox', { name: 'Stock line' })).toBeChecked();
  await expect(ingredients.getByRole('cell', { name: '$25.00', exact: true })).toBeVisible();
  await recipes.getByLabel('Saved recipes').selectOption({ label: 'Dough — 8.0000 portion' });
  await expect(recipes.getByText('Batch cost: $2.00', { exact: true })).toBeVisible();
});

test('unpriced filter distinguishes unknown from free and updates after pricing', async ({ page }) => {
  await page.goto('/');
  const kitchen = page.locator('#restaurant-setup');
  await kitchen.getByLabel('Active kitchen').selectOption('');
  await kitchen.getByLabel('Restaurant name').fill('Pricing Kitchen ' + Date.now());
  await kitchen.getByRole('button', { name: 'Create restaurant', exact: true }).click();
  const catalog = page.locator('#ingredients');
  for (const [name, price] of [['Unknown oil', ''], ['Free water', '0']]) {
    await catalog.getByLabel('Name', { exact: true }).fill(name);
    await catalog.getByLabel('Purchase unit', { exact: true }).fill('lb');
    await catalog.getByLabel('Purchase price ($, optional)').fill(price);
    await catalog.getByRole('button', { name: 'Save ingredient', exact: true }).click();
    await expect(catalog.getByRole('cell', { name, exact: true })).toBeVisible();
  }
  const filter = catalog.getByRole('checkbox', { name: /Show only unpriced ingredients/ });
  await expect(filter).toHaveAccessibleName('Show only unpriced ingredients (1)');
  await filter.check();
  await expect(catalog.getByRole('cell', { name: 'Unknown oil', exact: true })).toBeVisible();
  await expect(catalog.getByRole('cell', { name: 'Free water', exact: true })).toHaveCount(0);
  await catalog.getByRole('button', { name: 'Edit Unknown oil', exact: true }).click();
  await catalog.getByLabel('Purchase price ($, optional)').fill('5');
  await catalog.getByRole('button', { name: 'Save ingredient', exact: true }).click();
  await expect(catalog.getByText('All ingredients have a price.', { exact: false })).toBeVisible();
  await expect(filter).toHaveAccessibleName('Show only unpriced ingredients (0)');
  await filter.uncheck();
  await expect(catalog.getByRole('cell', { name: 'Unknown oil', exact: true })).toBeVisible();
  await expect(catalog.getByRole('cell', { name: 'Free water', exact: true })).toBeVisible();
  await page.reload();
  await expect(catalog.getByRole('cell', { name: '$5.00', exact: true })).toBeVisible();
  await expect(catalog.getByRole('cell', { name: '$0.00', exact: true })).toBeVisible();
});

test('routine preview follows selection and matches the saved shift copy', async ({ page }) => {
  await page.goto('/');
  const kitchen = page.locator('#restaurant-setup');
  await kitchen.getByLabel('Active kitchen').selectOption('');
  await kitchen.getByLabel('Restaurant name').fill('Routine Kitchen ' + Date.now());
  await kitchen.getByRole('button', { name: 'Create restaurant', exact: true }).click();
  const checklists = page.locator('#checklists');
  for (const [name, type, tasks] of [['Open line', 'opening', 'Heat equipment\nStock line'], ['Close line', 'closing', 'Clean grill']]) {
    await checklists.getByLabel('Name', { exact: true }).fill(name);
    await checklists.locator('select').nth(0).selectOption(type);
    await checklists.getByLabel('Tasks—one per line').fill(tasks);
    await checklists.getByRole('button', { name: 'Save template', exact: true }).click();
    await expect(checklists.locator('select').nth(1).locator('option:checked')).toContainText(name);
  }
  const preview = checklists.locator('[aria-label="Selected routine preview"]');
  await expect(preview.getByRole('listitem')).toHaveText(['Clean grill']);
  await expect(preview.getByText('Closing routine · 1 task')).toBeVisible();
  await checklists.locator('select').nth(1).selectOption({ label: 'Open line (2)' });
  await expect(preview.getByRole('listitem')).toHaveText(['Heat equipment', 'Stock line']);
  await expect(preview.getByText('Opening routine · 2 tasks')).toBeVisible();
  await checklists.getByRole('button', { name: 'Start fresh checklist', exact: true }).click();
  await expect(checklists.getByRole('checkbox', { name: 'Heat equipment' })).toBeVisible();
  await expect(checklists.getByRole('checkbox', { name: 'Stock line' })).toBeVisible();
  await page.reload();
  await expect(checklists.getByRole('checkbox', { name: 'Heat equipment' })).toBeVisible();
  await expect(checklists.getByRole('checkbox', { name: 'Stock line' })).toBeVisible();
});
