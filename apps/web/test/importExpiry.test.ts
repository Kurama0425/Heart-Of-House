import assert from 'node:assert/strict';
import { test } from 'node:test';
import { importPreviewExpired } from '../src/importExpiry.ts';
test('preview expiry includes the exact deadline and compares absolute timestamps', () => {
  const now = Date.parse('2026-12-08T20:00:00Z');
  assert.equal(importPreviewExpired('2026-12-08T20:00:00Z', now), true);
  assert.equal(importPreviewExpired('2026-12-08T19:59:59Z', now), true);
  assert.equal(importPreviewExpired('2026-12-08T20:00:01Z', now), false);
  assert.equal(importPreviewExpired('2026-12-08T15:00:00-05:00', now), true);
  assert.equal(importPreviewExpired(undefined, now), false);
  assert.equal(importPreviewExpired('invalid', now), false);
});
