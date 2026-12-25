// Ask the operating system where one of the app's windows is (foundation plan §8, F1 and F4 tests).
import type { ElectronApplication } from '@playwright/test';
import { listOsWindows } from '../../tools/winlist/winlist';
import type { OsWindow, Rect } from '../../tools/winlist/winlist';

export interface WindowTruth extends Omit<OsWindow, 'bounds'> {
  /** Bounds in Electron's coordinates (DIP), comparable with BrowserWindow.getBounds(). */
  readonly bounds: Rect;
  /** Bounds as the OS reports them (points on macOS, physical pixels on Windows). */
  readonly rawBounds: Rect;
}

/** The OS id of a BrowserWindow: CGWindowID on macOS, HWND on Windows. */
export function nativeWindowId(app: ElectronApplication, browserWindowId: number): Promise<string | null> {
  return app.evaluate(({ BrowserWindow }, id) => {
    const win = BrowserWindow.fromId(id);
    if (!win) return null;
    if (process.platform === 'darwin') return /^window:(\d+):/.exec(win.getMediaSourceId())?.[1] ?? null;
    const handle = win.getNativeWindowHandle();
    return (handle.length >= 8 ? handle.readBigUInt64LE(0) : BigInt(handle.readUInt32LE(0))).toString();
  }, browserWindowId);
}

/** Where the OS says the window is, or null when it is not on screen. */
export async function windowTruth(
  app: ElectronApplication,
  browserWindowId: number,
): Promise<WindowTruth | null> {
  const id = await nativeWindowId(app, browserWindowId);
  if (id === null) return null;
  const found = listOsWindows().find((w) => w.id === id);
  if (!found) return null;
  // macOS points already match Electron's coordinates. On Windows, let Electron convert physical
  // pixels to DIP, which handles displays with different scaling correctly.
  const bounds =
    process.platform === 'win32'
      ? await app.evaluate(({ screen }, r) => screen.screenToDipRect(null, r), found.bounds)
      : found.bounds;
  return { ...found, bounds, rawBounds: found.bounds };
}

/** This app's windows on screen, front to back, as the OS sees them. */
export async function appOsWindows(app: ElectronApplication): Promise<OsWindow[]> {
  const pid = await app.evaluate(() => process.pid);
  return listOsWindows().filter((w) => w.pid === pid);
}

const sameRect = (a: Rect, b: Rect) =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

/**
 * Like windowTruth, but waits until two readings 100 ms apart agree. macOS animates windows as they
 * open, and the window server reports the in-between sizes for about a quarter of a second.
 */
export async function settledWindowTruth(
  app: ElectronApplication,
  browserWindowId: number,
  timeoutMs = 3000,
): Promise<WindowTruth> {
  const deadline = Date.now() + timeoutMs;
  let previous = await windowTruth(app, browserWindowId);
  for (;;) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    const current = await windowTruth(app, browserWindowId);
    if (
      previous &&
      current &&
      sameRect(previous.bounds, current.bounds) &&
      previous.topmost === current.topmost
    ) {
      return current;
    }
    if (Date.now() > deadline) throw new Error('The window did not settle on screen in time');
    previous = current;
  }
}
