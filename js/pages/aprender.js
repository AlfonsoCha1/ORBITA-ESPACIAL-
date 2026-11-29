// Academia: ruta de misiones, lecciones con quiz y capa técnica, misiones relámpago, glosario y cielo de hoy.
import { $, $$, esc, md, icons, fmt, fechaLarga } from '../core/util.js';
import { content, byId } from '../core/content.js';
import { state, complete, isDone, saveQuiz, addPortfolio, rango } from '../core/store.js';
import { faseLunar, visibilidadPlanetas } from '../labs/astro.js';
import { WIDGETS } from '../labs/widgets.js';

export const RUTA = [
  { id: 'cielo-hoy', titulo: 'Observa el cielo', sub: 'Fase lunar y planetas de hoy', href: '#/aprender?ver=cielo', ic: 'scope' },
  { id: 'explorar-planeta', titulo: 'Explora un planeta', sub: 'Datos, misiones y comparador', href: '#/explorar', ic: 'planet' },
  { id: 'rover-mision', titulo: 'Diseña un rover', sub: 'Misión con telemetría', href: '#/rovers', ic: 'rover' },
  { id: 'cubesat-diseno', titulo: 'Construye un CubeSat', sub: 'Sistemas y presupuestos', href: '#/ingenieria?lab=disenador', ic: 'sat' },
  { id: 'tierra-comparacion', titulo: 'Observa la Tierra', sub: 'Análisis con datos reales', href: '#/tierra', ic: 'layers' },
  { id: 'propuesta', titulo: 'Propón una misión', sub: 'Proyecto avanzado', href: '#/proyectos?p=propuesta-mx', ic: 'rocket' },
];
export function routeProgress() {
  const c = content(); const st = state();
  const steps = RUTA.map((r) => ({ ...r, done: isDone(r.id) || (r.id === 'propuesta' && st.proyectos['propuesta-mx']?.estado === 'terminado') }));
  const lessons = c?.lecciones || []; const ld = lessons.filter((l) => isDone('leccion:' + l.id)).length;
  const pct = Math.round(((steps.filter((s) => s.done).length / steps.length) * 0.5 + (lessons.length ? ld / lessons.length : 0) * 0.5) * 100);
  const nextStep = steps.find((s) => !s.done);
  const nextLesson = lessons.find((l) => !isDone('leccion:' + l.id));
  const next = nextStep ? { titulo: nextStep.titulo, href: nextStep.href } : nextLesson ? { titulo: nextLesson.titulo, href: `#/aprender?leccion=${nextLesson.id}` } : { titulo: 'Telescopio', href: '#/telescopio' };
  return { steps, pct, next, lessonsDone: ld, lessonsTotal: lessons.length };
}

const NIVEL = { basico: 'Básico', intermedio: 'Intermedio', avanzado: 'Avanzado' };
let widgetCleanup = null;

export async function mount(el, params) {
  const draw = (p) => {
    widgetCleanup?.(); widgetCleanup = null;
    if (p.leccion) return leccion(el, p.leccion);
    if (p.relampago) return relampagoView(el, p.relampago);
    const ver = p.ver || 'ruta';
    el.innerHTML = `<section class="wrap page-head"><h1>Academia ÓRBITA</h1><div class="eyebrow-line"></div>
      <p class="lead">Aprende haciendo: lecciones con capa técnica, quizzes, misiones relámpago de 5–15 minutos y una ruta que conecta todo con proyectos reales.</p>
      <nav class="subnav">${[['ruta', 'Tu ruta'], ['lecciones', 'Lecciones'], ['relampago', 'Misiones relámpago'], ['cielo', 'Cielo de hoy'], ['glosario', 'Glosario']].map(([k, t]) => `<a href="#/aprender?ver=${k}" class="${ver === k ? 'on' : ''}">${t}</a>`).join('')}</nav></section>
      <section class="wrap" id="av"></section>`;
    const av = $('#av', el);
    ({ ruta, lecciones: leccionesList, relampago: relampagoList, cielo, glosario })[ver]?.(av, p);
  };
  draw(params);
  return { update: draw, dispose: () => widgetCleanup?.() };
}

