// Widget-window spike. SPIKE_MODE=auto runs scripted checks (SPIKE_PHASE=1 or 2);
// SPIKE_MODE=manual (default) opens an instrumented app for hands-on checks.
'use strict';
const { app, BrowserWindow, screen, ipcMain, Menu, Tray } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { ensureVisible } = require('./lib/placement');
const store = require('./lib/store');
const { windowList, osInfo } = require('./lib/winlist');

const MODE = process.env.SPIKE_MODE ?? 'manual';
const RESULTS = path.join(__dirname, 'results');
const webPreferences = { contextIsolation: true, sandbox: true, nodeIntegration: false, preload: path.join(__dirname, 'preload.js') };
const SIZE = { width: 220, height: 120, minWidth: 160, minHeight: 90, maxWidth: 480, maxHeight: 320 };
const KPIS = ['Revenue MTD', 'Orders today', 'Gross margin', 'Customer NPS'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function displaysForPlacement() {
  return screen.getAllDisplays().map((d) => ({ id: d.id, workArea: d.workArea }));
}

function createWidget({ id, kpi, bounds, alwaysOnTop = true }) {
  const win = new BrowserWindow({
    ...SIZE, ...bounds,
    frame: false, resizable: true, maximizable: false, minimizable: false, fullscreenable: false,
    skipTaskbar: true, show: false, hasShadow: true, alwaysOnTop: false, webPreferences,
  });
  win.setAlwaysOnTop(alwaysOnTop, 'floating');
  if (process.platform === 'darwin') win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
  win.excludedFromShownWindowsMenu = true;
  win.widget = { id, kpi };
  const ready = new Promise((r) => win.once('ready-to-show', r));
  win.loadFile(path.join(__dirname, 'widget.html'), { query: { id, kpi: String(kpi), title: KPIS[kpi % KPIS.length] } });
  return ready.then(() => { win.showInactive(); return win; });
}

const entryFor = (win, idx) => ({
  definition: { schemaVersion: 1, id: win.widget.id, kind: 'kpi', title: KPIS[win.widget.kpi % KPIS.length], source: { type: 'gnome.kpi', kpiId: `kpi-${win.widget.kpi}` }, refresh: { mode: 'interval', intervalSeconds: 300 }, createdAt: new Date().toISOString() },
  placement: { widgetId: win.widget.id, bounds: win.getBounds(), displayId: String(screen.getDisplayMatching(win.getBounds()).id), alwaysOnTop: win.isAlwaysOnTop() },
  _index: idx,
});

const near = (a, b, tol = 2) => ['x', 'y', 'width', 'height'].every((k) => Math.abs(a[k] - b[k]) <= tol);
const inside = (b, wa) => b.x >= wa.x && b.y >= wa.y && b.x + b.width <= wa.x + wa.width && b.y + b.height <= wa.y + wa.height;

// ---------------------------------------------------------------- automated checks
async function autoPhase1(out, storeFile) {
  const checks = [];
  const check = (id, req, name, pass, details) => checks.push({ id, req, name, pass: Boolean(pass), details });
  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  const external = displays.find((d) => d.id !== primary.id);
  const pa = primary.workArea;

  // Main window, as the app would have.
  const main = new BrowserWindow({ width: 900, height: 600, x: pa.x + 40, y: pa.y + 40, show: false, webPreferences });
  await main.loadFile(path.join(__dirname, 'dashboard.html'));
  main.show();
  if (process.platform === 'darwin') app.focus({ steal: true });

  // W1 keep on top: widget above a focused normal window that overlaps it.
  const a = await createWidget({ id: 'A', kpi: 0, bounds: { x: pa.x + 100, y: pa.y + 100, width: 220, height: 120 } });
  main.focus();
  await sleep(600);
  let list = windowList();
  const aTop = osInfo(a, list), mTop = osInfo(main, list);
  check('W1', 'F4-R7', 'Keep on top: widget stays above a focused, overlapping normal window', aTop && mTop && aTop.layer > mTop.layer && aTop.z < mTop.z, { widget: aTop, main: mTop });

  a.setAlwaysOnTop(false);
  main.focus();
  await sleep(600);
  list = windowList();
  const aOff = osInfo(a, list), mOff = osInfo(main, list);
  check('W2', 'F4-R7', 'Keep on top off: the focused normal window can cover the widget', aOff && mOff && aOff.layer === 0 && mOff.z < aOff.z, { widget: aOff, main: mOff });
  a.setAlwaysOnTop(true, 'floating');

  // W3 mixed scaling: same size in points on both displays, also after moving across.
  const widgets = [a];
  if (external) {
    const ea = external.workArea;
    const b = await createWidget({ id: 'B', kpi: 1, bounds: { x: ea.x + Math.round(ea.width / 2), y: ea.y + Math.round(ea.height / 2), width: 220, height: 120 } });
    const c = await createWidget({ id: 'C', kpi: 2, bounds: { x: ea.x + 8, y: ea.y + ea.height - 128, width: 220, height: 120 }, alwaysOnTop: false });
    widgets.push(b, c);
    await sleep(400);
    list = windowList();
    const bInfo = osInfo(b, list), aInfo = osInfo(a, list);
    check('W3', 'F4-R5', 'Mixed scaling: a widget is 220x120 points on both the 2x and the 1x display',
      bInfo && aInfo && near(bInfo.bounds, { ...bInfo.bounds, width: 220, height: 120 }) && near(aInfo.bounds, { ...aInfo.bounds, width: 220, height: 120 }),
      { primaryScale: primary.scaleFactor, externalScale: external.scaleFactor, onPrimary: aInfo?.bounds, onExternal: bInfo?.bounds });

    const before = b.getBounds();
    b.setPosition(pa.x + 400, pa.y + 300);
    await sleep(400);
    const movedToPrimary = osInfo(b);
    b.setPosition(before.x, before.y);
    await sleep(400);
    const movedBack = osInfo(b);
    check('W4', 'F4-R5', 'Mixed scaling: moving a widget between displays keeps it 220x120 points',
      movedToPrimary && movedBack && movedToPrimary.bounds.width === 220 && movedToPrimary.bounds.height === 120 && movedBack.bounds.width === 220 && movedBack.bounds.height === 120,
      { onPrimary: movedToPrimary?.bounds, backOnExternal: movedBack?.bounds });

    // A widget asked to straddle the two displays: does macOS let it?
    const req = { x: ea.x - 100, y: Math.max(pa.y, ea.y) + 200, width: 220, height: 120 };
    const d = await createWidget({ id: 'D', kpi: 3, bounds: req });
    widgets.push(d);
    await sleep(400);
    const dOs = osInfo(d);
    const straddles = (b) => b.x < ea.x && b.x + b.width > ea.x;
    check('W8', 'F4-R9', 'Observation: a widget created straddling the two displays stays where it was put', true,
      { requested: req, os: dOs?.bounds, stillStraddling: Boolean(dOs && straddles(dOs.bounds)) });
  } else {
    check('W3', 'F4-R5', 'Mixed scaling', null, 'NOT TESTED: only one display connected');
  }

  // W5 hide all / show all.
  widgets.forEach((w) => w.hide());
  await sleep(400);
  list = windowList();
  const hiddenOnScreen = widgets.filter((w) => osInfo(w, list)).length;
  const boundsBefore = widgets.map((w) => w.getBounds());
  widgets.forEach((w) => w.showInactive());
  await sleep(400);
  list = windowList();
  const back = widgets.map((w) => osInfo(w, list));
  check('W5', 'F4-R21', 'Hide all removes every widget from screen; Show all brings them back in place',
    hiddenOnScreen === 0 && back.every((b, i) => b && near(b.bounds, boundsBefore[i])), { hiddenOnScreen, restored: back.map((b) => b?.bounds) });

  // W6 the Dock icon survives setVisibleOnAllWorkspaces (it can hide it with visibleOnFullScreen).
  if (process.platform === 'darwin') check('W6', 'F1-R11', 'Dock icon stays visible with widgets on all Spaces', app.dock.isVisible(), { dockVisible: app.dock.isVisible() });

  // W7 what macOS itself does with a window created far off-screen, with no correction from us.
  const raw = new BrowserWindow({ width: 220, height: 120, x: 20000, y: 20000, frame: false, show: false, webPreferences });
  await raw.loadFile(path.join(__dirname, 'widget.html'), { query: { id: 'raw', kpi: '0', title: 'Off-screen' } });
  raw.showInactive();
  await sleep(400);
  const rawInfo = osInfo(raw);
  check('W7', 'F4-R10', 'Observation: a window created off-screen without correction', true,
    { requested: { x: 20000, y: 20000 }, electronBounds: raw.getBounds(), osBounds: rawInfo?.bounds ?? 'not on screen' });
  raw.destroy();

  // Save the store for phase 2, with entries that must be skipped or corrected.
  const entries = widgets.map(entryFor);
  const all = [...entries.map(({ _index, ...e }) => e)];
  const bad = JSON.parse(JSON.stringify(all[0])); bad.definition.id = 'E'; bad.placement.widgetId = 'E'; delete bad.definition.source;
  const newer = JSON.parse(JSON.stringify(all[0])); newer.definition.id = 'F'; newer.placement.widgetId = 'F'; newer.definition.schemaVersion = 2;
  const rightEdge = Math.max(...displays.map((x) => x.workArea.x + x.workArea.width));
  const gone = JSON.parse(JSON.stringify(all[0])); gone.definition.id = 'G'; gone.placement.widgetId = 'G';
  gone.placement.bounds = { x: rightEdge + 3000, y: 400, width: 220, height: 120 }; gone.placement.displayId = 'disconnected';
  const hanging = JSON.parse(JSON.stringify(all[0])); hanging.definition.id = 'H'; hanging.placement.widgetId = 'H';
  hanging.placement.bounds = { x: rightEdge - 44, y: 300, width: 220, height: 120 };
  store.save(storeFile, { storeVersion: 1, ownerSubject: 'spike-user', widgets: [...all, bad, newer, gone, hanging] });

  fs.writeFileSync(out, JSON.stringify({
    phase: 1, checks,
    displays: displays.map((x) => ({ id: x.id, primary: x.id === primary.id, internal: x.internal, bounds: x.bounds, workArea: x.workArea, scaleFactor: x.scaleFactor })),
    saved: all.map((e) => ({ id: e.definition.id, bounds: e.placement.bounds, alwaysOnTop: e.placement.alwaysOnTop })),
    environment: { electron: process.versions.electron, platform: process.platform, arch: process.arch },
  }, null, 2));
}

async function autoPhase2(out, storeFile, phase1File) {
  const checks = [];
  const check = (id, req, name, pass, details) => checks.push({ id, req, name, pass: Boolean(pass), details });
  const saved = JSON.parse(fs.readFileSync(phase1File, 'utf8')).saved;
  const loaded = store.load(storeFile);
  const displays = displaysForPlacement();
  const restored = [];
  for (const e of loaded.valid) {
    const placed = ensureVisible(e.placement.bounds, displays);
    const win = await createWidget({ id: e.definition.id, kpi: Number(e.definition.source.kpiId.split('-')[1]), bounds: placed.bounds, alwaysOnTop: e.placement.alwaysOnTop });
    restored.push({ e, placed, win });
  }
  await sleep(800);
  const list = windowList();

  check('R1', 'F4-R14', 'Invalid and newer-schema entries are skipped, valid ones load', loaded.skipped.length === 2 && loaded.valid.length === saved.length + 2,
    { skipped: loaded.skipped, valid: loaded.valid.map((e) => e.definition.id) });

  const same = restored.filter((r) => saved.some((s) => s.id === r.e.definition.id)).map((r) => {
    const s = saved.find((x) => x.id === r.e.definition.id);
    const os = osInfo(r.win, list);
    return { id: s.id, saved: s.bounds, electron: r.win.getBounds(), os: os?.bounds, alwaysOnTop: { saved: s.alwaysOnTop, now: r.win.isAlwaysOnTop(), layer: os?.layer } };
  });
  check('R2', 'F4-R9 / M2', 'Restart restores every widget at the same position and size (±2 px), on both displays and at a display edge',
    same.length === saved.length && same.every((x) => x.os && near(x.saved, x.electron) && near(x.saved, x.os)), same);
  check('R3', 'F4-R9', 'Restart restores each widget\'s keep-on-top state',
    same.every((x) => x.alwaysOnTop.saved === x.alwaysOnTop.now && (x.alwaysOnTop.saved ? x.alwaysOnTop.layer > 0 : x.alwaysOnTop.layer === 0)), same.map((x) => ({ id: x.id, ...x.alwaysOnTop })));

  const g = restored.find((r) => r.e.definition.id === 'G');
  const gOs = g && osInfo(g.win, list);
  check('R4', 'F4-R10', 'A widget saved on a now-disconnected display is restored fully on a connected display at its saved size',
    gOs && displays.some((d) => inside(gOs.bounds, d.workArea)) && gOs.bounds.width === 220 && gOs.bounds.height === 120, { saved: g?.e.placement.bounds, restored: gOs?.bounds });
  const h = restored.find((r) => r.e.definition.id === 'H');
  const hOs = h && osInfo(h.win, list);
  check('R5', 'F4-R10', 'A widget saved hanging mostly off-screen is restored fully on screen',
    hOs && displays.some((d) => inside(hOs.bounds, d.workArea)), { saved: h?.e.placement.bounds, restored: hOs?.bounds });

  fs.writeFileSync(out, JSON.stringify({ phase: 2, checks }, null, 2));
}

// ---------------------------------------------------------------- manual mode
const LOG = path.join(RESULTS, 'manual-log.jsonl');
const MANUAL_STORE = path.join(RESULTS, 'manual-store.json');
const widgetsById = new Map();
let mainWin = null;
let tray = null;
let saver = null;

function log(event, data = {}) {
  fs.appendFileSync(LOG, JSON.stringify({ t: new Date().toISOString(), event, ...data }) + '\n');
}

function persist() {
  const entries = [...widgetsById.values()].map((w, i) => { const { _index, ...e } = entryFor(w, i); return e; });
  saver.schedule({ storeVersion: 1, ownerSubject: 'spike-user', widgets: entries });
}

async function addWidget(opts) {
  const win = await createWidget(opts);
  widgetsById.set(opts.id, win);
  const onChange = (ev) => { log(ev, { id: opts.id, bounds: win.getBounds(), display: screen.getDisplayMatching(win.getBounds()).id }); persist(); };
  win.on('moved', () => {
    // F4-R5: a widget dropped across two displays moves fully onto the one holding most of it.
    const placed = ensureVisible(win.getBounds(), displaysForPlacement());
    if (placed.moved) { win.setBounds(placed.bounds); log('widget-snapped', { id: opts.id, to: placed.bounds, display: placed.displayId }); }
    onChange('widget-moved');
  });
  win.on('resized', () => onChange('widget-resized'));
  win.on('closed', () => { widgetsById.delete(opts.id); log('widget-closed', { id: opts.id }); persist(); });
  win.on('show', () => log('widget-show', { id: opts.id }));
  win.on('hide', () => log('widget-hide', { id: opts.id }));
  return win;
}

async function openMainWindow() {
  if (mainWin && !mainWin.isDestroyed()) { mainWin.show(); mainWin.focus(); return; }
  mainWin = new BrowserWindow({ width: 900, height: 560, show: false, title: 'RSA-max spike', webPreferences });
  await mainWin.loadFile(path.join(__dirname, 'dashboard.html'));
  mainWin.show();
}

function setupManualIpc() {
  ipcMain.handle('pin', async (event, { kpi, point, method }) => {
    const cursor = screen.getCursorScreenPoint();
    const k = Number(kpi);
    if (!Number.isInteger(k) || k < 0 || k >= KPIS.length) return { ok: false, reason: 'invalid kpi' };
    const existing = [...widgetsById.values()].find((w) => w.widget.kpi === k);
    log('pin-request', { kpi: k, method, reportedPoint: point, osCursor: cursor, error: point ? { dx: point.x - cursor.x, dy: point.y - cursor.y } : null });
    if (existing) { existing.showInactive(); existing.moveTop(); existing.webContents.send('highlight'); return { ok: true, created: false }; }
    if (widgetsById.size >= 8) return { ok: false, reason: 'limit' };
    const at = point ?? (() => { const wa = screen.getDisplayMatching(mainWin.getBounds()).workArea; return { x: wa.x + wa.width - 240 - widgetsById.size * 20, y: wa.y + 20 + widgetsById.size * 20 }; })();
    const placed = ensureVisible({ x: Math.round(at.x - 110), y: Math.round(at.y - 20), width: 220, height: 120 }, displaysForPlacement());
    await addWidget({ id: `w${Date.now()}`, kpi: k, bounds: placed.bounds });
    persist();
    return { ok: true, created: true };
  });
  ipcMain.on('log', (_e, { event, data }) => log(`renderer:${String(event).slice(0, 40)}`, { data }));
  ipcMain.on('open-main', (e) => { log('open-main', { from: BrowserWindow.fromWebContents(e.sender)?.widget?.id }); openMainWindow(); });
  ipcMain.on('widget-menu', (e) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    if (!win?.widget) return;
    Menu.buildFromTemplate([
      { label: 'Keep on top', type: 'checkbox', checked: win.isAlwaysOnTop(), click: (item) => { win.setAlwaysOnTop(item.checked, 'floating'); log('keep-on-top', { id: win.widget.id, on: item.checked }); persist(); } },
      { label: 'Refresh', click: () => { win.webContents.reload(); log('refresh', { id: win.widget.id }); } },
      { label: 'Open RSA-max', click: () => openMainWindow() },
      { type: 'separator' },
      { label: 'Close widget', click: () => win.close() },
    ]).popup({ window: win });
  });
}

