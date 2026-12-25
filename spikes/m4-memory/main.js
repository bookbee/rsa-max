// Spike for measure M4: total app memory with N widget windows open.
// Configured by environment variables so run.mjs can drive scenarios:
//   SPIKE_WIDGETS     number of widget windows (default 5)
//   SPIKE_BUNDLE      'react' or 'plain' widget renderer (default react)
//   SPIKE_CLOSE_MAIN  '1' to close the main window after widgets open
//   SPIKE_SETTLE_MS   wait after the last widget opens before measuring (default 60000, per M4)
//   SPIKE_OUT         path of the JSON result file; when unset, results print and the app stays open
const { app, BrowserWindow, screen } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const cfg = {
  widgets: Number(process.env.SPIKE_WIDGETS ?? 5),
  bundle: process.env.SPIKE_BUNDLE === 'plain' ? 'plain' : 'react',
  closeMain: process.env.SPIKE_CLOSE_MAIN === '1',
  settleMs: Number(process.env.SPIKE_SETTLE_MS ?? 60000),
  out: process.env.SPIKE_OUT,
};

// Same security settings the real app requires for every window.
const webPreferences = {
  contextIsolation: true,
  sandbox: true,
  nodeIntegration: false,
  preload: path.join(__dirname, 'preload.js'),
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function shown(win) {
  return new Promise((resolve) => win.once('ready-to-show', resolve));
}

async function openMain() {
  const win = new BrowserWindow({ width: 1200, height: 800, show: false, webPreferences });
  const ready = shown(win);
  await win.loadFile(path.join(__dirname, 'dashboard.html'));
  await ready;
  win.show();
  return win;
}

async function openWidget(i) {
  const { workArea } = screen.getPrimaryDisplay();
  const w = 220, h = 120, gap = 10;
  const perCol = Math.max(1, Math.floor((workArea.height - gap) / (h + gap)));
  const col = Math.floor(i / perCol), row = i % perCol;
  const win = new BrowserWindow({
    width: w, height: h,
    x: workArea.x + workArea.width - (w + gap) * (col + 1),
    y: workArea.y + gap + row * (h + gap),
    frame: false, resizable: true, alwaysOnTop: true, skipTaskbar: true,
    show: false, webPreferences,
  });
  if (process.platform === 'darwin') win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
  const ready = shown(win);
  const file = cfg.bundle === 'react' ? 'widget.html' : 'widget-plain.html';
  await win.loadFile(path.join(__dirname, file), { query: { kpi: String(i) } });
  await ready;
  win.showInactive();
  return win;
}

// Cross-checks outside Electron's own metrics (macOS only).
function psRssKb(pids) {
  try {
    const out = execFileSync('ps', ['-o', 'rss=', '-p', pids.join(',')], { encoding: 'utf8' });
    return out.trim().split(/\s+/).map(Number).reduce((a, b) => a + b, 0);
  } catch { return null; }
}

function footprintBytes(pids) {
  if (process.platform !== 'darwin') return null;
  const file = path.join(os.tmpdir(), `rsa-spike-footprint-${process.pid}.json`);
  try {
    execFileSync('footprint', ['-j', file, ...pids.flatMap((p) => ['-p', String(p)])], { stdio: 'ignore' });
    const json = JSON.parse(fs.readFileSync(file, 'utf8'));
    // 'total footprint' is the phys_footprint sum Activity Monitor reports as "Memory".
    return {
      totalMb: json['total footprint'] / 2 ** 20,
      perProcess: json.processes.map((x) => ({ pid: x.pid, name: x.name, mb: x.footprint / 2 ** 20 })),
    };
  } catch (e) { return { error: String(e.message ?? e) }; }
  finally { fs.rmSync(file, { force: true }); }
}

async function measure() {
  const metrics = app.getAppMetrics();
  const pids = metrics.map((m) => m.pid);
  const byType = {};
  let workingSetKb = 0, peakKb = 0, privateKb = 0, hasPrivate = false;
  for (const m of metrics) {
    workingSetKb += m.memory.workingSetSize;
    peakKb += m.memory.peakWorkingSetSize;
    if (typeof m.memory.privateBytes === 'number') { privateKb += m.memory.privateBytes; hasPrivate = true; }
    const t = byType[m.type] ?? { count: 0, workingSetKb: 0 };
    t.count += 1; t.workingSetKb += m.memory.workingSetSize;
    byType[m.type] = t;
  }
  return {
    config: { ...cfg, out: cfg.out ? path.relative(__dirname, cfg.out) : undefined }, // no absolute paths in results
    environment: {
      platform: process.platform, arch: process.arch, osRelease: os.release(),
      cpu: os.cpus()[0]?.model, totalMemGb: Math.round(os.totalmem() / 2 ** 30),
      electron: process.versions.electron, chrome: process.versions.chrome,
    },
    windows: BrowserWindow.getAllWindows().length,
    processes: metrics.length,
    totals: {
      workingSetMb: workingSetKb / 1024,
      peakWorkingSetMb: peakKb / 1024,
      privateMb: hasPrivate ? privateKb / 1024 : null,
      psRssMb: (() => { const kb = psRssKb(pids); return kb == null ? null : kb / 1024; })(),
      footprintMb: null,
    },
    byType,
    perProcess: metrics.map((m) => ({ pid: m.pid, type: m.type, serviceName: m.serviceName, workingSetKb: m.memory.workingSetSize })),
    footprint: footprintBytes(pids),
    measuredAt: new Date().toISOString(),
  };
}

app.on('window-all-closed', () => { /* widgets-only scenario keeps running; quit is explicit */ });

app.whenReady().then(async () => {
  const main = await openMain();
  for (let i = 0; i < cfg.widgets; i++) await openWidget(i);
  if (cfg.closeMain) main.close();
  await sleep(cfg.settleMs);
  const result = await measure();
  result.totals.footprintMb = result.footprint?.totalMb ?? null;
  if (cfg.out) {
    fs.writeFileSync(cfg.out, JSON.stringify(result, null, 2));
    app.exit(0);
  } else {
    console.log(JSON.stringify(result.totals, null, 2), result.byType);
  }
});
