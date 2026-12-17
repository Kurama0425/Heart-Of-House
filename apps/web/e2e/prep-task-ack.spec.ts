import { test, expect } from '@playwright/test';

test('incomplete and mismatched completion acknowledgements roll back and retry the same absolute value', async ({ page }) => {
  await page.goto('/');
  const kitchen = page.locator('#restaurant-setup');
  await kitchen.getByLabel('Active kitchen').selectOption('');
  await kitchen.getByLabel('Restaurant name').fill('Prep Completion Ack Kitchen ' + Date.now());
  await kitchen.getByRole('button', { name: 'Create restaurant', exact: true }).click();
  const prep = page.locator('#prep');
  await prep.getByLabel('Tasks—one per line').fill('Portion dough');
  await prep.getByRole('button', { name: 'Create prep list', exact: true }).click();
  const checkbox = prep.getByRole('checkbox', { name: 'Portion dough', exact: true });
  await expect(checkbox).toBeVisible();
  const root = 'http://localhost:3000/api/v1/restaurants/' + await kitchen.getByLabel('Active kitchen').inputValue();
  const listUrl = root + '/prep-lists?date=' + await prep.getByLabel('Prep date').inputValue();
  const original = (await (await page.request.get(listUrl)).json()).prep_list;
  const task = original.tasks[0], payloads: any[] = [];
  await page.route(root + '/prep-lists/tasks/' + task.prep_task_id, async route => {
    payloads.push(route.request().postDataJSON());
    if (payloads.length === 1) { await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ task: { is_complete: true } }) }); return; }
    if (payloads.length === 2) {
      const response = await route.fetch(); expect(response.status()).toBe(200);
      const data = await response.json();
      await route.fulfill({ response, json: { task: { ...data.task, prep_task_id: task.prep_task_id === '1' ? '2' : '1' } } }); return;
    }
    await route.continue();
  });
  for (let attempt = 1; attempt <= 2; attempt++) {
    await checkbox.check();
    await expect(prep.getByRole('alert')).toContainText('could not be confirmed');
    await expect(checkbox).not.toBeChecked(); await expect(checkbox).toBeEnabled();
    await expect(prep.getByText('0 / 1 done', { exact: true })).toBeVisible();
    const saved = (await (await page.request.get(listUrl)).json()).prep_list;
    expect(saved.tasks[0].is_complete).toBe(attempt === 2);
    expect(saved.tasks[0].prep_task_id).toBe(task.prep_task_id);
    expect(payloads).toHaveLength(attempt);
  }
  await checkbox.check(); await expect(checkbox).toBeEnabled();
  await expect(checkbox).toBeChecked(); await expect(prep.getByRole('alert')).toHaveCount(0);
  await page.reload(); await expect(checkbox).toBeChecked();
  expect(payloads).toEqual([{ is_complete: true }, { is_complete: true }, { is_complete: true }]);
  const saved = (await (await page.request.get(listUrl)).json()).prep_list;
  expect(saved.prep_list_id).toBe(original.prep_list_id); expect(saved.tasks).toHaveLength(1);
  expect(saved.tasks[0].description).toBe(task.description);
});

test('wording acknowledgement failures keep the draft and preserve completion through committed retries', async ({ page }) => {
  await page.goto('/');
  const kitchen = page.locator('#restaurant-setup');
  await kitchen.getByLabel('Active kitchen').selectOption('');
  await kitchen.getByLabel('Restaurant name').fill('Prep Wording Ack Kitchen ' + Date.now());
  await kitchen.getByRole('button', { name: 'Create restaurant', exact: true }).click();
  const prep = page.locator('#prep');
  await prep.getByLabel('Tasks—one per line').fill('Cut tomatoes');
  await prep.getByRole('button', { name: 'Create prep list', exact: true }).click();
  const checkbox = prep.getByRole('checkbox', { name: 'Cut tomatoes', exact: true });
  await checkbox.check(); await expect(checkbox).toBeEnabled();
  const root = 'http://localhost:3000/api/v1/restaurants/' + await kitchen.getByLabel('Active kitchen').inputValue();
  const listUrl = root + '/prep-lists?date=' + await prep.getByLabel('Prep date').inputValue();
  const original = (await (await page.request.get(listUrl)).json()).prep_list;
  const task = original.tasks[0], payloads: any[] = [];
  await page.route(root + '/prep-lists/tasks/' + task.prep_task_id, async route => {
    payloads.push(route.request().postDataJSON());
    if (payloads.length === 1) { await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ task: { ...task, description: 'Unexpected wording' } }) }); return; }
    if (payloads.length === 2) {
      const response = await route.fetch(); expect(response.status()).toBe(200);
      const data = await response.json();
      await route.fulfill({ response, json: { task: { ...data.task, is_complete: 'true' } } }); return;
    }
    await route.continue();
  });
  await prep.getByRole('button', { name: 'Edit task', exact: true }).click();
  await prep.getByLabel('Task wording').fill('Slice tomatoes thin');
  for (let attempt = 1; attempt <= 2; attempt++) {
    await prep.getByRole('button', { name: 'Save task', exact: true }).click();
    await expect(prep.getByRole('alert')).toContainText('could not be confirmed');
    await expect(prep.getByLabel('Task wording')).toHaveValue('Slice tomatoes thin');
    await expect(prep.getByRole('button', { name: 'Save task', exact: true })).toBeEnabled();
    const saved = (await (await page.request.get(listUrl)).json()).prep_list;
    expect(saved.tasks[0].description).toBe(attempt === 1 ? 'Cut tomatoes' : 'Slice tomatoes thin');
    expect(saved.tasks[0].is_complete).toBe(true); expect(payloads).toHaveLength(attempt);
  }
  await prep.getByRole('button', { name: 'Save task', exact: true }).click();
  const renamed = prep.getByRole('checkbox', { name: 'Slice tomatoes thin', exact: true });
  await expect(renamed).toBeChecked(); await expect(prep.getByLabel('Task wording')).toHaveCount(0);
  await expect(prep.getByRole('alert')).toHaveCount(0);
  await page.reload(); await expect(renamed).toBeChecked();
  expect(payloads).toEqual([{ description: 'Slice tomatoes thin' }, { description: 'Slice tomatoes thin' }, { description: 'Slice tomatoes thin' }]);
  const saved = (await (await page.request.get(listUrl)).json()).prep_list;
  expect(saved.prep_list_id).toBe(original.prep_list_id); expect(saved.tasks[0].prep_task_id).toBe(task.prep_task_id);
  expect(saved.tasks[0].completed_at).toBe(task.completed_at);
});
