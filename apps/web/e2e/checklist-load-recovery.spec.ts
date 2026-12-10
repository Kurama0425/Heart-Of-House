import { test, expect } from '@playwright/test';

test('failed or malformed checklist reads never claim an empty day and recover existing completed runs', async ({ page }) => {
  await page.goto('/');
  const kitchen = page.locator('#restaurant-setup');
  await kitchen.getByLabel('Active kitchen').selectOption('');
  await kitchen.getByLabel('Restaurant name').fill('Checklist Recovery ' + Date.now());
  await kitchen.getByRole('button', { name: 'Create restaurant', exact: true }).click();
  const checklists = page.locator('#checklists');
  const date = await checklists.getByLabel('Shift date').inputValue();
  await checklists.getByLabel('Tasks—one per line').fill('Sanitize the line');
  await checklists.getByRole('button', { name: 'Save template', exact: true }).click();
  await checklists.getByRole('button', { name: 'Start fresh checklist', exact: true }).click();
  const task = checklists.getByRole('checkbox', { name: 'Sanitize the line', exact: true });
  await task.check(); await expect(task).toBeEnabled();
  let writes = 0;
  page.on('request', request => { if (request.method() !== 'GET' && request.url().includes('/checklists/')) writes++; });
  for (const target of ['runs', 'templates', 'malformed']) {
    await page.route(url => url.pathname.endsWith('/checklists/' + (target === 'malformed' ? 'runs' : target)), route => route.fulfill({
      status: target === 'malformed' ? 200 : 503, contentType: 'application/json',
      body: JSON.stringify(target === 'malformed' ? { runs: null } : { error: target + ' read unavailable' })
    }));
    await page.reload();
    await expect(checklists.getByRole('alert')).toContainText(target === 'malformed' ? 'Unexpected checklist response' : target + ' read unavailable');
    await expect(checklists.getByText('No checklists started for this date.', { exact: true })).toHaveCount(0);
    await expect(checklists.getByRole('button', { name: 'Save template', exact: true })).toHaveCount(0);
    await expect(checklists.getByRole('button', { name: 'Start fresh checklist', exact: true })).toHaveCount(0);
    await expect(task).toHaveCount(0);
    await page.unrouteAll();
    await checklists.getByRole('button', { name: 'Retry checklist load' }).click();
    await expect(task).toBeChecked();
    await expect(checklists.getByText('1 / 1 done', { exact: true })).toBeVisible();
    await expect(checklists.getByRole('alert')).toHaveCount(0);
    await expect(checklists.getByRole('button', { name: 'Start fresh checklist', exact: true })).toBeEnabled();
  }
  expect(writes).toBe(0);
  await checklists.getByLabel('Shift date').fill('2099-01-01');
  await expect(checklists.getByText('No checklists started for this date.', { exact: true })).toBeVisible();
  await expect(task).toHaveCount(0);
  await checklists.getByLabel('Shift date').fill(date);
  await expect(task).toBeChecked();
  await page.reload(); await expect(task).toBeChecked();
  expect(writes).toBe(0);
});
