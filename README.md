# NightShift Fuzzer

An autonomous overnight AI agent crew built for the **WeMakeDevs Night Shift Hackathon** (sponsored by **Sonar** and **Future AGI**).

While you sleep, **NightShift Fuzzer** hammers a running REST API with mutated edge-case payloads, captures real crashes with minimal `curl` repros, hands each crash to **Tirion** (`tirion --prompt`) to write a regression test and fix, gates changes with tests + **SonarQube Cloud**, and leaves a brutally honest **Morning Handover Report** waiting when you wake up.

## Architecture

```
Mapper (Omega) ──► Fuzzer (Omega) ──► Fixer (Tirion --prompt) ──► Gatekeeper (Tests + SonarQube) ──► Reporter (Morning Report)
       │                  │                    │                                │
       └──────────────────┴────────────────────┴── Atomic Checkpoint (state/checkpoint.json)
                                               └── Timestamped Log (runs/night-shift.log)
```

## Quick Start

1. **Install dependencies** (requires Node.js ≥ 22.18):
   ```bash
   npm install
   ```
2. **Copy environment config:**
   ```bash
   cp .env.example .env
   ```
3. **Start the target API (Terminal 1):**
   ```bash
   npm run target
   ```
4. **Start the Night Shift agent crew (Terminal 2):**
   ```bash
   npm start
   ```
   Run a single sweep for quick verification:
   ```bash
   node src/index.js --once
   ```
5. **View the Morning Report:**
   Open `runs/morning-report.md` (or regenerate with `npm run report`).

## Pull-the-Plug Test (Crash-Safe Resume)

1. Start `npm start`.
2. Kill the process mid-sweep (`Ctrl+C` or `kill -9 <pid>`).
3. Start `npm start` again.
4. Check `runs/night-shift.log` — it logs `Resumed from checkpoint (resume #1, X/10 probes done)` and continues from the next unfinished probe without repeating completed ones.

## Tools & Sponsors Used

- **Omega** (`@future-agi/omega-core`, `@future-agi/omega-sdk`, `@future-agi/omega-memory`) — agent orchestration & long-running workflow framework.
- **Tirion** (`tirion --prompt`) — used to build the project and invoked headlessly by the Fixer agent to generate fixes + regression tests.
- **SonarQube Cloud** — connected to `main` (`saheli56/nightshift`) and queried by the Gatekeeper agent.

## License

Apache-2.0
