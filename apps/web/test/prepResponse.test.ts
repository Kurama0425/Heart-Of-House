import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readCreatedPrepList, readPrepList, readUpdatedPrepTask } from '../src/prepResponse.ts';

const date = '2026-12-15';
const list = { prep_list_id: '9007199254740993', prep_date: date, title: 'Morning prep', tasks: [{ prep_task_id: '9007199254740994', description: 'Portion dough', position: 0, is_complete: false }] };

test('explicit empty days and complete prep records retain original IDs and completion values', () => {
  assert.equal(readPrepList({ prep_list: null }, date), null);
  const original = structuredClone(list);
  assert.deepEqual(readPrepList({ prep_list: list }, date), original);
  assert.deepEqual(list, original);
  assert.deepEqual(readPrepList({ prep_list: { ...list, tasks: [] } }, date)?.tasks, []);
});

test('missing, malformed and wrong-date prep records fail instead of appearing empty', () => {
  for (const data of [null, [], {}, { prep_list: undefined }, { prep_list: false }, { prep_list: {} }, { prep_list: { ...list, prep_date: '2026-12-16' } }, { prep_list: { ...list, tasks: null } }, { prep_list: { ...list, tasks: {} } }, { prep_list: { ...list, prep_list_id: 1 } }]) assert.throws(() => readPrepList(data, date), /Unexpected prep list response/);
});

test('malformed tasks and duplicate or unsafe IDs cannot become checked boxes or task actions', () => {
  const task = list.tasks[0];
  for (const patch of [{ is_complete: 'false' }, { is_complete: null }, { description: null }, { position: '0' }, { position: -1 }, { position: 0.5 }, { prep_task_id: 1 }, { prep_task_id: '9223372036854775808' }]) {
    assert.throws(() => readPrepList({ prep_list: { ...list, tasks: [{ ...task, ...patch }] } }, date), /Unexpected prep list response/);
  }
  assert.throws(() => readPrepList({ prep_list: { ...list, tasks: [task, task] } }, date), /Unexpected prep list response/);
});

test('creation requires a nonempty saved list and never treats an empty-day read as an acknowledgement', () => {
  assert.deepEqual(readCreatedPrepList({ prep_list: list }, date), list);
  for (const data of [{ prep_list: null }, { prep_list: { ...list, tasks: [] } }, {}, { prep_list: { ...list, prep_date: '2026-12-17' } }]) assert.throws(() => readCreatedPrepList(data, date));
});

test('task acknowledgements must match the string ID, requested value and complete task shape', () => {
  const task = { ...list.tasks[0], is_complete: true, description: 'Slice tomatoes', completed_at: '2026-12-17T12:00:00Z' };
  const original = structuredClone(task);
  assert.deepEqual(readUpdatedPrepTask({ task }, task.prep_task_id, { is_complete: true }), task);
  assert.deepEqual(readUpdatedPrepTask({ task }, task.prep_task_id, { description: 'Slice tomatoes' }), task);
  for (const data of [{}, { task: null }, { task: { ...task, prep_task_id: '1' } }, { task: { ...task, is_complete: 'true' } }, { task: { ...task, position: '0' } }, { task: { ...task, description: null } }]) {
    assert.throws(() => readUpdatedPrepTask(data, task.prep_task_id, { is_complete: true }), /could not be confirmed/);
  }
  assert.throws(() => readUpdatedPrepTask({ task }, task.prep_task_id, { is_complete: false }), /could not be confirmed/);
  assert.throws(() => readUpdatedPrepTask({ task }, task.prep_task_id, { description: 'Chop tomatoes' }), /could not be confirmed/);
  assert.deepEqual(task, original);
});
