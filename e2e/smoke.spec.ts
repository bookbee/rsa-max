import { _electron as electron, expect, test } from '@playwright/test';

test('the app starts and shows the main window', async () => {
  const app = await electron.launch({ args: ['.'] });
  try {
    const window = await app.firstWindow();
    await expect(window).toHaveTitle('RSA-max');
    await expect(window.getByRole('heading', { level: 1 })).toHaveText('RSA-max');

    // The renderer has no Node.js access (contextIsolation, sandbox, no nodeIntegration).
    const nodeGlobals = await window.evaluate(() => ({
      require: typeof (globalThis as Record<string, unknown>)['require'],
      process: typeof (globalThis as Record<string, unknown>)['process'],
    }));
    expect(nodeGlobals).toEqual({ require: 'undefined', process: 'undefined' });
  } finally {
    await app.close();
  }
});
