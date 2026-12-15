/**
 * Tiny static server for local development. ES modules do not load from file://,
 * so the app needs to be served over http. Serves an allow-list only, never the whole repo.
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyTokens, resolveTokens } from './tokens.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT) || 4173;
const tokens = resolveTokens({ SITE_URL: `http://localhost:${port}/`, ...process.env });

const ALLOWED = /^\/(index\.html|styles\.css|robots\.txt|sitemap\.xml|(?:src|assets)\/[\w./-]+)$/;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};
const TEMPLATED = new Set(['.html', '.txt', '.xml']);

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  const route = pathname === '/' ? '/index.html' : pathname;

  if (!ALLOWED.test(route) || route.includes('..')) {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    return;
  }

  try {
    const ext = path.extname(route);
    let body = await readFile(path.join(root, route));
    if (TEMPLATED.has(ext)) body = applyTokens(body.toString('utf8'), tokens);
    res.writeHead(200, { 'content-type': TYPES[ext] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
  }
}).listen(port, () => console.log(`EMI Fragility Audit: http://localhost:${port}/`));
