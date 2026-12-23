const AGENTS = [
  ['Mapper', 'Reads an OpenAPI spec or scans route source files to build edge-case probes. No routes are hardcoded.'],
  ['Prober', 'Sends probes to the target API, catches HTTP 5xx crashes and bad numeric responses, tracks latency, and saves curl repros.'],
  ['Fixer', 'Builds a focused fix prompt and runs tirion --prompt when --autofix is enabled, capturing the git diff.'],
  ['Gatekeeper', 'Runs the test suite and checks the live SonarQube Cloud quality gate.'],
  ['Reporter', 'Writes runs/morning-report.md with cycles completed, resumes survived, deduplicated failures, and notes.'],
] as const;

const SPONSORS = [
  ['Omega', 'Encrypted session memory via @future-agi/omega-memory (FileMemoryStore) plus atomic checkpointing for crash-safe resume.'],
  ['Tirion', 'Headless coding agent invoked via tirion --prompt to draft patches and regression tests for real failures.'],
  ['SonarQube Cloud', 'Quality gate on main via secretless GitHub Actions CI, checking reliability, security, maintainability, and coverage.'],
] as const;

export function AboutPanel() {
  return (
    <div className="space-y-12">
      <section className="flex flex-col items-start justify-between gap-6 border-b border-[var(--border)] pb-8 sm:flex-row sm:items-center">
        <div className="max-w-2xl space-y-3">
          <h2 className="font-display text-lg font-medium text-[var(--text)]">What Nightwatch does</h2>
          <p className="text-sm leading-relaxed text-[var(--text-2)]">
            Static PR reviewers only read code. Nightwatch runs against a live REST API while you are away,
            finds real runtime failures and edge-case bugs, deduplicates repeats, saves minimal curl repros,
            hands fixes to Tirion, and checks tests and SonarQube before reporting back.
          </p>
        </div>
        <img
          src="/mascot.jpg"
          alt="Team Pikachu night-watch mascot doodle"
          className="mascot-blend h-28 w-28 shrink-0 object-contain opacity-90"
        />
      </section>

      <section className="border-b border-[var(--border)] pb-8">
        <h2 className="font-display mb-5 text-sm font-medium text-[var(--text)]">The 5 agents</h2>
        <div className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
          {AGENTS.map(([name, desc], index) => (
            <div key={name} className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-[40px_140px_1fr] sm:items-baseline">
              <span className="font-mono-code text-xs text-[var(--muted)]">0{index + 1}</span>
              <span className="text-sm font-medium text-[var(--text)]">{name}</span>
              <span className="text-sm text-[var(--text-2)]">{desc}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="border-b border-[var(--border)] pb-8">
        <h2 className="font-display mb-5 text-sm font-medium text-[var(--text)]">How the tools fit together</h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3 md:divide-x md:divide-[var(--border)]">
          {SPONSORS.map(([tool, role]) => (
            <div key={tool} className="first:md:pl-0 md:px-5 last:md:pr-0">
              <div className="text-sm font-medium text-[var(--text)]">{tool}</div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--text-2)]">{role}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-sm font-medium text-[var(--text)]">Run it on any API</h2>
        <pre className="font-mono-code overflow-x-auto border-l-2 border-[var(--border-strong)] py-2 pl-4 text-xs leading-6 text-[var(--text-2)]">
{`# Sample API (included)
npm run target
node src/index.ts --reset --hours 6.5 --interval 60000

# Any OpenAPI backend
node src/index.ts --reset --target https://your-api --spec ./openapi.json --once

# Crash-safe resume (after Ctrl+C or kill -9)
node src/index.ts --hours 6.5 --interval 60000`}
        </pre>
      </section>
    </div>
  );
}
