// Runs each memory scenario REPEATS times and writes results/results.json and results/summary.md.
// Usage: npm run measure        (REPEATS=3, SETTLE_MS=60000 by default)
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const electronBin = require('electron');
const REPEATS = Number(process.env.REPEATS ?? 3);
const SETTLE_MS = Number(process.env.SETTLE_MS ?? 60000);
const LIMIT_MB = 600;

const scenarios = [
  { id: 'S0', name: 'Main window only (baseline)', widgets: 0, bundle: 'react', closeMain: false },
  { id: 'S1', name: 'Main window + 5 React widgets (the M4 case)', widgets: 5, bundle: 'react', closeMain: false },
  { id: 'S2', name: 'Main window + 8 React widgets (F4-R13 limit)', widgets: 8, bundle: 'react', closeMain: false },
  { id: 'S3', name: 'Main window closed + 5 React widgets', widgets: 5, bundle: 'react', closeMain: true },
  { id: 'S4', name: 'Main window + 5 plain-JS widgets (lighter bundle)', widgets: 5, bundle: 'plain', closeMain: false },
];

fs.mkdirSync('results/raw', { recursive: true });

// ONLY=S1,S3 re-runs just those scenarios and merges them into the existing results.
const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const previous = only && fs.existsSync('results/results.json') ? JSON.parse(fs.readFileSync('results/results.json', 'utf8')) : [];

function runOnce(s, rep) {
  const out = path.resolve(`results/raw/${s.id}-run${rep}.json`);
  fs.rmSync(out, { force: true });
  return new Promise((resolve, reject) => {
    const child = spawn(electronBin, ['.'], {
      stdio: ['ignore', 'inherit', 'inherit'],
      env: { ...process.env, SPIKE_WIDGETS: String(s.widgets), SPIKE_BUNDLE: s.bundle,
        SPIKE_CLOSE_MAIN: s.closeMain ? '1' : '0', SPIKE_SETTLE_MS: String(SETTLE_MS), SPIKE_OUT: out },
    });
    const timer = setTimeout(() => { child.kill(); reject(new Error(`${s.id} run ${rep} timed out`)); }, SETTLE_MS + 60000);
    child.on('exit', () => {
      clearTimeout(timer);
      if (!fs.existsSync(out)) return reject(new Error(`${s.id} run ${rep}: no result`));
      const r = JSON.parse(fs.readFileSync(out, 'utf8'));
      // A window lost during the run (crash or a stray click) makes the run invalid.
      const expected = s.widgets + (s.closeMain ? 0 : 1);
      if (r.windows !== expected) return reject(new Error(`${s.id} run ${rep}: ${r.windows} windows, expected ${expected}`));
      resolve(r);
    });
  });
}

const median = (xs) => { const a = [...xs].sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const r0 = (x) => (x == null ? 'n/a' : Math.round(x));

const all = [];
for (const s of scenarios) {
  if (only && !only.has(s.id)) { const prev = previous.find((p) => p.id === s.id); if (prev) all.push(prev); continue; }
  const runs = [];
  for (let rep = 1; rep <= REPEATS; rep++) {
    process.stdout.write(`${s.id} run ${rep}/${REPEATS} ... `);
    let r;
    try { r = await runOnce(s, rep); }
    catch (e) {
      s.retries = (s.retries ?? 0) + 1;
      if (s.retries > 3) throw new Error(`${s.id}: too many invalid runs; last: ${e.message}`);
      console.log(`INVALID (${e.message}), retrying`); rep -= 1; await new Promise((res) => setTimeout(res, 3000)); continue;
    }
    console.log(`${r0(r.totals.workingSetMb)} MB working set, ${r0(r.totals.footprintMb)} MB footprint, ${r.processes} processes`);
    runs.push(r);
    await new Promise((res) => setTimeout(res, 3000)); // let the OS reclaim memory between runs
  }
  const types = [...new Set(runs.flatMap((r) => Object.keys(r.byType)))];
  all.push({
    ...s,
    processes: median(runs.map((r) => r.processes)),
    workingSetMb: { median: median(runs.map((r) => r.totals.workingSetMb)), min: Math.min(...runs.map((r) => r.totals.workingSetMb)), max: Math.max(...runs.map((r) => r.totals.workingSetMb)) },
    footprintMb: runs.every((r) => r.totals.footprintMb != null) ? { median: median(runs.map((r) => r.totals.footprintMb)), min: Math.min(...runs.map((r) => r.totals.footprintMb)), max: Math.max(...runs.map((r) => r.totals.footprintMb)) } : null,
    psRssMb: runs.every((r) => r.totals.psRssMb != null) ? median(runs.map((r) => r.totals.psRssMb)) : null,
    byTypeMb: Object.fromEntries(types.map((t) => [t, {
      count: median(runs.map((r) => r.byType[t]?.count ?? 0)),
      medianMb: median(runs.map((r) => (r.byType[t]?.workingSetKb ?? 0) / 1024)),
    }])),
    environment: runs[0].environment,
    measuredAt: new Date().toISOString(),
  });
}

const env = all[0].environment;
const lines = [
  '# M4 memory spike: results',
  '',
  `Measured ${all.map((s) => s.measuredAt).filter(Boolean).sort()[0] ?? new Date().toISOString()} on ${env.cpu}, ${env.totalMemGb} GB, ${env.platform} ${env.osRelease} (${env.arch}), Electron ${env.electron} (Chrome ${env.chrome}).`,
  `Each scenario ran ${REPEATS} times; memory was read ${SETTLE_MS / 1000} s after the last window opened. Figures are medians in MB. Working set is the agreed M4 measure; footprint is what macOS Activity Monitor reports as Memory.`,
  '',
  '| Scenario | Processes | Working set (median) | Range | Footprint (median) | Range | Working set under 600 MB? | Footprint under 600 MB? |',
  '|---|---|---|---|---|---|---|---|',
  ...all.map((s) => `| ${s.id} ${s.name} | ${s.processes} | ${r0(s.workingSetMb.median)} | ${r0(s.workingSetMb.min)}–${r0(s.workingSetMb.max)} | ${r0(s.footprintMb?.median)} | ${s.footprintMb ? `${r0(s.footprintMb.min)}–${r0(s.footprintMb.max)}` : 'n/a'} | ${s.workingSetMb.median < LIMIT_MB ? 'Yes' : 'No'} | ${s.footprintMb ? (s.footprintMb.median < LIMIT_MB ? 'Yes' : 'No') : 'n/a'} |`),
  '',
  '## By process type (median MB)',
  '',
  '| Scenario | ' + ['Browser', 'GPU', 'Tab', 'Utility'].join(' | ') + ' |',
  '|---|---|---|---|---|',
  ...all.map((s) => `| ${s.id} | ` + ['Browser', 'GPU', 'Tab', 'Utility'].map((t) => s.byTypeMb[t] ? `${r0(s.byTypeMb[t].medianMb)} (${s.byTypeMb[t].count})` : '–').join(' | ') + ' |'),
  '',
];
fs.writeFileSync('results/results.json', JSON.stringify(all, null, 2));
fs.writeFileSync('results/summary.md', lines.join('\n'));
console.log('\n' + lines.join('\n'));
