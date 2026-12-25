'use strict';
const q = new URLSearchParams(location.search);
document.getElementById('title').textContent = q.get('title') ?? 'KPI';
document.getElementById('value').textContent = ['$1,284,000', '3,412', '31.2%', '47'][Number(q.get('kpi')) % 4];
document.getElementById('asof').textContent = `As of ${new Date().toLocaleTimeString()} · sample`;

document.getElementById('menu').addEventListener('click', () => window.spike.widgetMenu());
// Does right-click reach the page in a drag region? Logged so the manual check can tell.
document.addEventListener('contextmenu', (e) => { window.spike.log('contextmenu', { onDragRegion: !e.target.closest('.v, .menu') }); window.spike.widgetMenu(); });
document.addEventListener('dblclick', (e) => {
  const onValue = Boolean(e.target.closest('.v'));
  window.spike.log('dblclick', { onValue });
  window.spike.openMain();
});
window.spike.onHighlight(() => {
  const w = document.getElementById('wrap');
  w.classList.add('hl');
  setTimeout(() => w.classList.remove('hl'), 1200);
});
