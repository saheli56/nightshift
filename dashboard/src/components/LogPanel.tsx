import { Download } from 'lucide-react';
import { useMemo, useState } from 'react';

interface Props {
  logs: string[];
  onNotify: (message: string) => void;
}

const AGENTS = ['all', 'mapper', 'prober', 'fixer', 'gatekeeper', 'reporter', 'system'] as const;

export function LogPanel({ logs, onNotify }: Props) {
  const [agent, setAgent] = useState<string>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((line) => {
      if (agent !== 'all' && !line.includes(`[${agent}]`)) return false;
      if (q && !line.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [logs, agent, query]);

  function downloadLog() {
    const blob = new Blob([logs.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'night-shift.log';
    link.click();
    URL.revokeObjectURL(url);
    onNotify('Downloaded');
  }

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-4">
          <h2 className="text-sm font-medium text-[var(--text)]">Shift log</h2>
          <div className="flex flex-wrap items-center gap-3">
            {AGENTS.map((name) => (
              <button
                key={name}
                onClick={() => setAgent(name)}
                className={`cursor-pointer border-b pb-0.5 text-xs transition ${
                  agent === name
                    ? 'border-[var(--text)] text-[var(--text)]'
                    : 'border-transparent text-[var(--muted)] hover:text-[var(--text-2)]'
                }`}
              >
                {name === 'all' ? 'All' : name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter"
            className="w-32 border-b border-[var(--border)] bg-transparent pb-0.5 text-xs text-[var(--text)] placeholder-[var(--muted)] outline-none focus:border-[var(--border-strong)]"
          />
          <button
            onClick={downloadLog}
            title="Download log"
            aria-label="Download log"
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center text-[var(--muted)] transition hover:text-[var(--text)]"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <pre className="font-mono-code max-h-80 overflow-auto text-xs leading-6 text-[var(--text-2)]">
        {filtered.join('\n') || 'No matching log lines.'}
      </pre>
    </section>
  );
}
