// Checks on the built output (runs after `npm run build:test`; launches nothing).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

const preloadDir = join(__dirname, '..', 'out', 'preload');

test('each preload is a single file that loads only electron (sandbox requirement)', () => {
  const entries = readdirSync(preloadDir, { withFileTypes: true });
  expect(entries.filter((e) => e.isDirectory()).map((e) => e.name)).toEqual([]); // no shared chunks
  const files = entries
    .filter((e) => e.isFile())
    .map((e) => e.name)
    .sort();
  expect(files).toEqual(['main.js', 'widget.js']);
  for (const file of files) {
    const code = readFileSync(join(preloadDir, file), 'utf8');
    const required = [...code.matchAll(/require\(\s*["']([^"']+)["']\s*\)/g)].map((m) => m[1]);
    expect(new Set(required), file).toEqual(new Set(['electron']));
    expect(code, file).not.toMatch(/\bimport\s*\(/);
  }
});