function ruta(av) {
  const pr = routeProgress(); const r = rango(); const c = content();
  const modDone = (m) => c.lecciones.filter((l) => l.modulo === m && isDone('leccion:' + l.id)).length;
  av.innerHTML = `
    <div class="card" style="background:radial-gradient(600px 300px at 80% 0%,rgba(139,92,246,.35),transparent),linear-gradient(180deg,rgba(43,33,74,.8),rgba(27,18,51,.8))">
      <div class="row between wrap gap"><div><h2 style="margin:0">Tu ruta espacial</h2><p class="muted" style="margin:4px 0 0">Avanza desde la observación hasta proponer una misión real.</p></div>
      <div class="rank" style="margin:0"><div><small>Rango</small><b>${esc(r.nombre)}</b></div><div><small>XP</small><b>${r.xp}</b></div></div></div>
      <div class="route"><div class="route-steps">${pr.steps.map((s, i) => `<a class="rstep ${s.done ? 'done' : ''} ${!s.done && pr.steps.findIndex((x) => !x.done) === i ? 'now' : ''}" href="${s.href}"><span class="dot">${s.done ? icons.check : icons[s.ic]}</span><b>${i + 1}. ${esc(s.titulo)}</b><small>${esc(s.sub)}</small></a>`).join('')}</div></div>
      <div class="meter"><i style="width:${pr.pct}%"></i></div><p class="small muted" style="margin-top:6px">${pr.pct} % · ${pr.lessonsDone} de ${pr.lessonsTotal} lecciones completadas</p>
    </div>
    <div class="grid3" style="margin-top:16px">
      <a class="card link" href="${esc(pr.next.href)}" style="border-color:var(--neon-green)"><span class="chip green">Siguiente misión</span><h3 style="margin-top:10px">${esc(pr.next.titulo)}</h3><p class="muted small">Continúa donde te quedaste.</p></a>
      <div class="card"><h3>Habilidades que desarrollas</h3><div class="skills">${c.modulos.map((m) => { const n = modDone(m.id); const t = c.lecciones.filter((l) => l.modulo === m.id).length; return `<div class="skill"><div class="badge-hex ${n ? '' : 'off'}" style="${n ? `background:linear-gradient(160deg,${m.color},#2b214a)` : ''}">${icons.gear}</div><span>${esc(m.nombre)}</span><small class="muted">${n}/${t}</small></div>`; }).join('')}</div></div>
      <div class="card"><h3>Hoy en el cielo</h3>${cieloMini()}<a class="btn sm" href="#/aprender?ver=cielo">Ver detalles</a></div>
    </div>
    <h2 style="margin-top:28px">Módulos</h2>
    <div class="cards">${c.modulos.map((m) => { const ls = c.lecciones.filter((l) => l.modulo === m.id); return `<a class="card link" href="#/aprender?ver=lecciones&m=${m.id}" style="border-top:3px solid ${m.color}"><h3>${esc(m.nombre)}</h3><p class="muted small">${ls.length} lecciones · ${ls.reduce((a, l) => a + (l.minutos || 10), 0)} min</p><div class="meter"><i style="width:${(ls.filter((l) => isDone('leccion:' + l.id)).length / Math.max(1, ls.length)) * 100}%;background:${m.color}"></i></div></a>`; }).join('')}</div>`;
}

function leccionesList(av, p) {
  const c = content(); const m = p.m || 'todos'; const nv = p.n || 'todos';
  const list = c.lecciones.filter((l) => (m === 'todos' || l.modulo === m) && (nv === 'todos' || l.nivel === nv));
  av.innerHTML = `<div class="row gap wrap" style="margin-bottom:14px"><div class="seg" id="fm">${[['todos', 'Todos'], ...c.modulos.map((x) => [x.id, x.nombre])].map(([k, t]) => `<button data-m="${k}" class="${m === k ? 'on' : ''}">${esc(t)}</button>`).join('')}</div>
    <div class="seg" id="fn">${[['todos', 'Todos los niveles'], ['basico', 'Básico'], ['intermedio', 'Intermedio'], ['avanzado', 'Avanzado']].map(([k, t]) => `<button data-n="${k}" class="${nv === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    <div class="lcards">${list.map((l) => { const mod = byId('modulos', l.modulo); const q = state().quiz[l.id]; return `<a class="card link lcard" href="#/aprender?leccion=${l.id}"><div class="meta"><span class="chip" style="color:${mod?.color}">${esc(mod?.nombre)}</span><span>${NIVEL[l.nivel]}</span><span>· ${l.minutos} min</span>${isDone('leccion:' + l.id) ? `<span class="done-mark">${icons.check} Hecha</span>` : ''}</div><h3>${esc(l.titulo)}</h3><p class="muted small" style="margin:0">${esc(l.resumen)}</p>${q ? `<small class="muted">Quiz: ${q.aciertos}/${q.total}</small>` : ''}</a>`; }).join('') || '<p class="empty">No hay lecciones con ese filtro.</p>'}</div>`;
  $('#fm', av).addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b) location.hash = `#/aprender?ver=lecciones&m=${b.dataset.m}&n=${nv}`; });
  $('#fn', av).addEventListener('click', (e) => { const b = e.target.closest('[data-n]'); if (b) location.hash = `#/aprender?ver=lecciones&m=${m}&n=${b.dataset.n}`; });
}

