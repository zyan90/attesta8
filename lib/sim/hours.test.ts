import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitHours, minHours, usdgMicro } from './hours.ts';

test('usdg strings to micro-units', () => {
  assert.equal(usdgMicro('3.45072'), 3_450_720n);
  assert.equal(usdgMicro('10'), 10_000_000n);
  assert.equal(usdgMicro('0.1234567'), 123_456n);
  assert.throws(() => usdgMicro('-1'));
});

test('minimum hours reach 10 usdg on the 15-minute grid', () => {
  // recorded live H100 price: 3 h is 10.35216 USDG, 2.75 h would be 9.48948
  assert.equal(minHours('3.45072', 1), 3);
  assert.equal(minHours('3.45072', 2), 1.5);
  assert.equal(minHours('3.45072', 8), 0.5);
  assert.equal(minHours('40', 1), 0.25);
  assert.equal(minHours('10', 1), 1); // exactly 10 at 1 h
  assert.equal(minHours('0.4', 1), null); // 24 h is 9.6 USDG: no length fits
  assert.equal(minHours('0', 1), null);
});

test('chosen hours are raised to the minimum and kept on the grid', () => {
  assert.equal(fitHours(1, '3.45072', 1), 3);
  assert.equal(fitHours(5, '3.45072', 1), 5);
  assert.equal(fitHours(4.1, '3.45072', 1), 4.25);
  assert.equal(fitHours(30, '3.45072', 1), 24);
});
