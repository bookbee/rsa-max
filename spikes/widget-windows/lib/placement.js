// Pure placement rules for restoring widgets (F4-R9, F4-R10). No Electron imports, so it is unit-testable.
'use strict';

const area = (r) => Math.max(0, r.width) * Math.max(0, r.height);

function intersect(a, b) {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const bottom = Math.min(a.y + a.height, b.y + b.height);
  return { x, y, width: Math.max(0, right - x), height: Math.max(0, bottom - y) };
}

function distanceToRect(px, py, r) {
  const dx = Math.max(r.x - px, 0, px - (r.x + r.width));
  const dy = Math.max(r.y - py, 0, py - (r.y + r.height));
  return Math.hypot(dx, dy);
}

/**
 * Keeps saved bounds unchanged when the widget is fully inside the union of the
 * displays' work areas, including when it straddles two displays (so M2 holds).
 * Otherwise moves it fully onto the display it overlaps most, or the nearest one,
 * shrinking it only if it is larger than that display's work area.
 * @param {{x:number,y:number,width:number,height:number}} bounds
 * @param {{id:string|number, workArea:{x:number,y:number,width:number,height:number}}[]} displays
 */
function ensureVisible(bounds, displays) {
  if (!displays.length) throw new Error('no displays');
  const visible = displays.reduce((sum, d) => sum + area(intersect(bounds, d.workArea)), 0);
  if (visible >= area(bounds)) {
    const home = displays.reduce((best, d) => (area(intersect(bounds, d.workArea)) > area(intersect(bounds, best.workArea)) ? d : best));
    return { bounds: { ...bounds }, displayId: home.id, moved: false };
  }
  let best = null;
  let bestArea = 0;
  for (const d of displays) {
    const a = area(intersect(bounds, d.workArea));
    if (a > bestArea) { bestArea = a; best = d; }
  }
  if (!best) {
    const cx = bounds.x + bounds.width / 2;
    const cy = bounds.y + bounds.height / 2;
    best = displays.reduce((b, d) => (distanceToRect(cx, cy, d.workArea) < distanceToRect(cx, cy, b.workArea) ? d : b));
  }
  const wa = best.workArea;
  const width = Math.min(bounds.width, wa.width);
  const height = Math.min(bounds.height, wa.height);
  const x = Math.min(Math.max(bounds.x, wa.x), wa.x + wa.width - width);
  const y = Math.min(Math.max(bounds.y, wa.y), wa.y + wa.height - height);
  const out = { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
  return { bounds: out, displayId: best.id, moved: true };
}

module.exports = { ensureVisible, intersect, area };
