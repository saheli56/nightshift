import assert from 'node:assert/strict';
import test from 'node:test';
import { checkSonarGate } from './gatekeeper.ts';

test('checkSonarGate skips cleanly when SONAR_TOKEN is unset', async () => {
  const previous = process.env.SONAR_TOKEN;
  delete process.env.SONAR_TOKEN;
  try {
    const result = await checkSonarGate();
    assert.equal(result.checked, false);
    assert.equal(result.status, 'SKIPPED');
    assert.ok(result.url.includes('sonarcloud.io'));
  } finally {
    if (previous !== undefined) {
      process.env.SONAR_TOKEN = previous;
    }
  }
});
