import { buildProbePlan } from './agents/mapper.ts';
import { runProbe } from './agents/prober.ts';
import { runTirionFix } from './agents/fixer.ts';
import { checkSonarGate, runTestSuite } from './agents/gatekeeper.ts';
import { writeMorningReport } from './report/generate.ts';
import type { RunState } from './types.ts';
import { loadState, logEvent, recordOmegaEvent, resetState, saveState } from './utils/state.ts';

function readFlagValue(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index === -1 || index + 1 >= process.argv.length) {
    return undefined;
  }
  return process.argv[index + 1];
}

const TARGET_BASE_URL = (
  readFlagValue('--target') ??
  process.env.TARGET_BASE_URL ??
  'http://127.0.0.1:4000'
).replace(/\/$/, '');
const SPEC_PATH = readFlagValue('--spec') ?? process.env.OPENAPI_SPEC_PATH;
const SOURCE_DIR = readFlagValue('--source') ?? process.env.TARGET_SOURCE_DIR ?? 'target-app';
const SHIFT_DURATION_HOURS = Number(readFlagValue('--hours') ?? process.env.SHIFT_DURATION_HOURS ?? 6);
const PROBE_INTERVAL_MS = Number(readFlagValue('--interval') ?? process.env.FUZZ_INTERVAL_MS ?? 15_000);
const ENABLE_TIRION_AUTOFIX =
  process.argv.includes('--autofix') || process.env.ENABLE_TIRION_AUTOFIX === 'true';
const TIRION_TIMEOUT_MS = Number(process.env.TIRION_TIMEOUT_MS ?? 120_000);
const RUN_ONCE = process.argv.includes('--once');
const SHOULD_RESET = process.argv.includes('--reset');

let shuttingDown = false;
let sleepTimer: ReturnType<typeof setTimeout> | null = null;
let wakeSleep: (() => void) | null = null;

function handleShutdown(signal: string): void {
  shuttingDown = true;
  logEvent('system', `Received ${signal} — checkpoint saved, exiting cleanly.`);
  if (sleepTimer) {
    clearTimeout(sleepTimer);
    sleepTimer = null;
  }
  if (wakeSleep) {
    wakeSleep();
    wakeSleep = null;
  }
}

process.on('SIGINT', () => handleShutdown('SIGINT'));
process.on('SIGTERM', () => handleShutdown('SIGTERM'));

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    wakeSleep = resolve;
    sleepTimer = setTimeout(() => {
      sleepTimer = null;
      wakeSleep = null;
      resolve();
    }, ms);
  });
}

async function runSingleCycle(state: RunState): Promise<void> {
  if (state.phase === 'MAP' || state.plan.length === 0) {
    const plan = await buildProbePlan({ specPath: SPEC_PATH, sourceDir: SOURCE_DIR });
    state.plan = plan.probes;
    state.phase = 'PROBE';
    saveState(state);
    const summary = `Discovered ${plan.discoveredRoutes.length} routes and queued ${plan.probes.length} generic probes.`;
    logEvent('mapper', summary);
    await recordOmegaEvent('mapper', 'plan-created', summary);
  }

  for (const probe of state.plan) {
    if (shuttingDown) {
      return;
    }
    if (state.completedProbeIds.includes(probe.id)) {
      continue;
    }
    logEvent('prober', `Running probe ${probe.id} (${probe.method} ${probe.path})`);
    const result = await runProbe(TARGET_BASE_URL, probe);
    if (!result.ok && result.finding) {
      const incoming = result.finding;
      const existing = state.findings.find(
        (item) => item.signature && incoming.signature && item.signature === incoming.signature
      );
      if (existing) {
        existing.occurrences = (existing.occurrences ?? 1) + 1;
        existing.latencyMs = incoming.latencyMs;
        logEvent(
          'prober',
          `RECURRING failure in ${probe.id} (seen ${existing.occurrences}x): ${incoming.reason}`
        );
      } else {
        state.findings.push(incoming);
        logEvent('prober', `FAILURE in ${probe.id} (${incoming.latencyMs ?? 0}ms): ${incoming.reason}`);
        await recordOmegaEvent('prober', 'failure-detected', `${probe.id}: ${incoming.reason}`, [
          `status-${incoming.status}`,
        ]);
        const fixResult = await runTirionFix(incoming, {
          enableAutofix: ENABLE_TIRION_AUTOFIX,
          timeoutMs: TIRION_TIMEOUT_MS,
        });
        state.fixAttempts.push(fixResult);
        logEvent('fixer', `Fix step for ${probe.id}: ${fixResult.status} (${fixResult.mode})`);
        await recordOmegaEvent('fixer', 'fix-attempt', `${probe.id}: ${fixResult.status} (${fixResult.mode})`);
      }
    } else {
      logEvent('prober', `Probe ${probe.id} passed (HTTP ${result.status}).`);
    }
    state.completedProbeIds.push(probe.id);
    saveState(state);
  }

  if (shuttingDown) {
    return;
  }

  const tests = await runTestSuite();
  const sonar = await checkSonarGate();
  state.gateResults.push({
    checkedAt: new Date().toISOString(),
    testsPassed: tests.passed,
    sonarStatus: sonar.status,
    sonarReason: sonar.reason,
  });
  const gateSummary = `Tests: ${tests.passed ? 'PASSED' : 'FAILED'} | SonarQube: ${sonar.status}`;
  logEvent('gatekeeper', gateSummary);
  await recordOmegaEvent('gatekeeper', 'gate-check', gateSummary);

  state.cyclesCompleted += 1;
  state.phase = 'REPORT';
  saveState(state);

  const reportPath = writeMorningReport(state);
  logEvent('reporter', `Updated Morning Report at ${reportPath}`);
  await recordOmegaEvent('reporter', 'report-updated', `Morning Report written to ${reportPath}`);
}

async function main(): Promise<void> {
  if (SHOULD_RESET) {
    resetState();
    logEvent('system', 'Cleared previous checkpoint and Omega memory state.');
  }

  const { state, resumed } = loadState();
  if (resumed) {
    const resumeMsg = `Resumed from checkpoint (resume #${state.resumes}, ${state.completedProbeIds.length}/${state.plan.length} probes done).`;
    logEvent('system', resumeMsg);
    await recordOmegaEvent('system', 'resumed', resumeMsg);
  } else {
    const startMsg = `Starting fresh Nightwatch shift (target=${TARGET_BASE_URL}, hours=${SHIFT_DURATION_HOURS}).`;
    logEvent('system', startMsg);
    await recordOmegaEvent('system', 'started', startMsg);
  }
  saveState(state);

  const deadlineMs = Date.now() + SHIFT_DURATION_HOURS * 60 * 60 * 1000;

  while (!shuttingDown) {
    await runSingleCycle(state);
    if (RUN_ONCE || shuttingDown || Date.now() >= deadlineMs) {
      break;
    }
    state.completedProbeIds = [];
    state.phase = 'PROBE';
    saveState(state);
    logEvent(
      'system',
      `Cycle ${state.cyclesCompleted} complete. Sleeping ${PROBE_INTERVAL_MS}ms before next sweep.`
    );
    await sleep(PROBE_INTERVAL_MS);
  }

  logEvent('system', 'Nightwatch exited cleanly.');
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : 'Fatal error';
  logEvent('system', `Fatal error: ${message}`);
  process.exit(1);
});