function leccion(el, id) {
  const c = content(); const l = byId('lecciones', id);
  if (!l) { el.innerHTML = '<section class="wrap band"><p class="empty">Lección no encontrada. <a href="#/aprender?ver=lecciones">Ver todas</a></p></section>'; return; }
  const i = c.lecciones.indexOf(l); const prev = c.lecciones[i - 1], next = c.lecciones[i + 1]; const mod = byId('modulos', l.modulo);
  el.innerHTML = `<section class="wrap page-head"><a class="small" href="#/aprender?ver=lecciones&m=${l.modulo}">← ${esc(mod?.nombre)}</a>
    <h1 style="margin-top:10px">${esc(l.titulo)}</h1><div class="row gap wrap"><span class="chip" style="color:${mod?.color}">${NIVEL[l.nivel]}</span><span class="muted small">${l.minutos} min</span>${isDone('leccion:' + l.id) ? `<span class="done-mark">${icons.check} Completada</span>` : ''}</div>
    <p class="lead" style="margin-top:12px">${esc(l.resumen)}</p></section>
    <section class="wrap"><div class="split"><article class="lesson">
      ${(l.secciones || []).map((s) => `<h2>${esc(s.titulo)}</h2><p>${md(s.texto)}</p>`).join('')}
      ${l.tecnico ? `<div class="tec tec-box">${md(l.tecnico)}</div><details class="tec-d only-basic"><summary>Ver la capa técnica</summary><div class="tec-box">${md(l.tecnico)}</div></details>` : ''}
      ${l.quiz?.length ? `<h2>Pon a prueba lo aprendido</h2><div class="quiz" id="quiz">${l.quiz.map((q, k) => `<div class="card flat" data-k="${k}" style="margin-bottom:10px"><p><b>${k + 1}.</b> ${esc(q.p)}</p>${q.o.map((o, j) => `<button class="opt" data-j="${j}">${esc(o)}</button>`).join('')}<p class="exp" hidden></p></div>`).join('')}<div id="qres"></div></div>` : ''}
    </article>
    <aside class="panel">
      ${l.actividad ? `<div class="card"><h3>Actividad</h3><p>${md(l.actividad)}</p>${l.laboratorio ? `<a class="btn primary" href="${esc(l.laboratorio)}">Abrir laboratorio ${icons.arrow}</a>` : ''}</div>` : ''}
      ${l.recursos?.length ? `<div class="card"><h3>Recursos oficiales</h3><ul>${l.recursos.map((r) => `<li><a href="${esc(r.u)}" target="_blank" rel="noopener">${esc(r.t)} ↗</a></li>`).join('')}</ul></div>` : ''}
      <div class="card"><button class="btn ${isDone('leccion:' + l.id) ? '' : 'primary'}" id="mk" style="width:100%">${isDone('leccion:' + l.id) ? 'Lección completada ✓' : 'Marcar como completada'}</button>
      <div class="row between gap" style="margin-top:12px">${prev ? `<a class="btn sm" href="#/aprender?leccion=${prev.id}">← Anterior</a>` : '<span></span>'}${next ? `<a class="btn sm" href="#/aprender?leccion=${next.id}">Siguiente →</a>` : ''}</div></div>
    </aside></div></section>`;
  const style = document.createElement('style'); style.textContent = 'html.tecnico .only-basic{display:none}'; el.append(style);
  let answered = 0, ok = 0;
  $('#quiz', el)?.addEventListener('click', (e) => {
    const b = e.target.closest('.opt'); if (!b) return; const card = b.closest('[data-k]'); if (card.dataset.done) return;
    const q = l.quiz[+card.dataset.k]; const right = +b.dataset.j === q.c; card.dataset.done = 1; answered++; if (right) ok++;
    $$('.opt', card).forEach((x, j) => { if (j === q.c) x.classList.add('ok'); else if (x === b) x.classList.add('no'); });
    const ex = $('.exp', card); ex.hidden = false; ex.innerHTML = `<b>${right ? 'Correcto.' : 'No exactamente.'}</b> ${esc(q.e)}`;
    if (answered === l.quiz.length) {
      saveQuiz(l.id, ok, l.quiz.length);
      $('#qres', el).innerHTML = `<div class="note ${ok / l.quiz.length >= 0.5 ? 'green' : ''}">Resultado: <b>${ok} de ${l.quiz.length}</b>. ${ok / l.quiz.length >= 0.5 ? 'Lección completada.' : 'Repasa la sección y vuelve a intentarlo (recarga la lección).'}</div>`;
      if (ok / l.quiz.length >= 0.5) complete('leccion:' + l.id, 'leccion', 20 + ok * 10, l.titulo);
    }
  });
  $('#mk', el).addEventListener('click', (e) => { if (complete('leccion:' + l.id, 'leccion', 20, l.titulo)) { e.target.textContent = 'Lección completada ✓'; e.target.classList.remove('primary'); } });
}

