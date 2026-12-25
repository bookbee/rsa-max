// F0-T10: a run with RSA_USER_DATA writes only to its temporary folder; launch switches are applied.
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { expect, test } from '@playwright/test';
import { launchApp } from './helpers/launch';

// These tests keep the app's folder after it quits, to inspect it; delete each one afterwards.
const folders: string[] = [];
test.afterEach(() => {
  for (const dir of folders.splice(0)) rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
});

/** The folders the app would use without RSA_USER_DATA, on this platform. */
function defaultFolders(): string[] {
  if (process.platform === 'darwin') {
    return [
      join(homedir(), 'Library', 'Application Support', 'rsa-max'),
      join(homedir(), 'Library', 'Logs', 'rsa-max'),
    ];
  }
  const appData = process.env['APPDATA'] ?? join(homedir(), 'AppData', 'Roaming');
  return [join(appData, 'rsa-max')];
}

/** Newest modification time of any file in a folder (0 if missing). */
function newestChange(dir: string): number {
  if (!existsSync(dir)) return 0;
  let newest = statSync(dir).mtimeMs;
  for (const entry of readdirSync(dir, { withFileTypes: true, recursive: true })) {
    try {
      newest = Math.max(newest, statSync(join(entry.parentPath, entry.name)).mtimeMs);
    } catch {
      // A file removed while scanning: ignore.
    }
  }
  return newest;
}

const inside = (dir: string, path: string) => {
  const rel = relative(dir, path);
  return rel !== '' && !rel.startsWith('..') && !rel.startsWith(sep);
};

test('a run with RSA_USER_DATA writes only to its temporary folder', async () => {
  const before = defaultFolders().map(newestChange);
  const launched = await launchApp({ keepFolder: true });
  folders.push(launched.userData);
  let paths: Record<string, string>;
  try {
    // Exercise writing: a window log line goes to the log file.
    await launched.page.evaluate(() =>
      window.rsa.log.write({ level: 'info', message: 'e2e user-data check' }),
    );
    paths = await launched.app.evaluate(({ app }) => ({
      userData: app.getPath('userData'),
      sessionData: app.getPath('sessionData'),
      logs: app.getPath('logs'),
      crashDumps: app.getPath('crashDumps'),
    }));
  } finally {
    await launched.app.close();
  }

  expect(paths.userData).toBe(launched.userData);
  for (const [name, path] of Object.entries(paths)) {
    expect(
      path === launched.userData || inside(launched.userData, path),
      `${name} is inside the test folder`,
    ).toBe(true);
  }
  // The app really used the folder: Chromium's profile files and our log are there.
  expect(readdirSync(launched.userData).length).toBeGreaterThan(1);
  expect(readFileSync(join(launched.userData, 'logs', 'main.log'), 'utf8')).toContain('e2e user-data check');
  // …and the normal folders were not touched.
  expect(defaultFolders().map(newestChange)).toEqual(before);
});

test('the clock shift and scenario are applied and logged', async () => {
  const launched = await launchApp({
    env: { RSA_TEST_CLOCK: '+7d', RSA_MOCK_SCENARIO: 'fail:chart' },
    keepFolder: true,
  });
  folders.push(launched.userData);
  await launched.app.close();
  const log = readFileSync(join(launched.userData, 'logs', 'main.log'), 'utf8');
  const start = log.split('\n').find((l) => l.includes(' Starting ')) ?? '';
  const fields = JSON.parse(start.slice(start.indexOf('{'))) as Record<string, unknown>;
  const shiftDays = (Date.parse(String(fields['appTime'])) - Date.now()) / 86_400_000;
  expect(shiftDays).toBeGreaterThan(6.99);
  expect(shiftDays).toBeLessThan(7.01);
  expect(fields).toMatchObject({
    mockScenario: 'fail:chart',
    clockOffsetMs: 7 * 86_400_000,
    userDataOverride: true,
  });
  expect(start).not.toContain(launched.userData); // the path itself is never logged
});

test('bad launch settings are reported, not fatal', async () => {
  const launched = await launchApp({
    env: { RSA_TEST_CLOCK: 'soon', RSA_MOCK_SCENARIO: 'chaos' },
    keepFolder: true,
  });
  folders.push(launched.userData);
  await expect(launched.page.getByRole('heading', { level: 1 })).toHaveText('RSA-max');
  await launched.app.close();
  const log = readFileSync(join(launched.userData, 'logs', 'main.log'), 'utf8');
  expect(log.match(/WARN Launch setting ignored/g)).toHaveLength(2);
});
