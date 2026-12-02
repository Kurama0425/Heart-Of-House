import { test, expect } from '@playwright/test';

test('pending prep save locks date and task actions until server response', async ({ page }) => {
  await page.goto('/');
  const kitchen = page.locator('#restaurant-setup');
  await kitchen.getByLabel('Active kitchen').selectOption('');
  await kitchen.getByLabel('Restaurant name').fill('Pending Kitchen ' + Date.now());
  await kitchen.getByRole('button', { name: 'Create restaurant', exact: true }).click();
  const prep = page.locator('#prep');
  await prep.getByLabel('Tasks—one per line').fill('Portion dough');
  await prep.getByRole('button', { name: 'Create prep list', exact: true }).click();
  const task = prep.getByRole('checkbox', { name: 'Portion dough', exact: true });
  await expect(task).toBeVisible();
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let writes = 0;
  await page.route('**/prep-lists/tasks/*', async route => {
    writes++;
    await gate;
    await route.continue();
  });
  try {
    await task.click();
    await expect(prep.getByLabel('Prep date')).toBeDisabled();
    await expect(task).toBeDisabled();
    await expect(prep.getByRole('button', { name: 'Edit task', exact: true })).toBeDisabled();
    expect(writes).toBe(1);
  } finally { release(); }
  await expect(task).toBeEnabled();
  await expect(prep.getByLabel('Prep date')).toBeEnabled();
  await expect(prep.getByRole('button', { name: 'Edit task', exact: true })).toBeEnabled();
  await expect(task).toBeChecked();
  await page.reload();
  await expect(task).toBeChecked();
});
