// Inicio: héroe 3D (Tierra en tiempo real, satélite, Saturno), progreso, accesos, misión destacada y novedades.
import { $, esc, icons, fechaLarga, reducedMotion, rng } from '../core/util.js';
import { content, sitio } from '../core/content.js';
import { state } from '../core/store.js';
import { routeProgress } from './aprender.js';
import { THREE, createViewer, starfield, nebulaSphere, makePlanet, webglOK, planetTexture } from '../three/core.js';
import { createEarth, ll2v, orbitLine } from '../three/earth.js';
import { satellite } from '../three/models.js';
import { launch } from '../core/fx.js';
import { distanciaTierra, tiempoLuzMin, faseLunar } from '../labs/astro.js';

const words = (t, i0 = 0) => String(t).split(/\s+/).filter(Boolean).map((w, i) => `<span class="w" style="--i:${i0 + i}">${esc(w)}</span>`).join(' ');
const ASTRONAUT = `<svg viewBox="0 0 120 150" aria-hidden="true"><defs><radialGradient id="vz" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#B79BFF"/><stop offset=".45" stop-color="#3a2a7a"/><stop offset="1" stop-color="#0b0720"/></radialGradient><linearGradient id="st" x1="0" x2="1"><stop offset="0" stop-color="#d9d3f0"/><stop offset=".5" stop-color="#ffffff"/><stop offset="1" stop-color="#a89fc9"/></linearGradient></defs><path d="M60 118 C 40 140, 10 140, -20 150" fill="none" stroke="#49DDF2" stroke-width="1.5" stroke-dasharray="4 5" opacity=".7"/><rect x="30" y="62" width="60" height="34" rx="10" fill="#8d84b4"/><rect x="34" y="56" width="52" height="58" rx="20" fill="url(#st)"/><rect x="48" y="74" width="24" height="16" rx="4" fill="#2B214A"/><circle cx="54" cy="82" r="2.4" fill="#B7FF3C"/><circle cx="62" cy="82" r="2.4" fill="#FF61C7"/><circle cx="68" cy="82" r="1.6" fill="#49DDF2"/><path d="M36 66 C 18 70, 14 86, 20 98" stroke="url(#st)" stroke-width="13" stroke-linecap="round" fill="none"/><path d="M84 66 C 102 62, 108 48, 104 36" stroke="url(#st)" stroke-width="13" stroke-linecap="round" fill="none"/><path d="M46 110 L 40 136" stroke="url(#st)" stroke-width="14" stroke-linecap="round"/><path d="M74 110 L 84 134" stroke="url(#st)" stroke-width="14" stroke-linecap="round"/><circle cx="60" cy="36" r="28" fill="url(#st)"/><ellipse cx="60" cy="38" rx="20" ry="17" fill="url(#vz)"/><path d="M47 30 q6 -8 16 -6" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".75"/><rect x="86" y="30" width="4" height="14" rx="2" fill="#cfc8e8"/><circle cx="88" cy="28" r="3" fill="#B7FF3C" class="blink"/></svg>`;
const TYPER = ['diseñar un CubeSat en 3D', 'manejar un rover con el retardo de Marte', 'asomarte a un agujero negro', 'rastrear la ISS en vivo', 'comparar huracanes desde el espacio', 'calcular una transferencia de Hohmann', 'ver la Tierra de día y de noche ahora mismo'];

