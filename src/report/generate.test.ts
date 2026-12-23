import assert from 'node:assert/strict';
import test from 'node:test';
import { buildMorningReport } from './generate.ts';
import { createInitialState } from '../utils/state.ts';

test('buildMorningReport renders empty state cleanly', () => {
  const state = createInitialState();
  const report = buildMorningReport(state);
  assert.ok(report.includes('# Nightwatch — Morning Handover Report'));
  assert.ok(report.includes('No runtime failures caught in this run.'));
});

test('buildMorningReport renders recurring findings and latency', () => {
  const state = createInitialState();
  state.resumes = 1;
  state.cyclesCompleted = 2;
  state.findings.push({
    probeId: 'p1',
    route: 'GET /boom',
    status: 500,
    reason: 'Server crashed',
    note: 'crash',
    reproCurl: 'curl -i "http://127.0.0.1:4000/boom"',
    foundAt: '2026-12-22T00:00:00.000Z',
    latencyMs: 12,
    occurrences: 3,
  });
  state.fixAttempts.push({
    probeId: 'p1',
    mode: 'dry-run',
    status: 'queued-for-tirion',
    attemptedAt: '2026-12-22T00:00:00.000Z',
  });
  state.gateResults.push({
    checkedAt: '2026-12-22T00:00:00.000Z',
    testsPassed: true,
    sonarStatus: 'OK',
    sonarReason: 'passed',
  });

  const report = buildMorningReport(state);
  assert.ok(report.includes('(seen 3x)'));
  assert.ok(report.includes('12ms'));
  assert.ok(report.includes('PASSED'));
});

test('buildMorningReport notes failed tirion fix attempts honestly', () => {
  const state = createInitialState();
  state.fixAttempts.push({
    probeId: 'p2',
    mode: 'tirion-headless',
    status: 'failed',
    summary: 'timeout',
    attemptedAt: '2026-12-22T00:00:00.000Z',
  });
  const report = buildMorningReport(state);
  assert.ok(report.includes('1 Tirion fix attempt(s) failed'));
  assert.ok(report.includes('Not run yet'));
});