function relampagoList(av) {
  const c = content();
  av.innerHTML = `<p class="muted">Preguntas grandes, respuestas en 5–15 minutos: cada una tiene una visualización interactiva, una actividad breve y una recomendación para seguir.</p>
    <div class="lcards">${c.relampago.map((r) => `<a class="card link lcard" href="#/aprender?relampago=${r.id}"><div class="meta"><span class="chip pink">${r.minutos} min</span>${isDone('rel:' + r.id) ? `<span class="done-mark">${icons.check} Hecha</span>` : ''}</div><h3>${esc(r.titulo)}</h3><p class="muted small" style="margin:0">${esc(r.pregunta)}</p></a>`).join('')}</div>`;
}

function relampagoView(el, id) {
  const r = byId('relampago', id);
  if (!r) { el.innerHTML = '<section class="wrap band"><p class="empty">No encontrada.</p></section>'; return; }
  const sig = byId('lecciones', r.siguiente);
  el.innerHTML = `<section class="wrap page-head"><a class="small" href="#/aprender?ver=relampago">← Misiones relámpago</a><h1 style="margin-top:10px">${esc(r.titulo)}</h1><p class="lead">${esc(r.pregunta)}</p></section>
    <section class="wrap"><div class="split"><div class="card" id="wg"></div>
    <aside class="panel"><div class="card"><p>${md(r.texto)}</p><h3>Actividad</h3><p>${md(r.actividad)}</p><button class="btn primary" id="rd" style="width:100%">${isDone('rel:' + r.id) ? 'Completada ✓' : 'Marcar como completada'}</button></div>
    ${sig ? `<a class="card link" href="#/aprender?leccion=${sig.id}"><small class="muted">Para seguir aprendiendo</small><h3>${esc(sig.titulo)}</h3></a>` : r.siguiente === 'carrera' ? '<a class="card link" href="#/carrera"><small class="muted">Para seguir</small><h3>Ruta profesional</h3></a>' : ''}</aside></div></section>`;
  const w = WIDGETS[r.widget]; if (w) widgetCleanup = w($('#wg', el)) || null;
  $('#rd', el).addEventListener('click', (e) => { complete('rel:' + r.id, 'relampago', 30, r.titulo); e.target.textContent = 'Completada ✓'; });
}

