// Explorar: Sistema Solar 3D con posiciones aproximadas de hoy, fichas, comparador, minijuegos y exoplanetas.
import { $, $$, esc, fmt, icons, rng, storage } from '../core/util.js';
import { content, byId, ESTADOS, TIPOS_MISION } from '../core/content.js';
import { complete } from '../core/store.js';
import { THREE, createViewer, starfield, nebulaSphere, makePlanet, glowSprite, webglOK, planetTexture, toScreen } from '../three/core.js';
import { helio, ORBITAS, distanciaTierra, tiempoLuzMin } from '../labs/astro.js';
import { transito, peso } from '../labs/widgets.js';

const IDS = ['mercurio', 'venus', 'tierra', 'marte', 'jupiter', 'saturno', 'urano', 'neptuno'];
let viewer = null, extra = [];

export async function mount(el, params) {
  const draw = (p) => {
    extra.forEach((f) => f()); extra = []; viewer?.dispose(); viewer = null;
    const ver = p.ver || 'sistema';
    el.innerHTML = `<section class="wrap page-head"><h1>Explora el universo</h1><p class="lead" style="margin-top:-4px">Mundos, lunas y preguntas</p><div class="eyebrow-line"></div>
      <nav class="subnav">${[['sistema', 'Sistema Solar'], ['exoplanetas', 'Exoplanetas'], ['comparar', 'Comparador'], ['juegos', 'Minijuegos'], ['como', '¿Cómo lo sabemos?']].map(([k, t]) => `<a href="#/explorar?ver=${k}" class="${ver === k ? 'on' : ''}">${t}</a>`).join('')}<a href="#/telescopio">Telescopio: más allá →</a></nav></section>
      <section class="wrap" id="xv"></section>`;
    const xv = $('#xv', el);
    ({ sistema, exoplanetas, comparar, juegos, como })[ver]?.(xv, p);
  };
  draw(params);
  return { update: draw, dispose: () => { extra.forEach((f) => f()); viewer?.dispose(); viewer = null; } };
}

