// Window truth for tests (foundation plan §8): where the operating system says windows are, and in
// what order, independent of what Electron reports. macOS uses winlist.swift (compiled on first use,
// needs the Xcode command line tools); Windows uses winlist.ps1 (PowerShell, no build step).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** One on-screen window. `z` is 0 for the front-most window. */
export interface OsWindow {
  readonly z: number;
  /** macOS CGWindowID or Windows HWND, as a decimal string. */
  readonly id: string;
  readonly pid: number;
  /** Raw bounds: points on macOS; physical pixels on Windows, including the invisible resize border
   *  (as Electron's getBounds does). */
  readonly bounds: Rect;
  /** Windows only: the visible frame without the invisible border, in physical pixels. */
  readonly frame: Rect | null;
  /** Kept above normal windows: macOS layer above 0, or the Windows topmost style. */
  readonly topmost: boolean;
  /** macOS window layer (0 normal, 3 floating). Null on Windows. */
  readonly layer: number | null;
  /** Windows tool-window style (no taskbar or Alt+Tab entry). Null on macOS. */
  readonly toolWindow: boolean | null;
  /** Windows DPI of the window's display (96 = 100%). Null on macOS. */
  readonly dpi: number | null;
  readonly minimized: boolean;
}

interface RawBounds {
  X?: number;
  Y?: number;
  Width?: number;
  Height?: number;
}

const rect = (b: RawBounds | undefined): Rect => ({
  x: b?.X ?? 0,
  y: b?.Y ?? 0,
  width: b?.Width ?? 0,
  height: b?.Height ?? 0,
});

export function parseMacOutput(json: string): OsWindow[] {
  const data = JSON.parse(json) as {
    platform: string;
    windows: { z: number; id: number; pid: number; layer: number; bounds?: RawBounds }[];
  };
  if (data.platform !== 'darwin') throw new Error('winlist: expected macOS output');
  return data.windows.map((w) => ({
    z: w.z,
    id: String(w.id),
    pid: w.pid,
    bounds: rect(w.bounds),
    frame: null,
    topmost: w.layer > 0,
    layer: w.layer,
    toolWindow: null,
    dpi: null,
    minimized: false, // macOS lists on-screen windows only
  }));
}

export function parseWindowsOutput(json: string): OsWindow[] {
  const data = JSON.parse(json) as {
    platform: string;
    dpiAware: boolean;
    windows: {
      z: number;
      id: string;
      pid: number;
      minimized: boolean;
      topmost: boolean;
      toolWindow: boolean;
      dpi: number;
      bounds?: RawBounds;
      frame?: RawBounds;
    }[];
  };
  if (data.platform !== 'win32') throw new Error('winlist: expected Windows output');
  if (!data.dpiAware)
    throw new Error('winlist: could not switch PowerShell to DPI awareness; bounds would be scaled');
  return data.windows.map((w) => ({
    z: w.z,
    id: w.id,
    pid: w.pid,
    bounds: rect(w.bounds),
    frame: w.frame ? rect(w.frame) : null,
    topmost: w.topmost,
    layer: null,
    toolWindow: w.toolWindow,
    dpi: w.dpi,
    minimized: w.minimized,
  }));
}

const HERE = __dirname;

/** Compiles winlist.swift into tools/winlist/.bin when missing or older than the source. */
export function macBinary(): string {
  const source = join(HERE, 'winlist.swift');
  const bin = join(HERE, '.bin', 'winlist');
  if (!existsSync(bin) || statSync(bin).mtimeMs < statSync(source).mtimeMs) {
    mkdirSync(join(HERE, '.bin'), { recursive: true });
    execFileSync('swiftc', ['-O', '-o', bin, source], { stdio: 'inherit' });
  }
  return bin;
}

/** All on-screen windows, front to back. */
export function listOsWindows(platform: NodeJS.Platform = process.platform): OsWindow[] {
  if (platform === 'darwin') return parseMacOutput(execFileSync(macBinary(), { encoding: 'utf8' }));
  if (platform === 'win32') {
    const script = join(HERE, 'winlist.ps1');
    const out = execFileSync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script],
      {
        encoding: 'utf8',
        windowsHide: true,
      },
    );
    return parseWindowsOutput(out);
  }
  throw new Error(`winlist: unsupported platform ${platform}`);
}
