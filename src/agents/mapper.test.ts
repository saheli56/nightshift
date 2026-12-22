import assert from 'node:assert/strict';
import test from 'node:test';
import { buildProbePlan } from './mapper.ts';

test('buildProbePlan discovers routes from target-app source', async () => {
  const { discoveredRoutes, probes } = await buildProbePlan({ sourceDir: 'target-app' });
  assert.ok(discoveredRoutes.length >= 5);
  assert.ok(probes.length > discoveredRoutes.length);
  const ids = new Set(probes.map((probe) => probe.id));
  assert.equal(ids.size, probes.length);
});