// ---------------- Sistema Solar ----------------
function sistema(xv, p) {
  const c = content(); let sel = p.mundo && byId('planetas', p.mundo) ? p.mundo : (storage.get('explorar:sel') || 'marte');
  xv.innerHTML = `<div class="split">
    <div class="viz" id="ss" style="height:min(640px,72vh)"><div class="overlay" id="lbls"></div>
      <div class="hud"><span class="chip" id="fecha"></span><span class="chip muted hint-d">Arrastra para girar · rueda/pellizco para acercar</span></div>
      <div class="hud hud-r"><button class="btn sm" id="tog-g">Vista general</button><button class="btn sm" id="tog-d">Distancias: comprimidas</button><button class="btn sm" id="tog-s">Tamaños: ampliados</button></div>
      <div class="legend"><label class="row gap">Velocidad <input id="spd" type="range" min="0" max="5" step="1" value="2" style="width:120px" aria-label="Velocidad de la simulación"><output id="spdo"></output></label></div>
      <div class="scale-warn" id="warn"></div></div>
    <aside id="ficha"></aside></div>
    <div class="carousel" id="car" style="margin-top:16px">${['sol', ...IDS].map((id) => `<button data-id="${id}" aria-label="${esc(byId('planetas', id)?.nombre)}" class="${id === sel ? 'on' : ''}"><canvas width="128" height="128" data-p="${id}"></canvas></button>`).join('')}</div>
    <div id="lunas" style="margin-top:22px"></div><div id="mrel" style="margin-top:22px"></div>`;
  $$('canvas[data-p]', xv).forEach((cv) => miniPlanet(cv, cv.dataset.p));
  const seen = new Set(storage.get('explorar:vistos') || []);
  const showFicha = (id) => {
    sel = id; storage.set('explorar:sel', id); seen.add(id); storage.set('explorar:vistos', [...seen]);
    if (seen.size >= 3) complete('explorar-planeta', 'ruta', 60, 'Explora un planeta');
    $$('#car button', xv).forEach((b) => b.classList.toggle('on', b.dataset.id === id));
    const P = byId('planetas', id); const dist = id === 'tierra' || id === 'sol' ? null : distanciaTierra(id);
    $('#ficha', xv).innerHTML = `<div class="card">
      <span class="chip green">${id === 'marte' || id === 'luna' ? 'En exploración' : esc(P.tipo)}</span>
      <h2 style="font-size:2.2rem;margin:10px 0 4px">${esc(P.nombre)}</h2><p class="muted">${esc(P.composicion)}</p>
      <div class="facts">
        <div><small>Radio</small><b>${fmt(P.radioKm)} km</b></div><div><small>Gravedad</small><b>${fmt(P.gravedad, 2)} m/s²</b></div>
        ${P.distanciaUA ? `<div><small>Distancia media al Sol</small><b>${fmt(P.distanciaUA, 3)} UA</b></div><div><small>Año</small><b>${P.periodoOrbitalDias > 800 ? fmt(P.periodoOrbitalDias / 365.25, 1) + ' años' : fmt(P.periodoOrbitalDias, 0) + ' días'}</b></div>` : ''}
        <div><small>Rotación</small><b>${fmt(Math.abs(P.rotacionHoras), 1)} h${P.rotacionHoras < 0 ? ' (retrógrada)' : ''}</b></div><div><small>Lunas</small><b>${esc(P.lunas)}</b></div>
        <div style="grid-column:1/-1"><small>Temperatura</small><b>${esc(P.tempC)}</b></div>
        <div style="grid-column:1/-1"><small>Atmósfera</small><b>${esc(P.atmosfera)}</b></div>
        ${dist ? `<div style="grid-column:1/-1"><small>Distancia a la Tierra hoy (aprox.)</small><b>${fmt(dist, 2)} UA · la luz tarda ${fmt(tiempoLuzMin(dist), 1)} min</b></div>` : ''}
      </div>
      <div class="qa">
        <div><i style="background:rgba(139,92,246,.25);color:var(--purple-light)">${icons.book}</i><div><b>Dato</b><p class="small muted" style="margin:0">${esc(P.dato)}</p></div></div>
        <div><i style="background:rgba(73,221,242,.2);color:var(--cyan)">?</i><div><b>Pregunta</b><p class="small muted" style="margin:0">${esc(P.pregunta)}</p></div></div>
      </div>
      <p class="src" style="margin-top:10px">Fuente: <a href="${esc(P.fuente)}" target="_blank" rel="noopener">NASA</a> · verificado ${esc(P.verificado || '')}</p></div>`;
    const ls = c.lunas.filter((l) => l.planeta === id);
    $('#lunas', xv).innerHTML = ls.length ? `<h2>Lunas destacadas de ${esc(P.nombre)}</h2><div class="cards">${ls.map((l) => `<div class="card"><h3>${esc(l.nombre)}</h3><p class="small muted">Radio ≈ ${fmt(l.radioKm)} km</p><p class="small">${esc(l.dato)}</p><p class="small muted" style="margin:0"><b>Por qué importa:</b> ${esc(l.importancia)}</p></div>`).join('')}</div>` : '';
    const mids = [...(P.misiones || []), ...ls.flatMap((l) => l.misiones || [])]; const ms = [...new Set(mids)].map((m) => byId('misiones', m)).filter(Boolean);
    const groups = [['Exploradores de la superficie', ['rover', 'aterrizador', 'robots', 'retorno-muestras', 'tripulada']], ['Observadores desde la órbita', ['orbitador', 'observacion-tierra', 'meteorologico', 'observatorio', 'sobrevuelo', 'defensa-planetaria']], ['Telescopios y otros', ['telescopio', 'navegacion', 'cubesat', 'comunicaciones', 'estacion']]];
    $('#mrel', xv).innerHTML = ms.length ? `<div class="section-head"><h2>Misiones que lo estudian</h2><a class="btn sm" href="#/misiones">Atlas completo</a></div><div class="grid3">${groups.map(([t, tipos]) => { const g = ms.filter((m) => tipos.includes(m.tipo)); return g.length ? `<div class="card"><h3>${t}</h3>${g.map((m) => `<a href="#/misiones?m=${m.id}" class="row gap" style="padding:8px 0;border-bottom:1px solid var(--border);color:var(--text)"><span class="grow"><b>${esc(m.nombre)}</b><br><small class="muted">${esc(TIPOS_MISION[m.tipo] || m.tipo)} · ${m.anio}</small></span><span class="chip">${esc(ESTADOS[m.estado] || m.estado)}</span></a>`).join('')}</div>` : ''; }).join('')}</div>` : '';
    focus(id);
  };
  // ---- 3D ----
  let focus = () => {};
  if (webglOK()) {
    const host = $('#ss', xv); viewer = createViewer(host, { far: 8000, fov: 50 });
    const { scene, camera, controls } = viewer; controls.minDistance = 1.5; controls.maxDistance = 1800; controls.enablePan = true;
    scene.add(starfield(4000, 2500)); scene.add(nebulaSphere(3000));
    scene.add(new THREE.AmbientLight('#8070b0', 0.28)); const sunL = new THREE.PointLight('#fff2d8', 3.2, 0, 0); scene.add(sunL);
    let realD = false, realS = false; const AUS = 40;
    const distF = (r) => (realD ? r * AUS : 4 + 7.2 * r ** 0.55);
    const sizeF = (km) => (realS ? Math.max(km * (realD ? AUS / 149.6e6 : 0.00004), 0.0015) : (km > 600000 ? 2.6 : 0.28 * (km / 2440) ** 0.45));
    const bodies = {};
    const sun = makePlanet('sol', 1, 64); sun.add(glowSprite('#FFB454', 9, 0.9)); scene.add(sun); bodies.sol = { mesh: sun, id: 'sol' };
    const orbitLines = new THREE.Group(); scene.add(orbitLines);
    IDS.forEach((id) => { const m = makePlanet(id, 1); m.rotation.z = id === 'urano' ? 1.7 : 0.2; const dot = glowSprite(byId('planetas', id).color, 1, 0.9); m.add(dot); scene.add(m); bodies[id] = { mesh: m, id, dot }; });
    const moon = makePlanet('luna', 1, 24); bodies.tierra.mesh.add(moon);
    const belt = (() => { const R = rng(4), n = 1800, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = R() * Math.PI * 2, r = 2.2 + R() * 1.1; pos.set([Math.cos(a) * r, (R() - 0.5) * 0.15, Math.sin(a) * r], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); return new THREE.Points(g, new THREE.PointsMaterial({ color: '#8c7aa8', size: 0.05, sizeAttenuation: true })); })();
    scene.add(belt);
    const buildOrbits = () => {
      orbitLines.clear();
      IDS.forEach((id) => { const o = ORBITAS[id]; const pts = []; for (let i = 0; i <= 256; i++) { const v = (i / 256) * Math.PI * 2; const r = (o.a * (1 - o.e * o.e)) / (1 + o.e * Math.cos(v)); const L = v + (o.w * Math.PI) / 180; const d = distF(r); pts.push(new THREE.Vector3(Math.cos(L) * d, 0, -Math.sin(L) * d)); }
        orbitLines.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: id === sel ? '#B7FF3C' : '#7d6bb3', transparent: true, opacity: id === sel ? 0.8 : 0.35 }))); });
      const s = sizeF(695700); sun.scale.setScalar(s);
      IDS.forEach((id) => { const r = sizeF(byId('planetas', id).radioKm); bodies[id].mesh.scale.setScalar(r); bodies[id].dot.visible = realS; bodies[id].dot.scale.setScalar(realS ? 0.4 / r : 1); });
      moon.scale.setScalar(0.27); moon.position.set(realS ? 60 : 2.2, 0, 0);
      const bs = realD ? AUS * 2.7 / 2.75 : (distF(2.7)) / 2.75; belt.scale.set(bs, 1, bs); belt.visible = true;
      $('#warn', xv).textContent = realD && realS ? 'Escala real de tamaños y distancias: los planetas serían invisibles; se marcan con puntos brillantes.' : realD ? 'Distancias a escala real; tamaños ampliados para poder verlos.' : realS ? 'Tamaños a escala entre sí; distancias comprimidas.' : 'Ni tamaños ni distancias están a escala: es un mapa para orientarse.';
      $('#tog-d', xv).textContent = 'Distancias: ' + (realD ? 'reales' : 'comprimidas'); $('#tog-s', xv).textContent = 'Tamaños: ' + (realS ? 'reales' : 'ampliados');
    };
    buildOrbits();
    $('#tog-d', xv).addEventListener('click', () => { realD = !realD; buildOrbits(); focus(sel, true); });
    $('#tog-s', xv).addEventListener('click', () => { realS = !realS; buildOrbits(); focus(sel, true); });
    $('#tog-g', xv).addEventListener('click', () => { overview = true; camOff = ovOff(); flying = 1; });
    const SPEEDS = [0, 0.2, 2, 10, 40, 150]; const spd = $('#spd', xv);
    const spdLbl = () => ($('#spdo', xv).textContent = ['pausa', '0.2 días/s', '2 días/s', '10 días/s', '40 días/s', '150 días/s'][+spd.value]); spd.addEventListener('input', spdLbl); spdLbl();
    let simDate = new Date(); const lbls = $('#lbls', xv);
    lbls.innerHTML = ['sol', ...IDS].map((id) => `<span class="label3d" data-id="${id}">${esc(byId('planetas', id).nombre)}</span>`).join('');
    lbls.addEventListener('click', (e) => { const l = e.target.closest('[data-id]'); if (l) showFicha(l.dataset.id); });
    let target = new THREE.Vector3(), flying = 0, camOff = new THREE.Vector3(0, 6, 14), overview = !p.mundo, firstFocus = true; const ORIGIN = new THREE.Vector3();
    const ovOff = () => new THREE.Vector3(0, 0.62, 1).normalize().multiplyScalar(realD ? 1350 : 64);
    focus = (id, instant) => {
      const b = bodies[id]; if (!b) return;
      if (firstFocus && overview) { firstFocus = false; camOff = ovOff(); camera.position.copy(camOff); controls.target.set(0, 0, 0); flying = 0; $$('.label3d', lbls).forEach((l) => l.classList.toggle('on', l.dataset.id === id)); buildOrbits(); return; }
      firstFocus = false; if (!instant || !overview) overview = false;
      if (overview) { camOff = ovOff(); flying = 1; buildOrbits(); return; } const r = id === 'sol' ? sizeF(695700) : sizeF(byId('planetas', id).radioKm);
      const d = Math.max(r * (realS ? 60 : 6), realS ? 1.2 : 3) + (id === 'sol' ? 8 : 0);
      camOff = new THREE.Vector3(0.35, 0.35, 1).normalize().multiplyScalar(id === 'sol' && !realD ? 40 : d); flying = instant ? 0.01 : 1;
      $$('.label3d', lbls).forEach((l) => l.classList.toggle('on', l.dataset.id === id)); buildOrbits();
    };
    const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2(); let down = null;
    host.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]));
    host.addEventListener('pointerup', (e) => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return; const r = host.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); const hit = ray.intersectObjects(Object.values(bodies).map((b) => b.mesh), true)[0]; if (hit) { let o = hit.object; while (o && !Object.values(bodies).some((b) => b.mesh === o)) o = o.parent; const b = Object.values(bodies).find((x) => x.mesh === o); if (b) showFicha(b.id); } });
    camera.position.set(0, 40, 60); controls.target.set(0, 0, 0);
    viewer.onFrame((dt, t) => {
      simDate = new Date(simDate.getTime() + SPEEDS[+spd.value] * dt * 86400000);
      $('#fecha', xv).textContent = simDate.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) + ' · posiciones aproximadas';
      IDS.forEach((id) => { const h = helio(id, simDate); const d = distF(h.r); const a = (h.lon * Math.PI) / 180; bodies[id].mesh.position.set(Math.cos(a) * d, 0, -Math.sin(a) * d); bodies[id].mesh.rotation.y += dt * (id === 'jupiter' || id === 'saturno' ? 0.6 : 0.25); });
      const ma = t * 0.6; moon.position.set(Math.cos(ma) * (realS ? 60 : 2.2), 0, Math.sin(ma) * (realS ? 60 : 2.2));
      sun.rotation.y += dt * 0.03; belt.rotation.y += dt * 0.004;
      const tp = overview ? ORIGIN : bodies[sel].mesh.position;
      if (flying > 0) { flying = Math.max(0, flying - dt * 0.8); const k = 1 - flying; controls.target.lerp(tp, 0.12 + k * 0.3); camera.position.lerp(tp.clone().add(camOff), 0.08 + k * 0.2); }
      else { const delta = tp.clone().sub(target); camera.position.add(delta); controls.target.add(delta); }
      target.copy(tp);
      scene.children.forEach((o) => o.userData.tick?.(dt, t));
      for (const l of lbls.children) { const s = toScreen(bodies[l.dataset.id].mesh, camera, host); l.style.display = s.behind ? 'none' : ''; l.style.left = s.x + 'px'; l.style.top = s.y + 'px'; }
    });
  } else {
    $('#ss', xv).innerHTML = '<div class="empty" style="position:absolute;inset:20px">Tu navegador no tiene WebGL activo; usa las fichas y el carrusel.</div>';
  }
  $('#car', xv).addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) showFicha(b.dataset.id); });
  document.addEventListener('keydown', onKey); extra.push(() => document.removeEventListener('keydown', onKey));
  function onKey(e) { if (!['ArrowLeft', 'ArrowRight'].includes(e.key) || e.target.closest('input,textarea,select')) return; const all = ['sol', ...IDS]; const i = all.indexOf(sel); showFicha(all[(i + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length]); }
  showFicha(sel);
}

