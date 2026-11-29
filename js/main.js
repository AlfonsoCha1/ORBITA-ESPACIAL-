// Arranque de ÓRBITA: carga contenido, construye la interfaz, enruta por hash y gestiona perfil, búsqueda e intro.
import { $, $$, esc, icons, modal, toast, download, storage, debounce } from './core/util.js';
import { loadContent, content, contentSource, sitio } from './core/content.js';
import { state, setPerfil, rango, exportAll, importAll, resetAll, subscribe } from './core/store.js';
import { playIntro } from './core/intro.js';
import { initFX, afterRoute, warp, setFx, fxEnabled } from './core/fx.js';

const ROUTES = {
  inicio: () => import('./pages/home.js'),
  juegos: () => import('./pages/juegos.js'),
  explorar: () => import('./pages/explorar.js'),
  misiones: () => import('./pages/misiones.js'),
  tierra: () => import('./pages/tierra.js'),
  ingenieria: () => import('./pages/ingenieria.js'),
  rovers: () => import('./pages/rovers.js'),
  telescopio: () => import('./pages/telescopio.js'),
  aprender: () => import('./pages/aprender.js'),
  proyectos: () => import('./pages/proyectos.js'),
  carrera: () => import('./pages/carrera.js'),
  regalo: () => import('./pages/regalo.js'),
  fuentes: () => import('./pages/fuentes.js'),
};
const NAV = [
  { r: 'inicio', t: 'Inicio' },
  { t: 'Explorar', sub: [['explorar', 'Sistema Solar 3D', 'planet'], ['explorar?ver=exoplanetas', 'Exoplanetas', 'scope'], ['telescopio', 'Telescopio: más allá', 'scope'], ['misiones', 'Atlas espacial global', 'globe'], ['tierra', 'Tierra desde el espacio', 'layers']] },
  { t: 'Aprender', sub: [['aprender', 'Academia y ruta', 'cap'], ['aprender?ver=relampago', 'Misiones relámpago', 'rocket'], ['ingenieria', 'Laboratorio de ingeniería', 'gear'], ['rovers', 'Rovers', 'rover'], ['aprender?ver=glosario', 'Glosario', 'book']] },
  { r: 'juegos', t: '🎮 Juegos' },
  { r: 'proyectos', t: 'Proyectos' },
  { r: 'carrera', t: 'Carrera' },
];

let current = null; let cleanup = null;

function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  const route = (path || 'inicio').split('/')[0];
  return { route: ROUTES[route] ? route : 'inicio', params: Object.fromEntries(new URLSearchParams(qs || '')), raw: h };
}

async function render() {
  const { route, params } = parseHash();
  const app = $('#app');
  if (current === route && cleanup?.update) { cleanup.update(params); return; }
  try { cleanup?.(); } catch (e) { console.warn(e); }
  if (current && current !== route) warp(1.2);
  cleanup = null; current = route;
  app.innerHTML = '<div class="boot"><div class="boot-ring"></div><p>Cargando…</p></div>';
  $$('#top [data-route]').forEach((a) => a.classList.toggle('on', a.dataset.route === route));
  try {
    const mod = await ROUTES[route]();
    app.innerHTML = '';
    app.className = 'page-' + route;
    const res = await mod.mount(app, params);
    cleanup = res || null;
    if (typeof res === 'function') cleanup = res;
    else if (res && typeof res === 'object') { const f = res.dispose || (() => {}); f.update = res.update; cleanup = f; }
  } catch (e) {
    console.error(e);
    app.innerHTML = `<section class="wrap"><div class="card error"><h2>Algo falló al cargar esta sección</h2><p>${esc(e.message || e)}</p><a class="btn" href="#/inicio">Volver al inicio</a></div></section>`;
  }
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  document.title = (route === 'inicio' ? '' : ($('#app h1')?.textContent?.trim() + ' · ')) + 'ÓRBITA — Laboratorio espacial';
  $('#app').focus({ preventScroll: true });
  afterRoute();
}

