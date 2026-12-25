import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { KPIS, sample, pct } from './data.js';

function Chart({ tick }) {
  const pts = Array.from({ length: 12 }, (_, i) => 50 + 30 * Math.sin((i + tick) / 2));
  const d = pts.map((y, i) => `${i === 0 ? 'M' : 'L'}${(i * 600) / 11},${120 - y}`).join(' ');
  return (
    <svg viewBox="0 0 600 120" style={{ width: '100%', height: 160 }} role="img" aria-label="Revenue trend, last 12 periods">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function Dashboard() {
  const [tick, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick((n) => n + 1), 5000); return () => clearInterval(t); }, []);
  const card = { background: 'var(--card)', borderRadius: 8, padding: 16 };
  return (
    <main style={{ padding: 24, display: 'grid', gap: 16 }}>
      <h1 style={{ margin: 0, fontSize: 22 }}>Good morning, Alex <small style={{ color: 'var(--muted)', fontSize: 12 }}>Sample data</small></h1>
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
        {KPIS.map((k) => { const s = sample(k, tick); return (
          <div key={k.id} style={card}>
            <div style={{ color: 'var(--muted)' }}>{s.label}</div>
            <div style={{ fontSize: 24, fontWeight: 600 }}>{s.value}</div>
            <div style={{ color: s.change >= 0 ? 'var(--good)' : 'var(--bad)' }}>{pct.format(s.change)}</div>
            <button type="button">Pin to desktop</button>
          </div>
        ); })}
      </section>
      <section style={card}><Chart tick={tick} /></section>
      <section style={card}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th align="left">Item</th><th align="right">Revenue</th><th align="right">Change</th></tr></thead>
          <tbody>{Array.from({ length: 10 }, (_, i) => (
            <tr key={i}><td>Item {i + 1}</td><td align="right">{(10000 * (10 - i) + tick).toLocaleString()}</td><td align="right">{pct.format(Math.sin(i + tick) / 20)}</td></tr>
          ))}</tbody>
        </table>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<Dashboard />);
