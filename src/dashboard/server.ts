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
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
};

function collectStaticAssets(rootDir: string): Map<string, string> {
  const assets = new Map<string, string>();
  if (!fs.existsSync(rootDir)) {
    return assets;
  }

  function walk(dir: string): void {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        const relative = `/${path.relative(rootDir, fullPath).replaceAll(path.sep, '/')}`;
        assets.set(relative, fullPath);
      }
    }
  }

  walk(rootDir);
  return assets;
}

const STATIC_ASSETS = collectStaticAssets(DIST_DIR);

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

  const assetPath = STATIC_ASSETS.get(reqPath) ?? STATIC_ASSETS.get('/index.html');
  if (!assetPath) {
    res.writeHead(503, { 'Content-Type': 'text/plain' });
    res.end('Dashboard not built yet. Run: npm run dashboard:build');
    return;
  }

  const ext = path.extname(assetPath);
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
  res.end(fs.readFileSync(assetPath));
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Nightwatch dashboard running at http://127.0.0.1:${PORT}`);
});
