// Misiones: Atlas espacial global (globo 3D, filtros, fichas, línea del tiempo, comparador, ¿quién hace qué?, ISS y basura).
import { $, $$, esc, fmt, icons, modal, rng, toast, storage } from '../core/util.js';
import { content, byId, agencyName, apiUrl, REGIONES, TIPOS_AGENCIA, ESTADOS, DESTINOS, TIPOS_MISION } from '../core/content.js';
import { THREE, createViewer, starfield, webglOK, planetTexture, glowSprite } from '../three/core.js';
import { createEarth, ll2v, marker, arc } from '../three/earth.js';
import { solECI, elevSol, R_EARTH } from '../labs/astro.js';
import * as SAT from '../../vendor/satellite.min.js';

const REG_LL = { mexico: [23, -102], 'estados-unidos': [39, -98], europa: [50, 10], 'asia-pacifico': [30, 115], canada: [56, -100], latinoamerica: [-12, -60], 'medio-oriente': [26, 50], africa: [5, 20] };
const TIPO_COL = { 'agencia-publica': '#B7FF3C', empresa: '#FFB454', universidad: '#FF61C7', 'org-internacional': '#49DDF2', 'centro-investigacion': '#B79BFF' };
const REG_COL = { mexico: '#B7FF3C', 'estados-unidos': '#49DDF2', europa: '#B79BFF', 'asia-pacifico': '#FF61C7', canada: '#A9D8FF', latinoamerica: '#FFB454', 'medio-oriente': '#f0abfc', africa: '#86efac' };
const CIUDADES = [['Ciudad de México', 19.43, -99.13], ['Cuernavaca', 18.92, -99.23], ['Guadalajara', 20.67, -103.35], ['Monterrey', 25.67, -100.31], ['Puebla', 19.04, -98.21], ['Querétaro', 20.59, -100.39], ['Mérida', 20.97, -89.62], ['Tijuana', 32.51, -117.04], ['Guildford (Surrey, RU)', 51.24, -0.59], ['Houston', 29.76, -95.37]];

let V = null; let cleanups = [];
const st = { region: '', agencia: '', destino: '', tipo: '', estado: '', decada: '', q: '' };
let compare = new Set(storage.get('comparar') || []);

