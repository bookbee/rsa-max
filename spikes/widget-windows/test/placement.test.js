'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { ensureVisible } = require('../lib/placement');

// Mirrors this Mac: Retina primary (1512x982 points) with an external 1920x1080 to its right.
const displays = [
  { id: 1, workArea: { x: 0, y: 33, width: 1512, height: 949 } },
  { id: 2, workArea: { x: 1512, y: 0, width: 1920, height: 1080 } },
];
const w = (x, y) => ({ x, y, width: 220, height: 120 });

test('keeps a widget fully on one display unchanged', () => {
  const r = ensureVisible(w(100, 100), displays);
  assert.deepEqual(r.bounds, w(100, 100));
  assert.equal(r.moved, false);
  assert.equal(r.displayId, 1);
});

test('keeps a widget straddling two displays unchanged (M2 with unchanged displays)', () => {
  const r = ensureVisible(w(1450, 200), displays);
  assert.equal(r.moved, false);
  assert.deepEqual(r.bounds, w(1450, 200));
});

test('moves a widget from a disconnected display onto the nearest one, keeping its size', () => {
  const r = ensureVisible(w(6000, 500), displays);
  assert.equal(r.moved, true);
  assert.equal(r.displayId, 2);
  assert.deepEqual(r.bounds, w(1512 + 1920 - 220, 500));
});

test('pulls a widget hanging mostly off the right edge fully onto that display', () => {
  const r = ensureVisible(w(1512 + 1920 - 44, 300), displays);
  assert.equal(r.moved, true);
  assert.deepEqual(r.bounds, w(1512 + 1920 - 220, 300));
});

test('pulls a widget overlapping the menu bar area down into the work area', () => {
  const r = ensureVisible(w(100, 10), displays);
  assert.deepEqual(r.bounds, w(100, 33));
});

test('shrinks a widget larger than the target work area', () => {
  const small = [{ id: 9, workArea: { x: 0, y: 0, width: 200, height: 100 } }];
  const r = ensureVisible({ x: 50, y: 50, width: 480, height: 320 }, small);
  assert.deepEqual(r.bounds, { x: 0, y: 0, width: 200, height: 100 });
});

test('throws with no displays', () => {
  assert.throws(() => ensureVisible(w(0, 0), []));
});
