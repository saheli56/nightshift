import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialState, loadState, logEvent, recordOmegaEvent, resetState, saveState } from './state.ts';

test('state helpers persist and increment resume count across restarts', async () => {
  resetState();
  const initial = loadState();
  assert.equal(initial.resumed, false);
  assert.equal(initial.state.resumes, 0);

  const state = createInitialState();
  state.phase = 'PROBE';
  state.completedProbeIds.push('probe-1');
  saveState(state);

  const reloaded = loadState();
  assert.equal(reloaded.resumed, true);
  assert.equal(reloaded.state.resumes, 1);
  assert.deepEqual(reloaded.state.completedProbeIds, ['probe-1']);

  logEvent('test', 'verified state helper');
  await recordOmegaEvent('test', 'unit-test', 'recorded from state.test.ts');
  await recordOmegaEvent('test', 'failure-detected', 'simulated high importance event');
});
