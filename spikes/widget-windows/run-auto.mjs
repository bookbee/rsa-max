// Runs the automated widget-window checks: phase 1 creates and saves widgets, phase 2 is a
// fresh launch that restores them. Writes results/auto.json and results/auto.md.
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname);
const electronBin = createRequire(path.join(here, '../m4-memory/package.json'))('electron');
const results = path.join(here, 'results');
const bin = path.join(here, 'tools/.bin/winlist');
fs.mkdirSync(path.dirname(bin), { recursive: true });
fs.mkdirSync(results, { recursive: true });
if (!fs.existsSync(bin)) execFileSync('swiftc', ['-O', '-o', bin, path.join(here, 'tools/winlist.swift')], { stdio: 'inherit' });

const storeFile = path.join(results, 'auto-store.json');
const p1 = path.join(results, 'auto-phase1.json');
const p2 = path.join(results, 'auto-phase2.json');
for (const f of [storeFile, p1, p2]) fs.rmSync(f, { force: true });

const run = (phase, out) => {
  const r = spawnSync(electronBin, ['.'], { cwd: here, stdio: 'inherit', timeout: 120000,
    env: { ...process.env, SPIKE_MODE: 'auto', SPIKE_PHASE: phase, SPIKE_STORE: storeFile, SPIKE_OUT: out, SPIKE_PHASE1: p1 } });
  if (!fs.existsSync(out)) throw new Error(`phase ${phase} wrote no result (exit ${r.status})`);
  const j = JSON.parse(fs.readFileSync(out, 'utf8'));
  if (j.error) throw new Error(`phase ${phase} failed:\n${j.error}`);
  return j;
};

const one = run('1', p1);
const two = run('2', p2);
const checks = [...one.checks, ...two.checks];
const rel = (o) => JSON.parse(JSON.stringify(o).replaceAll(here, '.'));
fs.writeFileSync(path.join(results, 'auto.json'), JSON.stringify(rel({ ...one, phase: undefined, checks, measuredAt: new Date().toISOString() }), null, 2));

const verdict = (c) => c.name.startsWith('Observation') ? 'Observed (see details)' : (c.pass === null || typeof c.details === 'string' && c.details.startsWith('NOT TESTED') ? 'Not tested' : c.pass ? 'Pass' : '**Fail**');
const md = [
  '# Widget-window spike: automated results',
  '',
  `Run ${new Date().toISOString()} with Electron ${one.environment.electron} on ${one.environment.platform} ${one.environment.arch}. Window positions and stacking were read from macOS's window server (CGWindowList), not only from Electron.`,
  '',
  '## Displays',
  '',
  '| Display | Primary | Internal | Bounds (points) | Work area | Scale |',
  '|---|---|---|---|---|---|',
  ...one.displays.map((d) => `| ${d.id} | ${d.primary ? 'Yes' : 'No'} | ${d.internal ? 'Yes' : 'No'} | ${d.bounds.width}×${d.bounds.height} at ${d.bounds.x},${d.bounds.y} | ${d.workArea.width}×${d.workArea.height} at ${d.workArea.x},${d.workArea.y} | ${d.scaleFactor}× |`),
  '',
  '## Checks',
  '',
  '| ID | Requirement | Check | Result |',
  '|---|---|---|---|',
  ...checks.map((c) => `| ${c.id} | ${c.req} | ${c.name} | ${verdict(c)} |`),
  '',
  'Details for each check are in `auto.json`.',
  '',
];
fs.writeFileSync(path.join(results, 'auto.md'), md.join('\n'));
console.log(md.join('\n'));
for (const c of checks) if (['W7', 'W8'].includes(c.id) || !c.pass) console.log(c.id, JSON.stringify(c.details));
