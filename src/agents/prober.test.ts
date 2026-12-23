import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { runProbe } from './prober.ts';

function startTestServer(): Promise<{ url: string; close: () => Promise<void> }> {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      if (req.url === '/ok') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }
      if (req.url === '/crash') {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'boom' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ totalAmount: null }));
    });
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      resolve({
        url: `http://127.0.0.1:${port}`,
        close: () => new Promise<void>((done) => server.close(() => done())),
      });
    });
  });
}

test('runProbe handles ok, 500 crash, and null numeric anomaly', async () => {
  const server = await startTestServer();
  try {
    const okResult = await runProbe(server.url, {
      id: 'ok-probe',
      method: 'GET',
      path: '/ok',
      body: null,
      note: 'healthy',
    });
    assert.equal(okResult.ok, true);
    assert.equal(okResult.finding, null);

    const crashResult = await runProbe(server.url, {
      id: 'crash-probe',
      method: 'GET',
      path: '/crash',
      body: null,
      note: 'crash',
    });
    assert.equal(crashResult.ok, false);
    assert.equal(crashResult.status, 500);
    assert.ok(crashResult.finding?.reproCurl.includes('curl -i'));
    assert.ok(typeof crashResult.finding?.latencyMs === 'number');
    assert.ok(crashResult.finding?.signature?.includes('500'));

    const nullResult = await runProbe(server.url, {
      id: 'null-probe',
      method: 'POST',
      path: '/null-amount',
      body: { amount: 0 },
      note: 'null numeric',
    });
    assert.equal(nullResult.ok, false);
    assert.ok(nullResult.finding?.reason.includes('totalAmount'));
  } finally {
    await server.close();
  }
});

test('runProbe handles non-JSON response cleanly', async () => {
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('plain text ok');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  try {
    const result = await runProbe(`http://127.0.0.1:${port}`, {
      id: 'plain-probe',
      method: 'GET',
      path: '/text',
      body: null,
      note: 'non-json',
    });
    assert.equal(result.ok, true);
    assert.equal(result.status, 200);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('runProbe handles unreachable host as network failure', async () => {
  const result = await runProbe('http://127.0.0.1:1', {
    id: 'net-fail',
    method: 'GET',
    path: '/down',
    body: null,
    note: 'offline',
  });
  assert.equal(result.ok, false);
  assert.equal(result.status, 0);
  assert.ok(result.finding?.reason.includes('Request failed:'));
  assert.ok(typeof result.finding?.latencyMs === 'number');
  assert.ok(result.finding?.signature?.includes('|0|'));
});