export async function mount(el) {
  const s = sitio(); const c = content(); const p = state().perfil;
  const prog = routeProgress();
  const hora = new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  el.innerHTML = `
  <section class="hero">
    <div class="stage" aria-hidden="true"></div>
    <div class="hero-live" title="La iluminación del globo se calcula con la posición real del Sol">Tierra en tiempo real · día y noche a las <b>${hora}</b></div>
    <div class="wrap"><div class="hero-copy">
      ${p.alias ? `<p class="muted">Hola, ${esc(p.alias)}.</p>` : ''}
      <h1>${words(s.heroTitulo1 || 'Del aula al')} <em class="glow-text">${esc(s.heroTitulo2 || 'espacio')}</em></h1>
      <div class="rule"></div>
      <p class="sub">${esc(s.heroSubtitulo || '')}</p>
      <p class="typer" aria-live="off">Hoy puedes <span class="tw"></span><i class="caret"></i></p>
      <div class="ctas">
        <a class="btn primary" data-launch href="${esc(prog.next.href)}">Comenzar misión ${icons.arrow}</a>
        <a class="btn outline" href="#/misiones">${icons.map} Ver el atlas espacial</a>
      </div>
    </div></div>
    <div class="astro-float" aria-hidden="true">${ASTRONAUT}</div>
    <div class="hero-scroll" aria-hidden="true"><span></span></div>
  </section>
  <section class="ticker" aria-label="Datos del espacio en vivo"><div class="ticker-track" id="tick"></div></section>
  <section class="wrap progress-strip">
    <div class="pstrip">
      <span class="icon">${icons.cap}</span><b>Mi progreso de aprendizaje</b>
      <div class="meter" role="progressbar" aria-valuenow="${prog.pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${prog.pct}%"></i></div>
      <span>${prog.pct} % completado</span><span class="vsep"></span>
      <a href="${esc(prog.next.href)}" class="row gap" style="color:var(--text)"><span style="width:22px;color:var(--neon-green)">${icons.bars}</span>Seguir: ${esc(prog.next.titulo)} <span style="width:20px">${icons.arrow}</span></a>
    </div>
    <div class="feature-cards">
      <a class="fcard" href="#/explorar"><canvas data-art="planetas"></canvas><span class="lbl"><i>${icons.planet}</i>Planetas y lunas<span class="go">${icons.arrow}</span></span></a>
      <a class="fcard" href="#/misiones"><canvas data-art="misiones"></canvas><span class="lbl"><i>${icons.globe}</i>Misiones globales<span class="go">${icons.arrow}</span></span></a>
      <a class="fcard" href="#/ingenieria"><canvas data-art="ingenieria"></canvas><span class="lbl"><i>${icons.gear}</i>Ingeniería espacial<span class="go">${icons.arrow}</span></span></a>
      <a class="fcard" href="#/tierra"><canvas data-art="tierra"></canvas><span class="lbl"><i>${icons.layers}</i>Tierra desde el espacio<span class="go">${icons.arrow}</span></span></a>
    </div>
  </section>
  <section class="wrap band">
    <div class="stats-row">
      <div class="stat"><b data-count="${(c.misiones || []).length}">0</b><span>misiones en el atlas</span></div>
      <div class="stat"><b data-count="${(c.agencias || []).length}">0</b><span>agencias y organizaciones</span></div>
      <div class="stat"><b data-count="${(c.lecciones || []).length + (c.relampago || []).length}">0</b><span>lecciones y misiones relámpago</span></div>
      <div class="stat"><b data-count="6000" data-suffix="+">0</b><span>exoplanetas confirmados</span></div>
      <div class="stat"><b data-count="${(c.fuentes || []).length}">0</b><span>fuentes verificadas</span></div>
    </div>
  </section>
  <section class="wrap band">
    <a class="card link play-banner" href="#/juegos">
      <div class="pb-art" aria-hidden="true"><span>🚀</span><span>🪐</span><span>☄️</span><span>🛰</span><span>🏆</span></div>
      <div class="pb-txt"><span class="chip green">Nuevo · Zona de juegos</span><h2>¿Cuánto sabes del espacio?</h2><p class="muted">Arcade de asteroides, contrarreloj, memorama, ¿mito o realidad? y exámenes de planetas, historia, satélites y México con certificado.</p></div>
      <span class="btn primary lg">Jugar ahora ${icons.arrow}</span>
    </a>
  </section>
  <section class="wrap band">
    <div class="grid2">
      <div class="card">
        <span class="chip green">Misión destacada · noviembre de 2026</span>
        <h2 style="margin-top:10px">Voyager 1: a un día luz de casa</h2>
        <p>El 18 de noviembre de 2026, la sonda lanzada en 1977 se convirtió en el primer objeto humano a <b>un día luz</b> de la Tierra: una orden enviada hoy tarda 24 horas en llegarle y su respuesta otras 24.</p>
        <div class="readout"><div><small>Desde que cruzó el día luz</small><b id="vgDays">—</b></div><div><small>Ida y vuelta de una señal</small><b>≈ 48 h</b></div><div><small>Lanzamiento</small><b>1977</b></div></div>
        <div class="row gap wrap" style="margin-top:14px"><a class="btn sm" href="#/misiones?m=voyager-1">Ver ficha</a><a class="btn sm" href="#/aprender?relampago=comunicar-lejos">Enviar un mensaje simulado</a></div>
        <p class="src" style="margin-top:10px">Fuente: <a href="https://science.nasa.gov/mission/voyager/" target="_blank" rel="noopener">NASA Science</a></p>
      </div>
      <a class="card link gift-card" href="#/regalo" style="background:linear-gradient(135deg,rgba(139,92,246,.35),rgba(183,255,60,.12));">
        <span class="chip pink">${icons.heart.replace('<svg', '<svg width="14"')} Dedicatoria</span>
        <h2 style="margin-top:10px">Un regalo para ${esc(s.dedicatoriaPara || 'Jorge')}</h2>
        <p class="muted">${esc(s.dedicatoriaTexto || '')}</p>
        <p class="from" style="color:var(--purple-light);font-weight:700">— ${esc(s.dedicatoriaDe || 'Alfonso Chavarín')}</p>
      </a>
    </div>
  </section>
  <section class="wrap">
    <div class="section-head"><div><h2>Lo más reciente del espacio</h2><p class="muted">Verificado en fuentes oficiales. Cada nota enlaza su fuente.</p></div><a class="btn sm" href="#/fuentes">Fuentes y referencias</a></div>
    <div class="news">${(c.novedades || []).slice().sort((a, b) => b.fecha.localeCompare(a.fecha)).map((n) => `<article class="card"><time datetime="${esc(n.fecha)}">${esc(fechaLarga(n.fecha))}</time><h3 style="margin-top:6px">${esc(n.titulo)}</h3><p class="muted small">${esc(n.resumen)}</p><a class="small" href="${esc(n.fuente)}" target="_blank" rel="noopener">Fuente oficial ↗</a></article>`).join('')}</div>
  </section>
  <section class="wrap band">
    <div class="section-head"><h2>Laboratorios para hoy</h2></div>
    <div class="cards">
      ${[['#/telescopio', 'Telescopio: más allá', 'Viaja del Sistema Solar a las galaxias y acércate a un agujero negro simulado en tiempo real.', 'scope'],
        ['#/ingenieria?lab=rueda', 'Control de actitud', 'Ajusta un PID sobre una rueda de reacción, mide sobrepaso y saturación.', 'gear'],
        ['#/ingenieria?lab=kalman', 'Filtro de Kalman', 'Fusiona un giroscopio con deriva y un rastreador de estrellas ruidoso.', 'sat'],
        ['#/misiones?capa=iss', 'Rastreador de la ISS', 'Posición con SGP4 y próximos pases sobre ciudades de México.', 'globe'],
        ['#/tierra', 'Imágenes reales de México', 'Compara fechas de Otis, Tabasco o Cutzamala con imágenes de NASA.', 'layers'],
        ['#/rovers', 'Misión rover con retardo', 'Planifica comandos como en Marte y llega al objetivo científico.', 'rover']].map(([h, t, d, ic]) => `<a class="card link" href="${h}"><span style="display:block;width:30px;color:var(--neon-green)">${icons[ic]}</span><h3 style="margin-top:10px">${t}</h3><p class="muted small" style="margin:0">${d}</p></a>`).join('')}
    </div>
  </section>`;

  const t0 = Date.UTC(2026, 10, 18, 10, 16, 7);
  const vg = () => { const d = (Date.now() - t0) / 86400000; const n = $('#vgDays', el); if (n) n.textContent = d >= 0 ? `${Math.floor(d)} d ${Math.floor((d % 1) * 24)} h` : 'pronto'; };
  vg(); const vgI = setInterval(vg, 60000);
  // ---- Cinta de datos en vivo ----
  const opened = Date.now(); const LD = 299792.458 * 86400; const luna = faseLunar(); const marte = tiempoLuzMin(distanciaTierra('marte'));
  const items = [
    ['🛰', 'Voyager 1 está a ≈', '<b data-live="vg"></b> km de la Tierra'],
    ['🌍', 'Desde que abriste ÓRBITA la Tierra recorrió', '<b data-live="tierra"></b> km alrededor del Sol'],
    ['🔴', 'La luz de Marte tarda hoy', `<b>${marte.toFixed(1)} min</b> en llegar`],
    ['🌙', 'La Luna hoy:', `<b>${esc(luna.nombre)} · ${Math.round(luna.ilum * 100)} %</b>`],
    ['🚀', 'La ISS viaja a', '<b>≈ 27,600 km/h</b>: una vuelta cada ~92 min'],
    ['✨', 'Exoplanetas confirmados:', '<b>más de 6,000</b> (NASA)'],
    ['☀️', 'La luz del Sol tarda', '<b>8 min 20 s</b> en llegar a ti'],
    ['🕳', 'Sagitario A*, el agujero negro de nuestra galaxia, tiene', '<b>≈ 4 millones</b> de masas solares'],
  ].map(([ic, a, b]) => `<span class="ticker-item"><i>${ic}</i>${a} ${b}</span>`).join('');
  $('#tick', el).innerHTML = items + items;
  const live = () => {
    const now = Date.now(); const vgKm = LD + ((now - t0) / 1000) * 16.9; const tKm = ((now - opened) / 1000) * 29.78;
    el.querySelectorAll('[data-live="vg"]').forEach((n) => (n.textContent = Math.round(vgKm).toLocaleString('es-MX')));
    el.querySelectorAll('[data-live="tierra"]').forEach((n) => (n.textContent = Math.round(tKm).toLocaleString('es-MX')));
  };
  live(); const liveI = setInterval(live, 120);
  // ---- Máquina de escribir ----
  const tw = $('.tw', el); let ti = 0, ci = 0, del = false, twT = 0;
  const type = () => { const w = TYPER[ti % TYPER.length]; if (!tw) return; if (reducedMotion()) { tw.textContent = w; return; }
    ci += del ? -1 : 1; tw.textContent = w.slice(0, ci);
    let d = del ? 28 : 55 + Math.random() * 40; if (!del && ci >= w.length) { del = true; d = 1900; } else if (del && ci <= 0) { del = false; ti++; d = 350; }
    twT = setTimeout(type, d); };
  twT = setTimeout(type, 1400);
  // ---- Despegue del cohete ----
  el.querySelector('[data-launch]')?.addEventListener('click', (e) => { e.preventDefault(); launch(e.currentTarget, e.currentTarget.getAttribute('href')); });
  drawCards(el);

  let viewer = null;
  if (webglOK()) {
    const host = $('.stage', el);
    viewer = createViewer(host, { controls: false, fov: 38 });
    const { scene, camera, renderer } = viewer;
    scene.add(starfield(3500, 800)); scene.add(nebulaSphere(900));
    const mobile = () => host.clientWidth < 700;
    const E = createEarth(renderer, { radius: 1, mode: 'real' });
    const tilt = new THREE.Group(); tilt.add(E.group); scene.add(tilt);
    const v = ll2v(21, -96, 1); const av = Math.atan2(v.z, v.x);
    E.group.rotation.y = av - Math.atan2(1, 0.15); tilt.rotation.x = 0.33; tilt.rotation.z = -0.12;
    const place = () => {
      if (mobile()) { tilt.position.set(0.15, -1.25, 0); camera.position.set(0, 0.1, 4.4); }
      else { tilt.position.set(0.95, -0.55, 0); camera.position.set(0, 0, 3.4); }
      camera.lookAt(0, 0, 0);
    };
    place(); const ro = new ResizeObserver(place); ro.observe(host);
    scene.add(new THREE.AmbientLight('#b9a7ff', 0.35));
    const key = new THREE.DirectionalLight('#fff6e8', 2.2); key.position.set(-3, 2, 3); scene.add(key);
    const orbitG = new THREE.Group(); tilt.add(orbitG);
    const L1 = orbitLine(1.42, 0, 0, '#49DDF2', 0.55); L1.rotation.set(0.42, 0, 0.5); orbitG.add(L1);
    const L2 = orbitLine(1.7, 0, 0, '#B79BFF', 0.35); L2.rotation.set(-0.3, 0, -0.25); orbitG.add(L2);
    const L3 = orbitLine(2.1, 0, 0, '#49DDF2', 0.22); L3.rotation.set(0.15, 0, 0.9); orbitG.add(L3);
    const dots = [L1, L2, L3].map((L, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), new THREE.MeshBasicMaterial({ color: i === 1 ? '#B79BFF' : '#49DDF2' })); L.add(m); return { m, r: [1.42, 1.7, 2.1][i], sp: [0.25, -0.16, 0.1][i] }; });
    const sat = satellite(0.16); L1.add(sat);
    const sat2 = satellite(0.07); L3.add(sat2);
    const saturn = makePlanet('saturno', 0.32); saturn.position.set(2.7, 1.55, -3.4); saturn.rotation.set(0.45, 0, 0.35); scene.add(saturn);
    const moon = makePlanet('luna', 0.12); moon.position.set(-2.4, 1.3, -2.5); scene.add(moon);
    let drag = null, spin = 0, px = 0, py = 0;
    host.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, s: spin }; });
    window.addEventListener('pointerup', () => (drag = null));
    host.addEventListener('pointermove', (e) => { const r = host.getBoundingClientRect(); px = ((e.clientX - r.left) / r.width - 0.5); py = ((e.clientY - r.top) / r.height - 0.5); if (drag) spin = drag.s + (e.clientX - drag.x) * 0.006; });
    const base = E.group.rotation.y; const rm = reducedMotion();
    viewer.onFrame((dt, t) => {
      if (!rm && !drag) spin += dt * 0.012;
      E.group.rotation.y = base + spin; E.update(dt, t);
      for (const d of dots) { const a = t * d.sp; d.m.position.set(Math.cos(a) * d.r, 0, Math.sin(a) * d.r); }
      const a = rm ? 1.1 : t * 0.16 + 1.1; sat.position.set(Math.cos(a) * 1.42, 0, Math.sin(a) * 1.42); sat.lookAt(0, 0, 0); sat.rotateY(Math.PI / 2);
      const b = -t * 0.07; sat2.position.set(Math.cos(b) * 2.1, 0, Math.sin(b) * 2.1); sat2.lookAt(0, 0, 0);
      saturn.rotation.y += dt * 0.05; moon.rotation.y += dt * 0.02;
      scene.children.forEach((o) => o.userData.tick?.(dt, t));
      camera.position.x += ((mobile() ? 0 : 0) + px * 0.25 - camera.position.x) * 0.03; camera.position.y += (-py * 0.18 - camera.position.y + (mobile() ? 0.1 : 0)) * 0.03; camera.lookAt(0, 0, 0);
    });
    viewer.ro = ro;
  }
  return () => { clearInterval(vgI); clearInterval(liveI); clearTimeout(twT); viewer?.ro?.disconnect(); viewer?.dispose(); };
}

