// Widget store for the spike: validation, atomic save and debounced saving (F4-R9, F4-R14).
'use strict';
const fs = require('node:fs');

const isNum = (n) => typeof n === 'number' && Number.isFinite(n);

function validateEntry(e) {
  const d = e?.definition;
  const p = e?.placement;
  if (!d || typeof d !== 'object') return 'missing definition';
  if (d.schemaVersion !== 1) return `unsupported schemaVersion ${JSON.stringify(d.schemaVersion)}`;
  if (typeof d.id !== 'string' || !d.id) return 'missing id';
  if (d.kind !== 'kpi') return `unsupported kind ${JSON.stringify(d.kind)}`;
  if (d.source?.type !== 'gnome.kpi' || typeof d.source?.kpiId !== 'string') return 'invalid source';
  if (!p || p.widgetId !== d.id) return 'placement does not match definition';
  const b = p.bounds;
  if (!b || ![b.x, b.y, b.width, b.height].every(isNum) || b.width <= 0 || b.height <= 0) return 'invalid bounds';
  if (typeof p.alwaysOnTop !== 'boolean') return 'invalid alwaysOnTop';
  return null;
}

function load(file) {
  let raw;
  try { raw = fs.readFileSync(file, 'utf8'); } catch { return { valid: [], skipped: [], missing: true }; }
  let json;
  try { json = JSON.parse(raw); } catch { return { valid: [], skipped: [{ index: -1, reason: 'unreadable store file' }] }; }
  if (json?.storeVersion !== 1 || !Array.isArray(json.widgets)) return { valid: [], skipped: [{ index: -1, reason: 'unsupported store format' }] };
  const valid = [];
  const skipped = [];
  json.widgets.forEach((e, index) => {
    const reason = validateEntry(e);
    if (reason) skipped.push({ index, id: e?.definition?.id, reason }); else valid.push(e);
  });
  return { valid, skipped, ownerSubject: json.ownerSubject };
}

/** Writes to a temporary file, then renames it, so a crash mid-write never leaves a half-written store. */
function save(file, data) {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

/** Coalesces bursts of changes (dragging, resizing) into one write after `delayMs` of quiet. */
function createSaver(file, delayMs = 500, write = save) {
  let timer = null;
  let pending = null;
  let writes = 0;
  const flush = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    if (pending) { write(file, pending); writes += 1; pending = null; }
  };
  return {
    schedule(data) { pending = data; if (timer) clearTimeout(timer); timer = setTimeout(flush, delayMs); },
    flush,
    get writes() { return writes; },
  };
}

module.exports = { load, save, createSaver, validateEntry };
