// Runs the compiled Swift helper and returns this app's on-screen windows, front to back.
'use strict';
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const BIN = path.join(__dirname, '..', 'tools', '.bin', 'winlist');

/** CGWindowID of an Electron window, from its media source id "window:<id>:0" (macOS). */
function cgWindowId(win) {
  const m = /^window:(\d+):/.exec(win.getMediaSourceId());
  return m ? Number(m[1]) : null;
}

function windowList(pid = process.pid) {
  const all = JSON.parse(execFileSync(BIN, { encoding: 'utf8' }));
  return { all, mine: all.filter((w) => w.pid === pid) };
}

/** Where `win` sits according to macOS: null when it is not on screen. */
function osInfo(win, list = windowList()) {
  const id = cgWindowId(win);
  const w = list.all.find((x) => x.number === id);
  if (!w) return null;
  return { z: w.z, layer: w.layer, bounds: { x: w.bounds.X, y: w.bounds.Y, width: w.bounds.Width, height: w.bounds.Height } };
}

module.exports = { windowList, osInfo, cgWindowId, BIN };
