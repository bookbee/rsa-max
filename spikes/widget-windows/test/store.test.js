'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { load, save, createSaver } = require('../lib/store');

const tmpFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rsa-store-')), 'widgets.json');
const entry = (id, over = {}) => ({
  definition: { schemaVersion: 1, id, kind: 'kpi', title: id, source: { type: 'gnome.kpi', kpiId: id }, refresh: { mode: 'interval', intervalSeconds: 300 }, createdAt: '2026-12-25T00:00:00Z', ...over },
  placement: { widgetId: id, bounds: { x: 1, y: 2, width: 220, height: 120 }, alwaysOnTop: true },
});

test('loads valid entries and skips invalid, newer and mismatched ones (F4-R14)', () => {
  const f = tmpFile();
  const bad = entry('c'); delete bad.definition.source;
  const mismatched = entry('d'); mismatched.placement.widgetId = 'x';
  save(f, { storeVersion: 1, ownerSubject: 's', widgets: [entry('a'), entry('b', { schemaVersion: 2 }), bad, mismatched] });
  const r = load(f);
  assert.deepEqual(r.valid.map((e) => e.definition.id), ['a']);
  assert.deepEqual(r.skipped.map((s) => s.index), [1, 2, 3]);
  assert.match(r.skipped[0].reason, /schemaVersion 2/);
});

test('reports an unreadable store without throwing', () => {
  const f = tmpFile();
  fs.writeFileSync(f, '{"storeVersion": 1, "widgets": [');
  const r = load(f);
  assert.equal(r.valid.length, 0);
  assert.equal(r.skipped[0].reason, 'unreadable store file');
});

test('a missing store loads as empty', () => {
  assert.deepEqual(load(tmpFile()).valid, []);
});

test('save is atomic: no temporary file is left behind', () => {
  const f = tmpFile();
  save(f, { storeVersion: 1, widgets: [] });
  assert.ok(fs.existsSync(f));
  assert.ok(!fs.existsSync(`${f}.tmp`));
});

test('a burst of 100 changes produces one write, with the last data (debounce)', async () => {
  const f = tmpFile();
  const writes = [];
  const saver = createSaver(f, 50, (_file, data) => writes.push(data));
  for (let i = 0; i < 100; i++) saver.schedule({ i });
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0], { i: 99 });
});
