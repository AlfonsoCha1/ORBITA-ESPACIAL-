// Panel de administración: agrega, edita, duplica, ordena y elimina contenido sin tocar el código.
import { $, $$, esc, toast, modal, download } from './core/util.js';

const root = $('#adm');
let ME = null, SCHEMA = null, DATA = null, VERSION = null, dirty = false;
const site = () => (ME?.sitioPublico ? ME.sitioPublico.replace(/\/?$/, '/') : './');

async function api(path, opt = {}) {
  const r = await fetch('api/' + path, { credentials: 'same-origin', ...opt, headers: { 'X-Orbita-Admin': '1', ...(opt.body ? { 'Content-Type': 'application/json' } : {}), ...(opt.headers || {}) } });
  const ct = r.headers.get('content-type') || ''; const body = ct.includes('json') ? await r.json() : await r.text();
  if (!r.ok) throw Object.assign(new Error(body?.error || `Error ${r.status}`), { status: r.status, detalles: body?.detalles });
  return body;
}

async function boot() {
  try { ME = await api('auth/me'); }
  catch { root.innerHTML = `<div class="login"><div class="card"><h1>Panel de administración</h1><p>El panel necesita el servidor de ÓRBITA. Estás viendo una versión estática (por ejemplo GitHub Pages o un archivo local).</p><ol class="small"><li>En tu computadora: instala Node.js 18+ y ejecuta <code>npm start</code> en la carpeta del proyecto.</li><li>Abre <code>http://localhost:3000/admin.html</code>.</li><li>O despliega en Render/Vercel (ver README) y define <code>ADMIN_PASSWORD</code>.</li></ol><a class="btn" href="./">Volver al sitio</a></div></div>`; return; }
  if (!ME.autenticado) return loginView();
  await loadAll(); shell(); route();
  window.addEventListener('hashchange', route);
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
}

function loginView() {
  const setup = !ME.configurado && ME.puedeConfigurar;
  root.innerHTML = `<div class="login"><form class="card" id="lf"><b style="font:800 30px var(--display)">ÓRBITA</b><p class="muted">Panel de administración</p>
    ${!ME.configurado && !setup ? `<div class="note">Este servidor no tiene contraseña de administrador. En Render o Vercel agrega la variable de entorno <code>ADMIN_PASSWORD</code> (y <code>SESSION_SECRET</code>) y reinicia el servicio.</div>` : `
    <label class="field"><span>${setup ? 'Crea una contraseña (mínimo 10 caracteres)' : 'Contraseña'}</span><input class="input" type="password" id="pw" autocomplete="${setup ? 'new-password' : 'current-password'}" required minlength="${setup ? 10 : 1}"></label>
    ${setup ? '<label class="field"><span>Repite la contraseña</span><input class="input" type="password" id="pw2" autocomplete="new-password" required></label><p class="small muted">Se guardará cifrada (scrypt) en data/.admin.json, solo en esta computadora.</p>' : ''}
    <button class="btn primary" style="width:100%">${setup ? 'Crear y entrar' : 'Entrar'}</button><p class="small" id="lerr" style="color:#ffb3c0"></p>`}
    <a class="small" href="./">← Volver al sitio</a></form></div>`;
  $('#lf')?.addEventListener('submit', async (e) => {
    e.preventDefault(); const pw = $('#pw').value;
    if (setup && pw !== $('#pw2').value) return ($('#lerr').textContent = 'Las contraseñas no coinciden');
    try { await api(setup ? 'auth/setup' : 'auth/login', { method: 'POST', body: JSON.stringify({ password: pw }) }); ME = await api('auth/me'); await loadAll(); shell(); route(); window.addEventListener('hashchange', route); }
    catch (err) { $('#lerr').textContent = err.message; }
  });
}

