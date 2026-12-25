import { _electron as electron, expect, test } from '@playwright/test';

test('the main window reaches the backend only through the typed API', async () => {
  const app = await electron.launch({ args: ['.'] });
  try {
    const page = await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');

    const info = await page.evaluate(() => window.rsa.app.info());
    expect(info).toEqual({
      ok: true,
      value: { name: 'RSA-max', version: '0.1.0', platform: process.platform },
    });

    // Only named functions are exposed: no ipcRenderer, no generic invoke or send.
    const shape = await page.evaluate(() => ({
      top: Object.keys(window.rsa),
      app: Object.keys(window.rsa.app),
      frozen: Object.isFrozen(window.rsa) && Object.isFrozen(window.rsa.app),
    }));
    expect(shape).toEqual({ top: ['app'], app: ['info'], frozen: true });

    // Extra arguments from the page are rejected by the router.
    const extra = await page.evaluate(() =>
      (window.rsa.app.info as unknown as (arg: unknown) => Promise<unknown>)({ sneaky: true }),
    );
    expect(extra).toMatchObject({ ok: false, error: { code: 'invalidRequest' } });
  } finally {
    await app.close();
  }
});
