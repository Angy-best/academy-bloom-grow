import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { adminRevenue } from '@/lib/admin.functions';
import { formatFee } from '@/lib/catalog-rules';

type Period = 'day' | 'week' | 'month' | 'year' | 'custom';
const periods: [Period, string][] = [['day', 'Today'], ['week', 'Last 7 days'], ['month', 'This month'], ['year', 'This year'], ['custom', 'Choose dates']];
const ngn = (n: number) => `₦${n.toLocaleString('en-NG')}`;
const ymd = (d: Date) => d.toISOString().slice(0, 10);

export function periodRange(period: Period, now: Date, custom: { from: string; to: string }) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(start); end.setDate(end.getDate() + 1);
  if (period === 'week') start.setDate(start.getDate() - 6);
  if (period === 'month') start.setDate(1);
  if (period === 'year') { start.setMonth(0, 1); }
  if (period === 'custom') { const f = new Date(`${custom.from}T00:00:00`), t = new Date(`${custom.to}T00:00:00`); t.setDate(t.getDate() + 1); return { from: f, to: t }; }
  return { from: start, to: end };
}

export function RevenuePanel() {
  const [period, setPeriod] = useState<Period>('month');
  const today = ymd(new Date());
  const [custom, setCustom] = useState({ from: today, to: today });
  const range = periodRange(period, new Date(), custom);
  const valid = range.from < range.to;
  const { data, isLoading } = useQuery({ queryKey: ['admin-revenue', range.from.toISOString(), range.to.toISOString()], queryFn: () => adminRevenue({ data: { from: range.from.toISOString(), to: range.to.toISOString() } }), enabled: valid });
  return <div className="space-y-8">
    <header><p className="eyebrow">EARNINGS</p><h1 className="mt-3 text-3xl font-bold">Revenue</h1><p className="mt-2 text-sm text-muted-foreground">Online payments aren’t switched on yet, so revenue starts from ₦0 and grows once learners begin paying.</p></header>
    <div className="flex flex-wrap items-end gap-2">{periods.map(([id, label]) => <Button key={id} size="sm" variant={period === id ? 'default' : 'outline'} onClick={() => setPeriod(id)}>{label}</Button>)}
      {period === 'custom' && <div className="flex flex-wrap items-center gap-2 text-sm"><Input type="date" aria-label="From" value={custom.from} max={custom.to} onChange={e => setCustom({ ...custom, from: e.target.value })} className="w-auto" />to<Input type="date" aria-label="To" value={custom.to} min={custom.from} onChange={e => setCustom({ ...custom, to: e.target.value })} className="w-auto" /></div>}</div>
    <div className="border bg-card p-8"><p className="text-sm text-muted-foreground">Total revenue · {periods.find(p => p[0] === period)?.[1]}</p><p className="mt-2 text-4xl font-bold">{isLoading ? '…' : ngn(data?.total ?? 0)}</p></div>
    <section><h2 className="mb-4 text-lg font-semibold">Revenue per paid course</h2><div className="overflow-x-auto border"><table className="w-full text-left text-sm"><thead className="bg-muted"><tr><th className="p-3">Course</th><th className="p-3">Price</th><th className="p-3">Payments</th><th className="p-3">Revenue</th></tr></thead><tbody>{(data?.courses ?? []).map(c => <tr key={c.id} className="border-t"><td className="p-3">{c.title}</td><td className="p-3">{formatFee(c.fee_ngn)}</td><td className="p-3">{c.sales}</td><td className="p-3 font-semibold">{ngn(c.total)}</td></tr>)}</tbody></table></div></section>
  </div>;
}
