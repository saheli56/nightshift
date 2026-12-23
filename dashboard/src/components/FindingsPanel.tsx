import { Check, ChevronRight, Copy, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Finding, FixAttempt } from '../types.ts';

interface Props {
  findings: Finding[];
  fixAttempts: FixAttempt[];
  searchRef: React.RefObject<HTMLInputElement | null>;
  onNotify: (message: string) => void;
}

const FILTERS = [
  ['all', 'All'],
  ['5xx', '5xx'],
  ['anomaly', 'Anomaly'],
  ['recurring', 'Recurring'],
  ['applied', 'Fixed'],
  ['failed', 'Failed'],
] as const;

export function FindingsPanel({ findings, fixAttempts, searchRef, onNotify }: Props) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('recent');
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fixMap = useMemo(() => new Map(fixAttempts.map((item) => [item.probeId, item])), [fixAttempts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = findings.filter((item) => {
      const fix = fixMap.get(item.probeId);
      if (filter === '5xx' && item.status < 500) return false;
      if (filter === 'anomaly' && item.status >= 500) return false;
      if (filter === 'recurring' && (item.occurrences ?? 1) < 2) return false;
      if (filter === 'applied' && fix?.status !== 'applied') return false;
      if (filter === 'failed' && fix?.status !== 'failed') return false;
      if (!q) return true;
      return [item.probeId, item.route, item.reason, item.reproCurl].join(' ').toLowerCase().includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'frequent') return (b.occurrences ?? 1) - (a.occurrences ?? 1);
      if (sortBy === 'slowest') return (b.latencyMs ?? 0) - (a.latencyMs ?? 0);
      if (sortBy === 'route') return a.route.localeCompare(b.route);
      return b.foundAt.localeCompare(a.foundAt);
    });
  }, [findings, fixMap, query, filter, sortBy]);

  function toggleRow(id: string) {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function copyCurl(id: string, curl: string) {
    navigator.clipboard.writeText(curl);
    setCopiedId(id);
    onNotify('Copied');
    setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1400);
  }

  return (
    <section className="border-b border-[var(--border)] pb-10">
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <h2 className="text-sm font-medium text-[var(--text)]">Findings</h2>
          <span className="font-mono-code text-xs text-[var(--muted)]">
            {filtered.length} of {findings.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex flex-wrap items-center gap-3">
            {FILTERS.map(([id, label]) => (
              <button
                key={id}
                onClick={() => setFilter(id)}
                className={`cursor-pointer border-b pb-0.5 text-xs transition ${
                  filter === id
                    ? 'border-[var(--text)] text-[var(--text)]'
                    : 'border-transparent text-[var(--muted)] hover:text-[var(--text-2)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            aria-label="Sort findings"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="bg-transparent text-xs text-[var(--muted)] outline-none hover:text-[var(--text)]"
          >
            <option value="recent">Recent</option>
            <option value="frequent">Frequent</option>
            <option value="slowest">Slowest</option>
            <option value="route">Route A–Z</option>
          </select>
        </div>
      </div>

      <div className="relative mb-4 border-b border-[var(--border)] pb-2">
        <Search className="pointer-events-none absolute top-1/2 left-0 h-3.5 w-3.5 -translate-y-[65%] text-[var(--muted)]" />
        <input
          ref={searchRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search findings"
          className="w-full bg-transparent pr-8 pl-6 text-sm text-[var(--text)] placeholder-[var(--muted)] outline-none"
        />
        <span className="font-mono-code pointer-events-none absolute top-1/2 right-0 -translate-y-[65%] text-[11px] text-[var(--muted)]">
          /
        </span>
      </div>

      <div>
        {filtered.length === 0 ? (
          <div className="py-10 text-sm text-[var(--muted)]">No matching findings.</div>
        ) : (
          filtered.map((item) => {
            const isOpen = openIds.has(item.probeId);
            const fix = fixMap.get(item.probeId);
            return (
              <div key={item.probeId} className="border-b border-[var(--border)] last:border-b-0">
                <button
                  onClick={() => toggleRow(item.probeId)}
                  aria-expanded={isOpen}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 py-4 text-left transition hover:bg-[var(--surface-raised)]/40"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <ChevronRight className={`h-3.5 w-3.5 shrink-0 text-[var(--muted)] transition-transform ${isOpen ? 'rotate-90' : ''}`} />
                    <div className="min-w-0">
                      <div className="font-mono-code truncate text-sm text-[var(--text)]">{item.route}</div>
                      <div className="mt-0.5 truncate text-xs text-[var(--text-2)]">{item.reason}</div>
                    </div>
                  </div>
                  <div className="font-mono-code flex shrink-0 items-center gap-4 text-xs text-[var(--muted)] tabular-nums">
                    <span className={item.status >= 500 ? 'text-[var(--bad)]' : 'text-[var(--text-2)]'}>
                      {item.status || 'NET'}
                    </span>
                    {(item.occurrences ?? 1) > 1 && <span>{item.occurrences}x</span>}
                    {typeof item.latencyMs === 'number' && <span>{item.latencyMs}ms</span>}
                    {fix && <span className={fix.status === 'applied' ? 'text-[var(--ok)]' : ''}>{fix.status}</span>}
                  </div>
                </button>
                {isOpen && (
                  <div className="space-y-4 pb-4 pl-6">
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs text-[var(--muted)]">Minimal repro</span>
                        <button
                          onClick={() => copyCurl(item.probeId, item.reproCurl)}
                          className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[var(--muted)] transition hover:text-[var(--text)]"
                        >
                          {copiedId === item.probeId ? <Check className="h-3.5 w-3.5 text-[var(--ok)]" /> : <Copy className="h-3.5 w-3.5" />}
                          {copiedId === item.probeId ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <pre className="font-mono-code overflow-x-auto border-l-2 border-[var(--border-strong)] py-1 pl-3 text-xs text-[var(--text-2)]">
                        {item.reproCurl}
                      </pre>
                    </div>

                    {fix?.diff ? (
                      <div>
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-xs font-medium text-[var(--text-2)]">Tirion patch diff</span>
                          <button
                            onClick={() => copyCurl(`${item.probeId}-diff`, fix.diff ?? '')}
                            className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[var(--muted)] transition hover:text-[var(--text)]"
                          >
                            {copiedId === `${item.probeId}-diff` ? <Check className="h-3.5 w-3.5 text-[var(--ok)]" /> : <Copy className="h-3.5 w-3.5" />}
                            {copiedId === `${item.probeId}-diff` ? 'Copied' : 'Copy diff'}
                          </button>
                        </div>
                        <pre className="font-mono-code max-h-[480px] overflow-auto border border-[var(--border)] bg-[var(--surface)] text-xs leading-6">
                          {fix.diff.split('\n').map((line, index) => {
                            const isAdd = line.startsWith('+') && !line.startsWith('+++');
                            const isDel = line.startsWith('-') && !line.startsWith('---');
                            const isHunk = line.startsWith('@@') || line.startsWith('diff --git');
                            const rowClass = isAdd
                              ? 'bg-[var(--ok)]/10 text-[var(--ok)]'
                              : isDel
                                ? 'bg-[var(--bad)]/10 text-[var(--bad)]'
                                : isHunk
                                  ? 'bg-[var(--surface-raised)] text-[var(--text)] font-medium'
                                  : 'text-[var(--muted)]';
                            return (
                              <div key={index} className={`whitespace-pre px-4 py-0.5 ${rowClass}`}>
                                {line || ' '}
                              </div>
                            );
                          })}
                        </pre>
                      </div>
                    ) : fix?.status === 'applied' ? (
                      <div className="text-xs text-[var(--muted)]">
                        Fix applied — no additional git diff recorded for this entry.
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
