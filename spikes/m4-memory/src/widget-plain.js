// Same widget without React: used to measure how much a lighter widget bundle would save.
import { KPIS, sample, pct } from './data.js';

const kpi = KPIS[Number(new URLSearchParams(location.search).get('kpi') ?? 0) % KPIS.length];
const root = document.getElementById('root');
root.style.cssText = 'padding:12px;height:100vh;-webkit-app-region:drag;display:flex;flex-direction:column;gap:2px';
const label = document.createElement('div'); label.style.color = 'var(--muted)';
const value = document.createElement('div'); value.style.cssText = 'font-size:26px;font-weight:600';
const change = document.createElement('div');
const asOf = document.createElement('div'); asOf.style.cssText = 'color:var(--muted);font-size:11px;margin-top:auto';
root.append(label, value, change, asOf);

let tick = 0;
function render() {
  const s = sample(kpi, tick);
  label.textContent = `${s.label} · sample`;
  value.textContent = s.value;
  change.textContent = `${s.change >= 0 ? '▲' : '▼'} ${pct.format(s.change)}`;
  change.style.color = s.change >= 0 ? 'var(--good)' : 'var(--bad)';
  asOf.textContent = `As of ${s.asOf}`;
}
render();
setInterval(() => { tick += 1; render(); }, 5000);
