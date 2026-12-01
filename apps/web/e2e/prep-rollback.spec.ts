import { test, expect } from '@playwright/test';

test('failed prep completion rolls back and retries without losing wording', async ({ page }) => {
  await page.goto('/');
  const kitchen = page.locator('#restaurant-setup');
  await kitchen.getByLabel('Active kitchen').selectOption('');
  await kitchen.getByLabel('Restaurant name').fill('Rollback Kitchen ' + Date.now());
  await kitchen.getByRole('button', { name: 'Create restaurant', exact: true }).click();
  const prep = page.locator('#prep');
  await prep.getByLabel('Tasks—one per line').fill('Portion chicken');
  await prep.getByRole('button', { name: 'Create prep list', exact: true }).click();
  const task = prep.getByRole('checkbox', { name: 'Portion chicken', exact: true });
  await expect(task).toBeVisible();
  await page.route('**/prep-lists/tasks/*', route => route.fulfill({
    status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Temporary save failure' })
  }), { times: 1 });
  await task.click();
  await expect(prep.getByRole('alert')).toContainText('Temporary save failure');
  await expect(task).not.toBeChecked();
  await expect(task).toBeEnabled();
  await expect(prep.getByText('0 / 1 done', { exact: true })).toBeVisible();
  await page.reload();
  await expect(task).not.toBeChecked();
  await task.check();
  await expect(task).toBeEnabled();
  await expect(prep.getByRole('alert')).toHaveCount(0);
  await expect(prep.getByText('1 / 1 done', { exact: true })).toBeVisible();
  await page.reload();
  await expect(task).toBeChecked();
  await page.route(url => url.pathname.endsWith('/prep-lists') && url.searchParams.has('date'), route => route.fulfill({
    status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Prep temporarily unavailable' })
  }));
  await page.reload();
  await expect(prep.getByRole('alert')).toContainText('Prep temporarily unavailable');
  await expect(prep.getByRole('button', { name: 'Create prep list', exact: true })).toHaveCount(0);
  await page.unrouteAll();
  await prep.getByRole('button', { name: 'Retry prep load', exact: true }).click();
  await expect(task).toBeChecked();
  await expect(prep.getByRole('alert')).toHaveCount(0);
});
