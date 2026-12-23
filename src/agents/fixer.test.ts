import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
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
  assert.ok(result.prompt?.includes(sampleFinding.route));
});

test('runTirionFix reports failure cleanly when autofix binary fails', async () => {
  const prevPath = process.env.PATH;
  process.env.PATH = '';
  try {
    const result = await runTirionFix(sampleFinding, { enableAutofix: true, timeoutMs: 2000 });
    assert.equal(result.mode, 'tirion-headless');
    assert.equal(result.status, 'failed');
    assert.ok(typeof result.summary === 'string' && result.summary.length > 0);
  } finally {
    process.env.PATH = prevPath;
  }
});

test('runTirionFix captures git diff on successful headless run', async () => {
  const tmpBin = fs.mkdtempSync(path.join(os.tmpdir(), 'nw-fake-bin-'));
  const fakeTirion = path.join(tmpBin, 'tirion');
  const fakeGit = path.join(tmpBin, 'git');
  fs.writeFileSync(fakeTirion, '#!/bin/sh\necho "patched endpoint"\n', { mode: 0o755 });
  fs.writeFileSync(fakeGit, '#!/bin/sh\necho "diff --git a/a.js b/a.js\n+fixed"\n', { mode: 0o755 });
  const prevPath = process.env.PATH;
  process.env.PATH = `${tmpBin}:${prevPath ?? ''}`;
  try {
    const result = await runTirionFix(sampleFinding, { enableAutofix: true, timeoutMs: 5000 });
    assert.equal(result.mode, 'tirion-headless');
    assert.equal(result.status, 'applied');
    assert.equal(result.summary, 'patched endpoint');
    assert.ok(result.diff?.includes('+fixed'));
  } finally {
    process.env.PATH = prevPath;
    fs.rmSync(tmpBin, { recursive: true, force: true });
  }
});