async function loadAll() {
  [SCHEMA, DATA] = await Promise.all([api('schema'), fetch('api/content', { cache: 'no-store' }).then(async (r) => { VERSION = (r.headers.get('etag') || '').replace(/"/g, ''); return r.json(); })]);
}

function shell() {
  const st = ME.almacenamiento;
  root.innerHTML = `<div class="adm" id="admw"><aside class="adm-side"><div class="brand"><b>ÓRBITA</b><span>Panel de administración</span></div>
    <a href="#/" data-nav="">Resumen</a><h4>Contenido</h4>${Object.entries(SCHEMA).map(([k, s]) => `<a href="#/c/${k}" data-nav="c/${k}"><span>${s.icono || ''} ${esc(s.titulo)}</span><small>${(DATA[k] || []).length}</small></a>`).join('')}
    <h4>Herramientas</h4><a href="#/historial" data-nav="historial">Historial y restauración</a><a href="#/respaldo" data-nav="respaldo">Respaldo e importación</a><a href="#/cuenta" data-nav="cuenta">Cuenta y seguridad</a><a href="${esc(site())}" target="_blank" rel="noopener">Ver el sitio ↗</a><button class="lnk" id="out">Cerrar sesión</button></aside>
    <main class="adm-main"><div class="adm-top"><button class="btn sm adm-burger" id="bg">☰ Menú</button><span class="chip ${st.modo === 'github' ? 'green' : st.readonly ? 'pink' : st.efimero ? 'orange' : 'green'}">Almacenamiento: ${st.modo === 'github' ? 'GitHub (' + esc(st.repo) + ')' : st.readonly ? 'solo lectura' : st.efimero ? 'archivo temporal' : 'archivo local'}</span></div><div id="view"></div></main></div>`;
  $('#out').addEventListener('click', async () => { await api('auth/logout', { method: 'POST' }); location.reload(); });
  $('#bg').addEventListener('click', () => $('#admw').classList.toggle('open'));
  $('.adm-side').addEventListener('click', (e) => { if (e.target.closest('a')) $('#admw').classList.remove('open'); });
}

function route() {
  if (dirty && !confirmLeave()) return;
  const h = location.hash.replace(/^#\/?/, ''); const [p1, p2, p3] = h.split('/');
  $$('.adm-side [data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === (p1 === 'c' ? `c/${p2}` : p1 || '')));
  const v = $('#view');
  if (p1 === 'c' && SCHEMA[p2]) return p3 ? editor(v, p2, p3 === 'nuevo' ? null : decodeURIComponent(p3)) : list(v, p2);
  if (p1 === 'historial') return historial(v);
  if (p1 === 'respaldo') return respaldo(v);
  if (p1 === 'cuenta') return cuenta(v);
  resumen(v);
}
const confirmLeave = () => { if (window.__leaveOK) { window.__leaveOK = false; dirty = false; return true; } const ok = window.confirm ? window.confirm('Tienes cambios sin guardar. ¿Salir de todos modos?') : true; if (ok) dirty = false; return ok; };

function resumen(v) {
  const st = ME.almacenamiento;
  v.innerHTML = `<h1>Resumen</h1>
    ${ME.sitioPublico && st.modo !== 'github' ? `<div class="note" style="margin-bottom:14px"><b>Importante:</b> el sitio público (${esc(ME.sitioPublico)}) se publica desde GitHub. Para que lo que guardes aquí aparezca allá, agrega <code>GITHUB_TOKEN</code> en las variables de entorno de este servidor en Render.</div>` : ''}
    ${st.modo !== 'github' && st.efimero ? `<div class="note" style="margin-bottom:14px"><b>Atención:</b> este servidor guarda en un disco temporal. Los cambios se perderán al reiniciar. Configura <code>GITHUB_TOKEN</code> y <code>GITHUB_REPO</code> para que cada cambio se guarde como commit en tu repositorio.</div>` : ''}
    ${st.readonly ? '<div class="note" style="margin-bottom:14px">Modo solo lectura: configura GITHUB_TOKEN y GITHUB_REPO en Vercel para poder guardar.</div>' : ''}
    <div class="cards">${Object.entries(SCHEMA).map(([k, s]) => `<a class="card link" href="#/c/${k}"><div class="row between"><h3 style="margin:0">${s.icono || ''} ${esc(s.titulo)}</h3><b style="font:800 1.6rem var(--display);color:var(--neon-green)">${(DATA[k] || []).length}</b></div></a>`).join('')}</div>
    <div class="grid2" style="margin-top:16px"><div class="card"><h3>Cómo funciona</h3><ul class="small"><li>Elige una colección a la izquierda, edita y guarda.${ME.sitioPublico ? ' El sitio público se actualiza solo en 1–2 minutos (cada guardado es un commit en GitHub y Render lo vuelve a publicar).' : ' El sitio usa los cambios de inmediato.'}</li><li>Cada guardado crea una versión: puedes volver atrás en "Historial".</li><li>Los textos admiten <code>**negritas**</code> y enlaces <code>[texto](https://…)</code>.</li><li>Las fechas de verificación ayudan a saber qué datos revisar.</li></ul></div>
    <div class="card"><h3>Integraciones</h3><p class="small">Planet API: <b style="color:${ME.planet ? 'var(--neon-green)' : 'var(--warm-orange)'}">${ME.planet ? 'configurada' : 'sin llave'}</b>${ME.planet ? '' : ' — agrega <code>PLANET_API_KEY</code> en las variables de entorno del servidor.'}</p><p class="small">Las llaves nunca se muestran aquí ni llegan al navegador.</p></div></div>`;
}

const label = (col, it) => it?.[SCHEMA[col].label] || it?.nombre || it?.titulo || it?.id;
const PREVIEW = { juegos: (id) => `#/juegos?j=${id}`, examenes: (id) => `#/juegos?examen=${id}`, misiones: (id) => `#/misiones?m=${id}`, agencias: (id) => `#/misiones?a=${id}`, planetas: (id) => `#/explorar?mundo=${id}`, lecciones: (id) => `#/aprender?leccion=${id}`, relampago: (id) => `#/aprender?relampago=${id}`, proyectos: (id) => `#/proyectos?p=${id}`, casosTierra: (id) => `#/tierra?caso=${id}`, temas: (id) => `#/carrera?ver=mapa&t=${id}`, glosario: (id) => `#/aprender?ver=glosario&t=${id}`, fuentes: () => '#/fuentes', novedades: () => '#/inicio', sitio: () => '#/regalo', trayectoria: () => '#/carrera?ver=camino', ecosistema: () => '#/carrera?ver=ecosistema', oportunidades: () => '#/carrera?ver=ecosistema', roles: () => '#/carrera?ver=roles', exoplanetas: () => '#/explorar?ver=exoplanetas', lunas: () => '#/explorar', hitos: () => '#/misiones', modulos: () => '#/aprender' };

function list(v, col) {
  const S = SCHEMA[col]; let items = (DATA[col] || []).slice();
  v.innerHTML = `<div class="row between gap wrap"><h1 style="margin:0">${S.icono || ''} ${esc(S.titulo)}</h1>${S.single ? '' : `<a class="btn primary" href="#/c/${col}/nuevo">+ Agregar</a>`}</div>
    <div class="row gap wrap" style="margin:14px 0"><input class="input" id="q" type="search" placeholder="Buscar en ${items.length} elementos…" style="max-width:380px"><span class="small muted">Arrastra ↕ para reordenar (el orden se usa en el sitio).</span></div>
    <div class="card" style="padding:0" id="rows"></div>`;
  const draw = () => { const q = $('#q').value.toLowerCase(); $('#rows').innerHTML = items.filter((it) => !q || JSON.stringify(it).toLowerCase().includes(q)).map((it) => `<div class="adm-row" draggable="${!q}" data-id="${esc(it.id)}"><div><b>${esc(label(col, it))}</b><small>${esc(it.id)}${it.verificado ? ' · verificado ' + esc(it.verificado) : ''}</small></div><div class="row gap"><a class="btn sm" href="#/c/${col}/${encodeURIComponent(it.id)}">Editar</a>${S.single ? '' : `<button class="btn sm ghost" data-dup="${esc(it.id)}">Duplicar</button><button class="btn sm danger" data-del="${esc(it.id)}">Eliminar</button>`}</div></div>`).join('') || '<p class="empty">Sin elementos.</p>'; };
  $('#q').addEventListener('input', draw); draw();
  let dragId = null;
  $('#rows').addEventListener('dragstart', (e) => { dragId = e.target.closest('[data-id]')?.dataset.id; });
  $('#rows').addEventListener('dragover', (e) => e.preventDefault());
  $('#rows').addEventListener('drop', async (e) => { e.preventDefault(); const to = e.target.closest('[data-id]')?.dataset.id; if (!dragId || !to || dragId === to) return; const a = items.findIndex((x) => x.id === dragId), b = items.findIndex((x) => x.id === to); const [m] = items.splice(a, 1); items.splice(b, 0, m); draw(); try { await api('reorder', { method: 'POST', body: JSON.stringify({ coleccion: col, ids: items.map((x) => x.id) }) }); DATA[col] = items; toast('Orden guardado'); } catch (err) { toast(err.message, 'err'); } });
  $('#rows').addEventListener('click', async (e) => {
    const del = e.target.closest('[data-del]')?.dataset.del, dup = e.target.closest('[data-dup]')?.dataset.dup;
    if (del) { const m = modal(`<p>¿Eliminar <b>${esc(label(col, items.find((x) => x.id === del)))}</b>? Podrás recuperarlo desde el historial.</p><div class="row gap"><button class="btn danger" id="y">Eliminar</button><button class="btn" id="n">Cancelar</button></div>`, { title: 'Confirmar' });
      $('#n', m.el).onclick = m.close; $('#y', m.el).onclick = async () => { try { const r = await api(`content/${col}/${encodeURIComponent(del)}`, { method: 'DELETE' }); VERSION = r.version; DATA[col] = DATA[col].filter((x) => x.id !== del); items = DATA[col].slice(); m.close(); draw(); toast('Eliminado'); updateCounts(); } catch (err) { toast(err.message, 'err'); } }; }
    if (dup) { const src = items.find((x) => x.id === dup); try { const copyIt = JSON.parse(JSON.stringify(src)); delete copyIt.id; copyIt[S.label] = (copyIt[S.label] || '') + ' (copia)'; const r = await api(`content/${col}`, { method: 'POST', body: JSON.stringify(copyIt) }); DATA[col].push(r.item); VERSION = r.version; location.hash = `#/c/${col}/${encodeURIComponent(r.item.id)}`; toast('Duplicado'); updateCounts(); } catch (err) { toast(err.message, 'err'); } }
  });
}
function updateCounts() { $$('.adm-side a[data-nav^="c/"]').forEach((a) => { const k = a.dataset.nav.slice(2); a.querySelector('small').textContent = (DATA[k] || []).length; }); }

// ---------- Formularios ----------
function fieldHTML(f, val, name) {
  const lab = `<span>${esc(f.l)}${f.req ? ' *' : ''}</span>${f.h && f.t !== 'repeater' ? `<small class="help">${esc(f.h)}</small>` : ''}`; const v = val ?? '';
  switch (f.t) {
    case 'id': return v ? `<label class="field">${lab}<input class="input mono" value="${esc(v)}" disabled></label>` : `<label class="field"><span>ID (opcional; se genera del nombre)</span><input class="input mono" data-n="${name}" data-t="text" pattern="[a-z0-9-]*" placeholder="ej. mi-mision"></label>`;
    case 'textarea': return `<label class="field">${lab}<textarea class="input" data-n="${name}" data-t="text" rows="${String(v).length > 300 ? 7 : 3}">${esc(v)}</textarea></label>`;
    case 'number': return `<label class="field">${lab}<input class="input" type="number" step="any" data-n="${name}" data-t="number" value="${esc(v)}"></label>`;
    case 'date': return `<label class="field">${lab}<input class="input" type="date" data-n="${name}" data-t="text" value="${esc(v)}"></label>`;
    case 'url': case 'image': return `<label class="field">${lab}<div class="row gap"><input class="input" type="text" inputmode="url" data-n="${name}" data-t="text" value="${esc(v)}" placeholder="https://…">${f.t === 'image' ? `<label class="btn sm">Subir<input type="file" accept="image/*" hidden data-up="${name}"></label>` : ''}</div></label>`;
    case 'color': return `<label class="field">${lab}<div class="row gap"><input type="color" data-sync="${name}" value="${esc(v || '#8B5CF6')}" style="width:52px;height:44px;border:0;background:none"><input class="input mono" data-n="${name}" data-t="text" value="${esc(v)}"></div></label>`;
    case 'bool': return `<label class="switch"><input type="checkbox" data-n="${name}" data-t="bool" ${v ? 'checked' : ''}><span></span> ${esc(f.l)}</label>`;
    case 'select': return `<label class="field">${lab}<select class="input" data-n="${name}" data-t="text"><option value="">—</option>${f.opts.map((o) => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
    case 'tags': return `<label class="field">${lab}<input class="input" data-n="${name}" data-t="tags" value="${esc((v || []).join(', '))}" placeholder="separadas, por, comas"></label>`;
    case 'numlist': return `<label class="field">${lab}<input class="input mono" data-n="${name}" data-t="numlist" value="${esc((v || []).join(', '))}"></label>`;
    case 'list': return `<label class="field">${lab}<textarea class="input" data-n="${name}" data-t="list" rows="4">${esc((v || []).join('\n'))}</textarea></label>`;
    case 'ref': { const opts = DATA[f.ref] || []; return `<label class="field">${lab}<select class="input" data-n="${name}" data-t="text"><option value="">—</option>${opts.map((o) => `<option value="${esc(o.id)}" ${o.id === v ? 'selected' : ''}>${esc(label(f.ref, o))}</option>`).join('')}</select></label>`; }
    case 'refs': { const opts = DATA[f.ref] || []; const sel = new Set(v || []); return `<div class="field">${lab}<div class="refs" data-n="${name}" data-t="refs">${opts.map((o) => `<label><input type="checkbox" value="${esc(o.id)}" ${sel.has(o.id) ? 'checked' : ''}> ${esc(label(f.ref, o))}</label>`).join('')}</div></div>`; }
    case 'group': return `<fieldset data-group="${name}"><legend>${esc(f.l)}</legend><div class="grid2">${f.fields.map((sf) => fieldHTML(sf, v?.[sf.k], `${name}.${sf.k}`)).join('')}</div></fieldset>`;
    case 'repeater': return `<fieldset data-rep="${name}"><legend>${esc(f.l)} <span class="muted small">(${(v || []).length})</span></legend>${f.h ? `<p class="help">${esc(f.h)}</p>` : ''}<div class="rep-list">${(v || []).map((it, i) => repItem(f, it, name, i)).join('')}</div><button type="button" class="btn sm" data-add="${name}">+ Agregar</button></fieldset>`;
    default: return `<label class="field">${lab}<input class="input" data-n="${name}" data-t="text" value="${esc(v)}"></label>`;
  }
}
const repItem = (f, it, name, i) => `<div class="rep-item"><div class="rep-bar"><b class="small">#${i + 1}</b><div class="row gap"><button type="button" class="btn sm ghost" data-up-i>↑</button><button type="button" class="btn sm ghost" data-dn-i>↓</button><button type="button" class="btn sm danger" data-rm-i>Quitar</button></div></div>${f.fields.map((sf) => fieldHTML(sf, it?.[sf.k], `${name}[].${sf.k}`)).join('')}</div>`;

function collect(form, S) {
  const read = (el) => { const t = el.dataset.t; if (t === 'bool') return el.checked; if (t === 'number') return el.value === '' ? '' : Number(el.value); if (t === 'tags' || t === 'numlist') return el.value.split(',').map((x) => x.trim()).filter(Boolean); if (t === 'list') return el.value.split('\n').map((x) => x.trim()).filter(Boolean); if (t === 'refs') return $$('input:checked', el).map((x) => x.value); return el.value; };
  const out = {};
  for (const f of S.fields) {
    if (f.t === 'group') { const g = $(`[data-group="${f.k}"]`, form); out[f.k] = {}; f.fields.forEach((sf) => { const el = $(`[data-n="${f.k}.${sf.k}"]`, g); if (el) out[f.k][sf.k] = read(el); }); }
    else if (f.t === 'repeater') { const r = $(`[data-rep="${f.k}"]`, form); out[f.k] = $$('.rep-item', r).map((item) => { const o = {}; f.fields.forEach((sf) => { const el = $(`[data-n="${f.k}[].${sf.k}"]`, item); if (el) o[sf.k] = read(el); }); return o; }); }
    else { const el = $(`[data-n="${f.k}"]`, form); if (el) out[f.k] = read(el); }
  }
  return out;
}

function editor(v, col, id) {
  const S = SCHEMA[col]; const it = id ? (DATA[col] || []).find((x) => x.id === id) : null;
  if (id && !it) { v.innerHTML = '<p class="empty">No encontrado.</p>'; return; }
  const prev = it && PREVIEW[col] ? site() + PREVIEW[col](it.id) : null;
  v.innerHTML = `<a class="small" href="#/c/${col}">← ${esc(S.titulo)}</a><div class="row between gap wrap"><h1 style="margin:8px 0">${it ? esc(label(col, it)) : 'Nuevo elemento'}</h1>${prev ? `<a class="btn sm" href="${esc(prev)}" target="_blank">Ver en el sitio ↗</a>` : ''}</div>
    <form class="adm-form card" id="ef" novalidate>${S.fields.map((f) => fieldHTML(f, it?.[f.k], f.k)).join('')}<div class="err-list" id="errs"></div>
    <div class="sticky-actions"><button class="btn primary" type="submit">${it ? 'Guardar cambios' : 'Crear'}</button><a class="btn" href="#/c/${col}" id="cancel">Cancelar</a></div></form>`;
  const form = $('#ef'); dirty = false;
  form.addEventListener('input', (e) => { dirty = true; if (e.target.dataset.sync) $(`[data-n="${e.target.dataset.sync}"]`, form).value = e.target.value; });
  $('#cancel').addEventListener('click', () => { window.__leaveOK = true; });
  form.addEventListener('click', (e) => {
    const add = e.target.closest('[data-add]')?.dataset.add; if (add) { const f = S.fields.find((x) => x.k === add); const list = $(`[data-rep="${add}"] .rep-list`, form); list.insertAdjacentHTML('beforeend', repItem(f, {}, add, list.children.length)); dirty = true; }
    const item = e.target.closest('.rep-item'); if (!item) return;
    if (e.target.closest('[data-rm-i]')) { item.remove(); dirty = true; }
    if (e.target.closest('[data-up-i]') && item.previousElementSibling) { item.parentNode.insertBefore(item, item.previousElementSibling); dirty = true; }
    if (e.target.closest('[data-dn-i]') && item.nextElementSibling) { item.parentNode.insertBefore(item.nextElementSibling, item); dirty = true; }
  });
  form.addEventListener('change', async (e) => { const up = e.target.dataset.up; if (!up) return; const f = e.target.files[0]; if (!f) return; if (f.size > 2.4e6) return toast('Máximo 2.4 MB', 'err'); const b64 = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1]); fr.readAsDataURL(f); }); try { const r = await api('upload', { method: 'POST', body: JSON.stringify({ nombre: f.name, base64: b64 }) }); $(`[data-n="${up}"]`, form).value = r.url; dirty = true; toast('Imagen subida'); } catch (err) { toast(err.message, 'err'); } });
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const body = collect(form, S); body._version = VERSION; $('#errs').innerHTML = '';
    try {
      const r = it ? await api(`content/${col}/${encodeURIComponent(it.id)}`, { method: 'PUT', body: JSON.stringify(body) }) : await api(`content/${col}`, { method: 'POST', body: JSON.stringify(body) });
      VERSION = r.version; const list = DATA[col] || (DATA[col] = []); const i = list.findIndex((x) => x.id === r.item.id); if (i >= 0) list[i] = r.item; else list.push(r.item);
      dirty = false; toast('Guardado ✓'); updateCounts(); if (!it) { window.__leaveOK = true; location.hash = `#/c/${col}/${encodeURIComponent(r.item.id)}`; } else editor(v, col, r.item.id);
    } catch (err) {
      if (err.status === 409) { $('#errs').innerHTML = `<p>${esc(err.message)}</p><button type="button" class="btn sm" id="rl">Recargar datos</button>`; $('#rl').onclick = async () => { await loadAll(); toast('Datos recargados; vuelve a aplicar tus cambios'); }; }
      else $('#errs').innerHTML = `<p><b>${esc(err.message)}</b></p>${(err.detalles || []).map((d) => `<div>• ${esc(d)}</div>`).join('')}`;
      if (err.status === 401) setTimeout(() => location.reload(), 1500);
    }
  });
}

async function historial(v) {
  v.innerHTML = '<h1>Historial y restauración</h1><p class="muted">Cada guardado crea una versión. Restaurar crea una nueva versión con el contenido anterior (no se pierde nada).</p><div class="card" id="hl"><p class="muted">Cargando…</p></div>';
  try { const h = await api('history'); $('#hl').innerHTML = h.length ? h.map((x) => `<div class="adm-row"><div><b>${esc(x.mensaje || 'Cambio')}</b><small>${esc(new Date(x.fecha).toLocaleString('es-MX'))} · ${esc(String(x.id).slice(0, 12))}</small></div><button class="btn sm" data-r="${esc(x.id)}">Restaurar esta versión</button></div>`).join('') : '<p class="empty">Aún no hay versiones anteriores.</p>'; }
  catch (err) { $('#hl').innerHTML = `<p class="note">${esc(err.message)}</p>`; }
  $('#hl').addEventListener('click', async (e) => { const id = e.target.closest('[data-r]')?.dataset.r; if (!id) return; if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = '¿Seguro? Toca otra vez'; return; } try { await api(`history/${encodeURIComponent(id)}/restore`, { method: 'POST' }); await loadAll(); toast('Versión restaurada'); historial(v); updateCounts(); } catch (err) { toast(err.message, 'err'); } });
}

function respaldo(v) {
  v.innerHTML = `<h1>Respaldo e importación</h1><div class="grid2"><div class="card"><h3>Exportar</h3><p class="small">Descarga todo el contenido como JSON. Guárdalo en un lugar seguro.</p><button class="btn primary" id="ex">Descargar respaldo</button></div>
    <div class="card"><h3>Importar</h3><p class="small">Reemplaza todo el contenido con un archivo exportado. Se valida antes de aplicar y el estado anterior queda en el historial.</p><label class="btn">Elegir archivo JSON<input type="file" accept="application/json" hidden id="im"></label><div id="ir" class="small" style="margin-top:10px"></div></div></div>`;
  $('#ex').addEventListener('click', async () => { try { download(`orbita-contenido-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(await api('export'), null, 1), 'application/json'); } catch (err) { toast(err.message, 'err'); } });
  $('#im').addEventListener('change', async (e) => { const f = e.target.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); await api('import', { method: 'POST', body: JSON.stringify(j) }); await loadAll(); updateCounts(); $('#ir').innerHTML = '<span style="color:var(--neon-green)">Importado correctamente.</span>'; } catch (err) { $('#ir').innerHTML = `<b style="color:#ffb3c0">${esc(err.message)}</b>${(err.detalles || []).map((d) => `<div>• ${esc(d)}</div>`).join('')}`; } });
}

function cuenta(v) {
  v.innerHTML = `<h1>Cuenta y seguridad</h1><div class="grid2"><form class="card" id="cp"><h3>Cambiar contraseña</h3><p class="small muted">Solo aplica si la contraseña se creó desde este panel (modo local). En Render o Vercel cámbiala en la variable <code>ADMIN_PASSWORD</code>.</p>
    <label class="field"><span>Actual</span><input class="input" type="password" id="a" autocomplete="current-password"></label><label class="field"><span>Nueva (mínimo 10)</span><input class="input" type="password" id="n" minlength="10" autocomplete="new-password"></label><button class="btn primary">Cambiar</button></form>
    <div class="card"><h3>Buenas prácticas</h3><ul class="small"><li>Las llaves (GitHub, Planet) van solo en variables de entorno del hosting.</li><li>La sesión dura 8 horas y usa una cookie HttpOnly y SameSite=Strict.</li><li>Tras 8 intentos fallidos se bloquea el inicio de sesión 15 minutos.</li><li>Usa un token de GitHub de permisos finos: solo "Contents: read and write" en este repositorio.</li></ul></div></div>`;
  $('#cp').addEventListener('submit', async (e) => { e.preventDefault(); try { await api('auth/password', { method: 'POST', body: JSON.stringify({ actual: $('#a').value, nueva: $('#n').value }) }); toast('Contraseña actualizada'); e.target.reset(); } catch (err) { toast(err.message, 'err'); } });
}

boot();