function header() {
  const top = $('#top');
  top.innerHTML = `
  <div class="bar">
    <a class="logo" href="#/inicio" aria-label="ÓRBITA, inicio">
      <svg viewBox="0 0 220 60" aria-hidden="true"><text x="2" y="38" class="logo-t">ÓRBITA</text><path d="M120 12c60-14 102 4 88 22" fill="none" stroke="var(--cyan)" stroke-width="2.5"/><circle cx="208" cy="34" r="4" fill="var(--cyan)"/></svg>
      <span>Laboratorio espacial</span>
    </a>
    <span class="sep" aria-hidden="true"></span>
    <nav class="nav" aria-label="Principal">
      ${NAV.map((n) => n.sub
        ? `<div class="dd"><button class="nav-a" aria-expanded="false">${n.t} <svg viewBox="0 0 24 24" class="chev"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>
            <div class="dd-menu">${n.sub.map(([r, t, ic]) => `<a href="#/${r}" data-route="${r.split('?')[0]}"><i>${icons[ic]}</i>${t}</a>`).join('')}</div></div>`
        : `<a class="nav-a" href="#/${n.r}" data-route="${n.r}">${n.t}</a>`).join('')}
    </nav>
    <div class="search" role="search">
      <i>${icons.search}</i>
      <input id="q" type="search" placeholder="Buscar temas, misiones, recursos…" autocomplete="off" aria-label="Buscar en ÓRBITA">
      <div id="qres" class="qres" hidden></div>
    </div>
    <button class="icon-btn" id="perfil" aria-label="Perfil y ajustes">${icons.user}</button>
    <button class="icon-btn burger" id="burger" aria-label="Menú">☰</button>
  </div>`;
  $$('.dd', top).forEach((d) => {
    const b = $('button', d);
    b.addEventListener('click', (e) => { e.stopPropagation(); const o = !d.classList.contains('open'); $$('.dd.open').forEach((x) => x.classList.remove('open')); d.classList.toggle('open', o); b.setAttribute('aria-expanded', o); });
  });
  document.addEventListener('click', () => $$('.dd.open').forEach((x) => x.classList.remove('open')));
  top.addEventListener('click', (e) => { if (e.target.closest('.dd-menu a, a.nav-a')) { $$('.dd.open').forEach((x) => x.classList.remove('open')); top.classList.remove('menu'); } });
  $('#burger').addEventListener('click', () => top.classList.toggle('menu'));
  $('#perfil').addEventListener('click', openPerfil);
  setupSearch();
}

