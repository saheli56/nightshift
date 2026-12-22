import http from 'node:http';
import { URL } from 'node:url';
import {
  applyDiscount,
  buildUserSlug,
  searchCatalog,
  splitBill,
  summarizeInvoice,
} from './logic.js';

const PORT = Number(process.env.TARGET_PORT || 4000);

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 100_000) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

async function handleRequest(req, res) {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/health') {
    sendJson(res, 200, { ok: true, service: 'nightshift-target-api' });
    return;
  }

  try {
    if (req.method === 'POST' && url.pathname === '/api/split-bill') {
      const body = await readJsonBody(req);
      const result = splitBill(body.total, body.people);
      sendJson(res, result.status, result);
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/discounts/apply') {
      const body = await readJsonBody(req);
      const result = applyDiscount(body.amount, body.percent);
      sendJson(res, result.status, result);
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/users/slug') {
      const body = await readJsonBody(req);
      const result = buildUserSlug(body.name);
      sendJson(res, result.status, result);
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/invoices/parse') {
      const body = await readJsonBody(req);
      const result = summarizeInvoice(body);
      sendJson(res, result.status, result);
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/search') {
      const q = url.searchParams.get('q') ?? '';
      const result = searchCatalog(q);
      sendJson(res, result.status, result);
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    const status = message === 'Invalid JSON body' || message === 'Payload too large' ? 400 : 500;
    sendJson(res, status, { error: message });
  }
}

const server = http.createServer((req, res) => {
  handleRequest(req, res).catch(() => {
    sendJson(res, 500, { error: 'Unexpected failure' });
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Target API listening on http://127.0.0.1:${PORT}`);
});
