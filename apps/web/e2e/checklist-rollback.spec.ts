import { test, expect } from '@playwright/test';

test('failed checklist completion rolls back and retries durably', async ({ page }) => {
  await page.goto('/');
  const kitchen = page.locator('#restaurant-setup');
  await kitchen.getByLabel('Active kitchen').selectOption('');
  await kitchen.getByLabel('Restaurant name').fill('Shift Rollback ' + Date.now());
  await kitchen.getByRole('button', { name: 'Create restaurant', exact: true }).click();
  const checklists = page.locator('#checklists');
  await checklists.getByLabel('Tasks—one per line').fill('Clean grill');
  await checklists.getByRole('button', { name: 'Save template', exact: true }).click();
  await checklists.getByRole('button', { name: 'Start fresh checklist', exact: true }).click();
  const task = checklists.getByRole('checkbox', { name: 'Clean grill', exact: true });
  await expect(task).toBeVisible();
  await page.route('**/checklists/runs/tasks/*', route => route.fulfill({
    status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Shift save unavailable' })
  }), { times: 1 });
  await task.click();
  await expect(checklists.getByRole('alert')).toContainText('Shift save unavailable');
  await expect(task).not.toBeChecked();
  await expect(task).toBeEnabled();
  await expect(checklists.getByText('0 / 1 done', { exact: true })).toBeVisible();
  await page.reload();
  await expect(task).not.toBeChecked();
  await task.check();
  await expect(task).toBeEnabled();
  await expect(checklists.getByRole('alert')).toHaveCount(0);
  await expect(checklists.getByText('1 / 1 done', { exact: true })).toBeVisible();
  await page.reload();
  await expect(task).toBeChecked();
});