async function startManual() {
  fs.mkdirSync(RESULTS, { recursive: true });
  saver = store.createSaver(MANUAL_STORE, 500);
  setupManualIpc();
  log('start', { displays: screen.getAllDisplays().map((d) => ({ id: d.id, bounds: d.bounds, workArea: d.workArea, scaleFactor: d.scaleFactor })) });
  for (const ev of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(ev, (_e, d) => log(ev, { id: d.id, bounds: d.bounds, scaleFactor: d.scaleFactor }));
  const loaded = store.load(MANUAL_STORE);
  if (loaded.skipped.length) log('store-skipped', { skipped: loaded.skipped });
  for (const e of loaded.valid) {
    const placed = ensureVisible(e.placement.bounds, displaysForPlacement());
    log('restore', { id: e.definition.id, saved: e.placement.bounds, placed: placed.bounds, moved: placed.moved });
    await addWidget({ id: e.definition.id, kpi: Number(e.definition.source.kpiId.split('-')[1]), bounds: placed.bounds, alwaysOnTop: e.placement.alwaysOnTop });
  }
  await openMainWindow();
  tray = new Tray(require('electron').nativeImage.createEmpty());
  tray.setTitle('RSA');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open RSA-max', click: () => openMainWindow() },
    { label: 'Hide all widgets', click: () => { widgetsById.forEach((w) => w.hide()); log('hide-all'); } },
    { label: 'Show all widgets', click: () => { widgetsById.forEach((w) => w.showInactive()); log('show-all'); } },
    { type: 'separator' },
    { label: 'Quit', click: () => { saver.flush(); app.quit(); } },
  ]));
}

