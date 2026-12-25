// Mock data shared by the spike's renderers. Values drift so React re-renders, as with refreshes.
export const KPIS = [
  { id: 'revenue', label: 'Revenue MTD', base: 1284000, format: 'currency' },
  { id: 'orders', label: 'Orders today', base: 3412, format: 'number' },
  { id: 'margin', label: 'Gross margin', base: 0.312, format: 'percent' },
  { id: 'nps', label: 'Customer NPS', base: 47, format: 'number' },
];

const fmt = {
  currency: new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }),
  number: new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }),
  percent: new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 }),
};

export function sample(kpi, tick) {
  const value = kpi.base * (1 + 0.02 * Math.sin(tick + kpi.base));
  const previous = kpi.base * (1 + 0.02 * Math.sin(tick - 1 + kpi.base));
  return { label: kpi.label, value: fmt[kpi.format].format(value), change: (value - previous) / previous, asOf: new Date().toLocaleTimeString() };
}

export const pct = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1, signDisplay: 'always' });
