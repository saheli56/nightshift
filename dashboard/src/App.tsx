import { FileDown, Info, Minus, Moon, Pause, Play, Plus, RefreshCw, Sun, Zap } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AboutPanel } from './components/AboutPanel.tsx';
import { FindingsPanel } from './components/FindingsPanel.tsx';
import { LatencyChart } from './components/LatencyChart.tsx';
import { LogPanel } from './components/LogPanel.tsx';
import type { DashboardPayload } from './types.ts';

export default function App() {
  const [data, setData] = useState<DashboardPayload>({ checkpoint: null, logs: [] });
  const [theme, setTheme] = useState<'dark' | 'light'>(() => (localStorage.getItem('nw-theme') === 'light' ? 'light' : 'dark'));
  const [zoom, setZoom] = useState<number>(() => Number(localStorage.getItem('nw-zoom') || 1));
  const [paused, setPaused] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [activeTab, setActiveTab] = useState<'findings' | 'logs' | 'split' | 'about'>('findings');
  const [toast, setToast] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 1800);
  }, []);

  const fetchState = useCallback(async (manual = false) => {
    if (manual) setSpinning(true);
    try {
      const res = await fetch('/api/state');
      const payload = (await res.json()) as DashboardPayload;
      setData(payload);
      if (manual) notify('Refreshed');
    } catch {
      if (manual) notify('API unreachable');
    } finally {
      if (manual) window.setTimeout(() => setSpinning(false), 500);
    }
  }, [notify]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('nw-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.style.setProperty('--zoom', String(zoom));
    localStorage.setItem('nw-zoom', String(zoom));
  }, [zoom]);

  useEffect(() => {
    void fetchState(false);
    const id = window.setInterval(() => {
      if (!paused) void fetchState(false);
    }, 3000);
    return () => window.clearInterval(id);
  }, [paused, fetchState]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT') return;
      if (e.key === '/') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === '+' || e.key === '=') {
        setZoom((z) => {
          const next = Math.min(1.25, +(z + 0.05).toFixed(2));
          notify(`Size ${Math.round(next * 100)}%`);
          return next;
        });
      } else if (e.key === '-') {
        setZoom((z) => {
          const next = Math.max(0.85, +(z - 0.05).toFixed(2));
          notify(`Size ${Math.round(next * 100)}%`);
          return next;
        });
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [notify]);

  const s = data.checkpoint;
  const gate = s?.gateResults.at(-1);
  const applied = s?.fixAttempts.filter((item) => item.status === 'applied').length ?? 0;
  const failed = s?.fixAttempts.filter((item) => item.status === 'failed').length ?? 0;
  const elapsedMs = s ? Math.max(0, new Date(s.lastUpdatedAt).getTime() - new Date(s.startedAt).getTime()) : 0;
  const elapsedHrs = Math.floor(elapsedMs / 3_600_000);
  const elapsedMins = Math.floor((elapsedMs % 3_600_000) / 60_000);

  function exportReport() {
    if (!s) {
      notify('No run data yet');
      return;
    }
    const lines = [
      '# Nightwatch — Morning Handover Report',
      '',
      `> Exported: ${new Date().toISOString()}`,
      `> Probes: ${s.completedProbeIds.length} | Failures: ${s.findings.length} | Cycles: ${s.cyclesCompleted} | Resumes: ${s.resumes}`,
      '',
      '## Findings',
      ...(s.findings.length === 0
        ? ['No runtime failures recorded.']
        : s.findings.flatMap((f) => [
            `### \`${f.route}\``,
            `- **Reason:** ${f.reason}`,
            `- **Repro:** \`${f.reproCurl}\``,
            '',
          ])),
    ];
    const blob = new Blob([`${lines.join('\n')}\n`], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'morning-report.md';
    link.click();
    URL.revokeObjectURL(url);
    notify('Report exported');
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <div className="mx-auto max-w-5xl px-6 py-10 md:px-10 md:py-14">
        <header className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[var(--border)] pb-6">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="font-display text-2xl font-medium tracking-tight">Nightwatch</h1>
            <button
              type="button"
              onClick={() => notify('Pika! Nightwatch is watching.')}
              className="inline-flex cursor-pointer items-center gap-1 text-xs text-[var(--muted)] transition hover:text-[var(--text)]"
              title="Team Pikachu"
            >
              <span>by Team Pikachu</span>
              <Zap className="h-3 w-3" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono-code text-xs text-[var(--text-2)]">
              {s ? new Date(s.lastUpdatedAt).toLocaleTimeString() : 'idle'}
            </span>
            <span className="h-4 w-px bg-[var(--border-strong)]" aria-hidden="true" />
            <div className="flex items-center gap-0.5">
              <button
                aria-label="Zoom out"
                title="Zoom out (-)"
                onClick={() => {
                  const next = Math.max(0.85, +(zoom - 0.05).toFixed(2));
                  setZoom(next);
                  notify(`Size ${Math.round(next * 100)}%`);
                }}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded text-[var(--text-2)] transition hover:bg-[var(--surface-raised)] hover:text-[var(--text)]"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="font-mono-code min-w-[42px] text-center text-xs text-[var(--text-2)]">
                {Math.round(zoom * 100)}%
              </span>
              <button
                aria-label="Zoom in"
                title="Zoom in (+)"
                onClick={() => {
                  const next = Math.min(1.25, +(zoom + 0.05).toFixed(2));
                  setZoom(next);
                  notify(`Size ${Math.round(next * 100)}%`);
                }}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded text-[var(--text-2)] transition hover:bg-[var(--surface-raised)] hover:text-[var(--text)]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <span className="h-4 w-px bg-[var(--border-strong)]" aria-hidden="true" />
            <div className="flex items-center gap-1">
              <button
                aria-label="Toggle theme"
                title="Toggle theme"
                onClick={() => {
                  const next = theme === 'dark' ? 'light' : 'dark';
                  setTheme(next);
                  notify(next === 'light' ? 'Light mode' : 'Dark mode');
                }}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-[var(--border)] text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-raised)] hover:text-[var(--text)]"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <button
                aria-label={paused ? 'Resume live updates' : 'Pause live updates'}
                title={paused ? 'Resume live updates' : 'Pause live updates'}
                onClick={() => {
                  const next = !paused;
                  setPaused(next);
                  notify(next ? 'Paused' : 'Resumed');
                }}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-[var(--border)] text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-raised)] hover:text-[var(--text)]"
              >
                {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </button>
              <button
                aria-label="Export morning report"
                title="Export morning report"
                onClick={exportReport}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-[var(--border)] text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-raised)] hover:text-[var(--text)]"
              >
                <FileDown className="h-4 w-4" />
              </button>
              <button
                aria-label="Refresh now"
                title="Refresh now"
                onClick={() => void fetchState(true)}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-[var(--border)] text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-raised)] hover:text-[var(--text)]"
              >
                <RefreshCw className={`h-4 w-4 ${spinning ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
        </header>

        <section className="grid grid-cols-2 border-b border-[var(--border)] py-8 sm:grid-cols-3 md:grid-cols-6 md:divide-x md:divide-[var(--border)]">
          {[
            ['Probes', s?.completedProbeIds.length ?? 0, 'text-[var(--text)]', 'Total edge-case requests executed in the current sweep.'],
            ['Failures', s?.findings.length ?? 0, s?.findings.length ? 'text-[var(--bad)]' : 'text-[var(--ok)]', 'Unique crashes or anomalies captured with repro curls.'],
            ['Cycles', s?.cyclesCompleted ?? 0, 'text-[var(--text)]', 'Full end-to-end probe and gatekeeper sweeps completed.'],
            ['Resumes', s?.resumes ?? 0, (s?.resumes ?? 0) > 0 ? 'text-[var(--ok)]' : 'text-[var(--text)]', 'Times Nightwatch recovered from a stop using its checkpoint.'],
            ['Fixes', failed ? `${applied} / ${failed}` : String(applied), 'text-[var(--text)]', 'Automated fixes applied by Tirion (applied / failed).'],
            ['Tests', gate ? (gate.testsPassed ? 'Passed' : 'Failed') : '—', gate?.testsPassed ? 'text-[var(--ok)]' : 'text-[var(--muted)]', 'Latest result from the automated test suite gate.'],
          ].map(([label, value, color, help]) => (
            <div key={String(label)} className="px-0 py-3 first:md:pl-0 md:px-5 md:py-0 last:md:pr-0">
              <div className="flex items-center gap-1.5 text-sm font-medium text-[var(--text-2)]">
                <span>{label}</span>
                <span
                  tabIndex={0}
                  aria-label={String(help)}
                  className="group relative inline-flex cursor-help text-[var(--muted)] transition hover:text-[var(--text)] focus:outline-none"
                >
                  <Info className="h-3.5 w-3.5" />
                  <span className="pointer-events-none absolute top-full left-1/2 z-30 mt-2 w-52 -translate-x-1/2 border border-[var(--border-strong)] bg-[var(--surface-raised)] px-2.5 py-1.5 text-left text-[11px] font-normal leading-snug text-[var(--text)] opacity-0 transition duration-150 group-hover:opacity-100 group-focus:opacity-100">
                    {help}
                  </span>
                </span>
              </div>
              <div className={`font-display mt-2 text-3xl font-medium tracking-tight tabular-nums ${color}`}>
                {value}
              </div>
            </div>
          ))}
        </section>

        {s && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] py-3 text-xs text-[var(--text-2)]">
            <span className="font-mono-code tabular-nums">
              Shift elapsed: {elapsedHrs}h {elapsedMins}m · started {new Date(s.startedAt).toLocaleTimeString()}
            </span>
            <span className="font-mono-code flex items-center gap-2">
              <span title={gate?.sonarReason ?? 'No gate check recorded yet'}>
                SonarQube: {gate?.sonarStatus ?? '—'}
              </span>
              <span className="text-[var(--muted)]">·</span>
              <a
                href="https://sonarcloud.io/project/overview?id=saheli56_nightshift"
                target="_blank"
                rel="noreferrer"
                className="underline decoration-[var(--border-strong)] underline-offset-2 transition hover:text-[var(--text)]"
              >
                Dashboard
              </a>
            </span>
          </div>
        )}

        <nav className="flex items-center gap-6 border-b border-[var(--border)] pt-6" aria-label="View switch">
          {[
            ['findings', 'Findings'],
            ['logs', 'Shift log'],
            ['split', 'Split view'],
            ['about', 'How it works'],
          ].map(([id, label]) => (
            <button
              key={id}
              onClick={() => setActiveTab(id as 'findings' | 'logs' | 'split' | 'about')}
              className={`cursor-pointer border-b-2 pb-3 text-sm transition ${
                activeTab === id
                  ? 'border-[var(--text)] font-medium text-[var(--text)]'
                  : 'border-transparent text-[var(--muted)] hover:text-[var(--text-2)]'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <main className="py-8">
          {activeTab === 'findings' && (
            <div className="space-y-10">
              {s && <LatencyChart findings={s.findings} />}
              <FindingsPanel
                findings={s?.findings ?? []}
                fixAttempts={s?.fixAttempts ?? []}
                searchRef={searchRef}
                onNotify={notify}
              />
            </div>
          )}
          {activeTab === 'logs' && <LogPanel logs={data.logs} onNotify={notify} />}
          {activeTab === 'split' && (
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
              <FindingsPanel
                findings={s?.findings ?? []}
                fixAttempts={s?.fixAttempts ?? []}
                searchRef={searchRef}
                onNotify={notify}
              />
              <LogPanel logs={data.logs} onNotify={notify} />
            </div>
          )}
          {activeTab === 'about' && <AboutPanel />}
        </main>
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="font-mono-code fixed right-6 bottom-6 z-50 border border-[var(--border-strong)] bg-[var(--surface-raised)] px-3 py-1.5 text-xs text-[var(--text)]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
