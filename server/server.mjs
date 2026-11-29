#!/usr/bin/env node
// Servidor de ÓRBITA: sirve el sitio estático y la API (/api/*). Sin dependencias: solo Node 18+.
// Uso local: npm start  →  http://localhost:3000   ·   Panel: http://localhost:3000/admin.html
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApi } from './core.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Carga opcional de .env (solo en desarrollo local; nunca subas .env al repositorio)
try { for (const line of fs.readFileSync(path.join(root, '.env'), 'utf8').split('\n')) { const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ''); } } catch { /* sin .env */ }

const api = createApi(root);
const PORT = Number(process.env.PORT) || 3000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.woff2': 'font/woff2' };
const BLOCK = [/^\/data\/\./, /^\/data\/history\//, /^\/server\//, /^\/api\//, /^\/scripts\//, /^\/\.(env|git)/, /^\/node_modules\//, /\.(mjs|env|lock)$/];
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://*.earthdata.nasa.gov; connect-src 'self' https://celestrak.org; frame-ancestors 'self'; base-uri 'self'; form-action 'self'";
const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()', 'Content-Security-Policy': CSP };

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'); let p = decodeURIComponent(u.pathname);
  if (p.startsWith('/api/')) return api(req, res);
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, SEC); return res.end(); }
  if (p === '/') p = '/index.html';
  if (p === '/admin') p = '/admin.html';
  if (BLOCK.some((r) => r.test(p))) { res.writeHead(404, SEC); return res.end('No encontrado'); }
  const file = path.normalize(path.join(root, p));
  if (!file.startsWith(root + path.sep)) { res.writeHead(400, SEC); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { ...SEC, 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('No encontrado'); }
    const ext = path.extname(file).toLowerCase(); const type = TYPES[ext]; if (!type) { res.writeHead(404, SEC); return res.end(); }
    const cache = /\/(vendor|assets)\//.test(p) ? 'public, max-age=604800' : ext === '.html' ? 'no-cache' : 'public, max-age=300';
    res.writeHead(200, { ...SEC, 'Content-Type': type, 'Content-Length': st.size, 'Cache-Control': cache });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
});
server.listen(PORT, () => {
  console.log(`\n  ÓRBITA — Laboratorio espacial\n  Sitio:  http://localhost:${PORT}\n  Panel:  http://localhost:${PORT}/admin.html\n`);
});
