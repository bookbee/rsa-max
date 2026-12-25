import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { KPIS, sample, pct } from './data.js';

const kpi = KPIS[Number(new URLSearchParams(location.search).get('kpi') ?? 0) % KPIS.length];

function Widget() {
  const [tick, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick((n) => n + 1), 5000); return () => clearInterval(t); }, []);
  const s = sample(kpi, tick);
  return (
    <div style={{ padding: 12, height: '100vh', WebkitAppRegion: 'drag', display: 'flex', flexDirection: 'column', gap: 2 }}>
      <div style={{ color: 'var(--muted)' }}>{s.label} <span title="Sample data">·&nbsp;sample</span></div>
      <div style={{ fontSize: 26, fontWeight: 600 }}>{s.value}</div>
      <div style={{ color: s.change >= 0 ? 'var(--good)' : 'var(--bad)' }}>{s.change >= 0 ? '▲' : '▼'} {pct.format(s.change)}</div>
      <div style={{ color: 'var(--muted)', fontSize: 11, marginTop: 'auto' }}>As of {s.asOf}</div>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<Widget />);
