import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planBatch, formatPlannedQuantity } from '../src/batchPlan.ts';

const source = {
  yield_quantity: '8.0000', costing: { batch_cost: '0.74' },
  ingredients: [{ ingredient_id: '9007199254740993', name: 'Flour', quantity: '1.0000', unit: 'lb', original_quantity: '16.0000', original_unit: 'oz' }]
};

test('batch planning scales original quantities and unrounded aggregate cost without changing saved data', () => {
  const before = structuredClone(source);
  const double = planBatch(source, '16')!;
  assert.deepEqual(double.lines, [{ ingredient_id: '9007199254740993', name: 'Flour', quantity: 32, unit: 'oz' }]);
  assert.equal(double.batchCost, '1.48');
  const fractional = planBatch(source, '3')!;
  assert.equal(fractional.lines[0].quantity, 6);
  assert.ok(Math.abs(Number(fractional.batchCost) - 0.2775) < 1e-12);
  assert.deepEqual(source, before);
});

test('batch planning keeps unknown cost separate from zero and uses saved units for legacy lines', () => {
  for (const cost of [null, '', 'NaN', '-1']) assert.equal(planBatch({ ...source, costing: { batch_cost: cost } }, '16')!.batchCost, null);
  assert.equal(planBatch({ ...source, costing: { batch_cost: '0' } }, '16')!.batchCost, '0');
  const legacy = planBatch({ yield_quantity: '2', ingredients: [{ ingredient_id: '1', quantity: '1.5', unit: 'cup' }] }, '3')!;
  assert.equal(legacy.lines[0].quantity, 2.25);
  assert.equal(legacy.lines[0].unit, 'cup');
  assert.equal(legacy.batchCost, null);
});

test('invalid or excessive precision yields and unusable source quantities do not produce a plan', () => {
  for (const value of ['', ' ', '0', '-1', 'Infinity', 'NaN', '0.00001', '1.00001', '100000000', '1e3']) assert.equal(planBatch(source, value), null);
  assert.ok(planBatch(source, '0.0001'));
  assert.ok(planBatch(source, '99999999.9999'));
  assert.equal(planBatch({ ...source, yield_quantity: '0' }, '1'), null);
  assert.equal(planBatch({ ...source, ingredients: [] }, '1'), null);
  assert.equal(planBatch({ ...source, ingredients: [{ ...source.ingredients[0], original_quantity: 'NaN' }] }, '1'), null);
  assert.equal(planBatch({ ...source, ingredients: [{ ...source.ingredients[0], original_unit: null }] }, '1'), null);
});

test('planning display rounds estimates without showing tiny positive quantities as zero', () => {
  assert.equal(formatPlannedQuantity(32), '32');
  assert.equal(formatPlannedQuantity(1 / 3), '0.3333');
  assert.equal(formatPlannedQuantity(0.0000001), '<0.0001');
});
