// F1-AC11 for the main window (splash and widget windows are added in F1-T10 and F4-T03).
import { expect, test } from '@playwright/test';
import type { ElectronApplication, Page } from '@playwright/test';
import { launchApp } from './helpers/launch';
import type { LaunchedApp } from './helpers/launch';

let launched: LaunchedApp;
let app: ElectronApplication;
let page: Page;

test.beforeEach(async () => {
  launched = await launchApp();
  ({ app, page } = launched);
  // Record shell.openExternal calls instead of opening a real browser.
  await app.evaluate(({ shell }) => {
    const opened: string[] = [];
    (globalThis as Record<string, unknown>)['__opened'] = opened;
    shell.openExternal = (url: string) => {
      opened.push(url);
      return Promise.resolve();
    };
  });
});

test.afterEach(async () => {
  await launched.close();
});

const opened = (): Promise<string[]> =>
  app.evaluate(() => (globalThis as Record<string, unknown>)['__opened'] as string[]);

test('the window has the required security settings', async () => {
  // getLastWebPreferences is an undocumented Electron internal (missing from its types) that returns the
  // settings Electron actually applied. Electron's own tests use it; checked present in Electron 45.
  const prefs = await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().map((w) =>
      (
        w.webContents as unknown as { getLastWebPreferences: () => Record<string, unknown> }
      ).getLastWebPreferences(),
    ),
  );
  expect(prefs).toHaveLength(1);
  expect(prefs[0]).toMatchObject({
    contextIsolation: true,
    sandbox: true,
    nodeIntegration: false,
    nodeIntegrationInWorker: false,
    nodeIntegrationInSubFrames: false,
    webSecurity: true,
    allowRunningInsecureContent: false,
    webviewTag: false,
  });
});

test('Node.js and Electron internals are not reachable', async () => {
  const globals = await page.evaluate(() => {
    const g = globalThis as Record<string, unknown>;
    return ['require', 'process', 'module', 'Buffer', 'global', 'electron', 'ipcRenderer'].filter(
      (name) => typeof g[name] !== 'undefined',
    );
  });
  expect(globals).toEqual([]);
});

test('navigating to an external URL is blocked and opened in the system browser instead', async () => {
  const before = page.url();
  await page.evaluate(() => {
    location.href = 'https://example.com/navigated';
  });
  await expect.poll(opened).toEqual(['https://example.com/navigated']);
  expect(page.url()).toBe(before);
});

test('window.open is denied; an allowed https link goes to the system browser', async () => {
  const result = await page.evaluate(() => window.open('https://example.com/popup'));
  expect(result).toBeNull();
  await expect.poll(opened).toEqual(['https://example.com/popup']);
  expect(app.windows()).toHaveLength(1);
});

test('links that are not allowed are not opened at all', async () => {
  await page.evaluate(() => {
    window.open('http://example.com/plain-http');
    window.open('https://not-allowed.test/');
    window.open('file:///etc/hosts');
  });
  // Give the main process time to handle the three requests, then confirm nothing was opened.
  await page.waitForTimeout(500);
  expect(await opened()).toEqual([]);
  expect(app.windows()).toHaveLength(1);
});

test('the Content Security Policy blocks inline and remote scripts', async () => {
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  expect(csp).toContain("script-src 'self'");
  const violations = await page.evaluate(async () => {
    const seen: string[] = [];
    document.addEventListener('securitypolicyviolation', (e) => seen.push(e.violatedDirective));
    const inline = document.createElement('script');
    inline.textContent = 'window.__inlineRan = true';
    document.head.append(inline);
    const remote = document.createElement('script');
    remote.src = 'https://example.com/remote.js';
    document.head.append(remote);
    await new Promise((r) => setTimeout(r, 300));
    return { seen, inlineRan: (window as unknown as Record<string, unknown>)['__inlineRan'] === true };
  });
  expect(violations.inlineRan).toBe(false);
  expect(violations.seen.length).toBeGreaterThanOrEqual(2);
});

test('permission requests are denied', async () => {
  const state = await page.evaluate(async () => {
    try {
      await navigator.mediaDevices.getUserMedia({ video: true });
      return 'granted';
    } catch (error) {
      return (error as Error).name;
    }
  });
  expect(state).not.toBe('granted');
  const notification = await page.evaluate(() => Notification.requestPermission());
  expect(notification).toBe('denied');
});
