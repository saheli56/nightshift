import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { CHECKPOINT_PATH, LOG_PATH } from '../utils/state.ts';
import type { RunState } from '../types.ts';

const PORT = Number(process.env.DASHBOARD_PORT ?? 4100);
const DIST_DIR = path.resolve('dashboard/dist');

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
};

function readCheckpoint(): RunState | null {
  if (!fs.existsSync(CHECKPOINT_PATH)) {
    return null;
  }
  try {
    return JSON.parse(fs.readFileSync(CHECKPOINT_PATH, 'utf8')) as RunState;
  } catch {
    return null;
  }
}

function readLogTail(lines = 240): string[] {
  if (!fs.existsSync(LOG_PATH)) {
    return [];
  }
  return fs.readFileSync(LOG_PATH, 'utf8').trim().split('\n').slice(-lines);
}

const server = http.createServer((req, res) => {
  const reqPath = (req.url ?? '/').split('?')[0];

  if (reqPath === '/api/state') {
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': 'http://127.0.0.1:5173',
    });
    res.end(JSON.stringify({ checkpoint: readCheckpoint(), logs: readLogTail() }));
    return;
  }

  const candidate = path.join(DIST_DIR, reqPath === '/' ? 'index.html' : reqPath);
  const safePath = candidate.startsWith(DIST_DIR) && fs.existsSync(candidate)
    ? candidate
    : path.join(DIST_DIR, 'index.html');

  if (!fs.existsSync(safePath)) {
    res.writeHead(503, { 'Content-Type': 'text/plain' });
    res.end('Dashboard not built yet. Run: npm run dashboard:build');
    return;
  }

  const ext = path.extname(safePath);
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
  res.end(fs.readFileSync(safePath));
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Nightwatch dashboard running at http://127.0.0.1:${PORT}`);
});