// ---------- Búsqueda global ----------
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
let INDEX = [];
function buildIndex() {
  const c = content(); const I = [];
  const add = (type, title, sub, href, extra = '') => I.push({ type, title, sub, href, k: norm(title + ' ' + sub + ' ' + extra) });
  c.planetas.forEach((p) => add('Mundo', p.nombre, p.tipo, `#/explorar?mundo=${p.id}`, p.dato));
  c.lunas.forEach((p) => add('Luna', p.nombre, 'Luna de ' + p.planeta, `#/explorar?mundo=${p.planeta}`, p.dato));
  c.exoplanetas.forEach((p) => add('Exoplaneta', p.nombre, p.metodo + ' · ' + p.anio, '#/explorar?ver=exoplanetas', p.dato));
  c.misiones.forEach((m) => add('Misión', m.nombre, m.objetivo, `#/misiones?m=${m.id}`, m.instrumentos + ' ' + (m.temas || []).join(' ')));
  c.agencias.forEach((a) => add('Agencia', a.siglas + ' — ' + a.nombre, a.pais, `#/misiones?a=${a.id}`, a.descripcion));
  c.lecciones.forEach((l) => add('Lección', l.titulo, l.resumen, `#/aprender?leccion=${l.id}`));
  c.relampago.forEach((l) => add('Misión relámpago', l.titulo, l.pregunta, `#/aprender?relampago=${l.id}`));
  c.glosario.forEach((g) => add('Glosario', g.termino, g.definicion, `#/aprender?ver=glosario&t=${g.id}`));
  c.proyectos.forEach((p) => add('Proyecto', p.titulo, p.objetivo, `#/proyectos?p=${p.id}`));
  c.temas.forEach((t) => add('Mapa de conocimiento', t.titulo, t.que || '', `#/carrera?ver=mapa&t=${t.id}`));
  c.casosTierra.forEach((t) => add('Caso Tierra', t.titulo, t.lugar, `#/tierra?caso=${t.id}`, t.contexto));
  (c.fuentes || []).forEach((f) => add('Fuente', f.titulo, f.categoria, '#/fuentes', f.nota));
  (c.juegos || []).filter((g) => !g.oculto).forEach((g) => add('Juego', g.titulo, g.descripcion || '', `#/juegos?j=${g.id}`, g.tipo + ' ' + (g.categoria || '')));
  (c.examenes || []).filter((g) => !g.oculto).forEach((g) => add('Examen', g.titulo, g.descripcion || '', `#/juegos?examen=${g.id}`, (g.preguntas || []).map((q) => q.p).join(' ')));
  [['Telescopio y agujero negro', 'Viaje de escalas, galaxias, nebulosas', '#/telescopio'], ['Diseñador de misión CubeSat', 'Presupuestos de masa, energía y datos', '#/ingenieria?lab=disenador'], ['Rueda de reacción y PID', 'Control de actitud', '#/ingenieria?lab=rueda'], ['Presupuesto de enlace', 'Calculadora de comunicaciones', '#/ingenieria?lab=enlace'], ['Filtro de Kalman', 'Estimación de actitud', '#/ingenieria?lab=kalman'], ['Simulador de órbitas', 'Cañón de Newton y Hohmann', '#/ingenieria?lab=orbitas'], ['Rastreador de la ISS', 'Posición y pases', '#/misiones?capa=iss'], ['Cielo de hoy', 'Fase lunar y planetas visibles', '#/aprender?ver=cielo'], ['Bitácora', 'Qué intenté, qué falló, qué aprendí', '#/carrera?ver=bitacora'], ['Un regalo para Jorge', 'Dedicatoria', '#/regalo'], ['Planet API', 'Buscar escenas PlanetScope', '#/tierra?lab=planet'], ['Fuentes y referencias', 'Todos los enlaces consultados', '#/fuentes']]
    .forEach(([t, s, h]) => add('Herramienta', t, s, h));
  INDEX = I;
}
function setupSearch() {
  const q = $('#q'), box = $('#qres'); let sel = -1;
  const show = debounce(() => {
    const v = norm(q.value.trim()); sel = -1;
    if (v.length < 2) { box.hidden = true; return; }
    const words = v.split(/\s+/);
    const res = INDEX.map((it) => ({ it, s: words.reduce((a, w) => a + (it.k.includes(w) ? (norm(it.title).includes(w) ? 3 : 1) : -99), 0) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 12);
    box.innerHTML = res.length ? res.map(({ it }, i) => `<a href="${esc(it.href)}" data-i="${i}"><small>${esc(it.type)}</small><b>${esc(it.title)}</b><span>${esc(String(it.sub).slice(0, 90))}</span></a>`).join('') : '<p class="muted pad">Sin resultados. Prueba con "Marte", "SAR" o "rueda".</p>';
    box.hidden = false;
  }, 120);
  q.addEventListener('input', show);
  q.addEventListener('keydown', (e) => {
    const items = $$('a', box);
    if (e.key === 'ArrowDown') { sel = Math.min(items.length - 1, sel + 1); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); e.preventDefault(); }
    else if (e.key === 'Enter' && items[Math.max(0, sel)]) { location.hash = items[Math.max(0, sel)].getAttribute('href'); box.hidden = true; q.blur(); return; }
    else if (e.key === 'Escape') { box.hidden = true; return; }
    items.forEach((a, i) => a.classList.toggle('sel', i === sel));
  });
  box.addEventListener('click', () => { box.hidden = true; q.value = ''; });
  document.addEventListener('click', (e) => { if (!e.target.closest('.search')) box.hidden = true; });
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); q.focus(); } });
}

