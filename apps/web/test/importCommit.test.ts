import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commitImport, ImportConflict, isImportReceipt } from '../src/importCommit.ts';
const receipt = { status: 'committed', import_id: 'receipt-id', summary: {
  imported_ingredients: 1, imported_recipes: 0, skipped_ingredients: 0,
  ingredients: [{ ingredient_id: '9007199254740993', name: 'Flour' }], recipes: [], warnings: []
} };
test('confirmation sends only explicit consent and accepts original/idempotent receipts without coercing IDs', async t => {
  for (const status of [201, 200]) {
    const mock = t.mock.method(globalThis, 'fetch', async (_url: unknown, init: RequestInit) => {
      assert.equal(init.method, 'POST');
      assert.deepEqual(JSON.parse(init.body as string), { confirm: true });
      return new Response(JSON.stringify(receipt), { status });
    });
    assert.deepEqual(await commitImport('http://localhost/import/commit', new AbortController().signal), receipt);
    mock.mock.restore();
  }
});
test('only definitive HTTP conflicts permit a fresh preview', async t => {
  for (const status of [409, 503]) {
    const mock = t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ error: 'Request a fresh preview' }), { status }));
    await assert.rejects(commitImport('http://localhost/import/commit', new AbortController().signal), error => {
      assert.equal(error instanceof ImportConflict, status === 409);
      return true;
    });
    mock.mock.restore();
  }
});
test('unreadable or incomplete success responses never claim confirmation', async t => {
  for (const body of ['not JSON', 'null', '{}', JSON.stringify({ ...receipt, summary: { ...receipt.summary, ingredients: null } })]) {
    const mock = t.mock.method(globalThis, 'fetch', async () => new Response(body, { status: 200 }));
    await assert.rejects(commitImport('http://localhost/import/commit', new AbortController().signal), error => {
      assert.equal(error instanceof ImportConflict, false);
      assert.match((error as Error).message, /Retry the same import reference/);
      return true;
    });
    mock.mock.restore();
  }
});
test('receipt validation rejects invalid counts, records and warnings', () => {
  assert.equal(isImportReceipt(receipt), true);
  assert.equal(isImportReceipt({ ...receipt, summary: { ...receipt.summary, imported_ingredients: 2 } }), false);
  assert.equal(isImportReceipt({ ...receipt, summary: { ...receipt.summary, imported_ingredients: -1 } }), false);
  assert.equal(isImportReceipt({ ...receipt, summary: { ...receipt.summary, recipes: [{}] } }), false);
  assert.equal(isImportReceipt({ ...receipt, summary: { ...receipt.summary, warnings: [null] } }), false);
});