export async function mount(el, params) {
  const c = content();
  el.innerHTML = `
  <section class="wrap page-head"><div class="row gap"><span style="width:44px;color:var(--text)">${icons.globe}</span><h1 style="margin:0">Atlas espacial global</h1></div>
    <p class="lead" style="margin-top:10px">Quién explora, qué problema aborda, con qué instrumentos y con qué socios. México, Estados Unidos y el mundo, con fuente y fecha de verificación.</p>
    <nav class="subnav" id="regs"><button data-r="" class="on">Todas</button>${Object.entries(REGIONES).map(([k, v]) => `<button data-r="${k}">${v}</button>`).join('')}</nav>
    <div class="row gap wrap">
      <select class="input" id="fa" style="width:auto"><option value="">Agencia u organización</option>${c.agencias.slice().sort((a, b) => a.siglas.localeCompare(b.siglas)).map((a) => `<option value="${a.id}">${esc(a.siglas)} — ${esc(a.pais)}</option>`).join('')}</select>
      <select class="input" id="fd" style="width:auto"><option value="">Destino</option>${Object.entries(DESTINOS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
      <select class="input" id="ft" style="width:auto"><option value="">Tipo de misión</option>${Object.entries(TIPOS_MISION).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
      <select class="input" id="fe" style="width:auto"><option value="">Estado</option>${Object.entries(ESTADOS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
      <select class="input" id="fy" style="width:auto"><option value="">Año</option>${[1960, 1970, 1980, 1990, 2000, 2010, 2020].map((d) => `<option value="${d}">${d}s</option>`).join('')}</select>
      <button class="btn sm ghost" id="fclr">Limpiar filtros</button>
    </div></section>
  <section class="wrap"><div class="split">
    <div class="viz" id="globe" style="height:min(620px,70vh)">
      <div class="hud"><label class="chip"><input type="checkbox" id="L-sede" checked> Sedes</label><label class="chip orange"><input type="checkbox" id="L-lanz" checked> Sitios de lanzamiento</label><label class="chip green"><input type="checkbox" id="L-iss"> ISS en vivo</label><label class="chip pink"><input type="checkbox" id="L-bas"> Basura espacial</label></div>
      <div class="legend" id="leg">${Object.entries(TIPOS_AGENCIA).map(([k, v]) => `<span style="margin-right:10px"><i style="background:${TIPO_COL[k]}"></i>${v}</span>`).join('')}<span><i style="background:#FFB454;border-radius:0;transform:rotate(45deg)"></i>Sitio de lanzamiento (no es la sede)</span></div>
    </div>
    <aside class="card"><h2 style="margin-bottom:12px">Explorar misiones</h2><input class="input" id="fq" type="search" placeholder="Buscar misión, instrumento o tema…" style="border-color:var(--neon-green);margin-bottom:12px"><p class="small muted" id="cnt"></p><div class="mlist" id="ml"></div></aside>
  </div></section>
  <section class="wrap band" id="issbox" hidden></section>
  <section class="wrap"><div class="grid4" id="kpis"></div></section>
  <section class="wrap band"><div class="section-head"><div><h2>Línea del tiempo</h2><p class="muted">Misiones del atlas e hitos históricos; responde a los filtros.</p></div></div><div class="card"><div class="timeline"><div class="tl-track" id="tl"></div></div></div></section>
  <section class="wrap" id="cmpbox"></section>
  <section class="wrap band"><div class="section-head"><div><h2>¿Quién hace qué?</h2><p class="muted">Agencia pública, empresa, universidad u organización internacional: no es lo mismo.</p></div><div class="seg" id="wt"><button data-t="" class="on">Todos</button>${Object.entries(TIPOS_AGENCIA).map(([k, v]) => `<button data-t="${k}">${v}</button>`).join('')}</div></div><div class="card scroll"><table class="t stack" id="who"></table></div></section>`;

  const filter = () => c.misiones.filter((m) => (!st.region || m.region === st.region || m.agencias.some((a) => byId('agencias', a)?.region === st.region)) && (!st.agencia || m.agencias.includes(st.agencia)) && (!st.destino || m.destino === st.destino) && (!st.tipo || m.tipo === st.tipo) && (!st.estado || m.estado === st.estado) && (!st.decada || (m.anio >= +st.decada && m.anio < +st.decada + 10)) && (!st.q || (m.nombre + ' ' + m.objetivo + ' ' + m.instrumentos + ' ' + (m.temas || []).join(' ') + ' ' + m.agencias.map(agencyName).join(' ')).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(st.q)));
  const renderList = () => {
    const list = filter().sort((a, b) => b.anio - a.anio);
    $('#cnt', el).textContent = `${list.length} de ${c.misiones.length} misiones`;
    $('#ml', el).innerHTML = list.map((m) => `<button class="mitem" data-m="${m.id}"><canvas class="thumb" width="112" height="112" data-d="${m.destino}"></canvas><span><b>${esc(m.nombre)}</b><span>${esc(m.agencias.map(agencyName).join(' · '))} — ${esc(m.objetivo)}</span></span><span class="yr"><span class="chip">${esc(DESTINOS[m.destino] || m.destino)}</span>${m.anio}</span></button>`).join('') || '<p class="empty">Ninguna misión coincide. Prueba quitar filtros.</p>';
    $$('canvas[data-d]', el).forEach(thumb);
    renderTimeline(list); renderKpis(list); highlightAgencies(list);
  };
  const sel = (id, k) => $('#' + id, el).addEventListener('change', (e) => { st[k] = e.target.value; renderList(); });
  sel('fa', 'agencia'); sel('fd', 'destino'); sel('ft', 'tipo'); sel('fe', 'estado'); sel('fy', 'decada');
  $('#fq', el).addEventListener('input', (e) => { st.q = e.target.value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); renderList(); });
  $('#fclr', el).addEventListener('click', () => { Object.keys(st).forEach((k) => (st[k] = '')); $$('select', el).forEach((s) => (s.value = '')); $('#fq', el).value = ''; setRegion(''); });
  const setRegion = (r) => { st.region = r; $$('#regs button', el).forEach((b) => b.classList.toggle('on', b.dataset.r === r)); renderList(); if (r) flyTo(...REG_LL[r]); };
  $('#regs', el).addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) setRegion(b.dataset.r); });
  $('#ml', el).addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b) openMission(b.dataset.m); });

  // KPIs con datos reales
  function renderKpis(list) {
    const dest = {}; list.forEach((m) => (dest[m.destino] = (dest[m.destino] || 0) + 1));
    const top = Object.entries(dest).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => DESTINOS[k] || k);
    const countries = new Set(c.agencias.map((a) => a.pais));
    $('#kpis', el).innerHTML = `<div class="card kpi"><small>Organizaciones en el atlas</small><b>${c.agencias.length}</b><small>de ${countries.size} países o regiones</small></div>
      <div class="card kpi"><small>Misiones documentadas</small><b>${list.length}</b><small>con fuente y fecha de verificación</small></div>
      <div class="card kpi"><small>Objetos rastreados en órbita</small><b>≈ 47,450</b><small><a href="https://sdup.esoc.esa.int/discosweb/statistics/" target="_blank" rel="noopener">ESA DISCOS</a>, 17 nov 2026</small></div>
      <div class="card kpi"><small>Principales destinos (filtro actual)</small><b style="font-size:1.1rem;color:var(--neon-green)">${top.join(' · ') || '—'}</b><small>y más</small></div>`;
  }
  // Línea del tiempo
  function renderTimeline(list) {
    const items = [...list.map((m) => ({ y: m.anio, t: m.nombre, r: m.region, id: m.id, kind: 'm' })), ...c.hitos.filter((h) => !st.region || h.region === st.region).map((h) => ({ y: h.anio, t: h.titulo, r: h.region, kind: 'h', d: h.detalle }))].sort((a, b) => a.y - b.y);
    const y0 = 1955, y1 = 2032, X = (y) => ((y - y0) / (y1 - y0)) * 100;
    const lanes = {}; let html = '<div class="tl-axis"></div>';
    for (let y = 1960; y <= 2030; y += 10) html += `<span class="tl-year" style="left:${X(y)}%">${y}</span>`;
    items.forEach((it) => { const k = it.y; lanes[k] = (lanes[k] || 0) + 1; const n = lanes[k]; const up = n % 2; const off = Math.ceil(n / 2) * 18;
      html += `<span class="tl-dot" title="${esc(it.y + ' · ' + it.t)}" data-id="${it.id || ''}" style="left:${X(it.y)}%;top:${74 + (up ? -off : off) * 0.7}px;background:${REG_COL[it.r] || '#fff'};${it.kind === 'h' ? 'border-radius:3px' : ''}"></span>`;
      if (n <= 2) html += `<span class="tl-lbl" style="left:${X(it.y)}%;top:${up ? 6 + (n - 1) * 14 : 106 + (n - 1) * 14}px">${esc(it.t)}</span>`; });
    $('#tl', el).innerHTML = html;
  }
  $('#tl', el).addEventListener('click', (e) => { const d = e.target.closest('.tl-dot'); if (d?.dataset.id) openMission(d.dataset.id); });

  // ¿Quién hace qué?
  const renderWho = (t = '') => { $('#who', el).innerHTML = `<thead><tr><th>Organización</th><th>Tipo</th><th>País / región</th><th>Fundada</th><th>Qué hace</th></tr></thead><tbody>${c.agencias.filter((a) => !t || a.tipo === t).map((a) => `<tr><td><b>${esc(a.siglas)}</b><br><small class="muted">${esc(a.nombre)}</small></td><td><span class="chip" style="color:${TIPO_COL[a.tipo]}">${esc(TIPOS_AGENCIA[a.tipo])}</span></td><td>${esc(a.pais)}</td><td>${a.fundada}</td><td class="small">${esc(a.descripcion)}${a.nota ? `<br><span style="color:var(--warm-orange)">${esc(a.nota)}</span>` : ''} <a href="${esc(a.web)}" target="_blank" rel="noopener">Sitio ↗</a></td></tr>`).join('')}</tbody>`; };
  $('#wt', el).addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; $$('#wt button', el).forEach((x) => x.classList.toggle('on', x === b)); renderWho(b.dataset.t); });
  renderWho();

  // Comparador
  const renderCompare = () => {
    const ms = [...compare].map((id) => byId('misiones', id)).filter(Boolean); storage.set('comparar', [...compare]);
    $('#cmpbox', el).innerHTML = ms.length ? `<div class="section-head"><h2>Comparador de misiones</h2><button class="btn sm" id="cclr">Vaciar</button></div><div class="card scroll"><table class="t"><thead><tr><th></th>${ms.map((m) => `<th>${esc(m.nombre)} <button class="btn sm ghost" data-rm="${m.id}" aria-label="Quitar">✕</button></th>`).join('')}</tr></thead><tbody>
      ${[['Agencias', (m) => m.agencias.map(agencyName).join(', ')], ['Destino', (m) => DESTINOS[m.destino]], ['Tipo', (m) => TIPOS_MISION[m.tipo]], ['Año', (m) => m.anio], ['Estado', (m) => ESTADOS[m.estado]], ['Problema', (m) => m.problema], ['Instrumentos', (m) => m.instrumentos], ['Resultados', (m) => m.resultados], ['Limitación', (m) => m.como?.limitacion]].map(([t, f]) => `<tr><th>${t}</th>${ms.map((m) => `<td class="small">${esc(f(m) ?? '—')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<div class="note cyan">Abre una ficha y pulsa "Comparar" para ver hasta 3 misiones lado a lado (por ejemplo, misiones de distintos países que estudian Marte o los incendios).</div>';
    $('#cclr', el)?.addEventListener('click', () => { compare.clear(); renderCompare(); });
    $$('[data-rm]', el).forEach((b) => b.addEventListener('click', () => { compare.delete(b.dataset.rm); renderCompare(); }));
  };
  renderCompare();

  function openMission(id) {
    const m = byId('misiones', id); if (!m) return;
    const ags = m.agencias.map((a) => byId('agencias', a)).filter(Boolean);
    const md = modal(`<div class="row gap wrap"><span class="chip">${esc(DESTINOS[m.destino])}</span><span class="chip purple">${esc(TIPOS_MISION[m.tipo] || m.tipo)}</span><span class="chip ${m.estado === 'activa' || m.estado === 'en-ruta' ? 'green' : m.estado === 'cancelada' ? 'pink' : 'muted'}">${esc(ESTADOS[m.estado])}</span><span class="chip muted">${m.anio}</span></div>
      <p class="lead" style="margin-top:12px">${esc(m.objetivo)}</p>
      <div class="grid2"><div><h3>Problema que aborda</h3><p>${esc(m.problema)}</p><h3>Instrumentos</h3><p>${esc(m.instrumentos)}</p><h3>Socios</h3><p>${esc(m.socios)}</p></div>
      <div><h3>Resultados y estado</h3><p>${esc(m.resultados)}</p>${m.como ? `<div class="card flat" style="border-color:var(--cyan)"><h3 style="color:var(--cyan)">¿Cómo lo sabemos?</h3><p class="small"><b>Instrumento:</b> ${esc(m.como.instrumento)}<br><b>Dato:</b> ${esc(m.como.dato)}<br><b>Límite:</b> ${esc(m.como.limitacion)}</p></div>` : ''}</div></div>
      <h3>Quién participa</h3><div class="chips">${ags.map((a) => `<span class="chip" style="color:${TIPO_COL[a.tipo]}">${esc(a.siglas)} · ${esc(TIPOS_AGENCIA[a.tipo])} · ${esc(a.pais)}</span>`).join('')}</div>
      <p class="src" style="margin-top:14px">Fuente primaria: <a href="${esc(m.fuente)}" target="_blank" rel="noopener">${esc(m.fuente)}</a> · verificado el ${esc(m.verificado)}</p>
      <div class="row gap wrap" style="margin-top:10px"><button class="btn primary" data-a="cmp">${compare.has(m.id) ? 'Quitar del comparador' : 'Comparar'}</button><button class="btn" data-a="globe">Ver socios en el globo</button></div>`, { title: m.nombre, wide: true });
    md.el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'cmp') { if (compare.has(m.id)) compare.delete(m.id); else { if (compare.size >= 3) compare.delete([...compare][0]); compare.add(m.id); } renderCompare(); md.close(); toast('Comparador actualizado'); }
      if (a === 'globe') { md.close(); showArcs(ags); $('#globe', el).scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    });
  }

  // ------- Globo 3D -------
  let flyTo = () => {}, highlightAgencies = () => {}, showArcs = () => {};
  if (webglOK()) {
    const host = $('#globe', el); V = createViewer(host, { fov: 42 });
    const { scene, camera, controls, renderer } = V; controls.minDistance = 1.6; controls.maxDistance = 14; controls.autoRotate = true; controls.autoRotateSpeed = 0.35;
    controls.addEventListener('start', () => (controls.autoRotate = false));
    scene.add(starfield(3000, 600)); const E = createEarth(renderer, { mode: 'atlas' }); scene.add(E.group);
    scene.add(new THREE.AmbientLight('#ffffff', 0.6));
    camera.position.copy(ll2v(20, -95, 3.1));
    const sedes = new THREE.Group(), lanz = new THREE.Group(), arcs = new THREE.Group(); E.group.add(sedes, lanz, arcs);
    const agMarkers = {};
    c.agencias.forEach((a) => { const mk = marker(a.sede.lat, a.sede.lon, { color: TIPO_COL[a.tipo], size: 0.016 }); mk.userData.ag = a; sedes.add(mk); agMarkers[a.id] = mk; (a.lanzamiento || []).forEach((l) => { const k = marker(l.lat, l.lon, { color: '#FFB454', size: 0.014, shape: 'cone' }); k.userData.lz = { ...l, ag: a }; lanz.add(k); }); });
    flyTo = (lat, lon) => { controls.autoRotate = false; const t = ll2v(lat, lon, camera.position.length()); let k = 0; const off = V.onFrame((dt) => { k += dt * 1.4; camera.position.lerp(t, 0.06); if (k > 1.6) off(); }); };
    highlightAgencies = (list) => { const used = new Set(list.flatMap((m) => m.agencias)); Object.entries(agMarkers).forEach(([id, mk]) => mk.scale.setScalar(used.has(id) ? 1.35 : 0.6)); };
    showArcs = (ags) => { arcs.clear(); for (let i = 0; i < ags.length; i++) for (let j = i + 1; j < ags.length; j++) arcs.add(arc(ags[i].sede.lat, ags[i].sede.lon, ags[j].sede.lat, ags[j].sede.lon, '#B7FF3C')); if (ags[0]) flyTo(ags[0].sede.lat, ags[0].sede.lon); };
    $('#L-sede', el).addEventListener('change', (e) => (sedes.visible = e.target.checked));
    $('#L-lanz', el).addEventListener('change', (e) => (lanz.visible = e.target.checked));
    // Selección de marcadores
    const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2(); let down;
    host.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]));
    host.addEventListener('pointerup', (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return; const r = host.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); ray.params.Points = { threshold: 0.02 };
      const hits = ray.intersectObjects([...sedes.children, ...lanz.children], true); const hit = hits[0]; if (!hit) return;
      let o = hit.object; while (o && !o.userData.ag && !o.userData.lz) o = o.parent;
      if (o?.userData.ag) { const a = o.userData.ag; const ms = c.misiones.filter((m) => m.agencias.includes(a.id));
        const md = modal(`<span class="chip" style="color:${TIPO_COL[a.tipo]}">${esc(TIPOS_AGENCIA[a.tipo])}</span><p class="lead" style="margin-top:10px">${esc(a.nombre)} · ${esc(a.pais)} · fundada en ${a.fundada}</p><p>${esc(a.descripcion)}</p>${a.nota ? `<p class="note">${esc(a.nota)}</p>` : ''}<p class="small muted">Sede: ${esc(a.sede.ciudad)}${a.lanzamiento?.length ? ' · Lanza desde: ' + a.lanzamiento.map((l) => esc(l.nombre)).join('; ') : ''}</p><h3>Misiones en el atlas</h3><div class="chips">${ms.map((m) => `<button class="btn sm" data-m="${m.id}">${esc(m.nombre)}</button>`).join('') || '<span class="muted">Ninguna todavía.</span>'}</div><p class="src" style="margin-top:12px"><a href="${esc(a.web)}" target="_blank" rel="noopener">Sitio oficial ↗</a></p>`, { title: a.siglas });
        md.el.addEventListener('click', (ev) => { const b = ev.target.closest('[data-m]'); if (b) { md.close(); openMission(b.dataset.m); } }); }
      if (o?.userData.lz) { const l = o.userData.lz; modal(`<p>${esc(l.nombre)}</p><p class="muted">Sitio de lanzamiento usado por <b>${esc(l.ag.siglas)}</b> (${esc(l.ag.pais)}). Observa que el lugar de lanzamiento puede estar en otro país o continente que la sede.</p>`, { title: 'Sitio de lanzamiento' }); }
    });
    // Basura espacial ilustrativa
    let debris = null;
    const makeDebris = () => { const R = rng(11), n = 6000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3); const v = new THREE.Vector3();
      for (let i = 0; i < n; i++) { const u = R(); let h; let cc = [1, 0.38, 0.78]; if (u < 0.86) h = 350 + (R() ** 1.6) * 1300; else if (u < 0.92) { h = 19000 + R() * 4000; cc = [0.29, 0.86, 0.95]; } else { h = 35786 + (R() - 0.5) * 300; cc = [0.72, 1, 0.24]; }
        const r = 1 + h / R_EARTH; const inc = u >= 0.92 ? (R() - 0.5) * 0.05 : (R() < 0.5 ? 0.9 + R() * 0.8 : R() * Math.PI); const raan = R() * Math.PI * 2, an = R() * Math.PI * 2;
        v.set(Math.cos(an) * r, 0, Math.sin(an) * r).applyAxisAngle(new THREE.Vector3(1, 0, 0), inc).applyAxisAngle(new THREE.Vector3(0, 1, 0), raan); pos.set([v.x, v.y, v.z], i * 3); col.set(cc, i * 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return new THREE.Points(g, new THREE.PointsMaterial({ size: 0.012, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false })); };
    const setDebris = (on) => { if (on && !debris) { debris = makeDebris(); scene.add(debris); } if (debris) debris.visible = on; controls.maxDistance = on ? 20 : 14; if (on) { camera.position.setLength(13); controls.autoRotate = true; }
      $('#issbox', el).hidden = !on && !$('#L-iss', el).checked;
      if (on) $('#issbox', el).innerHTML = `<div class="card"><h2>Basura espacial: representación ilustrativa</h2><p>Cada punto representa unos 8 objetos catalogados (en total ≈ 47,450 rastreados según ESA, 17 de noviembre de 2026). Rosa: órbita baja, donde se concentra la mayoría; cian: órbitas medias (constelaciones de navegación); verde: anillo geoestacionario a 35,786 km. Las posiciones son simuladas para mostrar la distribución, no objetos reales.</p><a class="btn sm" href="#/aprender?leccion=basura-espacial">Lección: basura espacial y sostenibilidad</a></div>`; };
    $('#L-bas', el).addEventListener('change', (e) => setDebris(e.target.checked));
    // ISS
    const issG = new THREE.Group(); scene.add(issG); let iss = null, issTrack = null, issMk = null, issInfo = null;
    const setISS = async (on) => {
      issG.visible = on; $('#issbox', el).hidden = !on && !$('#L-bas', el).checked; if (!on) return;
      if (!iss) {
        $('#issbox', el).innerHTML = '<div class="card"><p>Obteniendo elementos orbitales (TLE) de la Estación Espacial…</p></div>';
        iss = await loadTLE();
        issMk = new THREE.Group(); const core = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.012, 0.012), new THREE.MeshBasicMaterial({ color: '#ffffff' })); const wing = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.002, 0.07), new THREE.MeshBasicMaterial({ color: '#49DDF2' }));
        issMk.add(core, wing, glowSprite('#B7FF3C', 0.12, 0.9)); E.group.add(issMk);
      }
      renderISSPanel();
    };
    $('#L-iss', el).addEventListener('change', (e) => setISS(e.target.checked));
    function issState(date) {
      if (iss?.satrec) { const pv = SAT.propagate(iss.satrec, date); if (!pv?.position) return null; const g = SAT.gstime(date); const gd = SAT.eciToGeodetic(pv.position, g); const v = pv.velocity; return { lat: SAT.degreesLat(gd.latitude), lon: SAT.degreesLong(gd.longitude), alt: gd.height, vel: Math.hypot(v.x, v.y, v.z), eci: pv.position, gmst: g }; }
      const T = 92.68 * 60, t = date.getTime() / 1000; const u = ((t % T) / T) * Math.PI * 2; const inc = (51.64 * Math.PI) / 180; const lat = Math.asin(Math.sin(inc) * Math.sin(u)) * 180 / Math.PI; const lon = ((Math.atan2(Math.cos(inc) * Math.sin(u), Math.cos(u)) * 180 / Math.PI - (t / 86164) * 360) % 360 + 540) % 360 - 180; return { lat, lon, alt: 420, vel: 7.66, ilustrativa: true };
    }
    function renderISSPanel() {
      $('#issbox', el).innerHTML = `<div class="grid2"><div class="card"><div class="row between gap wrap"><h2 style="margin:0">Estación Espacial Internacional</h2><span class="chip ${iss?.satrec ? 'green' : 'orange'}">${iss?.satrec ? 'Propagación SGP4' : 'Órbita ilustrativa'}</span></div>
        <div class="readout" id="issr" style="margin-top:12px"></div><p class="small muted" style="margin-top:10px">${iss?.satrec ? `TLE de ${esc(iss.fuente)} · época ${esc(iss.epoca)}. La precisión empeora conforme el TLE envejece.` : 'No se pudo obtener un TLE (sin conexión o bloqueado). Se muestra una órbita circular de 51.6° solo como ilustración: no es la posición real.'}</p></div>
        <div class="card"><h3>Próximos pases sobre tu ciudad</h3><select class="input" id="city">${CIUDADES.map(([n], i) => `<option value="${i}">${esc(n)}</option>`).join('')}</select><div id="passes" style="margin-top:10px"></div><p class="small muted">Elevación máxima mayor a 10°. "Posiblemente visible": la estación está iluminada por el Sol y tú estás en penumbra (estimación).</p></div></div>`;
      const calc = () => { const [, la, lo] = CIUDADES[+$('#city', el).value]; $('#passes', el).innerHTML = iss?.satrec ? passes(la, lo) : '<p class="muted">Requiere un TLE real.</p>'; };
      $('#city', el).addEventListener('change', calc); calc();
    }
    function passes(lat, lon) {
      const obs = { latitude: (lat * Math.PI) / 180, longitude: (lon * Math.PI) / 180, height: 2 }; const out = []; let cur = null; const now = Date.now();
      for (let s = 0; s < 86400 * 1.5; s += 30) { const d = new Date(now + s * 1000); const pv = SAT.propagate(iss.satrec, d); if (!pv?.position) continue; const g = SAT.gstime(d); const la = SAT.ecfToLookAngles(obs, SAT.eciToEcf(pv.position, g)); const el = (la.elevation * 180) / Math.PI;
        if (el > 0) { if (!cur) cur = { ini: d, max: el, tmax: d, pos: pv.position }; if (el > cur.max) { cur.max = el; cur.tmax = d; cur.pos = pv.position; } } else if (cur) { out.push({ ...cur, fin: d }); cur = null; } }
      const rows = out.filter((p) => p.max > 10).slice(0, 6).map((p) => { const sun = solECI(p.tmax); const r = p.pos; const dot = r.x * sun.x + r.y * sun.y + r.z * sun.z; const perp = Math.sqrt(Math.max(0, r.x * r.x + r.y * r.y + r.z * r.z - dot * dot)); const lit = dot > 0 || perp > R_EARTH; const dark = elevSol(lat, lon, p.tmax) < -6; return `<tr><td>${p.ini.toLocaleString('es-MX', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td><td>${fmt(p.max, 0)}°</td><td>${fmt((p.fin - p.ini) / 60000, 0)} min</td><td>${lit && dark ? '<span class="chip green">Posiblemente visible</span>' : '<span class="muted small">No visible</span>'}</td></tr>`; });
      return rows.length ? `<div class="scroll"><table class="t"><thead><tr><th>Inicio</th><th>Elev. máx.</th><th>Duración</th><th></th></tr></thead><tbody>${rows.join('')}</tbody></table></div>` : '<p class="muted">Sin pases por encima de 10° en las próximas 36 horas.</p>';
    }
    let lastTrack = 0;
    V.onFrame((dt, t) => {
      E.update(dt, t); scene.children.forEach((o) => o.userData.tick?.(dt, t)); if (debris?.visible) debris.rotation.y += dt * 0.02;
      if (issG.visible && issMk) {
        const now = new Date(); const s = issState(now); if (s) { issMk.position.copy(ll2v(s.lat, s.lon, 1 + s.alt / R_EARTH)); issMk.lookAt(0, 0, 0);
          const r = $('#issr', el); if (r && t - (issInfo || 0) > 0.5) { issInfo = t; r.innerHTML = `<div><small>Latitud</small><b>${fmt(s.lat, 2)}°</b></div><div><small>Longitud</small><b>${fmt(s.lon, 2)}°</b></div><div><small>Altitud</small><b>${fmt(s.alt, 0)} km</b></div><div><small>Velocidad</small><b>${fmt(s.vel * 3600, 0)} km/h</b></div>`; } }
        if (t - lastTrack > 20 || !issTrack) { lastTrack = t; if (issTrack) E.group.remove(issTrack); const pts = []; for (let k = -10; k <= 95; k += 1) { const q = issState(new Date(Date.now() + k * 60000)); if (q) pts.push(ll2v(q.lat, q.lon, 1 + q.alt / R_EARTH)); } issTrack = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#B7FF3C', transparent: true, opacity: 0.8 })); E.group.add(issTrack); }
      }
    });
    if (params.capa === 'iss') { $('#L-iss', el).checked = true; setISS(true); }
    if (params.capa === 'basura') { $('#L-bas', el).checked = true; setDebris(true); }
  } else $('#globe', el).innerHTML = '<div class="empty" style="position:absolute;inset:20px">WebGL no disponible: usa la lista, la línea del tiempo y las tablas.</div>';

  renderList();
  if (params.a) { st.agencia = params.a; $('#fa', el).value = params.a; renderList(); const a = byId('agencias', params.a); if (a) flyTo(a.sede.lat, a.sede.lon); }
  if (params.m) setTimeout(() => openMission(params.m), 300);
  return () => { V?.dispose(); V = null; cleanups.forEach((f) => f()); cleanups = []; };
}

async function loadTLE() {
  const parse = (txt, fuente) => { const L = txt.trim().split(/\r?\n/).map((s) => s.trim()); const i = L.findIndex((l) => l.startsWith('1 ')); if (i < 0 || !L[i + 1]?.startsWith('2 ')) throw new Error('TLE inválido'); const satrec = SAT.twoline2satrec(L[i], L[i + 1]); const yy = +L[i].slice(18, 20), dd = +L[i].slice(20, 32); const ep = new Date(Date.UTC(yy < 57 ? 2000 + yy : 1900 + yy, 0, 1) + (dd - 1) * 86400000); return { satrec, fuente, epoca: ep.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) }; };
  const tries = [[apiUrl('tle?catnr=25544'), 'el servidor de ÓRBITA (CelesTrak)'], ['https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE', 'CelesTrak']];
  for (const [u, f] of tries) { try { const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 9000); const r = await fetch(u, { signal: ctl.signal }); clearTimeout(tm); if (r.ok) return parse(await r.text(), f); } catch { /* siguiente opción */ } }
  return { satrec: null };
}

function thumb(cv) {
  const c = cv.getContext('2d'); const d = cv.dataset.d; const P = { marte: 'marte', jupiter: 'jupiter', luna: 'luna', mercurio: 'mercurio', sol: 'sol', asteroides: 'luna' };
  c.fillStyle = '#0b0720'; c.fillRect(0, 0, 112, 112);
  if (P[d]) { const img = planetTexture(P[d]).image; c.save(); c.beginPath(); c.arc(56, 56, d === 'asteroides' ? 34 : 46, 0, 7); c.clip(); c.drawImage(img, 0, 0, img.width / 2, img.height, 8, 8, 96, 96); const g = c.createRadialGradient(40, 40, 4, 56, 56, 48); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(0,0,0,.75)'); c.fillStyle = g; c.fillRect(0, 0, 112, 112); c.restore(); return; }
  if (d === 'tierra' || d === 'orbita-baja') { const g = c.createRadialGradient(40, 40, 6, 56, 56, 50); g.addColorStop(0, '#5fb0ff'); g.addColorStop(0.6, '#1d4fa8'); g.addColorStop(1, '#061433'); c.fillStyle = g; c.beginPath(); c.arc(56, 56, 46, 0, 7); c.fill(); c.fillStyle = 'rgba(90,170,80,.85)'; c.beginPath(); c.ellipse(46, 50, 16, 22, 0.4, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(66, 38, 18, 5, -0.3, 0, 7); c.fill(); return; }
  const R = rng(d.length * 7); for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(255,255,255,${R()})`; c.fillRect(R() * 112, R() * 112, 1.5, 1.5); }
  if (d === 'universo') { for (let i = 0; i < 400; i++) { const a = i * 0.08, r = i * 0.11; c.fillStyle = `rgba(${200 + R() * 55},${140 + R() * 80},255,${0.6 - i / 800})`; c.fillRect(56 + Math.cos(a) * r, 56 + Math.sin(a) * r * 0.6, 2, 2); c.fillRect(56 - Math.cos(a) * r, 56 - Math.sin(a) * r * 0.6, 2, 2); } }
}
