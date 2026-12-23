import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Finding } from '../types.ts';

interface Props {
  findings: Finding[];
}

export function LatencyChart({ findings }: Props) {
  const data = findings.slice(0, 12).map((finding) => ({
    name: finding.route.replace(/^(GET|POST|PUT|DELETE)\s+/, '').slice(0, 20),
    ms: finding.latencyMs ?? 0,
  }));

  if (data.length === 0) {
    return null;
  }

  return (
    <section className="border-b border-[var(--border)] pb-10">
      <div className="mb-6 flex items-baseline justify-between">
        <div>
          <h2 className="text-sm font-medium text-[var(--text)]">Response latency on failures</h2>
          <p className="mt-1 text-xs text-[var(--muted)]">Time each failing endpoint took to respond (in milliseconds)</p>
        </div>
        <span className="font-mono-code text-xs text-[var(--muted)]">{data.length} routes</span>
      </div>
      <div className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
            <XAxis dataKey="name" tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis
              allowDecimals={false}
              tickFormatter={(value: number) => `${value}ms`}
              tick={{ fill: 'var(--muted)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              formatter={(value: number) => [`${value}ms`, 'Latency']}
              cursor={{ fill: 'rgba(128, 128, 128, 0.08)' }}
              contentStyle={{
                background: 'var(--surface-raised)',
                border: '1px solid var(--border-strong)',
                borderRadius: 4,
                fontSize: 12,
                color: 'var(--text)',
              }}
            />
            <Bar dataKey="ms" fill="var(--chart-bar)" radius={[2, 2, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
