import { test, expect } from '@playwright/test';

test('an unconfirmed prep create finds the committed list without another POST', async ({ page }) => {
  await page.goto('/');
  const kitchen = page.locator('#restaurant-setup');
  await kitchen.getByLabel('Active kitchen').selectOption('');
  await kitchen.getByLabel('Restaurant name').fill('Committed Prep Kitchen ' + Date.now());
  await kitchen.getByRole('button', { name: 'Create restaurant', exact: true }).click();
  const prep = page.locator('#prep');
  await prep.getByLabel('List title').fill('Morning prep');
  await prep.getByLabel('Tasks—one per line').fill('Portion dough\nMake dressing');
  const date = await prep.getByLabel('Prep date').inputValue();
  const root = 'http://localhost:3000/api/v1/restaurants/' + await kitchen.getByLabel('Active kitchen').inputValue();
  let writes = 0; let saved: any;
  await page.route(root + '/prep-lists', async route => {
    if (route.request().method() !== 'POST') { await route.continue(); return; }
    writes++; const response = await route.fetch(); expect(response.status()).toBe(201);
    saved = (await response.json()).prep_list;
    await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ prep_list: null }) });
  });
  await prep.getByRole('button', { name: 'Create prep list', exact: true }).click();
  await expect(prep.getByRole('alert')).toContainText('could not be confirmed');
  await expect(prep.getByLabel('List title')).toHaveValue('Morning prep');
  await expect(prep.getByLabel('Tasks—one per line')).toHaveValue('Portion dough\nMake dressing');
  await expect(prep.getByRole('button', { name: 'Create prep list', exact: true })).toBeDisabled();
  await expect(prep.getByLabel('Prep date')).toBeDisabled();
  await expect(prep.getByRole('checkbox')).toHaveCount(0);
  await page.route(root + '/prep-lists?date=' + date, route => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Prep lookup unavailable' }) }), { times: 1 });
  await prep.getByRole('button', { name: 'Check saved prep list', exact: true }).click();
  await expect(prep.getByRole('alert')).toContainText('Prep lookup unavailable');
  await expect(prep.getByRole('button', { name: 'Create prep list', exact: true })).toHaveCount(0);
  await expect(prep.getByLabel('Prep date')).toBeDisabled();
  expect(writes).toBe(1);
  await prep.getByRole('button', { name: 'Retry prep load', exact: true }).click();
  await expect(prep.getByRole('checkbox', { name: 'Portion dough', exact: true })).not.toBeChecked();
  await expect(prep.getByRole('checkbox', { name: 'Make dressing', exact: true })).not.toBeChecked();
  await expect(prep.getByRole('button', { name: 'Check saved prep list', exact: true })).toHaveCount(0);
  await expect(prep.getByLabel('Prep date')).toBeEnabled();
  expect((await (await page.request.get(root + '/prep-lists?date=' + date)).json()).prep_list).toEqual(saved);
  await page.reload();
  await expect(prep.getByText('Morning prep', { exact: true })).toBeVisible();
  await expect(prep.getByRole('checkbox')).toHaveCount(2);
  expect(writes).toBe(1);
});

test('failed and unreadable prep creates preserve the draft until an empty-day check permits explicit retry', async ({ page }) => {
  await page.goto('/');
  const kitchen = page.locator('#restaurant-setup');
  await kitchen.getByLabel('Active kitchen').selectOption('');
  await kitchen.getByLabel('Restaurant name').fill('Retry Prep Kitchen ' + Date.now());
  await kitchen.getByRole('button', { name: 'Create restaurant', exact: true }).click();
  const prep = page.locator('#prep');
  await prep.getByLabel('List title').fill('Lunch prep');
  await prep.getByLabel('Tasks—one per line').fill('Slice tomatoes\nPortion pasta');
  const date = await prep.getByLabel('Prep date').inputValue();
  const root = 'http://localhost:3000/api/v1/restaurants/' + await kitchen.getByLabel('Active kitchen').inputValue();
  let writes = 0;
  await page.route(root + '/prep-lists', async route => {
    if (route.request().method() !== 'POST') { await route.continue(); return; }
    writes++;
    if (writes === 1) await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Temporary prep save failure' }) });
    else if (writes === 2) await route.fulfill({ status: 201, contentType: 'application/json', body: '{' });
    else await route.continue();
  });
  for (let attempt = 1; attempt <= 2; attempt++) {
    await prep.getByRole('button', { name: 'Create prep list', exact: true }).click();
    await expect(prep.getByRole('alert')).toContainText(attempt === 1 ? 'Temporary prep save failure' : 'Unexpected API response');
    await expect(prep.getByRole('button', { name: 'Create prep list', exact: true })).toBeDisabled();
    await expect(prep.getByLabel('Prep date')).toBeDisabled();
    await expect(prep.getByLabel('Tasks—one per line')).toHaveValue('Slice tomatoes\nPortion pasta');
    expect((await (await page.request.get(root + '/prep-lists?date=' + date)).json()).prep_list).toBeNull();
    await prep.getByRole('button', { name: 'Check saved prep list', exact: true }).click();
    await expect(prep.getByRole('button', { name: 'Create prep list', exact: true })).toBeEnabled();
    await expect(prep.getByLabel('List title')).toHaveValue('Lunch prep');
    await expect(prep.getByLabel('Tasks—one per line')).toHaveValue('Slice tomatoes\nPortion pasta');
    expect(writes).toBe(attempt);
  }
  await prep.getByRole('button', { name: 'Create prep list', exact: true }).click();
  await expect(prep.getByRole('checkbox', { name: 'Slice tomatoes', exact: true })).toBeVisible();
  await expect(prep.getByRole('checkbox', { name: 'Portion pasta', exact: true })).toBeVisible();
  const saved = (await (await page.request.get(root + '/prep-lists?date=' + date)).json()).prep_list;
  expect(saved.title).toBe('Lunch prep'); expect(saved.tasks.map((task: any) => task.description)).toEqual(['Slice tomatoes', 'Portion pasta']);
  await page.reload();
  await expect(prep.getByRole('checkbox')).toHaveCount(2);
  expect(writes).toBe(3);
});
