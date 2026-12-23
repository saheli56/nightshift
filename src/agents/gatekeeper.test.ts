import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { checkSonarGate } from './gatekeeper.ts';

test('checkSonarGate queries public project without SONAR_TOKEN', async () => {
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ projectStatus: { status: 'OK' } }));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;

  const prevHost = process.env.SONAR_HOST_URL;
  const previous = process.env.SONAR_TOKEN;
  process.env.SONAR_HOST_URL = `http://127.0.0.1:${port}`;
  delete process.env.SONAR_TOKEN;
  try {
    const result = await checkSonarGate();
    assert.equal(result.checked, true);
    assert.equal(result.status, 'OK');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevHost === undefined) delete process.env.SONAR_HOST_URL;
    else process.env.SONAR_HOST_URL = prevHost;
    if (previous !== undefined) process.env.SONAR_TOKEN = previous;
  }
});

test('checkSonarGate parses OK and HTTP error responses', async () => {
  const server = http.createServer((req, res) => {
    if (req.url?.includes('error_key')) {
      res.writeHead(500);
      res.end('fail');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ projectStatus: { status: 'OK' } }));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;

  const prevHost = process.env.SONAR_HOST_URL;
  const prevToken = process.env.SONAR_TOKEN;
  const prevKey = process.env.SONAR_PROJECT_KEY;
  process.env.SONAR_HOST_URL = `http://127.0.0.1:${port}`;
  process.env.SONAR_TOKEN = 'test-token';

  try {
    process.env.SONAR_PROJECT_KEY = 'ok_key';
    const ok = await checkSonarGate();
    assert.equal(ok.checked, true);
    assert.equal(ok.status, 'OK');

    process.env.SONAR_PROJECT_KEY = 'error_key';
    const err = await checkSonarGate();
    assert.equal(err.checked, false);
    assert.equal(err.status, 'ERROR');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevHost === undefined) delete process.env.SONAR_HOST_URL;
    else process.env.SONAR_HOST_URL = prevHost;
    if (prevToken === undefined) delete process.env.SONAR_TOKEN;
    else process.env.SONAR_TOKEN = prevToken;
    if (prevKey === undefined) delete process.env.SONAR_PROJECT_KEY;
    else process.env.SONAR_PROJECT_KEY = prevKey;
  }
});

test('checkSonarGate handles unreachable host cleanly', async () => {
  const prevHost = process.env.SONAR_HOST_URL;
  const prevToken = process.env.SONAR_TOKEN;
  process.env.SONAR_HOST_URL = 'http://127.0.0.1:1';
  process.env.SONAR_TOKEN = 'test-token';
  try {
    const result = await checkSonarGate();
    assert.equal(result.checked, false);
    assert.equal(result.status, 'ERROR');
    assert.ok(result.reason.length > 0);
  } finally {
    if (prevHost === undefined) delete process.env.SONAR_HOST_URL;
    else process.env.SONAR_HOST_URL = prevHost;
    if (prevToken === undefined) delete process.env.SONAR_TOKEN;
    else process.env.SONAR_TOKEN = prevToken;
  }
});