function miniPlanet(cv, id) {
  const c = cv.getContext('2d'); const img = planetTexture(id).image; const R = 58;
  c.save(); c.beginPath(); c.arc(64, 64, R, 0, 7); c.clip(); c.drawImage(img, 0, 0, img.width / 2, img.height, 6, 6, R * 2, R * 2);
  const g = c.createRadialGradient(44, 44, 6, 64, 64, R); g.addColorStop(0, 'rgba(255,255,255,.15)'); g.addColorStop(0.7, 'rgba(0,0,0,.1)'); g.addColorStop(1, 'rgba(5,2,20,.85)'); c.fillStyle = id === 'sol' ? 'rgba(255,200,80,.1)' : g; c.fillRect(0, 0, 128, 128); c.restore();
  if (id === 'saturno') { c.strokeStyle = 'rgba(230,210,160,.8)'; c.lineWidth = 5; c.beginPath(); c.ellipse(64, 64, 62, 16, -0.35, 0, 7); c.stroke(); }
}

// ---------------- Exoplanetas ----------------
function exoplanetas(xv) {
  const c = content();
  xv.innerHTML = `<div class="grid2"><div class="card"><h2>Más de 6,000 mundos confirmados</h2><p>En septiembre de 2025, NASA anunció que su conteo oficial de exoplanetas superó los <b>6,000</b>, y miles de candidatos esperan confirmación. Casi ninguno se ha fotografiado directamente: se descubren por cómo afectan a su estrella.</p>
    <div class="readout"><div><small>Tránsito</small><b>baja el brillo</b></div><div><small>Velocidad radial</small><b>la estrella "baila"</b></div><div><small>Imagen directa</small><b>menos de 100</b></div><div><small>Microlente</small><b>la gravedad amplifica</b></div></div>
    <p class="src" style="margin-top:10px">Fuente: <a href="https://science.nasa.gov/exoplanets/discoveries-dashboard" target="_blank" rel="noopener">NASA Exoplanet Archive / NASA Science</a></p>
    <div class="note" style="margin-top:10px">Sin promesas de vida: "zona habitable" significa que <i>podría</i> existir agua líquida, no que haya seres vivos.</div></div>
    <div class="card"><h3>Simula un tránsito</h3><div id="tw"></div></div></div>
    <h2 style="margin-top:26px">Mundos para conocer</h2>
    <div class="cards">${c.exoplanetas.map((x) => `<div class="card"><div class="row between gap"><h3 style="margin:0">${esc(x.nombre)}</h3><span class="chip purple">${esc(x.metodo)}</span></div><p class="small muted" style="margin:6px 0">${esc(x.estrella)} · ${fmt(x.distanciaAL, 1)} años luz · ${x.anio}</p><p class="small"><b>${esc(x.tipo)}.</b> ${esc(x.dato)}</p><p class="small muted" style="margin:0"><b>Cautela:</b> ${esc(x.cautela)}</p></div>`).join('')}</div>`;
  const off = transito($('#tw', xv)); if (off) extra.push(off);
}

