import { expect, test } from '@playwright/test';
import { launchApp } from './helpers/launch';

test('the app starts and shows the main window', async () => {
  const launched = await launchApp();
  try {
    const window = launched.page;
    await expect(window).toHaveTitle('RSA-max');
    await expect(window.getByRole('heading', { level: 1 })).toHaveText('RSA-max');

    // The renderer has no Node.js access (contextIsolation, sandbox, no nodeIntegration).
    const nodeGlobals = await window.evaluate(() => ({
      require: typeof (globalThis as Record<string, unknown>)['require'],
      process: typeof (globalThis as Record<string, unknown>)['process'],
    }));
    expect(nodeGlobals).toEqual({ require: 'undefined', process: 'undefined' });
  } finally {
    await launched.close();
  }
});
