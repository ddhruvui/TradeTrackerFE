import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dreamBalance, dreamPctAmount } from '../src/dream.js';

test('dollar mode compounds profit per share on the balance', () => {
  // 200k × 1.6 ÷ 200 = 1600 shares × $0.30 = $480 on day 1.
  assert.equal(dreamBalance(200000, 200, 0.3, 1, 1.6), 200480);
});

test('percent mode adds profit on the leveraged position to the base', () => {
  // $320k position × 0.3% = $960 added to the $200k base.
  assert.equal(dreamPctAmount(200000, 0.3, 0, 1.6), 200000);
  assert.equal(dreamPctAmount(200000, 0.3, 1, 1.6), 200960);
  assert.equal(dreamPctAmount(1000, 1, 2), 1020.1);
  assert.equal(dreamPctAmount(200000, 0.5, 50, 1.6), Math.round(200000 * 1.008 ** 50 * 100) / 100);
});
