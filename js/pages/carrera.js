// Carrera: mapa de habilidades (radar), roles, bitácora, "Un camino posible", mapa honesto de conocimientos y ecosistema mexicano.
import { $, $$, esc, md, fechaLarga, modal, icons, toast } from '../core/util.js';
import { content, byId } from '../core/content.js';
import { state, setHabilidad, addBitacora, removeBitacora, setTema, complete } from '../core/store.js';

const SKILLS = [['mat', 'Matemáticas'], ['fis', 'Física'], ['prog', 'Programación'], ['elec', 'Electrónica'], ['mec', 'Mecánica'], ['datos', 'Datos'], ['com', 'Comunicaciones'], ['ctrl', 'Control'], ['doc', 'Documentación'], ['equipo', 'Trabajo en equipo']];

export async function mount(el, params) {
  const draw = (p) => {
    const ver = p.ver || 'mapa';
    el.innerHTML = `<section class="wrap page-head"><h1>Ruta profesional</h1><div class="eyebrow-line"></div><p class="lead">Habilidades, roles, una bitácora de ingeniería y un mapa honesto de lo que ya dominas, lo que estás aprendiendo y lo que sigue.</p>
      <nav class="subnav">${[['mapa', 'Mapa de conocimientos'], ['camino', 'Un camino posible'], ['habilidades', 'Habilidades'], ['roles', 'Roles'], ['bitacora', 'Bitácora'], ['ecosistema', 'México y oportunidades']].map(([k, t]) => `<a href="#/carrera?ver=${k}" class="${ver === k ? 'on' : ''}">${t}</a>`).join('')}</nav></section><section class="wrap" id="cv"></section>`;
    ({ mapa, camino, habilidades, roles, bitacora, ecosistema })[ver]?.($('#cv', el), p);
  };
  draw(params);
  return { update: draw };
}

