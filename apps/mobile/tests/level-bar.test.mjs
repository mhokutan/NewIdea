// Run: node --test tests/level-bar.test.mjs
// The level bar follows the server's levels: level L starts at 25 x (L - 1)^2 points (services/api levelFor).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelProgress } from '../src/lib/level.ts';
test('the bar is between the start of this level and the next', () => {
  assert.equal(levelProgress(0, 1, 25), 0);
  assert.equal(levelProgress(10, 1, 25), 0.4);
  assert.equal(levelProgress(25, 2, 100), 0);
  assert.ok(Math.abs(levelProgress(30, 2, 100) - 5 / 75) < 1e-9);
  assert.equal(levelProgress(100, 3, 225), 0);
  assert.equal(levelProgress(9999, 3, 225), 1);
  assert.equal(levelProgress(5, 2, 100), 0);
});
