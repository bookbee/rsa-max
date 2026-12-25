'use strict';
const KPIS = ['Revenue MTD', 'Orders today', 'Gross margin', 'Customer NPS'];
const VALUES = ['$1,284,000', '3,412', '31.2%', '47'];
const tiles = document.getElementById('tiles');
const status = document.getElementById('status');
const method = () => document.querySelector('input[name=m]:checked').value;
const outside = (e) => e.clientX < 0 || e.clientY < 0 || e.clientX > window.innerWidth || e.clientY > window.innerHeight;

async function pin(kpi, point, how) {
  const r = await window.spike.pin(kpi, point, how);
  status.textContent = r.ok ? (r.created ? `Pinned ${KPIS[kpi]} (${how})` : `${KPIS[kpi]} is already pinned: brought to front`) : `Not pinned: ${r.reason}`;
}

KPIS.forEach((label, kpi) => {
  const el = document.createElement('div');
  el.className = 'tile';
  el.innerHTML = `<div class="muted"></div><div class="v"></div><button type="button">Pin to desktop</button>`;
  el.children[0].textContent = label;
  el.children[1].textContent = VALUES[kpi];
  el.querySelector('button').addEventListener('click', () => pin(kpi, null, 'button'));
  tiles.append(el);

  // Method A: pointer capture keeps delivering pointer events after the cursor leaves the window.
  el.addEventListener('pointerdown', (e) => {
    if (method() !== 'pointer' || e.button !== 0 || e.target.closest('button')) return;
    el.setPointerCapture(e.pointerId);
    el.classList.add('dragging');
    el.dataset.drag = '1';
  });
  el.addEventListener('pointerup', (e) => {
    if (el.dataset.drag !== '1') return;
    delete el.dataset.drag;
    el.classList.remove('dragging');
    if (el.dataset.cancelled === '1') { delete el.dataset.cancelled; status.textContent = 'Drag cancelled with Esc: nothing pinned'; window.spike.log('pointer-cancelled-esc', { kpi }); return; }
    window.spike.log('pointerup', { kpi, screenX: e.screenX, screenY: e.screenY, clientX: e.clientX, clientY: e.clientY, outside: outside(e) });
    if (outside(e)) pin(kpi, { x: e.screenX, y: e.screenY }, 'pointer');
    else status.textContent = 'Dropped inside the window: nothing pinned';
  });
  el.addEventListener('pointercancel', () => { delete el.dataset.drag; el.classList.remove('dragging'); window.spike.log('pointercancel', { kpi }); });

  // Method B: HTML5 drag and drop with a private MIME type only, so Finder refuses the drop
  // (plain text would make Finder create a text clipping on the desktop).
  el.addEventListener('dragstart', (e) => {
    if (method() !== 'html5') { e.preventDefault(); return; }
    e.dataTransfer.setData('application/x-rsa-kpi', String(kpi));
    e.dataTransfer.effectAllowed = 'move';
    el.classList.add('dragging');
  });
  el.addEventListener('dragend', (e) => {
    el.classList.remove('dragging');
    window.spike.log('dragend', { kpi, dropEffect: e.dataTransfer.dropEffect, screenX: e.screenX, screenY: e.screenY, clientX: e.clientX, clientY: e.clientY, outside: outside(e) });
    if (e.dataTransfer.dropEffect === 'none' && outside(e)) pin(kpi, { x: e.screenX, y: e.screenY }, 'html5');
    else status.textContent = 'Drag cancelled or dropped inside: nothing pinned';
  });
});

const setMode = () => document.querySelectorAll('.tile').forEach((t) => { t.draggable = method() === 'html5'; });
document.querySelectorAll('input[name=m]').forEach((r) => r.addEventListener('change', () => { setMode(); window.spike.log('method', { method: method() }); }));
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  window.spike.log('escape', {});
  document.querySelectorAll('.tile.dragging').forEach((t) => { t.dataset.cancelled = '1'; t.classList.remove('dragging'); });
});
setMode();
