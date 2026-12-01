// Local development server: serves the app/ folder and the API from lib/handler.js.
// On Vercel, app/ is served as static files and api/index.js runs the same handler.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle, CASEWORKER_TOKEN } from '../lib/handler.js';

const APP_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const PORT = process.env.PORT || 8080;

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) return handle(req, res, url.pathname, url.searchParams);
  let p = decodeURIComponent(url.pathname); if (p === '/') p = '/index.html'; if (p === '/dashboard') p = '/dashboard.html';
  const file = path.normalize(path.join(APP_DIR, p));
  if (!file.startsWith(APP_DIR + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => {
  console.log(`Her Solution running on http://localhost:${PORT}`);
  console.log(`Caseworker dashboard: http://localhost:${PORT}/dashboard  (token: ${CASEWORKER_TOKEN})`);
  console.log(`AI: ${process.env.ANTHROPIC_API_KEY ? 'enabled' : 'disabled (set ANTHROPIC_API_KEY): offline guidance is used'}`);
});
