import { test, expect } from '@playwright/test';

test('tiny, free and unknown ingredient unit costs stay distinct after save and reload', async ({ page }) => {
  await page.goto('/');
  const kitchen = page.locator('#restaurant-setup');
  await kitchen.getByLabel('Active kitchen').selectOption('');
  await kitchen.getByLabel('Restaurant name').fill('Cost Display ' + Date.now());
  await kitchen.getByRole('button', { name: 'Create restaurant', exact: true }).click();
  const catalog = page.locator('#ingredients');
  const purchases = [
    { name: 'Tiny cost', price: '0.01', expected: '<$0.0001 / g' },
    { name: 'Free water', price: '0', expected: '$0.00 / g' },
    { name: 'Unknown cost', price: '', expected: '—' }
  ];
  for (const purchase of purchases) {
    await catalog.getByLabel('Name', { exact: true }).fill(purchase.name);
    await catalog.getByLabel('Purchase unit', { exact: true }).fill('g');
    await catalog.getByLabel('Purchase quantity').fill('100000');
    await catalog.getByLabel('Purchase price ($, optional)').fill(purchase.price);
    await expect(catalog.locator('.unit-cost-preview strong')).toHaveText(purchase.expected);
    await catalog.getByRole('button', { name: 'Save ingredient', exact: true }).click();
    const row = catalog.getByRole('row').filter({ has: page.getByRole('cell', { name: purchase.name, exact: true }) });
    await expect(row.getByRole('cell').nth(4)).toHaveText(purchase.expected);
  }
  await page.reload();
  for (const purchase of purchases) {
    const row = catalog.getByRole('row').filter({ has: page.getByRole('cell', { name: purchase.name, exact: true }) });
    await expect(row.getByRole('cell').nth(4)).toHaveText(purchase.expected);
  }
});
