// Opens the instrumented app for hands-on checks. Events go to results/manual-log.jsonl.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname);
const electronBin = createRequire(path.join(here, '../m4-memory/package.json'))('electron');
spawn(electronBin, ['.'], { cwd: here, stdio: 'inherit', env: { ...process.env, SPIKE_MODE: 'manual' } });