function moonSVG(f, size = 120) {
  const ph = f.frac; const r = size / 2 - 4; const k = Math.cos(2 * Math.PI * ph); const waxing = ph < 0.5;
  const rx = Math.abs(k) * r; const lit = '#F2EEDF', dark = '#2B214A';
  const sweepOuter = waxing ? 1 : 0; const inner = k > 0 ? (waxing ? 0 : 1) : (waxing ? 1 : 0);
  return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Fase lunar: ${f.nombre}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="${dark}"/>
    <path d="M${size / 2} ${size / 2 - r} A${r} ${r} 0 0 ${sweepOuter} ${size / 2} ${size / 2 + r} A${rx} ${r} 0 0 ${inner} ${size / 2} ${size / 2 - r}Z" fill="${lit}"/></svg>`;
}
function cieloMini() {
  const f = faseLunar(); const v = visibilidadPlanetas().filter((x) => x.visible);
  return `<div class="row gap">${moonSVG(f, 70)}<div><b>${f.nombre}</b><br><small class="muted">${fmt(f.ilum * 100, 0)} % iluminada</small></div></div><p class="small" style="margin-top:10px">Visibles: ${v.length ? v.map((x) => byId('planetas', x.id)?.nombre).join(', ') : 'ninguno a simple vista'}</p>`;
}
function cielo(av) {
  const f = faseLunar(); const vis = visibilidadPlanetas(); const now = new Date();
  const dl = new Date(now.getTime() + f.diasLlena * 86400000), dn = new Date(now.getTime() + f.diasNueva * 86400000);
  av.innerHTML = `<div class="grid2"><div class="card"><h2>La Luna hoy</h2><div class="row gap wrap">${moonSVG(f, 150)}<div class="readout" style="flex:1"><div><small>Fase</small><b>${f.nombre}</b></div><div><small>Iluminación</small><b>${fmt(f.ilum * 100, 0)} %</b></div><div><small>Edad</small><b>${fmt(f.edad, 1)} días</b></div><div><small>Próxima llena</small><b>${dl.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}</b></div><div><small>Próxima nueva</small><b>${dn.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}</b></div></div></div>
    <p class="small muted">Cálculo aproximado (±1 día) a partir del mes sinódico de 29.53 días.</p></div>
    <div class="card"><h2>Planetas a simple vista</h2><div class="scroll"><table class="t"><thead><tr><th>Planeta</th><th>Elongación</th><th>Cuándo buscarlo</th></tr></thead><tbody>${vis.map((v) => `<tr><td>${esc(byId('planetas', v.id)?.nombre)}</td><td>${fmt(v.elong, 0)}°</td><td>${v.visible ? '' : '<span class="muted">'}${esc(v.cuando)}${v.visible ? '' : '</span>'}</td></tr>`).join('')}</tbody></table></div>
    <p class="small muted">Estimación con órbitas aproximadas: la elongación es el ángulo entre el planeta y el Sol visto desde la Tierra. Confirma con Stellarium.</p></div></div>
    <div class="card" style="margin-top:16px"><h2>Registra tu observación</h2><div class="grid2"><label class="field"><span>Lugar (ciudad o zona, no tu dirección)</span><input id="ol" class="input" maxlength="60" placeholder="Ej. Cuernavaca, azotea"></label><label class="field"><span>Condiciones</span><select id="oc" class="input"><option>Despejado</option><option>Parcialmente nublado</option><option>Nublado</option><option>Mucha luz urbana</option></select></label></div>
    <label class="field"><span>¿Qué viste? ¿Coincidió con la predicción?</span><textarea id="ot" class="input" placeholder="Ej. Vi la Luna gibosa y Júpiter muy brillante al este."></textarea></label><button class="btn primary" id="os">Guardar en mi diario</button></div>`;
  $('#os', av).addEventListener('click', () => {
    const t = $('#ot', av).value.trim(); if (!t) return $('#ot', av).focus();
    addPortfolio('observacion', 'Observación del cielo · ' + fechaLarga(new Date().toISOString().slice(0, 10)), { lugar: $('#ol', av).value, condiciones: $('#oc', av).value, nota: t, fase: f.nombre, iluminacion: Math.round(f.ilum * 100) });
    complete('cielo-hoy', 'ruta', 60, 'Observa el cielo'); $('#ot', av).value = '';
  });
}

function glosario(av, p) {
  const c = content(); const sel = p.t;
  av.innerHTML = `<input id="gq" class="input" type="search" placeholder="Filtrar ${c.glosario.length} términos…" style="max-width:420px;margin-bottom:16px"><div class="glos" id="gl"></div>`;
  const draw = () => { const q = $('#gq', av).value.toLowerCase(); $('#gl', av).innerHTML = c.glosario.filter((g) => !q || (g.termino + ' ' + g.definicion).toLowerCase().includes(q)).sort((a, b) => a.termino.localeCompare(b.termino, 'es')).map((g) => `<div id="g-${esc(g.id)}" class="${g.id === sel ? 'hl' : ''}"><b>${esc(g.termino)}</b><br><span class="muted">${esc(g.definicion)}</span></div>`).join(''); };
  $('#gq', av).addEventListener('input', draw); draw();
  if (sel) setTimeout(() => document.getElementById('g-' + sel)?.scrollIntoView({ block: 'center' }), 50);
}
