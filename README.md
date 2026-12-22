# Nightwatch

Nightwatch is a small team of TypeScript agents that keeps probing a running REST API while you're away. It finds real crashes and edge-case bugs, saves minimal `curl` repros, hands fixes to **Tirion**, checks tests and **SonarQube Cloud**, and leaves a short morning report in `runs/morning-report.md`.

Built for the **WeMakeDevs Night Shift** hackathon.

## How it works

1. **Mapper** (`src/agents/mapper.ts`) reads an OpenAPI spec (`--spec`) or scans source files (`--source`) to find routes and generate edge-case probes. No routes are hardcoded.
2. **Prober** (`src/agents/prober.ts`) sends probes to `--target <url>`, catches 5xx crashes and bad numeric responses, tracks latency, deduplicates repeated failures, and records exact `curl` repros.
3. **Fixer** (`src/agents/fixer.ts`) prepares a focused fix prompt and runs `tirion --prompt` when `--autofix` is enabled.
4. **Gatekeeper** (`src/agents/gatekeeper.ts`) runs the test suite and checks the live SonarQube Cloud quality gate.
5. **Reporter** (`src/report/generate.ts`) writes `runs/morning-report.md` with what passed, what broke, what needs review, and how many restarts the run survived.

State is saved atomically to `state/checkpoint.json` after every probe, and agent events are recorded in `state/omega-memory.json` via `@future-agi/omega-memory`.

## Requirements

- Node.js >= 22.18
- Optional: `tirion` installed and signed in for live `--autofix` runs
- Optional: `SONAR_TOKEN` in `.env` for live SonarQube API checks from Gatekeeper

## Setup

```bash
npm install
cp .env.example .env
```

## Quick start

Run the included sample API in one terminal:

```bash
npm run target
```

Run a single Nightwatch sweep in a second terminal:

```bash
node src/index.ts --once --reset
```

Check the report:

```bash
cat runs/morning-report.md
```

Point Nightwatch at your own API:

```bash
node src/index.ts --target https://your-api.example.com --spec ./openapi.json --once
```

## Running the 6-hour shift

Leave the target API running and start Nightwatch with a duration slightly above 6 hours:

```bash
node src/index.ts --reset --hours 6.5 --interval 60000
```

Add `--autofix` if `tirion` is authenticated on your machine. Logs are written to `runs/night-shift.log` and the summary to `runs/morning-report.md`.

## Pull-the-plug test

1. Start `npm start`.
2. Stop the process mid-sweep (`Ctrl+C` or `kill -9 <pid>`).
3. Start `npm start` again.

Nightwatch loads `state/checkpoint.json`, logs `Resumed from checkpoint (resume #1, X/Y probes done)`, and continues from the next unfinished probe without repeating completed ones.

## Checks

```bash
npm run typecheck
npm test
npm run test:coverage
```

## Tools used

- **Omega** (`@future-agi/omega-memory`, `@future-agi/omega-core`, `@future-agi/omega-sdk`) for persistent session memory and orchestration dependencies.
- **Tirion** for headless code fixing (`tirion --prompt`) and development assistance.
- **SonarQube Cloud** for automated code quality and coverage checks on `main` via GitHub Actions.

## License

Apache-2.0