// ---------------- Comparador ----------------
function comparar(xv, p) {
  const c = content(); const ws = c.planetas.filter((x) => x.id !== 'sol');
  let a = p.a || 'tierra', b = p.b || 'marte';
  const opts = (v) => ws.map((w) => `<option value="${w.id}" ${w.id === v ? 'selected' : ''}>${esc(w.nombre)}</option>`).join('');
  xv.innerHTML = `<div class="card"><div class="row gap wrap"><label class="field grow"><span>Mundo A</span><select id="ca" class="input">${opts(a)}</select></label><label class="field grow"><span>Mundo B</span><select id="cb" class="input">${opts(b)}</select></label></div><div id="cmp"></div></div>
    <div class="card" style="margin-top:16px"><h3>¿Cuánto pesarías?</h3><div id="pw"></div></div>`;
  const rows = [['Radio', 'radioKm', 'km'], ['Gravedad', 'gravedad', 'm/s²'], ['Distancia al Sol', 'distanciaUA', 'UA'], ['Duración del año', 'periodoOrbitalDias', 'días'], ['Rotación', 'rotacionHoras', 'h']];
  const upd = () => {
    a = $('#ca', xv).value; b = $('#cb', xv).value; const A = byId('planetas', a), B = byId('planetas', b);
    $('#cmp', xv).innerHTML = `<div class="panel">${rows.map(([t, k, u]) => { const va = Math.abs(A[k]), vb = Math.abs(B[k]); const mx = Math.max(va, vb) || 1; return `<div><div class="row between small"><b>${t}</b><span class="muted">${esc(A.nombre)} ${fmt(va, va < 10 ? 2 : 0)} ${u} · ${esc(B.nombre)} ${fmt(vb, vb < 10 ? 2 : 0)} ${u}</span></div>
      <div class="meter" style="margin:6px 0 2px"><i style="width:${(va / mx) * 100}%;background:${A.color}"></i></div><div class="meter"><i style="width:${(vb / mx) * 100}%;background:${B.color}"></i></div></div>`; }).join('')}
      <div class="grid2"><div class="note cyan"><b>${esc(A.nombre)}:</b> ${esc(A.atmosfera)}. ${esc(A.tempC)}.</div><div class="note"><b>${esc(B.nombre)}:</b> ${esc(B.atmosfera)}. ${esc(B.tempC)}.</div></div>
      <p class="small muted">Relación de radios: ${fmt(A.radioKm / B.radioKm, 2)}× · relación de volumen: ${fmt((A.radioKm / B.radioKm) ** 3, 1)}×</p></div>`;
  };
  xv.addEventListener('change', upd); upd(); peso($('#pw', xv));
}

