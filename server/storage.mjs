// Almacenamiento del contenido. Dos modos:
//  - "archivo": data/content.json en disco (ideal en tu computadora o un servidor con disco persistente).
//  - "github": el archivo vive en tu repositorio de GitHub; cada cambio del panel es un commit (ideal en Render/Vercel).
import fs from 'node:fs/promises';
import fss from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function createStorage(root, env = process.env) {
  if (env.GITHUB_TOKEN && env.GITHUB_REPO) return githubStorage(root, env);
  return fileStorage(root, env);
}

function fileStorage(root, env) {
  const file = path.join(root, 'data', 'content.json');
  const histDir = path.join(root, 'data', 'history');
  const upDir = path.join(root, 'assets', 'uploads');
  const efimero = !!(env.VERCEL || env.RENDER || env.NETLIFY);
  const readonly = !!env.VERCEL; // el disco de Vercel es de solo lectura
  return {
    modo: 'archivo', efimero, readonly,
    async read() { const raw = await fs.readFile(file, 'utf8'); return { data: JSON.parse(raw), version: crypto.createHash('sha1').update(raw).digest('hex').slice(0, 12) }; },
    async write(data, mensaje, prevVersion) {
      if (readonly) throw Object.assign(new Error('Este despliegue es de solo lectura. Configura GITHUB_TOKEN y GITHUB_REPO para guardar cambios.'), { status: 503 });
      const cur = await this.read(); if (prevVersion && cur.version !== prevVersion) throw Object.assign(new Error('El contenido cambió mientras editabas. Recarga e intenta de nuevo.'), { status: 409 });
      await fs.mkdir(histDir, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      await fs.writeFile(path.join(histDir, `${stamp}.json`), JSON.stringify({ mensaje, fecha: new Date().toISOString(), data: cur.data }));
      const files = (await fs.readdir(histDir)).filter((f) => f.endsWith('.json')).sort();
      for (const f of files.slice(0, Math.max(0, files.length - 40))) await fs.unlink(path.join(histDir, f)).catch(() => {});
      const raw = JSON.stringify(data, null, 1); const tmp = file + '.tmp'; await fs.writeFile(tmp, raw); await fs.rename(tmp, file);
      return crypto.createHash('sha1').update(raw).digest('hex').slice(0, 12);
    },
    async history() {
      if (!fss.existsSync(histDir)) return [];
      const files = (await fs.readdir(histDir)).filter((f) => f.endsWith('.json')).sort().reverse().slice(0, 40);
      return Promise.all(files.map(async (f) => { try { const j = JSON.parse(await fs.readFile(path.join(histDir, f), 'utf8')); return { id: f.replace('.json', ''), fecha: j.fecha, mensaje: j.mensaje }; } catch { return { id: f, fecha: '', mensaje: '' }; } }));
    },
    async getVersion(id) { if (!/^[\w-]+$/.test(id)) throw new Error('ID inválido'); const j = JSON.parse(await fs.readFile(path.join(histDir, id + '.json'), 'utf8')); return j.data; },
    async upload(name, buf) { if (readonly) throw Object.assign(new Error('Solo lectura'), { status: 503 }); await fs.mkdir(upDir, { recursive: true }); await fs.writeFile(path.join(upDir, name), buf); return `assets/uploads/${name}`; },
    async media() { return null; },
  };
}

function githubStorage(root, env) {
  const repo = env.GITHUB_REPO; const branch = env.GITHUB_BRANCH || 'main'; const p = env.GITHUB_CONTENT_PATH || 'data/content.json';
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('GITHUB_REPO debe tener el formato usuario/repositorio');
  const api = (u, opt = {}) => fetch(`https://api.github.com/repos/${repo}${u}`, { ...opt, headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'orbita-admin', ...(opt.headers || {}) } });
  let cache = null, cacheT = 0;
  const getFile = async (filePath, ref = branch) => {
    const r = await api(`/contents/${filePath}?ref=${encodeURIComponent(ref)}`); if (!r.ok) throw Object.assign(new Error(`GitHub ${r.status} al leer ${filePath}`), { status: 502 });
    const j = await r.json(); let raw;
    if (j.content && j.encoding === 'base64') raw = Buffer.from(j.content, 'base64').toString('utf8');
    else { const rr = await api(`/git/blobs/${j.sha}`); const b = await rr.json(); raw = Buffer.from(b.content, 'base64').toString('utf8'); }
    return { raw, sha: j.sha };
  };
  return {
    modo: 'github', efimero: false, readonly: false, repo, branch,
    async read() {
      if (cache && Date.now() - cacheT < 15000) return cache;
      try { const { raw, sha } = await getFile(p); cache = { data: JSON.parse(raw), version: sha.slice(0, 12), sha }; cacheT = Date.now(); return cache; }
      catch (e) { const raw = await fs.readFile(path.join(root, 'data', 'content.json'), 'utf8'); return { data: JSON.parse(raw), version: 'local', sha: null, aviso: e.message }; }
    },
    async write(data, mensaje, prevVersion) {
      cache = null; const cur = await this.read(); if (prevVersion && cur.version !== prevVersion) throw Object.assign(new Error('El contenido cambió en GitHub mientras editabas. Recarga e intenta de nuevo.'), { status: 409 });
      const body = { message: `ÓRBITA admin: ${mensaje}`.slice(0, 200), content: Buffer.from(JSON.stringify(data, null, 1)).toString('base64'), branch, ...(cur.sha ? { sha: cur.sha } : {}) };
      const r = await api(`/contents/${p}`, { method: 'PUT', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } });
      if (!r.ok) throw Object.assign(new Error(`GitHub ${r.status}: no se pudo guardar (revisa permisos del token: Contents read/write)`), { status: 502 });
      const j = await r.json(); cache = null; return j.content.sha.slice(0, 12);
    },
    async history() {
      const r = await api(`/commits?path=${encodeURIComponent(p)}&sha=${encodeURIComponent(branch)}&per_page=30`); if (!r.ok) return [];
      return (await r.json()).map((c) => ({ id: c.sha, fecha: c.commit.author.date, mensaje: c.commit.message.split('\n')[0] }));
    },
    async getVersion(id) { if (!/^[a-f0-9]{7,40}$/.test(id)) throw new Error('ID inválido'); const { raw } = await getFile(p, id); return JSON.parse(raw); },
    async upload(name, buf) {
      const r = await api(`/contents/assets/uploads/${name}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: `ÓRBITA admin: sube imagen ${name}`, content: buf.toString('base64'), branch }) });
      if (!r.ok) throw Object.assign(new Error(`GitHub ${r.status} al subir la imagen`), { status: 502 }); return `api/media/${name}`;
    },
    async media(name) { const r = await api(`/contents/assets/uploads/${name}?ref=${encodeURIComponent(branch)}`); if (!r.ok) return null; const j = await r.json(); return Buffer.from(j.content || '', 'base64'); },
  };
}
