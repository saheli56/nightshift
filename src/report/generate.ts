import fs from 'node:fs';
import path from 'node:path';
import type { RunState } from '../types.ts';
import { CHECKPOINT_PATH, RUNS_DIR, ensureDirs } from '../utils/state.ts';

export function buildMorningReport(state: RunState): string {
  const fixedCount = state.fixAttempts.filter((item) => item.status === 'applied').length;
  const failedCount = state.fixAttempts.filter((item) => item.status === 'failed').length;
  const queuedCount = state.fixAttempts.filter((item) => item.status === 'queued-for-tirion').length;
  const lastGate = state.gateResults.at(-1) ?? null;

  const lines = [
    '# Nightwatch — Morning Handover Report',
    '',
    `> Generated at: ${new Date().toISOString()}`,
    `> Shift started: ${state.startedAt}`,
    `> Restarts survived: **${state.resumes}**`,
    `> Cycles completed: **${state.cyclesCompleted}**`,
    '',
    '## Summary',
    `- **Probes executed:** ${state.completedProbeIds.length}`,
    `- **Failures caught:** ${state.findings.length}`,
    `- **Tirion fixes applied:** ${fixedCount}`,
    `- **Queued for Tirion (dry-run):** ${queuedCount}`,
    `- **Fixes that failed (needs review):** ${failedCount}`,
    `- **Latest test suite:** ${lastGate ? (lastGate.testsPassed ? 'PASSED' : 'FAILED') : 'Not run yet'}`,
    `- **Latest SonarQube gate:** ${lastGate ? lastGate.sonarStatus : 'Not checked yet'}`,
    '',
    '## Findings',
  ];

  if (state.findings.length === 0) {
    lines.push('No runtime failures caught in this run.');
  } else {
    for (const finding of state.findings) {
      const seenText = finding.occurrences && finding.occurrences > 1 ? ` (seen ${finding.occurrences}x)` : '';
      const latencyText = typeof finding.latencyMs === 'number' ? ` · ${finding.latencyMs}ms` : '';
      lines.push(`### ${finding.probeId} — \`${finding.route}\`${seenText}${latencyText}`);
      lines.push(`- **Reason:** ${finding.reason}`);
      lines.push(`- **Repro:** \`${finding.reproCurl}\``);
      lines.push('');
    }
  }

  lines.push('## Notes');
  if (failedCount > 0) {
    lines.push(`- ${failedCount} Tirion fix attempt(s) failed — inspect \`state/checkpoint.json\`.`);
  }
  if (queuedCount > 0) {
    lines.push(
      `- ${queuedCount} finding(s) queued for Tirion autofix. Set \`ENABLE_TIRION_AUTOFIX=true\` once Tirion is authenticated.`
    );
  }
  if (failedCount === 0 && queuedCount === 0) {
    lines.push('- All queued work completed cleanly. Review the SonarQube Cloud dashboard before shipping.');
  }

  return `${lines.join('\n')}\n`;
}

export function writeMorningReport(state: RunState): string {
  ensureDirs();
  const reportPath = path.join(RUNS_DIR, 'morning-report.md');
  fs.writeFileSync(reportPath, buildMorningReport(state), 'utf8');
  return reportPath;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!fs.existsSync(CHECKPOINT_PATH)) {
    console.error('No checkpoint found at state/checkpoint.json. Run Nightwatch first.');
    process.exit(1);
  }
  const state = JSON.parse(fs.readFileSync(CHECKPOINT_PATH, 'utf8')) as RunState;
  const reportPath = writeMorningReport(state);
  console.log(`Morning report written to ${reportPath}`);
}
