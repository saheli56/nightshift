import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Finding } from '../types.ts';

interface Props {
  findings: Finding[];
}

export function LatencyChart({ findings }: Props) {
  const data = findings.slice(0, 12).map((finding) => ({
    name: finding.route.replace(/^(GET|POST|PUT|DELETE)\s+/, '').slice(0, 18),
    ms: finding.latencyMs ?? 0,
  }));

  if (data.length === 0) {
    return null;
  }

  return (
    <section className="border-b border-[var(--border)] pb-10">
      <div className="mb-6 flex items-baseline justify-between">
        <h2 className="text-sm font-medium text-[var(--text)]">Failure latency</h2>
        <span className="font-mono-code text-xs text-[var(--muted)]">ms · {data.length} routes</span>
      </div>
      <div className="h-36 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 0, right: 0, left: -28, bottom: 0 }}>
            <XAxis dataKey="name" tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip
              cursor={{ fill: 'rgba(128, 128, 128, 0.08)' }}
              contentStyle={{
                background: 'var(--surface-raised)',
                border: '1px solid var(--border-strong)',
                borderRadius: 2,
                fontSize: 12,
                color: 'var(--text)',
              }}
            />
            <Bar dataKey="ms" fill="var(--chart-bar)" maxBarSize={24} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
