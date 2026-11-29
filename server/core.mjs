// API de ÓRBITA (sin dependencias). Funciona igual en servidor Node (server.mjs), Render y Vercel (api/index.mjs).
// Todas las llaves (contraseña del panel, GitHub, Planet) se leen de variables de entorno: nunca llegan al navegador.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { SCHEMA, validateItem, publicSchema } from './schema.mjs';
import { createStorage } from './storage.mjs';

export function createApi(root, env = process.env) {
  const storage = createStorage(root, env);
  const dataDir = path.join(root, 'data');
  const hosted = !!(env.VERCEL || env.RENDER || env.NETLIFY || env.NODE_ENV === 'production');

  // ---------- Secretos ----------
  const localAdminFile = path.join(dataDir, '.admin.json');
  const readLocalAdmin = () => { try { return JSON.parse(fs.readFileSync(localAdminFile, 'utf8')); } catch { return null; } };
  const pwConfigured = () => !!(env.ADMIN_PASSWORD || env.ADMIN_PASSWORD_HASH || readLocalAdmin()?.hash);
  let secret = env.SESSION_SECRET;
  if (!secret) {
    const f = path.join(dataDir, '.secret');
    try { secret = fs.readFileSync(f, 'utf8').trim(); } catch { secret = ''; }
    if (!secret && !env.VERCEL) { secret = crypto.randomBytes(32).toString('hex'); try { fs.writeFileSync(f, secret, { mode: 0o600 }); } catch { /* disco de solo lectura */ } }
    if (!secret) secret = crypto.createHash('sha256').update('orbita:' + (env.ADMIN_PASSWORD || env.ADMIN_PASSWORD_HASH || 'sin-clave')).digest('hex');
  }
  const scryptHash = (pw, salt = crypto.randomBytes(16).toString('hex')) => `scrypt$${salt}$${crypto.scryptSync(pw, salt, 64).toString('hex')}`;
  const verifyHash = (pw, stored) => { const [, salt, h] = String(stored).split('$'); if (!salt || !h) return false; const a = Buffer.from(crypto.scryptSync(pw, salt, 64).toString('hex')), b = Buffer.from(h); return a.length === b.length && crypto.timingSafeEqual(a, b); };
  const checkPassword = (pw) => {
    if (typeof pw !== 'string' || pw.length < 1 || pw.length > 200) return false;
    if (env.ADMIN_PASSWORD_HASH) return verifyHash(pw, env.ADMIN_PASSWORD_HASH);
    if (env.ADMIN_PASSWORD) { const a = crypto.createHash('sha256').update(pw).digest(), b = crypto.createHash('sha256').update(env.ADMIN_PASSWORD).digest(); return crypto.timingSafeEqual(a, b); }
    const l = readLocalAdmin(); return !!(l?.hash && verifyHash(pw, l.hash));
  };
  const sign = (payload) => { const b = Buffer.from(JSON.stringify(payload)).toString('base64url'); return b + '.' + crypto.createHmac('sha256', secret).update(b).digest('base64url'); };
  const verify = (tok) => { if (!tok || typeof tok !== 'string') return null; const [b, s] = tok.split('.'); if (!b || !s) return null; const e = crypto.createHmac('sha256', secret).update(b).digest('base64url'); if (e.length !== s.length || !crypto.timingSafeEqual(Buffer.from(e), Buffer.from(s))) return null; try { const p = JSON.parse(Buffer.from(b, 'base64url').toString()); return p.exp > Date.now() ? p : null; } catch { return null; } };

  // ---------- Utilidades HTTP ----------
  const send = (res, status, body, headers = {}) => {
    const isBuf = Buffer.isBuffer(body); const payload = isBuf || typeof body === 'string' ? body : JSON.stringify(body);
    res.writeHead(status, { 'Content-Type': isBuf ? headers['Content-Type'] : typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers });
    res.end(payload);
  };
  const cookies = (req) => Object.fromEntries(String(req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((x) => x[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
  const isHttps = (req) => req.headers['x-forwarded-proto'] === 'https' || req.socket?.encrypted;
  const ip = (req) => String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  const readBody = (req, limit = 3e6) => new Promise((resolve, reject) => {
    if (req.body !== undefined) return resolve(typeof req.body === 'string' ? req.body : Buffer.isBuffer(req.body) ? req.body.toString() : JSON.stringify(req.body));
    let n = 0; const chunks = []; req.on('data', (c) => { n += c.length; if (n > limit) { reject(Object.assign(new Error('Cuerpo demasiado grande'), { status: 413 })); req.destroy(); } else chunks.push(c); }); req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8'))); req.on('error', reject);
  });
  const json = async (req, limit) => { const t = await readBody(req, limit); try { return t ? JSON.parse(t) : {}; } catch { throw Object.assign(new Error('JSON inválido'), { status: 400 }); } };
  const buckets = new Map();
  const limited = (key, max, windowMs) => { const now = Date.now(); const b = buckets.get(key) || { n: 0, t: now }; if (now - b.t > windowMs) { b.n = 0; b.t = now; } b.n++; buckets.set(key, b); if (buckets.size > 5000) buckets.clear(); return b.n > max; };
  const session = (req) => verify(cookies(req).orbita_admin);
  const requireAdmin = (req) => {
    if (!session(req)) throw Object.assign(new Error('Inicia sesión en el panel'), { status: 401 });
    if (req.method !== 'GET') {
      if (req.headers['x-orbita-admin'] !== '1') throw Object.assign(new Error('Solicitud rechazada (falta encabezado de seguridad)'), { status: 403 });
      const origin = req.headers.origin; if (origin) { try { if (new URL(origin).host !== req.headers.host) throw 0; } catch { throw Object.assign(new Error('Origen no permitido'), { status: 403 }); } }
    }
  };
  const setCookie = (req, val, maxAge) => `orbita_admin=${val}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${isHttps(req) ? '; Secure' : ''}`;

  // ---------- CORS solo para el frontend propio y solo en rutas públicas ----------
  const FRONT = String(env.FRONTEND_ORIGIN || '').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean);
  const isPublicRoute = (a, b) => a === 'health' || a === 'tle' || a === 'planet' || (a === 'content' && !b);

  // ---------- Caches externas ----------
  const tleCache = new Map();

  return async function handle(req, res) {
    const url = new URL(req.url, 'http://x'); const parts = url.pathname.replace(/^\/+/, '').split('/').filter(Boolean); // ['api', ...]
    if (parts[0] !== 'api') return send(res, 404, { error: 'No encontrado' });
    const [, a, b, c] = parts.map(decodeURIComponent);
    const origin = req.headers.origin;
    if (origin && FRONT.includes(origin) && isPublicRoute(a, b)) { res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin'); }
    if (req.method === 'OPTIONS') {
      if (!(origin && FRONT.includes(origin) && isPublicRoute(a, b))) return send(res, 403, { error: 'Origen no permitido' });
      res.writeHead(204, { 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600', Vary: 'Origin' }); return res.end();
    }
    try {
      if (a === 'health') return send(res, 200, { ok: true, modo: storage.modo });
      // ----- Contenido público -----
      if (a === 'content' && req.method === 'GET' && !b) { const { data, version } = await storage.read(); return send(res, 200, data, { ETag: `"${version}"`, 'Cache-Control': 'public, max-age=15' }); }
      if (a === 'content' && req.method === 'GET' && b) { const { data } = await storage.read(); if (!SCHEMA[b]) return send(res, 404, { error: 'Colección desconocida' }); return send(res, 200, data[b] || []); }
      if (a === 'schema') return send(res, 200, publicSchema(), { 'Cache-Control': 'public, max-age=60' });
      // ----- Autenticación -----
      if (a === 'auth' && b === 'me') {
        const s = session(req); const local = !hosted;
        return send(res, 200, { autenticado: !!s, configurado: pwConfigured(), puedeConfigurar: !pwConfigured() && local && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip(req)), almacenamiento: { modo: storage.modo, efimero: storage.efimero, readonly: storage.readonly, repo: storage.repo }, planet: !!env.PLANET_API_KEY, sitioPublico: FRONT[0] || '' });
      }
      if (a === 'auth' && b === 'setup' && req.method === 'POST') {
        if (pwConfigured()) return send(res, 409, { error: 'La contraseña ya está configurada' });
        if (hosted || !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip(req))) return send(res, 403, { error: 'Solo se puede configurar desde la misma computadora (localhost). En Render/Vercel usa la variable ADMIN_PASSWORD.' });
        const { password } = await json(req, 2000); if (typeof password !== 'string' || password.length < 10) return send(res, 400, { error: 'Usa una contraseña de al menos 10 caracteres' });
        fs.mkdirSync(dataDir, { recursive: true }); fs.writeFileSync(localAdminFile, JSON.stringify({ hash: scryptHash(password), creado: new Date().toISOString() }), { mode: 0o600 });
        return send(res, 200, { ok: true }, { 'Set-Cookie': setCookie(req, sign({ exp: Date.now() + 8 * 3600e3 }), 28800) });
      }
      if (a === 'auth' && b === 'login' && req.method === 'POST') {
        if (limited('login:' + ip(req), 8, 15 * 60e3)) return send(res, 429, { error: 'Demasiados intentos. Espera 15 minutos.' });
        const { password } = await json(req, 2000);
        if (!pwConfigured()) return send(res, 503, { error: 'El panel no tiene contraseña configurada.' });
        if (!checkPassword(password)) { await new Promise((r) => setTimeout(r, 600)); return send(res, 401, { error: 'Contraseña incorrecta' }); }
        return send(res, 200, { ok: true }, { 'Set-Cookie': setCookie(req, sign({ exp: Date.now() + 8 * 3600e3 }), 28800) });
      }
      if (a === 'auth' && b === 'logout' && req.method === 'POST') return send(res, 200, { ok: true }, { 'Set-Cookie': setCookie(req, '', 0) });
      if (a === 'auth' && b === 'password' && req.method === 'POST') {
        requireAdmin(req); if (env.ADMIN_PASSWORD || env.ADMIN_PASSWORD_HASH) return send(res, 400, { error: 'La contraseña viene de una variable de entorno: cámbiala en tu servicio de hosting.' });
        const { actual, nueva } = await json(req, 2000); if (!checkPassword(actual)) return send(res, 401, { error: 'La contraseña actual no coincide' }); if (typeof nueva !== 'string' || nueva.length < 10) return send(res, 400, { error: 'Mínimo 10 caracteres' });
        fs.writeFileSync(localAdminFile, JSON.stringify({ hash: scryptHash(nueva), creado: new Date().toISOString() }), { mode: 0o600 }); return send(res, 200, { ok: true });
      }
      // ----- CRUD -----
      if (a === 'content' && b && ['POST', 'PUT', 'DELETE'].includes(req.method)) {
        requireAdmin(req); if (!SCHEMA[b]) return send(res, 404, { error: 'Colección desconocida' });
        const { data, version } = await storage.read(); const list = Array.isArray(data[b]) ? data[b] : (data[b] = []);
        const ids = new Set(list.map((x) => x.id)); let msg = '';
        if (req.method === 'POST' && !c) { if (SCHEMA[b].single && list.length) return send(res, 400, { error: 'Esta colección solo admite un elemento' }); const body = await json(req); const { item, errs } = validateItem(b, body, null, ids); if (errs.length) return send(res, 400, { error: 'Revisa los campos', detalles: errs }); list.push(item); msg = `agrega ${b}/${item.id}`; const v = await storage.write(data, msg, body._version || version); return send(res, 201, { ok: true, item, version: v }); }
        const idx = list.findIndex((x) => x.id === c); if (idx < 0) return send(res, 404, { error: 'Elemento no encontrado' });
        if (req.method === 'PUT') { const body = await json(req); const { item, errs } = validateItem(b, body, list[idx], ids); if (errs.length) return send(res, 400, { error: 'Revisa los campos', detalles: errs }); list[idx] = item; msg = `edita ${b}/${c}`; const v = await storage.write(data, msg, body._version || version); return send(res, 200, { ok: true, item, version: v }); }
        if (req.method === 'DELETE') { if (SCHEMA[b].single) return send(res, 400, { error: 'No se puede eliminar' }); list.splice(idx, 1); const v = await storage.write(data, `elimina ${b}/${c}`, url.searchParams.get('v') || version); return send(res, 200, { ok: true, version: v }); }
      }
      if (a === 'reorder' && req.method === 'POST') { requireAdmin(req); const { coleccion, ids } = await json(req); const { data } = await storage.read(); const list = data[coleccion]; if (!SCHEMA[coleccion] || !Array.isArray(list) || !Array.isArray(ids)) return send(res, 400, { error: 'Datos inválidos' }); const map = new Map(list.map((x) => [x.id, x])); const out = ids.map((i) => map.get(i)).filter(Boolean); list.forEach((x) => { if (!ids.includes(x.id)) out.push(x); }); data[coleccion] = out; const v = await storage.write(data, `reordena ${coleccion}`); return send(res, 200, { ok: true, version: v }); }
      // ----- Historial, respaldo e importación -----
      if (a === 'history' && !b && req.method === 'GET') { requireAdmin(req); return send(res, 200, await storage.history()); }
      if (a === 'history' && b && c === 'restore' && req.method === 'POST') { requireAdmin(req); const data = await storage.getVersion(b); if (!data?.misiones) return send(res, 400, { error: 'Versión inválida' }); const v = await storage.write(data, `restaura versión ${b.slice(0, 12)}`); return send(res, 200, { ok: true, version: v }); }
      if (a === 'export' && req.method === 'GET') { requireAdmin(req); const { data } = await storage.read(); return send(res, 200, JSON.stringify(data, null, 1), { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="orbita-contenido-${new Date().toISOString().slice(0, 10)}.json"` }); }
      if (a === 'import' && req.method === 'POST') {
        requireAdmin(req); const body = await json(req, 8e6); const errs = []; const out = { ...body };
        for (const col of Object.keys(SCHEMA)) { if (!Array.isArray(body[col])) { errs.push(`Falta la colección "${col}"`); continue; } const ids = new Set(); out[col] = body[col].map((it) => { const { item, errs: e } = validateItem(col, it, null, ids); ids.add(item.id); if (it.id && item.id !== it.id) item.id = it.id; e.forEach((x) => errs.push(`${col}/${it.id || '?'}: ${x}`)); return item; }); }
        if (errs.length) return send(res, 400, { error: 'El archivo tiene errores', detalles: errs.slice(0, 40) });
        out.meta = { ...(body.meta || {}), actualizado: new Date().toISOString() }; const v = await storage.write(out, 'importa respaldo completo'); return send(res, 200, { ok: true, version: v });
      }
      // ----- Imágenes -----
      if (a === 'upload' && req.method === 'POST') {
        requireAdmin(req); const { nombre, base64 } = await json(req, 4e6); const buf = Buffer.from(String(base64 || ''), 'base64');
        if (buf.length < 16 || buf.length > 2.5e6) return send(res, 400, { error: 'La imagen debe pesar menos de 2.5 MB' });
        const sig = buf.subarray(0, 12).toString('hex'); const ext = sig.startsWith('89504e47') ? 'png' : sig.startsWith('ffd8ff') ? 'jpg' : sig.startsWith('47494638') ? 'gif' : (sig.startsWith('52494646') && buf.subarray(8, 12).toString() === 'WEBP') ? 'webp' : null;
        if (!ext) return send(res, 400, { error: 'Formato no permitido (PNG, JPG, GIF o WebP)' });
        const name = `${String(nombre || 'imagen').toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'imagen'}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
        return send(res, 200, { ok: true, url: await storage.upload(name, buf) });
      }
      if (a === 'media' && b && /^[a-z0-9-]+\.(png|jpg|gif|webp)$/.test(b)) { const buf = await storage.media(b); if (!buf) return send(res, 404, { error: 'No encontrado' }); return send(res, 200, buf, { 'Content-Type': { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' }[b.split('.').pop()], 'Cache-Control': 'public, max-age=86400' }); }
      // ----- TLE (CelesTrak) -----
      if (a === 'tle') {
        const cat = url.searchParams.get('catnr') || '25544'; if (!/^\d{1,9}$/.test(cat)) return send(res, 400, { error: 'catnr inválido' });
        const hit = tleCache.get(cat); if (hit && Date.now() - hit.t < 2 * 3600e3) return send(res, 200, hit.txt, { 'Cache-Control': 'public, max-age=1800' });
        const r = await fetch(`https://celestrak.org/NORAD/elements/gp.php?CATNR=${cat}&FORMAT=TLE`, { headers: { 'User-Agent': 'orbita-educativo' } }); const txt = await r.text();
        if (!r.ok || !/^1 /m.test(txt)) return send(res, 502, { error: 'CelesTrak no respondió' }); tleCache.set(cat, { t: Date.now(), txt }); return send(res, 200, txt, { 'Cache-Control': 'public, max-age=1800' });
      }
      // ----- Planet (llave solo en el servidor) -----
      if (a === 'planet') {
        if (b === 'status') return send(res, 200, { configurado: !!env.PLANET_API_KEY });
        if (!env.PLANET_API_KEY) return send(res, 503, { error: 'Falta PLANET_API_KEY en las variables de entorno del servidor' });
        if (limited('planet:' + ip(req), 40, 60e3)) return send(res, 429, { error: 'Demasiadas consultas; espera un minuto' });
        const auth = 'Basic ' + Buffer.from(env.PLANET_API_KEY + ':').toString('base64');
        if (b === 'search' && req.method === 'POST') {
          const q = await json(req, 5000); const bb = (q.bbox || []).map(Number);
          if (bb.length !== 4 || bb.some((v) => !Number.isFinite(v)) || bb[0] >= bb[2] || bb[1] >= bb[3] || bb[2] - bb[0] > 15 || bb[3] - bb[1] > 15) return send(res, 400, { error: 'Área inválida (máximo 15° por lado)' });
          const d1 = String(q.desde || ''), d2 = String(q.hasta || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(d1) || !/^\d{4}-\d{2}-\d{2}$/.test(d2)) return send(res, 400, { error: 'Fechas inválidas' });
          const nubes = Math.min(1, Math.max(0, Number(q.nubes) || 0.3)); const [w, s, e, n] = bb;
          const body = { item_types: ['PSScene'], filter: { type: 'AndFilter', config: [
            { type: 'GeometryFilter', field_name: 'geometry', config: { type: 'Polygon', coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] } },
            { type: 'DateRangeFilter', field_name: 'acquired', config: { gte: `${d1}T00:00:00Z`, lte: `${d2}T23:59:59Z` } },
            { type: 'RangeFilter', field_name: 'cloud_cover', config: { lte: nubes } }] } };
          const r = await fetch('https://api.planet.com/data/v1/quick-search?_page_size=24&_sort=acquired%20desc', { method: 'POST', headers: { Authorization: auth, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
          if (!r.ok) return send(res, r.status === 401 ? 502 : 502, { error: `Planet respondió ${r.status}` });
          const j = await r.json(); return send(res, 200, { escenas: (j.features || []).slice(0, 24).map((f) => ({ id: f.id, tipo: f.properties?.item_type || 'PSScene', fecha: f.properties?.acquired || '', nubes: f.properties?.cloud_cover ?? 0, satelite: f.properties?.satellite_id || '' })) });
        }
        if (b === 'thumb' && c) {
          const id = decodeURIComponent(parts[3] || ''); if (!['PSScene', 'SkySatScene'].includes(c) || !/^[A-Za-z0-9_-]{5,80}$/.test(id)) return send(res, 400, { error: 'Parámetros inválidos' });
          const r = await fetch(`https://tiles.planet.com/data/v1/item-types/${c}/items/${id}/thumb?width=256`, { headers: { Authorization: auth } }); if (!r.ok) return send(res, 404, { error: 'Sin vista previa' });
          return send(res, 200, Buffer.from(await r.arrayBuffer()), { 'Content-Type': r.headers.get('content-type') || 'image/png', 'Cache-Control': 'public, max-age=86400' });
        }
      }
      return send(res, 404, { error: 'Ruta de API no encontrada' });
    } catch (e) {
      const status = e.status || 500; if (status >= 500) console.error('[api]', e);
      return send(res, status, { error: status >= 500 && !e.status ? 'Error interno del servidor' : e.message });
    }
  };
}
