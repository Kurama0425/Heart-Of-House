import { test, expect } from '@playwright/test';

test('malformed prep success responses recover without false empty days or changed completion', async ({ page }) => {
  await page.goto('/');
  const kitchen = page.locator('#restaurant-setup');
  await kitchen.getByLabel('Active kitchen').selectOption('');
  await kitchen.getByLabel('Restaurant name').fill('Prep Response Kitchen ' + Date.now());
  await kitchen.getByRole('button', { name: 'Create restaurant', exact: true }).click();
  const prep = page.locator('#prep'); await expect(prep).toBeVisible();
  const date = await prep.getByLabel('Prep date').inputValue();
  const root = 'http://localhost:3000/api/v1/restaurants/' + await kitchen.getByLabel('Active kitchen').inputValue();
  const response = await page.request.post(root + '/prep-lists', { data: { date, title: 'Saved morning prep', tasks: ['Portion dough', 'Make dressing'] } });
  expect(response.status()).toBe(201);
  const list = (await response.json()).prep_list;
  expect((await page.request.patch(root + '/prep-lists/tasks/' + list.tasks[0].prep_task_id, { data: { is_complete: true } })).status()).toBe(200);
  const original = (await (await page.request.get(root + '/prep-lists?date=' + date)).json()).prep_list;
  let writes = 0; const pageErrors: string[] = [];
  page.on('request', request => { if (request.url().startsWith(root + '/prep-lists') && ['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method())) writes++; });
  page.on('pageerror', error => pageErrors.push(error.message));
  const malformed = [
    {}, { prep_list: undefined }, { prep_list: { ...original, tasks: {} } },
    { prep_list: { ...original, tasks: [{ ...original.tasks[0], is_complete: 'false' }] } },
    { prep_list: { ...original, tasks: [original.tasks[0], original.tasks[0]] } },
    { prep_list: { ...original, prep_date: '2030-01-15' } }
  ];
  for (const payload of malformed) {
    await page.route(root + '/prep-lists?date=' + date, route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payload) }));
    await page.reload();
    await expect(prep.getByRole('alert')).toContainText('Unexpected prep list response');
    await expect(prep.getByRole('button', { name: 'Create prep list', exact: true })).toHaveCount(0);
    await expect(prep.getByRole('checkbox')).toHaveCount(0);
    await page.unrouteAll();
    await prep.getByRole('button', { name: 'Retry prep load', exact: true }).click();
    await expect(prep.getByRole('checkbox', { name: 'Portion dough', exact: true })).toBeChecked();
    await expect(prep.getByRole('checkbox', { name: 'Make dressing', exact: true })).not.toBeChecked();
    await expect(prep.getByText('1 / 2 done', { exact: true })).toBeVisible();
  }
  await prep.getByLabel('Prep date').fill('2030-01-15');
  await expect(prep.getByRole('button', { name: 'Create prep list', exact: true })).toBeVisible();
  await expect(prep.getByRole('alert')).toHaveCount(0);
  await prep.getByLabel('Prep date').fill(date);
  await expect(prep.getByRole('checkbox', { name: 'Portion dough', exact: true })).toBeChecked();
  expect((await (await page.request.get(root + '/prep-lists?date=' + date)).json()).prep_list).toEqual(original);
  expect(writes).toBe(0); expect(pageErrors).toEqual([]);
});

test('a delayed prep response cannot replace the newly selected day', async ({ page }) => {
  await page.goto('/');
  const kitchen = page.locator('#restaurant-setup');
  await kitchen.getByLabel('Active kitchen').selectOption('');
  await kitchen.getByLabel('Restaurant name').fill('Prep Date Race Kitchen ' + Date.now());
  await kitchen.getByRole('button', { name: 'Create restaurant', exact: true }).click();
  const prep = page.locator('#prep');
  await prep.getByLabel('Tasks—one per line').fill('Old day task');
  await prep.getByRole('button', { name: 'Create prep list', exact: true }).click();
  await expect(prep.getByRole('checkbox', { name: 'Old day task', exact: true })).toBeVisible();
  const date = await prep.getByLabel('Prep date').inputValue();
  const root = 'http://localhost:3000/api/v1/restaurants/' + await kitchen.getByLabel('Active kitchen').inputValue();
  const saved = await (await page.request.get(root + '/prep-lists?date=' + date)).json();
  let release!: () => void; const gate = new Promise<void>(resolve => { release = resolve; });
  let arrived = false, handled!: () => void; const finished = new Promise<void>(resolve => { handled = resolve; });
  await page.route(root + '/prep-lists?date=' + date, async route => {
    arrived = true; await gate;
    try { await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(saved) }); }
    finally { handled(); }
  });
  await prep.getByLabel('Prep date').fill('2030-01-15');
  await expect(prep.getByRole('button', { name: 'Create prep list', exact: true })).toBeVisible();
  await prep.getByLabel('Prep date').fill(date);
  await expect.poll(() => arrived).toBe(true);
  await prep.getByLabel('Prep date').fill('2030-01-15');
  await expect(prep.getByRole('button', { name: 'Create prep list', exact: true })).toBeVisible();
  release(); await finished;
  await expect(prep.getByRole('checkbox', { name: 'Old day task', exact: true })).toHaveCount(0);
  await expect(prep.getByLabel('Prep date')).toHaveValue('2030-01-15');
  await expect(prep.getByRole('alert')).toHaveCount(0);
  await page.unrouteAll();
  await prep.getByLabel('Prep date').fill(date);
  await expect(prep.getByRole('checkbox', { name: 'Old day task', exact: true })).toBeVisible();
});