// ---------- Perfil ----------
const ETAPAS = [['primaria', 'Primaria alta'], ['secundaria', 'Secundaria'], ['bachillerato', 'Bachillerato'], ['universidad', 'Universidad'], ['profesional', 'Posgrado / profesional'], ['autodidacta', 'Autodidacta']];
const NIVELES = [['principiante', 'Principiante'], ['intermedio', 'Intermedio'], ['avanzado', 'Avanzado']];
const INTERESES = [['planetas', 'Planetas'], ['nasa', 'Misiones y agencias'], ['satelites', 'Satélites'], ['robots', 'Robots y rovers'], ['programacion', 'Programación'], ['tierra', 'Imágenes de la Tierra'], ['diseno', 'Diseño de misiones'], ['universo', 'Universo profundo']];

function perfilForm(p) {
  const radios = (name, opts, val) => opts.map(([v, t]) => `<label class="chip-opt"><input type="radio" name="${name}" value="${v}" ${val === v ? 'checked' : ''}><span>${t}</span></label>`).join('');
  return `<form id="pf" class="pf">
    <fieldset><legend>Etapa</legend><div class="chips">${radios('etapa', ETAPAS, p.etapa)}</div></fieldset>
    <fieldset><legend>Nivel actual en temas espaciales</legend><div class="chips">${radios('nivel', NIVELES, p.nivel)}</div></fieldset>
    <fieldset><legend>Intereses (elige varios)</legend><div class="chips">${INTERESES.map(([v, t]) => `<label class="chip-opt"><input type="checkbox" name="intereses" value="${v}" ${p.intereses.includes(v) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>
    <div class="grid2">
      <label class="field"><span>Tiempo por sesión</span><select name="tiempo" class="input">${[['15', '15 min'], ['30', '30 min'], ['60', '1 hora'], ['120', '2 horas o más']].map(([v, t]) => `<option value="${v}" ${p.tiempo === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="field"><span>Dispositivo principal</span><select name="dispositivo" class="input">${[['computadora', 'Computadora'], ['tableta', 'Tableta'], ['celular', 'Celular']].map(([v, t]) => `<option value="${v}" ${p.dispositivo === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    </div>
    <label class="field"><span>Alias (opcional; no pedimos tu nombre completo)</span><input name="alias" class="input" maxlength="30" value="${esc(p.alias)}" placeholder="Ej. Comandante J"></label>
    <label class="switch"><input type="checkbox" name="tecnico" ${p.tecnico ? 'checked' : ''}><span></span> Mostrar la capa técnica (ecuaciones y detalles de ingeniería) por defecto</label>
    <p class="muted small">Todo se guarda solo en este navegador. Puedes explorar sin llenar nada.</p>
    <div class="row gap"><button class="btn primary" type="submit">Guardar</button><button class="btn ghost" type="button" data-skip>Explorar como invitado</button></div>
  </form>`;
}
function bindPerfil(m) {
  const f = $('#pf', m.el);
  f.addEventListener('submit', (e) => {
    e.preventDefault(); const fd = new FormData(f);
    setPerfil({ etapa: fd.get('etapa'), nivel: fd.get('nivel'), intereses: fd.getAll('intereses'), tiempo: fd.get('tiempo'), dispositivo: fd.get('dispositivo'), alias: String(fd.get('alias') || '').slice(0, 30), tecnico: !!fd.get('tecnico'), configurado: true });
    m.close(); toast('Laboratorio configurado'); if (current === 'inicio') render();
  });
  $('[data-skip]', f).addEventListener('click', () => { setPerfil({ configurado: true }); m.close(); });
}
function onboarding() {
  const m = modal(`<p class="lead">Antes de despegar: cuéntanos un poco para ordenar tu ruta. Todo es opcional.</p>${perfilForm(state().perfil)}`, { title: 'Configura tu laboratorio', wide: true });
  bindPerfil(m);
}
function openPerfil() {
  const r = rango(); const p = state().perfil;
  const m = modal(`
    <div class="rank"><div><small>Rango</small><b>${esc(r.nombre)}</b></div><div><small>Experiencia</small><b>${r.xp} XP</b></div><div class="grow"><div class="meter"><i style="width:${Math.round(r.pct * 100)}%"></i></div><small>${r.siguiente ? `${r.falta} XP para ${esc(r.siguiente)}` : 'Rango máximo'}</small></div></div>
    ${perfilForm(p)}
    <hr><h3>Tus datos</h3><p class="muted small">Progreso, portafolio y bitácora viven en este navegador. Respáldalos para no perderlos.</p>
    <div class="row gap wrap"><button class="btn" data-a="exp">Exportar respaldo (JSON)</button><label class="btn">Importar respaldo<input type="file" accept="application/json" hidden data-a="imp"></label><button class="btn" data-a="intro">Ver la intro otra vez</button><button class="btn" data-a="fx">Efectos visuales: ${fxEnabled() ? 'activados ✨' : 'desactivados'}</button><button class="btn danger" data-a="reset">Borrar todo</button></div>`, { title: 'Perfil y ajustes', wide: true });
  bindPerfil(m);
  m.el.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'exp') download(`orbita-respaldo-${new Date().toISOString().slice(0, 10)}.json`, exportAll(), 'application/json');
    if (a === 'intro') { m.close(); playIntro(sitio(), { force: true }); }
    if (a === 'fx') { setFx(!fxEnabled()); e.target.textContent = 'Efectos visuales: ' + (fxEnabled() ? 'activados ✨' : 'desactivados'); }
    if (a === 'reset') { if (m.el.querySelector('[data-a=reset]').dataset.sure) { resetAll(); m.close(); toast('Datos borrados'); render(); } else { e.target.textContent = '¿Seguro? Toca otra vez'; e.target.dataset.sure = 1; } }
  });
  $('[data-a=imp]', m.el).addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { importAll(await f.text()); toast('Respaldo importado'); m.close(); render(); } catch (err) { toast('No se pudo importar: ' + err.message, 'err'); }
  });
}

function footer() {
  const s = sitio();
  $('#pie').innerHTML = `<div class="wrap foot">
    <div><b class="flogo">ÓRBITA</b><p class="muted small">${esc(s.aviso || '')}</p><p class="small">Creado por <b>${esc(s.dedicatoriaDe || 'Alfonso Chavarín')}</b> · <a href="#/regalo">Un regalo para ${esc((s.dedicatoriaPara || 'Jorge').split(' ')[0])}</a></p></div>
    <div class="small muted foot-links"><a href="#/misiones">Atlas</a><a href="#/aprender">Academia</a><a href="#/telescopio">Telescopio</a><a href="#/fuentes">Fuentes y referencias</a><a href="admin.html">Panel de administración</a>
      <span>Contenido: ${esc(contentSource())}</span></div>
    <div class="small muted">Imágenes de la Tierra: NASA GIBS/Worldview. Costas: Natural Earth (world-atlas). Luces urbanas derivadas de GeoNames (CC BY 4.0). 3D: three.js. Órbitas: satellite.js (SGP4). Ver <a href="https://github.com/AlfonsoCha1/ORBITA-ESPACIAL-" target="_blank" rel="noopener">código fuente</a>.</div>
  </div>`;
}

async function boot() {
  initFX();
  header();
  try { await loadContent(); }
  catch (e) { $('#app').innerHTML = `<section class="wrap"><div class="card error"><h2>No se pudo cargar el contenido</h2><p>Abre el sitio desde un servidor (por ejemplo <code>npm start</code>) en lugar de abrir el archivo directamente.</p></div></section>`; return; }
  buildIndex(); footer();
  window.addEventListener('hashchange', render);
  subscribe(() => {});
  const s = sitio();
  const firstSession = !storage.session('intro');
  const introP = (s.mostrarIntro !== false && firstSession) ? playIntro(s) : Promise.resolve();
  storage.session('intro', '1');
  await render();
  await introP;
  if (!state().perfil.configurado) setTimeout(onboarding, 400);
}
boot();
