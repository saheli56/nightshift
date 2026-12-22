import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTirionPrompt, runTirionFix } from './fixer.ts';

const sampleFinding = {
  probeId: 'sample-500',
  route: 'POST /api/items',
  status: 500,
  reason: 'Server crashed with HTTP 500: boom',
  note: 'test failure',
  reproCurl: 'curl -i -X POST "http://127.0.0.1:4000/api/items"',
  foundAt: '2026-12-22T00:00:00.000Z',
};

test('buildTirionPrompt includes route, reason, and repro', () => {
  const prompt = buildTirionPrompt(sampleFinding);
  assert.ok(prompt.includes(sampleFinding.route));
  assert.ok(prompt.includes(sampleFinding.reason));
  assert.ok(prompt.includes(sampleFinding.reproCurl));
});

test('runTirionFix queues finding in dry-run mode', async () => {
  const result = await runTirionFix(sampleFinding, { enableAutofix: false });
  assert.equal(result.mode, 'dry-run');
  assert.equal(result.status, 'queued-for-tirion');
  assert.equal(result.probeId, sampleFinding.probeId);
});