// ---------------- Minijuegos ----------------
function juegos(xv) {
  const c = content();
  xv.innerHTML = `<div class="grid2"><div class="card" id="g1"></div><div class="card" id="g2"></div></div><div class="card" id="g3" style="margin-top:16px"></div>`;
  // 1. Ordenar
  const g1 = $('#g1', xv); let mode = 'distancia'; let order = []; let pick = null;
  const shuffle = () => { const R = rng(Date.now() % 9999); order = IDS.slice().sort(() => R() - 0.5); pick = null; render1(); };
  const correct = () => IDS.slice().sort((x, y) => mode === 'distancia' ? byId('planetas', x).distanciaUA - byId('planetas', y).distanciaUA : byId('planetas', x).radioKm - byId('planetas', y).radioKm);
  const render1 = (check) => {
    const ok = correct();
    g1.innerHTML = `<h3>Ordena los planetas</h3><div class="seg" style="margin-bottom:12px"><button data-m="distancia" class="${mode === 'distancia' ? 'on' : ''}">Por distancia al Sol</button><button data-m="tamano" class="${mode === 'tamano' ? 'on' : ''}">Por tamaño</button></div>
      <p class="small muted">Toca dos planetas para intercambiarlos. De ${mode === 'distancia' ? 'más cercano a más lejano' : 'más pequeño a más grande'}.</p>
      <div class="chips">${order.map((id, i) => `<button class="btn sm ${pick === i ? 'primary' : ''}" data-i="${i}" style="${check ? `border-color:${ok[i] === id ? 'var(--neon-green)' : '#ff6f8a'}` : ''}">${i + 1}. ${esc(byId('planetas', id).nombre)}</button>`).join('')}</div>
      <div class="row gap" style="margin-top:12px"><button class="btn primary sm" data-a="check">Comprobar</button><button class="btn sm" data-a="new">Revolver</button></div>${check ? `<p class="small" style="margin-top:10px">${order.every((id, i) => ok[i] === id) ? '<b style="color:var(--neon-green)">¡Perfecto!</b>' : `${order.filter((id, i) => ok[i] === id).length} de 8 en su lugar.`}</p>` : ''}`;
  };
  g1.addEventListener('click', (e) => {
    const m = e.target.closest('[data-m]'); if (m) { mode = m.dataset.m; return shuffle(); }
    const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'new') return shuffle();
    if (a === 'check') { render1(true); if (order.every((id, i) => correct()[i] === id)) complete('juego:orden-' + mode, 'juego', 25, 'Ordenaste los planetas'); return; }
    const b = e.target.closest('[data-i]'); if (!b) return; const i = +b.dataset.i;
    if (pick == null) pick = i; else { [order[pick], order[i]] = [order[i], order[pick]]; pick = null; } render1();
  });
  shuffle();
  // 2. Adivina la luna
  const g2 = $('#g2', xv); let score = 0, rounds = 0, moonQ, shown = 1, opts = [];
  const nextMoon = () => { const R = Math.random; moonQ = c.lunas[Math.floor(R() * c.lunas.length)]; shown = 1; opts = [moonQ, ...c.lunas.filter((l) => l !== moonQ).sort(() => R() - 0.5).slice(0, 3)].sort(() => R() - 0.5); render2(); };
  const render2 = (res) => { g2.innerHTML = `<h3>¿Qué luna es?</h3><p class="small muted">Puntaje: ${score}/${rounds}</p><ol>${moonQ.pistas.slice(0, shown).map((p) => `<li>${esc(p)}</li>`).join('')}</ol>${shown < moonQ.pistas.length && !res ? '<button class="btn sm" data-a="hint">Otra pista</button>' : ''}<div class="chips" style="margin-top:10px">${opts.map((o) => `<button class="btn sm" data-id="${o.id}" ${res ? 'disabled' : ''} style="${res && o === moonQ ? 'border-color:var(--neon-green);color:var(--neon-green)' : ''}">${esc(o.nombre)}</button>`).join('')}</div>${res ? `<p class="small" style="margin-top:10px">${res === 'ok' ? '<b style="color:var(--neon-green)">¡Correcto!</b>' : `Era <b>${esc(moonQ.nombre)}</b>.`} ${esc(moonQ.dato)}</p><button class="btn primary sm" data-a="next">Siguiente</button>` : ''}`; };
  g2.addEventListener('click', (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'hint') { shown++; return render2(); } if (a === 'next') return nextMoon(); const b = e.target.closest('[data-id]'); if (!b) return; rounds++; const ok = b.dataset.id === moonQ.id; if (ok) score++; if (score >= 3) complete('juego:lunas', 'juego', 25, 'Reconociste 3 lunas'); render2(ok ? 'ok' : 'no'); });
  nextMoon();
  // 3. Elige la misión
  const PQ = [['¿Hay un océano habitable bajo el hielo de Europa?', 'europa-clipper'], ['¿Hubo vida en el antiguo lago del cráter Jezero?', 'perseverance'], ['¿Se puede desviar un asteroide con un impacto?', 'dart'], ['¿Cómo se formaron las primeras galaxias?', 'jwst'], ['¿Por qué Mercurio tiene un núcleo tan grande?', 'bepicolombo'], ['¿Las lunas de Marte son asteroides capturados?', 'mmx'], ['¿Cuántos centímetros se hunde el suelo de una ciudad?', 'nisar'], ['¿Hay hielo de agua en el polo sur lunar?', 'change-7']];
  const g3 = $('#g3', xv); let k = 0;
  const render3 = (res) => { const [q, ans] = PQ[k % PQ.length]; const R = rng(k + 3); const options = [ans, ...c.misiones.map((m) => m.id).filter((m) => m !== ans).sort(() => R() - 0.5).slice(0, 3)].sort(() => R() - 0.5);
    g3.innerHTML = `<h3>Elige la misión para la pregunta científica</h3><p style="font-size:1.15rem">${esc(q)}</p><div class="chips">${options.map((id) => `<button class="btn sm" data-id="${id}" ${res ? 'disabled' : ''} style="${res && id === ans ? 'border-color:var(--neon-green);color:var(--neon-green)' : ''}">${esc(byId('misiones', id).nombre)}</button>`).join('')}</div>
      ${res ? `<p class="small" style="margin-top:10px">${res === 'ok' ? '<b style="color:var(--neon-green)">Exacto.</b>' : 'No es la mejor opción.'} ${esc(byId('misiones', ans).objetivo)}</p><div class="row gap"><a class="btn sm" href="#/misiones?m=${ans}">Ver ficha</a><button class="btn primary sm" data-a="n">Otra pregunta</button></div>` : ''}`; };
  g3.addEventListener('click', (e) => { if (e.target.closest('[data-a]')) { k++; return render3(); } const b = e.target.closest('[data-id]'); if (!b) return; const ok = b.dataset.id === PQ[k % PQ.length][1]; if (ok) complete('juego:mision-' + (k % PQ.length), 'juego', 15, 'Elegiste bien la misión'); render3(ok ? 'ok' : 'no'); });
  render3();
}

// ---------------- ¿Cómo lo sabemos? ----------------
function como(xv) {
  const c = content(); const ms = c.misiones.filter((m) => m.como?.instrumento && m.como.instrumento !== '—');
  xv.innerHTML = `<p class="lead">Cada dato tiene un camino: <b>instrumento → medición → interpretación → límites</b>. Aquí está ese camino para ${ms.length} misiones.</p>
    <div class="scroll card"><table class="t stack"><thead><tr><th>Misión</th><th>Instrumento</th><th>Qué dato produjo</th><th>Limitación</th></tr></thead><tbody>${ms.map((m) => `<tr><td><a href="#/misiones?m=${m.id}"><b>${esc(m.nombre)}</b></a></td><td>${esc(m.como.instrumento)}</td><td>${esc(m.como.dato)}</td><td class="muted">${esc(m.como.limitacion)}</td></tr>`).join('')}</tbody></table></div>`;
}
