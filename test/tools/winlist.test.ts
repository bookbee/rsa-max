import { describe, expect, it } from 'vitest';
import { parseMacOutput, parseWindowsOutput } from '../../tools/winlist/winlist';

describe('parseMacOutput', () => {
  it('normalises the Swift tool output', () => {
    const json = JSON.stringify({
      platform: 'darwin',
      windows: [
        { z: 0, id: 41, pid: 7, layer: 3, bounds: { X: 10, Y: 20, Width: 220, Height: 120 } },
        { z: 1, id: 42, pid: 7, layer: 0, bounds: { X: -1800, Y: 0, Width: 1200, Height: 800 } },
      ],
    });
    expect(parseMacOutput(json)).toEqual([
      {
        z: 0,
        id: '41',
        pid: 7,
        bounds: { x: 10, y: 20, width: 220, height: 120 },
        frame: null,
        topmost: true,
        layer: 3,
        toolWindow: null,
        dpi: null,
        minimized: false,
      },
      {
        z: 1,
        id: '42',
        pid: 7,
        bounds: { x: -1800, y: 0, width: 1200, height: 800 },
        frame: null,
        topmost: false,
        layer: 0,
        toolWindow: null,
        dpi: null,
        minimized: false,
      },
    ]);
  });

  it('refuses output from the other platform', () => {
    expect(() => parseMacOutput('{"platform":"win32","windows":[]}')).toThrow(/expected macOS/);
  });
});

describe('parseWindowsOutput', () => {
  const sample = (dpiAware: boolean) =>
    JSON.stringify({
      platform: 'win32',
      dpiAware,
      windows: [
        // HWNDs can exceed 2^53 in theory, so they travel as strings.
        {
          z: 0,
          id: '9007199254740993',
          pid: 4,
          minimized: false,
          topmost: true,
          toolWindow: true,
          dpi: 144,
          // Outer rectangle with the invisible 7 px border, and the visible frame inside it.
          bounds: { X: 23, Y: 30, Width: 344, Height: 187 },
          frame: { X: 30, Y: 30, Width: 330, Height: 180 },
        },
        {
          z: 1,
          id: '65552',
          pid: 4,
          minimized: true,
          topmost: false,
          toolWindow: false,
          dpi: 96,
          bounds: { X: -32000, Y: -32000, Width: 160, Height: 28 },
        },
      ],
    });

  it('normalises the PowerShell tool output', () => {
    expect(parseWindowsOutput(sample(true))).toEqual([
      {
        z: 0,
        id: '9007199254740993',
        pid: 4,
        bounds: { x: 23, y: 30, width: 344, height: 187 },
        frame: { x: 30, y: 30, width: 330, height: 180 },
        topmost: true,
        layer: null,
        toolWindow: true,
        dpi: 144,
        minimized: false,
      },
      {
        z: 1,
        id: '65552',
        pid: 4,
        bounds: { x: -32000, y: -32000, width: 160, height: 28 },
        frame: null,
        topmost: false,
        layer: null,
        toolWindow: false,
        dpi: 96,
        minimized: true,
      },
    ]);
  });

  it('refuses scaled coordinates from a process that is not DPI aware', () => {
    expect(() => parseWindowsOutput(sample(false))).toThrow(/DPI awareness/);
  });
});