function mapa(cv, p) {
  const c = content(); const S = state();
  const col = (cat, t, color, sub) => `<div><div class="col-h"><i style="background:${color}"></i><h3 style="margin:0">${t}</h3></div><p class="small muted">${sub}</p>${c.temas.filter((x) => x.categoria === cat).map((x) => `<button class="tema" data-t="${x.id}"><b>${esc(x.titulo)}</b><span class="small muted">${esc((S.temas[x.id]?.estado) || x.estado)}${x.avanzado ? ' · requiere matemáticas/programación avanzada' : ''}</span></button>`).join('')}</div>`;
  cv.innerHTML = `<div class="note" style="margin-bottom:16px">Este mapa separa con honestidad la <b>experiencia práctica en proyectos concretos</b>, lo <b>explorado o en aprendizaje</b> y lo que <b>conviene investigar ahora</b>. No presenta dominio de todos los campos aeroespaciales.</div>
    <div class="cols3">${col('practica', 'Ya he trabajado', 'var(--neon-green)', 'Experiencia práctica en proyectos concretos.')}${col('explorado', 'He estudiado o investigado', 'var(--cyan)', 'Explorado o en aprendizaje; para ordenar y profundizar.')}${col('por-investigar', 'Conviene investigar ahora', 'var(--warm-orange)', 'Para completar el mapa aeroespacial.')}</div>`;
  const open = (id) => {
    const t = byId('temas', id); const my = state().temas[id] || {};
    const m = modal(`<span class="chip">${esc(t.categoria === 'practica' ? 'Experiencia práctica' : t.categoria === 'explorado' ? 'Explorado / en aprendizaje' : 'Por investigar')}</span>
      <div class="grid2" style="margin-top:12px"><div><h3>Qué es</h3><p>${esc(t.que || '')}</p><h3>Por qué importa</h3><p>${esc(t.importa || '')}</p>${t.prereq ? `<h3>Prerrequisitos</h3><p>${esc(t.prereq)}</p>` : ''}${t.actividad ? `<h3>Actividad inicial</h3><p>${md(t.actividad)}</p>` : ''}${t.proyecto ? `<h3>Proyecto práctico</h3><p>${esc(t.proyecto)}</p>` : ''}${t.recursos?.length ? `<h3>Recursos gratuitos u oficiales</h3><ul>${t.recursos.map((r) => `<li><a href="${esc(r.u)}" target="_blank" rel="noopener">${esc(r.t)} ↗</a></li>`).join('')}</ul>` : ''}${t.indicador ? `<h3>Indicador de avance</h3><p>${esc(t.indicador)}</p>` : ''}${t.avanzado ? '<p class="note small">Requiere matemáticas o programación avanzadas: empieza por la lección introductoria de la Academia.</p>' : ''}</div>
      <div><label class="field"><span>Estado</span><select class="input" id="te">${['experiencia práctica', 'explorado', 'en aprendizaje', 'por investigar'].map((s) => `<option ${(my.estado || t.estado) === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <label class="field"><span>Qué ya entiendo</span><textarea class="input" id="ty" rows="5">${esc(my.ya ?? t.ya ?? '')}</textarea></label><label class="field"><span>Qué me falta</span><textarea class="input" id="tf" rows="5">${esc(my.falta ?? t.falta ?? '')}</textarea></label><button class="btn primary" id="ts">Guardar en mi mapa</button><p class="small muted">Tus cambios se guardan en este navegador.</p></div></div>`, { title: t.titulo, wide: true });
    $('#ts', m.el).addEventListener('click', () => { setTema(id, { estado: $('#te', m.el).value, ya: $('#ty', m.el).value, falta: $('#tf', m.el).value }); toast('Mapa actualizado'); m.close(); mapa(cv, {}); });
  };
  cv.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) open(b.dataset.t); });
  if (p.t) open(p.t);
}

function camino(cv) {
  const c = content();
  cv.innerHTML = `<div class="split"><div class="card"><h2>Un camino posible</h2><p class="muted">El recorrido real de Jorge: proyectos, equipos, pruebas y errores. No es el único camino ni promete empleo; es un ejemplo de cómo se construye experiencia.</p>
    <div class="tl-v" style="margin-top:16px">${c.trayectoria.slice().sort((a, b) => a.orden - b.orden).map((t) => `<div><b>${t.periodo ? esc(t.periodo) + ' · ' : ''}${esc(t.titulo)}</b><br><span class="small muted">${esc(t.lugar)} · ${esc(t.rol)}</span><p class="small" style="margin:4px 0 0">${esc(t.descripcion)}</p></div>`).join('')}</div></div>
    <aside class="panel"><div class="card"><h3>Lecciones del recorrido</h3><ul class="small"><li>Las competencias (HERC, MATE ROV, UKSEDS) enseñan integración, plazos y trabajo en equipo.</li><li>Una plataforma terrestre de baja fricción permite probar control de actitud sin ir al espacio.</li><li>Pasar de mecatrónica a ingeniería espacial es posible con proyectos que conecten ambas.</li><li>Las ideas (como FloodWatch MX) se validan con usuarios antes de construirlas.</li></ul></div>
      <div class="card"><h3>Siguientes pasos sugeridos</h3><div class="panel"><a class="btn sm" href="#/carrera?ver=mapa">Revisar el mapa de conocimientos</a><a class="btn sm" href="#/proyectos?p=propuesta-mx">Proyecto: propuesta de misión para México</a><a class="btn sm" href="#/ingenieria?lab=kalman">Practicar estimación (Kalman)</a></div></div></aside></div>`;
}

function habilidades(cv) {
  const S = state();
  cv.innerHTML = `<div class="split"><div class="card"><h2>Mapa de habilidades</h2><div class="radar"><canvas id="rad"></canvas></div></div><div class="card"><p class="small muted">Autoevalúate de 1 (empezando) a 5 (puedo enseñarlo). Revísalo cada mes.</p>${SKILLS.map(([k, t]) => `<div class="ctrl"><label>${t} <output data-o="${k}">${S.habilidades[k] || 1}</output></label><input type="range" min="1" max="5" value="${S.habilidades[k] || 1}" data-k="${k}"></div>`).join('')}</div></div>`;
  const draw = () => {
    const cvs = $('#rad', cv); const d = Math.min(2, devicePixelRatio || 1); const W = cvs.clientWidth; cvs.width = cvs.height = W * d; const g = cvs.getContext('2d'); g.scale(d, d);
    const cx = W / 2, cy = W / 2, R = W * 0.36; const n = SKILLS.length; const pt = (i, v) => [cx + Math.cos((i / n) * Math.PI * 2 - Math.PI / 2) * R * v, cy + Math.sin((i / n) * Math.PI * 2 - Math.PI / 2) * R * v];
    g.strokeStyle = 'rgba(204,184,255,.25)'; for (let l = 1; l <= 5; l++) { g.beginPath(); SKILLS.forEach((_, i) => { const [x, y] = pt(i, l / 5); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.stroke(); }
    const st = state().habilidades; g.fillStyle = 'rgba(183,255,60,.25)'; g.strokeStyle = '#B7FF3C'; g.lineWidth = 2; g.beginPath(); SKILLS.forEach(([k], i) => { const [x, y] = pt(i, (st[k] || 1) / 5); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#C4BADB'; g.font = '12px Inter'; SKILLS.forEach(([, t], i) => { const [x, y] = pt(i, 1.18); g.textAlign = x < cx - 5 ? 'right' : x > cx + 5 ? 'left' : 'center'; g.fillText(t, x, y + 4); });
  };
  cv.addEventListener('input', (e) => { const k = e.target.dataset.k; if (!k) return; setHabilidad(k, +e.target.value); $(`[data-o=${k}]`, cv).textContent = e.target.value; draw(); });
  new ResizeObserver(draw).observe($('#rad', cv));
}

function roles(cv) {
  const c = content();
  cv.innerHTML = `<p class="muted">Cada rol con una "misión de 2 minutos": responde en tu bitácora y descubre cuál disfrutas más.</p><div class="cards">${c.roles.map((r) => `<div class="card"><h3>${esc(r.nombre)}</h3><p class="small">${esc(r.que)}</p><p class="small muted"><b>Qué estudiar:</b> ${esc(r.estudiar)}</p><div class="note cyan small"><b>Misión de 2 minutos:</b> ${esc(r.mision)}</div><button class="btn sm" data-r="${r.id}" style="margin-top:10px">Responder en mi bitácora</button></div>`).join('')}</div>`;
  cv.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (!b) return; const r = byId('roles', b.dataset.r); location.hash = `#/carrera?ver=bitacora&rol=${r.id}`; });
}

function bitacora(cv, p) {
  const S = state(); const rol = p.rol ? byId('roles', p.rol) : null;
  cv.innerHTML = `<div class="split"><div class="card"><h2>Nueva entrada</h2>${rol ? `<div class="note cyan small">Misión de ${esc(rol.nombre)}: ${esc(rol.mision)}</div>` : ''}
    <label class="field"><span>¿Qué intenté?</span><textarea class="input" id="b1"></textarea></label><label class="field"><span>¿Qué falló?</span><textarea class="input" id="b2"></textarea></label>
    <label class="field"><span>¿Qué aprendí?</span><textarea class="input" id="b3"></textarea></label><label class="field"><span>¿Cuál es el siguiente experimento?</span><textarea class="input" id="b4"></textarea></label>
    <label class="field"><span>Etiquetas (separadas por coma)</span><input class="input" id="b5" value="${rol ? esc(rol.nombre) : ''}"></label><button class="btn primary" id="bs">Guardar entrada</button></div>
    <div><h2>Entradas (${S.bitacora.length})</h2><div class="panel">${S.bitacora.map((b) => `<div class="card"><div class="row between gap"><small class="muted">${esc(fechaLarga(b.fecha.slice(0, 10)))}</small><button class="btn sm ghost" data-x="${b.id}">Eliminar</button></div>${[['Intenté', b.intento], ['Falló', b.fallo], ['Aprendí', b.aprendi], ['Siguiente', b.siguiente]].filter(([, v]) => v).map(([t, v]) => `<p class="small" style="margin:6px 0"><b>${t}:</b> ${esc(v)}</p>`).join('')}<div class="tag-row">${(b.tags || []).map((t) => `<span class="chip purple">${esc(t)}</span>`).join('')}</div></div>`).join('') || '<div class="empty">Tu bitácora está vacía. Los mejores ingenieros documentan sus fallas.</div>'}</div></div></div>`;
  $('#bs', cv).addEventListener('click', () => {
    const e = { intento: $('#b1', cv).value.trim(), fallo: $('#b2', cv).value.trim(), aprendi: $('#b3', cv).value.trim(), siguiente: $('#b4', cv).value.trim(), tags: $('#b5', cv).value.split(',').map((s) => s.trim()).filter(Boolean) };
    if (!e.intento && !e.aprendi) return toast('Escribe al menos qué intentaste o qué aprendiste', 'err');
    addBitacora(e); complete('bitacora:primera', 'carrera', 30, 'Primera entrada de bitácora'); bitacora(cv, {});
  });
  cv.addEventListener('click', (e) => { const x = e.target.closest('[data-x]'); if (x) { removeBitacora(x.dataset.x); bitacora(cv, {}); } });
}

function ecosistema(cv) {
  const c = content();
  cv.innerHTML = `<div class="note" style="margin-bottom:16px">Solo marcamos como <b>verificado</b> lo confirmado en fuentes oficiales el 29 de noviembre de 2026. Lo demás aparece como <b>por documentar</b>: confirma convocatorias, fechas y requisitos en el sitio oficial antes de aplicar.</div>
    <h2>Instituciones en México</h2><div class="cards">${c.ecosistema.map((x) => `<div class="card"><div class="row between gap"><h3 style="margin:0">${esc(x.nombre)}</h3><span class="chip ${x.estado === 'verificado' ? 'green' : 'orange'}">${x.estado === 'verificado' ? 'Verificado' : 'Por documentar'}</span></div><p class="small muted" style="margin:6px 0">${esc(x.tipo)} · ${esc(x.ciudad)}</p><p class="small">${esc(x.que)}</p>${x.nota ? `<p class="small" style="color:var(--warm-orange)">${esc(x.nota)}</p>` : ''}<a class="small" href="${esc(x.web)}" target="_blank" rel="noopener">${esc(x.web)} ↗</a></div>`).join('')}</div>
    <h2 style="margin-top:26px">Oportunidades y acceso a datos</h2><div class="cards">${c.oportunidades.map((o) => `<div class="card"><div class="row between gap"><h3 style="margin:0">${esc(o.nombre)}</h3><span class="chip ${o.estado === 'verificado' ? 'green' : 'orange'}">${o.estado === 'verificado' ? 'Verificado' : 'Por documentar'}</span></div><p class="small muted" style="margin:6px 0">${esc(o.tipo)}</p><p class="small">${esc(o.que)}</p>${o.nota ? `<p class="small muted">${esc(o.nota)}</p>` : ''}<a class="small" href="${esc(o.web)}" target="_blank" rel="noopener">${esc(o.web)} ↗</a></div>`).join('')}</div>`;
}