// ---- Arte 2D para las tarjetas ----
function drawCards(el) {
  for (const cv of el.querySelectorAll('canvas[data-art]')) {
    const W = cv.clientWidth || 300, H = cv.clientHeight || 240, dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr; const c = cv.getContext('2d'); c.scale(dpr, dpr);
    ART[cv.dataset.art]?.(c, W, H);
  }
}
const stars = (c, W, H, n = 80, seed = 1) => { const r = rng(seed); for (let i = 0; i < n; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; c.fillRect(r() * W, r() * H, r() < 0.1 ? 2 : 1, r() < 0.1 ? 2 : 1); } };
function sphere(c, img, x, y, R, light = [-0.5, -0.4], offset = 0) {
  c.save(); c.beginPath(); c.arc(x, y, R, 0, 7); c.clip();
  if (img) { const w = R * 4; c.drawImage(img, x - R - offset * w, y - R, w, R * 2); c.drawImage(img, x - R - offset * w + w, y - R, w, R * 2); }
  const g = c.createRadialGradient(x + light[0] * R, y + light[1] * R, R * 0.1, x, y, R * 1.05); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(0.6, 'rgba(0,0,0,.1)'); g.addColorStop(1, 'rgba(8,3,25,.9)');
  c.fillStyle = g; c.fillRect(x - R, y - R, R * 2, R * 2); c.restore();
}
const ART = {
  planetas(c, W, H) {
    const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#1b1036'); g.addColorStop(1, '#3a1d5c'); c.fillStyle = g; c.fillRect(0, 0, W, H); stars(c, W, H, 90, 2);
    sphere(c, planetTexture('jupiter').image, W * 0.32, H * 0.42, Math.max(W, H) * 0.42, [-0.3, -0.5], 0.1);
    sphere(c, planetTexture('luna').image, W * 0.82, H * 0.62, H * 0.26, [-0.6, -0.4]);
    sphere(c, planetTexture('luna').image, W * 0.9, H * 0.16, H * 0.06, [-0.6, -0.4]);
  },
  misiones(c, W, H) {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a1458'); g.addColorStop(0.6, '#8a4fb8'); g.addColorStop(1, '#f2a3a8'); c.fillStyle = g; c.fillRect(0, 0, W, H); stars(c, W, H * 0.5, 50, 5);
    const x = W * 0.55; c.fillStyle = '#2d1f4a'; for (const tx of [0.25, 0.8]) { c.fillRect(W * tx, H * 0.45, 6, H * 0.55); }
    const pl = c.createRadialGradient(x, H * 0.72, 4, x, H * 0.8, H * 0.45); pl.addColorStop(0, 'rgba(255,250,220,1)'); pl.addColorStop(0.25, 'rgba(255,190,90,.9)'); pl.addColorStop(1, 'rgba(255,120,60,0)'); c.fillStyle = pl; c.beginPath(); c.ellipse(x, H * 0.78, W * 0.12, H * 0.3, 0, 0, 7); c.fill();
    const r = rng(8); for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(255,235,230,${0.5 + r() * 0.4})`; c.beginPath(); c.arc(x + (r() - 0.5) * W * 0.8, H * (0.85 + r() * 0.15), 10 + r() * 30, 0, 7); c.fill(); }
    c.fillStyle = '#eef0ff'; c.beginPath(); c.moveTo(x, H * 0.1); c.lineTo(x + 9, H * 0.22); c.lineTo(x + 9, H * 0.62); c.lineTo(x - 9, H * 0.62); c.lineTo(x - 9, H * 0.22); c.fill();
    c.fillStyle = '#c9c4e0'; c.fillRect(x - 15, H * 0.5, 6, H * 0.13); c.fillRect(x + 9, H * 0.5, 6, H * 0.13);
  },
  ingenieria(c, W, H) {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0a0620'); g.addColorStop(1, '#1b2a6a'); c.fillStyle = g; c.fillRect(0, 0, W, H); stars(c, W, H, 70, 9);
    const eg = c.createRadialGradient(W * 0.5, H * 1.9, H * 1.1, W * 0.5, H * 1.9, H * 1.25); eg.addColorStop(0, '#2b6fd6'); eg.addColorStop(0.9, '#5fb0ff'); eg.addColorStop(1, 'rgba(120,200,255,0)'); c.fillStyle = eg; c.beginPath(); c.arc(W * 0.5, H * 1.9, H * 1.25, 0, 7); c.fill();
    c.save(); c.translate(W * 0.55, H * 0.42); c.rotate(-0.15);
    c.fillStyle = '#c8ccd8'; c.fillRect(-W * 0.45, -3, W * 0.9, 6);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { c.fillStyle = '#1e2f8a'; c.strokeStyle = '#7fa3ff'; const x0 = s * (W * 0.12 + k * W * 0.1) - (s < 0 ? W * 0.09 : 0); c.fillRect(x0, -H * 0.22, W * 0.09, H * 0.44); c.strokeRect(x0, -H * 0.22, W * 0.09, H * 0.44); }
    c.fillStyle = '#d8dbe6'; c.fillRect(-W * 0.08, -H * 0.08, W * 0.16, H * 0.16); c.fillStyle = '#B7FF3C'; c.beginPath(); c.arc(0, 0, 4, 0, 7); c.fill(); c.restore();
  },
  tierra(c, W, H) {
    const img = new Image(); img.src = 'assets/textures/earth_day_4k.jpg';
    c.fillStyle = '#0b2a52'; c.fillRect(0, 0, W, H);
    img.onload = () => { const px = 4096 / 360, x0 = (180 - 98) * px, y0 = (90 - 27) * px, w = 26 * px, h = w * H / W; c.filter = 'saturate(1.25) contrast(1.05)'; c.drawImage(img, x0, y0, w, h, 0, 0, W, H); c.filter = 'none';
      const r = rng(4); for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.35})`; c.beginPath(); c.ellipse(r() * W, r() * H, 20 + r() * 40, 6 + r() * 12, r(), 0, 7); c.fill(); } };
  },
};
