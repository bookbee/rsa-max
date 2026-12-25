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

test('moves a widget straddling two displays fully onto the one holding most of it (F4-R5)', () => {
  // 1512 - 1358 = 154 px (70%) on display 1, 66 px on display 2.
  const r = ensureVisible(w(1358, 200), displays);
  assert.equal(r.moved, true);
  assert.equal(r.displayId, 1);
  assert.deepEqual(r.bounds, w(1512 - 220, 200));
});

test('moves a widget mostly on the second display onto that display (F4-R5)', () => {
  const r = ensureVisible(w(1500, 200), displays);
  assert.equal(r.displayId, 2);
  assert.deepEqual(r.bounds, w(1512, 200));
});

test('applying the rule twice changes nothing more, so the saved position restores exactly (M2)', () => {
  const once = ensureVisible(w(1358, 200), displays).bounds;
  const twice = ensureVisible(once, displays);
  assert.equal(twice.moved, false);
  assert.deepEqual(twice.bounds, once);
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
