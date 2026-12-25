// F0-T11: the window-truth helper agrees with Electron about the main window, as the OS sees it.
import { expect, test } from '@playwright/test';
import type { Rect } from '../tools/winlist/winlist';
import { launchApp } from './helpers/launch';
import { appOsWindows, settledWindowTruth } from './helpers/winlist';

function expectNear(actual: Rect, expected: Rect | undefined): void {
  if (!expected) throw new Error('Electron has no such window');
  for (const key of ['x', 'y', 'width', 'height'] as const) {
    expect(Math.abs(actual[key] - expected[key]), key).toBeLessThanOrEqual(1);
  }
}

test('the OS reports the main window where Electron put it, and its keep-on-top state', async () => {
  const launched = await launchApp();
  const { app } = launched;
  try {
    const id = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.id ?? -1);
    const electronBounds = () =>
      app.evaluate(({ BrowserWindow }, i) => BrowserWindow.fromId(i)?.getBounds(), id);

    let truth = await settledWindowTruth(app, id);
    expectNear(truth.bounds, await electronBounds());
    expect(truth.topmost).toBe(false);
    if (process.platform === 'darwin') expect(truth.layer).toBe(0);

    // Move and resize, then keep on top at the widget level ('floating').
    const target = { x: 140, y: 120, width: 900, height: 640 };
    await app.evaluate(
      ({ BrowserWindow }, [i, bounds]) => {
        const win = BrowserWindow.fromId(i);
        win?.setBounds(bounds);
        win?.setAlwaysOnTop(true, 'floating');
      },
      [id, target] as const,
    );
    truth = await settledWindowTruth(app, id);
    expectNear(truth.bounds, target);
    expect(truth.topmost).toBe(true);
    if (process.platform === 'darwin') expect(truth.layer).toBe(3);

    // Only this app's windows are listed for it.
    const mine = await appOsWindows(app);
    expect(mine.map((w) => w.z)).toContain(truth.z);
    expect(new Set(mine.map((w) => w.pid)).size).toBe(1);
  } finally {
    await launched.close();
  }
});
