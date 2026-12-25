import { expect, test } from '@playwright/test';
import { launchApp } from './helpers/launch';

test('the main window reaches the backend only through the typed API', async () => {
  const launched = await launchApp();
  try {
    const { page } = launched;

    const info = await page.evaluate(() => window.rsa.app.info());
    expect(info).toEqual({
      ok: true,
      value: { name: 'RSA-max', version: '0.1.0', platform: process.platform },
    });

    // Only named functions are exposed: no ipcRenderer, no generic invoke or send.
    const shape = await page.evaluate(() => ({
      top: Object.keys(window.rsa),
      app: Object.keys(window.rsa.app),
      log: Object.keys(window.rsa.log),
      frozen:
        Object.isFrozen(window.rsa) && Object.isFrozen(window.rsa.app) && Object.isFrozen(window.rsa.log),
    }));
    expect(shape).toEqual({ top: ['app', 'log'], app: ['info'], log: ['write'], frozen: true });

    // Extra arguments from the page are rejected by the router.
    const extra = await page.evaluate(() =>
      (window.rsa.app.info as unknown as (arg: unknown) => Promise<unknown>)({ sneaky: true }),
    );
    expect(extra).toMatchObject({ ok: false, error: { code: 'invalidRequest' } });
  } finally {
    await launched.close();
  }
});