app.on('window-all-closed', () => { /* the app keeps running in the tray (F1-R11) */ });
app.on('before-quit', () => saver?.flush());

// Probe: what macOS does with a window placed across the boundary between two displays.
async function probeStraddle(out) {
  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  const boundary = primary.bounds.x + primary.bounds.width;
  const y = primary.workArea.y + 300;
  const cases = [];
  for (const [label, x] of [['20 px across', boundary - 200], ['half across', boundary - 110], ['mostly across', boundary - 20]]) {
    const w = new BrowserWindow({ x, y, width: 220, height: 120, frame: false, show: false, alwaysOnTop: true, webPreferences });
    await w.loadFile(path.join(__dirname, 'widget.html'), { query: { id: 'p', kpi: '0', title: label } });
    const c = { label, requested: { x, y }, afterCreate: w.getBounds() };
    w.showInactive(); await sleep(500);
    c.afterShow = { electron: w.getBounds(), os: osInfo(w)?.bounds ?? null };
    w.setPosition(x, y); await sleep(500);
    c.afterSetPosition = { electron: w.getBounds(), os: osInfo(w)?.bounds ?? null };
    cases.push(c); w.destroy();
  }
  fs.writeFileSync(out, JSON.stringify({ boundary, displays: displays.map((d) => ({ id: d.id, bounds: d.bounds, scaleFactor: d.scaleFactor })), cases }, null, 2));
}

app.whenReady().then(async () => {
  if (MODE === 'probe-straddle') { await probeStraddle(path.join(RESULTS, 'straddle-probe.json')); app.exit(0); return; }
  if (MODE === 'auto') {
    const phase = process.env.SPIKE_PHASE;
    const storeFile = process.env.SPIKE_STORE;
    try {
      if (phase === '1') await autoPhase1(process.env.SPIKE_OUT, storeFile);
      else await autoPhase2(process.env.SPIKE_OUT, storeFile, process.env.SPIKE_PHASE1);
    } catch (e) {
      fs.writeFileSync(process.env.SPIKE_OUT, JSON.stringify({ error: String(e.stack ?? e) }));
    }
    app.exit(0);
  } else {
    await startManual();
  }
});
