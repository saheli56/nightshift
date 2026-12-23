import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { buildProbePlan } from './mapper.ts';

test('buildProbePlan discovers routes from target-app source', async () => {
  const { discoveredRoutes, probes } = await buildProbePlan({ sourceDir: 'target-app' });
  assert.ok(discoveredRoutes.length >= 5);
  assert.ok(probes.length > discoveredRoutes.length);
  const ids = new Set(probes.map((probe) => probe.id));
  assert.equal(ids.size, probes.length);
});

test('buildProbePlan builds probes from local OpenAPI spec', async () => {
  const tmpFile = path.join(os.tmpdir(), `nightwatch-spec-${Date.now()}.json`);
  const spec = {
    paths: {
      '/items': {
        get: { parameters: [{ name: 'filter', in: 'query' }] },
        post: {
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  properties: {
                    name: { type: 'string' },
                    price: { type: 'number' },
                    tags: { type: 'array' },
                  },
                },
              },
            },
          },
        },
        invalid: {},
      },
    },
  };
  fs.writeFileSync(tmpFile, JSON.stringify(spec), 'utf8');
  try {
    const { discoveredRoutes, probes } = await buildProbePlan({ specPath: tmpFile });
    assert.equal(discoveredRoutes.length, 2);
    assert.ok(probes.some((p) => p.path.includes('filter=')));
    assert.ok(probes.some((p) => p.id.includes('price-num')));
    assert.ok(probes.some((p) => p.id.includes('tags-wrong-type')));
  } finally {
    fs.unlinkSync(tmpFile);
  }
});

test('buildProbePlan returns empty list for missing source dir', async () => {
  const result = await buildProbePlan({ sourceDir: path.join(os.tmpdir(), 'does-not-exist-nw') });
  assert.equal(result.discoveredRoutes.length, 0);
  assert.equal(result.probes.length, 0);
});

test('buildProbePlan fetches OpenAPI spec over HTTP and handles error status', async () => {
  const server = http.createServer((req, res) => {
    if (req.url === '/bad.json') {
      res.writeHead(404);
      res.end('missing');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ paths: { '/ping': { get: {} } } }));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  try {
    const ok = await buildProbePlan({ specPath: `http://127.0.0.1:${port}/ok.json` });
    assert.equal(ok.discoveredRoutes.length, 1);
    await assert.rejects(
      () => buildProbePlan({ specPath: `http://127.0.0.1:${port}/bad.json` }),
      /HTTP 404/
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
