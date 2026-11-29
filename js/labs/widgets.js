// Widgets interactivos reutilizables (misiones relámpago y laboratorios).
import { $, esc, fmt, plotLines, rng, loop, clamp, md } from '../core/util.js';
import { content } from '../core/content.js';
import { distanciaTierra, tiempoLuzMin } from './astro.js';

const H = (el, html) => { el.innerHTML = html; return el; };
function fitCanvas(cv) { const d = Math.min(2, window.devicePixelRatio || 1); const W = cv.clientWidth, Hh = cv.clientHeight; cv.width = W * d; cv.height = Hh * d; const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); return { c, W, H: Hh }; }

// ---------- Espectro electromagnético ----------
const BANDAS = [
  { min: -14, max: -11, n: 'Rayos gamma', d: 'Explosiones de estrellas y núcleos galácticos activos. La atmósfera los bloquea: solo se ven desde el espacio.', s: 'Fermi (NASA), INTEGRAL (ESA)', col: '#c084fc' },
  { min: -11, max: -8, n: 'Rayos X', d: 'Gas a millones de grados alrededor de agujeros negros y en cúmulos de galaxias.', s: 'Chandra (NASA), XMM-Newton (ESA)', col: '#a78bfa' },
  { min: -8, max: -6.4, n: 'Ultravioleta', d: 'Estrellas jóvenes y calientes; en la Tierra, la capa de ozono lo filtra.', s: 'Hubble, Aditya-L1 (SUIT)', col: '#818cf8' },
  { min: -6.4, max: -6.15, n: 'Visible', d: 'Lo que ven tus ojos. Color verdadero en imágenes satelitales.', s: 'Cámaras de Landsat, Sentinel-2, PlanetScope', col: 'vis' },
  { min: -6.15, max: -5.5, n: 'Infrarrojo cercano y de onda corta', d: 'La vegetación sana refleja mucho infrarrojo cercano; el SWIR distingue áreas quemadas, humedad y minerales.', s: 'MODIS, OLI (Landsat), MSI (Sentinel-2), Webb (NIRCam)', col: '#fb7185' },
  { min: -5.5, max: -3, n: 'Infrarrojo térmico y medio', d: 'Calor: incendios, temperatura de la superficie y del mar; polvo cósmico en astronomía.', s: 'TIRS (Landsat), VIIRS, Webb (MIRI)', col: '#f97316' },
  { min: -3, max: -1, n: 'Microondas', d: 'Atraviesan nubes: radar (SAR), humedad del suelo, lluvia y el fondo cósmico de microondas.', s: 'Sentinel-1 (banda C ~5.6 cm), NISAR (bandas L y S), SAOCOM', col: '#facc15' },
  { min: -1, max: 1, n: 'Radio', d: 'Gas frío, púlsares y chorros de agujeros negros; comunicaciones con naves.', s: 'Event Horizon Telescope (red de radiotelescopios), Red de Espacio Profundo', col: '#4ade80' },
];
function wl2rgb(nm) { let r = 0, g = 0, b = 0; if (nm < 440) { r = -(nm - 440) / 60; b = 1; } else if (nm < 490) { g = (nm - 440) / 50; b = 1; } else if (nm < 510) { g = 1; b = -(nm - 510) / 20; } else if (nm < 580) { r = (nm - 510) / 70; g = 1; } else if (nm < 645) { r = 1; g = -(nm - 645) / 65; } else { r = 1; } return `rgb(${r * 255 | 0},${g * 255 | 0},${b * 255 | 0})`; }
function fmtWl(m) { if (m < 1e-9) return fmt(m * 1e12, 2) + ' pm'; if (m < 1e-6) return fmt(m * 1e9, 0) + ' nm'; if (m < 1e-3) return fmt(m * 1e6, 2) + ' µm'; if (m < 1) return fmt(m * 100, 2) + ' cm'; return fmt(m, 2) + ' m'; }
export function espectro(el) {
  H(el, `<div class="panel"><div style="height:46px;border-radius:12px;background:linear-gradient(90deg,#c084fc,#818cf8 30%,#8b5cf6 37%,#3b82f6 39%,#22c55e 40%,#facc15 41%,#ef4444 42%,#f97316 55%,#facc15 75%,#4ade80)"></div>
    <div class="ctrl"><label>Longitud de onda <output id="wlo"></output></label><input id="wl" type="range" min="-13" max="0.5" step="0.01" value="-6.3" aria-label="Longitud de onda (escala logarítmica)"></div>
    <div class="card flat" id="wlc"></div></div>`);
  const upd = () => {
    const v = +$('#wl', el).value; const m = 10 ** v; const b = BANDAS.find((x) => v >= x.min && v < x.max) || BANDAS.at(-1);
    $('#wlo', el).textContent = fmtWl(m);
    const col = b.col === 'vis' ? wl2rgb(m * 1e9) : b.col;
    $('#wlc', el).innerHTML = `<div class="row gap"><span style="width:26px;height:26px;border-radius:50%;background:${col};box-shadow:0 0 20px ${col}"></span><h3 style="margin:0">${b.n}</h3></div><p style="margin-top:10px">${b.d}</p><p class="small muted" style="margin:0"><b>Instrumentos y misiones:</b> ${b.s}</p>`;
  };
  $('#wl', el).addEventListener('input', upd); upd();
}

// ---------- Retardo de comunicaciones ----------
export function retardo(el) {
  const marsUA = distanciaTierra('marte'); const jupUA = distanciaTierra('jupiter');
  const dest = [
    { n: 'Estación Espacial (órbita baja)', km: 420, nota: 'Directo sobre la estación; en la práctica las señales pasan por satélites retransmisores.' },
    { n: 'Satélite geoestacionario', km: 35786 },
    { n: 'Luna', km: 384400 },
    { n: 'Marte (hoy, aprox.)', km: marsUA * 149597870.7, nota: 'Distancia calculada para hoy con órbitas aproximadas.' },
    { n: 'Júpiter (hoy, aprox.)', km: jupUA * 149597870.7 },
    { n: 'Voyager 1', km: 25.9e9, nota: 'Desde el 18 de noviembre de 2026 está a un día luz.' },
  ];
  H(el, `<div class="panel"><div class="chips" id="dd">${dest.map((d, i) => `<button class="btn sm" data-i="${i}">${d.n}</button>`).join('')}</div>
    <div class="viz" style="height:120px"><canvas id="rc"></canvas></div><div class="readout" id="rr"></div><p class="small muted" id="rn"></p></div>`);
  const cv = $('#rc', el); let L = null; let sel = 2, start = performance.now();
  const draw = () => {
    const { c, W, H: h } = fitCanvas(cv); const d = dest[sel]; const sec = d.km / 299792.458; const acc = sec > 20 ? sec / 8 : 1; const el2 = ((performance.now() - start) / 1000) * acc; const p = Math.min(1, el2 / sec);
    c.clearRect(0, 0, W, h); c.fillStyle = '#49A6F2'; c.beginPath(); c.arc(30, h / 2, 14, 0, 7); c.fill(); c.fillStyle = '#B7FF3C'; c.beginPath(); c.arc(W - 30, h / 2, 9, 0, 7); c.fill();
    c.strokeStyle = 'rgba(204,184,255,.25)'; c.setLineDash([4, 6]); c.beginPath(); c.moveTo(46, h / 2); c.lineTo(W - 42, h / 2); c.stroke(); c.setLineDash([]);
    const x = 46 + (W - 88) * p; const g = c.createLinearGradient(x - 60, 0, x, 0); g.addColorStop(0, 'rgba(73,221,242,0)'); g.addColorStop(1, '#49DDF2'); c.strokeStyle = g; c.lineWidth = 4; c.beginPath(); c.moveTo(Math.max(46, x - 60), h / 2); c.lineTo(x, h / 2); c.stroke();
    c.fillStyle = '#C4BADB'; c.font = '12px Inter'; c.fillText('Tierra', 14, h / 2 + 32); c.fillText(d.n.split(' (')[0], W - 90, h / 2 + 32);
    const left = Math.max(0, sec - el2);
    $('#rr', el).innerHTML = `<div><small>Distancia</small><b>${fmt(d.km, 0)} km</b></div><div><small>Tiempo de ida</small><b>${sec < 60 ? fmt(sec, 2) + ' s' : sec < 3600 ? fmt(sec / 60, 1) + ' min' : fmt(sec / 3600, 1) + ' h'}</b></div><div><small>Ida y vuelta</small><b>${sec < 30 ? fmt(sec * 2, 2) + ' s' : fmt(sec / 30, 1) + ' min'}</b></div><div class="${p >= 1 ? 'ok' : ''}"><small>${p >= 1 ? 'Mensaje recibido' : 'Faltan'}</small><b>${p >= 1 ? '✓' : left < 60 ? fmt(left, 1) + ' s' : left < 3600 ? fmt(left / 60, 1) + ' min' : fmt(left / 3600, 1) + ' h'}</b></div>`;
    $('#rn', el).textContent = (acc > 1 ? `Animación acelerada ×${fmt(acc, 0)}. ` : 'Tiempo real. ') + (d.nota || '');
  };
  $('#dd', el).addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; sel = +b.dataset.i; start = performance.now(); });
  L = loop(draw); return () => L.stop();
}

// ---------- Orientación con rastreador de estrellas ----------
export function orientacion(el) {
  H(el, `<div class="panel"><div class="viz" style="height:260px"><canvas id="oc"></canvas><div class="hud"><span class="sim-label">Vista del rastreador de estrellas</span></div></div>
    <div class="ctrl"><label>Girar el satélite (guiñada) <output id="oo">0°</output></label><input id="or" type="range" min="0" max="360" value="0"></div>
    <div class="note cyan" id="on">Gira hasta centrar el triángulo de estrellas brillantes en la retícula.</div></div>`);
  const R = rng(5); const st = Array.from({ length: 260 }, () => ({ a: R() * 360, y: R(), m: R() ** 3 }));
  const target = 212; const pat = [[0, 0.5], [6, 0.38], [9, 0.6]].map(([da, y]) => ({ a: target + da, y, m: 1 }));
  const cv = $('#oc', el);
  const draw = () => {
    const { c, W, H: h } = fitCanvas(cv); const yaw = +$('#or', el).value; $('#oo', el).textContent = yaw + '°';
    c.fillStyle = '#05030c'; c.fillRect(0, 0, W, h); const fov = 40;
    for (const s of [...st, ...pat]) { let d = ((s.a - yaw + 540) % 360) - 180; if (Math.abs(d) > fov) continue; const x = W / 2 + (d / fov) * W / 2, y = s.y * h; c.fillStyle = s.m === 1 ? '#fff' : `rgba(255,255,255,${0.3 + s.m})`; c.beginPath(); c.arc(x, y, s.m === 1 ? 3.2 : 0.6 + s.m * 2, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(183,255,60,.7)'; c.strokeRect(W / 2 - 50, h / 2 - 50, 100, 100); c.beginPath(); c.moveTo(W / 2, h / 2 - 12); c.lineTo(W / 2, h / 2 + 12); c.moveTo(W / 2 - 12, h / 2); c.lineTo(W / 2 + 12, h / 2); c.stroke();
    const err = Math.abs(((target + 5 - yaw + 540) % 360) - 180);
    $('#on', el).innerHTML = err < 4 ? '<b style="color:var(--neon-green)">Patrón reconocido.</b> El software compara los ángulos entre estrellas con un catálogo y obtiene la orientación con precisión de segundos de arco.' : `Error de apuntado aproximado: ${fmt(err, 0)}°. Gira hasta centrar el triángulo de estrellas brillantes.`;
  };
  $('#or', el).addEventListener('input', draw); new ResizeObserver(draw).observe(cv); draw();
}

// ---------- Lanzamiento ----------
export function lanzamiento(el) {
  H(el, `<div class="panel"><p class="small muted">Perfil ilustrativo de un lanzador de dos etapas a órbita baja (no corresponde a un cohete específico).</p>
    <div class="chart" style="height:240px"><canvas id="lc"></canvas></div>
    <div class="row gap wrap"><button class="btn primary sm" id="lp">Lanzar</button><button class="btn sm" id="lq">¡Ahora es Max-Q!</button><span id="lt" class="muted small"></span></div>
    <div class="console" id="lo" style="height:130px"></div></div>`);
  const cv = $('#lc', el); const ev = [[0, 'Despegue'], [72, 'Max-Q: máxima presión aerodinámica'], [150, 'Corte del motor principal (MECO) y separación de etapas'], [195, 'Apertura de la cofia: la carga queda expuesta'], [520, 'Corte de la segunda etapa (SECO): órbita alcanzada'], [600, 'Despliegue de la carga útil']];
  const alt = (t) => t < 520 ? 200 * (1 - Math.exp(-t / 160)) * (t / 520) ** 0.3 * 1.15 : 205;
  const q = (t) => { const v = 7.6 * (t / 520) ** 1.6; const rho = Math.exp(-alt(t) / 8.5); return 0.5 * rho * (v * 1000) ** 2 / 1000; };
  let T = 0, run = false, guessed = null, L = null, lastEv = -1;
  const log = (m, k = '') => { const o = $('#lo', el); o.innerHTML += `<div class="${k}">T+${fmt(T, 0)} s · ${esc(m)}</div>`; o.scrollTop = 1e9; };
  const draw = () => {
    const A = [], Q = []; for (let t = 0; t <= Math.max(T, 1); t += 4) { A.push([t, alt(t)]); Q.push([t, q(t) / 3]); }
    plotLines(cv, [{ color: '#B7FF3C', data: A }, { color: '#FF61C7', data: Q, dash: [5, 4] }], { xr: [0, 620], yr: [0, 220], xl: 's', yl: 'km (verde) · q relativa (rosa)' });
    $('#lt', el).textContent = `T+${fmt(T, 0)} s · altitud ${fmt(alt(T), 0)} km`;
  };
  $('#lp', el).addEventListener('click', () => { T = 0; run = true; guessed = null; lastEv = -1; $('#lo', el).innerHTML = ''; L?.stop(); L = loop((dt) => { if (!run) return; T += dt * 40; ev.forEach(([t, m], i) => { if (T >= t && i > lastEv) { lastEv = i; log(m, i === 1 ? 'w' : 'i'); } }); if (T >= 620) run = false; draw(); }); });
  $('#lq', el).addEventListener('click', () => { if (!run || guessed != null) return; guessed = T; const e = Math.abs(T - 72); log(e < 12 ? `¡Bien! Marcaste Max-Q con ${fmt(e, 0)} s de diferencia.` : `Marcaste a T+${fmt(T, 0)} s; Max-Q ocurre cerca de T+72 s en este perfil.`, e < 12 ? '' : 'w'); });
  new ResizeObserver(draw).observe(cv); draw();
  return () => L?.stop();
}

// ---------- Clasificador de píxeles ----------
export function clasificador(el) {
  const W = 72, Hh = 44, R = rng(21); const truth = [], ndvi = [];
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    const river = Math.abs(y - (22 + 8 * Math.sin(x / 9))) < 2.2; const city = (x - 56) ** 2 + (y - 10) ** 2 < 70; const field = x < 30 && y > 26;
    let cls = river ? 0 : city ? 3 : field ? (((x / 6 | 0) + (y / 6 | 0)) % 2 ? 1 : 2) : (R() < 0.7 ? 1 : 2);
    truth.push(cls); const base = [-0.35, 0.72, 0.15, 0.08][cls]; ndvi.push(clamp(base + (R() - 0.5) * 0.28, -0.6, 0.95));
  }
  H(el, `<div class="panel"><div class="grid2"><div><p class="small muted">NDVI simulado (oscuro = bajo, verde = alto)</p><canvas id="c1" style="width:100%;aspect-ratio:${W}/${Hh};image-rendering:pixelated;border-radius:10px"></canvas></div>
    <div><p class="small muted">Tu clasificación (azul agua · verde vegetación · café suelo · gris ciudad)</p><canvas id="c2" style="width:100%;aspect-ratio:${W}/${Hh};image-rendering:pixelated;border-radius:10px"></canvas></div></div>
    <div class="grid2"><div class="ctrl"><label>Umbral agua (NDVI menor que) <output id="o1"></output></label><input id="t1" type="range" min="-0.5" max="0.3" step="0.01" value="0"></div>
    <div class="ctrl"><label>Umbral vegetación (NDVI mayor que) <output id="o2"></output></label><input id="t2" type="range" min="0.1" max="0.8" step="0.01" value="0.3"></div></div>
    <div class="readout" id="cr"></div><p class="small muted">Nota: la ciudad y el suelo tienen NDVI parecido; con un solo índice se confunden. Por eso se usan más bandas y datos de campo.</p></div>`);
  const paint = (cv, fn) => { cv.width = W; cv.height = Hh; const c = cv.getContext('2d'); const im = c.createImageData(W, Hh); for (let i = 0; i < W * Hh; i++) { const [r, g, b] = fn(i); im.data.set([r, g, b, 255], i * 4); } c.putImageData(im, 0, 0); };
  paint($('#c1', el), (i) => { const v = (ndvi[i] + 0.6) / 1.55; return [40 + 60 * (1 - v), 30 + 200 * v, 40]; });
  const COL = [[40, 110, 230], [60, 190, 80], [160, 120, 70], [150, 150, 160]];
  const upd = () => {
    const t1 = +$('#t1', el).value, t2 = +$('#t2', el).value; $('#o1', el).textContent = t1.toFixed(2); $('#o2', el).textContent = t2.toFixed(2);
    const pred = ndvi.map((v) => (v < t1 ? 0 : v > t2 ? 1 : 2)); paint($('#c2', el), (i) => COL[pred[i]]);
    let ok = 0; const per = [0, 0, 0]; const tot = [0, 0, 0];
    truth.forEach((t, i) => { const tt = t === 3 ? 2 : t; tot[tt]++; if (pred[i] === tt) { ok++; per[tt]++; } });
    $('#cr', el).innerHTML = `<div class="${ok / truth.length > 0.85 ? 'ok' : 'warn'}"><small>Exactitud global</small><b>${fmt((ok / truth.length) * 100, 1)} %</b></div>${['Agua', 'Vegetación', 'Suelo/ciudad'].map((n, k) => `<div><small>${n} bien clasificada</small><b>${fmt((per[k] / tot[k]) * 100, 0)} %</b></div>`).join('')}`;
  };
  el.addEventListener('input', upd); upd();
}

// ---------- Energía solar desde el espacio ----------
export function solar(el) {
  H(el, `<div class="panel"><div class="grid2">
    <div class="ctrl"><label>Potencia entregada en tierra <output id="so1"></output></label><input id="s1" type="range" min="1" max="2000" value="100"></div>
    <div class="ctrl"><label>Eficiencia de las celdas <output id="so2"></output></label><input id="s2" type="range" min="15" max="45" value="30"></div>
    <div class="ctrl"><label>Conversión a microondas <output id="so3"></output></label><input id="s3" type="range" min="40" max="90" value="70"></div>
    <div class="ctrl"><label>Transmisión y recepción (rectena) <output id="so4"></output></label><input id="s4" type="range" min="30" max="90" value="60"></div></div>
    <div class="readout" id="sr"></div>
    <div class="grid2"><div class="note green"><b>A favor:</b> casi sin noches ni nubes en órbita alta; energía continua; puede dirigirse a distintos lugares.</div><div class="note"><b>Retos:</b> estructuras de kilómetros, costo de lanzamiento y ensamblaje, pérdidas en cada conversión, uso del espectro, seguridad del haz y aceptación social.</div></div>
    <p class="small muted">Modelo de eficiencia de extremo a extremo simplificado (sin pérdidas por apuntado ni degradación). Es una pregunta abierta: hay demostraciones experimentales, no plantas comerciales.</p></div>`);
  const upd = () => {
    const P = +$('#s1', el).value, e1 = +$('#s2', el).value / 100, e2 = +$('#s3', el).value / 100, e3 = +$('#s4', el).value / 100;
    ['s1', 's2', 's3', 's4'].forEach((k, i) => ($('#so' + (i + 1), el).textContent = i ? Math.round([0, e1, e2, e3][i] * 100) + ' %' : fmt(P) + ' MW'));
    const eff = e1 * e2 * e3; const area = (P * 1e6) / (1361 * eff); const campos = area / 7140;
    $('#sr', el).innerHTML = `<div><small>Eficiencia total</small><b>${fmt(eff * 100, 1)} %</b></div><div><small>Área de paneles en órbita</small><b>${fmt(area / 1e6, 2)} km²</b></div><div><small>Equivale a canchas de fútbol</small><b>${fmt(campos, 0)}</b></div><div><small>Potencia solar captada</small><b>${fmt(P / eff, 0)} MW</b></div>`;
  };
  el.addEventListener('input', upd); upd();
}

// ---------- Tránsito de exoplaneta ----------
export function transito(el) {
  H(el, `<div class="panel"><div class="viz" style="height:200px"><canvas id="tc"></canvas></div>
    <div class="grid2"><div class="ctrl"><label>Radio del planeta <output id="to1"></output></label><input id="tr" type="range" min="0.5" max="13" step="0.1" value="1"></div>
    <div class="ctrl"><label>Radio de la estrella (radios solares) <output id="to2"></output></label><input id="ts" type="range" min="0.1" max="2" step="0.05" value="1"></div></div>
    <div class="chart" style="height:180px"><canvas id="tl"></canvas></div><div class="readout" id="trr"></div></div>`);
  const cv = $('#tc', el), lc = $('#tl', el); let ph = 0; const curve = [];
  const L = loop((dt) => {
    const rp = +$('#tr', el).value, rs = +$('#ts', el).value; $('#to1', el).textContent = fmt(rp, 1) + ' R⊕'; $('#to2', el).textContent = fmt(rs, 2) + ' R☉';
    const k = (rp * 6371) / (rs * 695700); const depth = k * k;
    const { c, W, H: h } = fitCanvas(cv); c.fillStyle = '#05030c'; c.fillRect(0, 0, W, h);
    const SR = Math.min(h * 0.42, 80); const g = c.createRadialGradient(W / 2, h / 2, 0, W / 2, h / 2, SR); g.addColorStop(0, '#fff6d8'); g.addColorStop(0.7, '#ffc46b'); g.addColorStop(1, '#ff8a3c'); c.fillStyle = g; c.beginPath(); c.arc(W / 2, h / 2, SR, 0, 7); c.fill();
    ph = (ph + dt * 0.12) % 1; const x = W / 2 + (ph - 0.5) * W * 1.1, pr = Math.max(2, SR * k);
    c.fillStyle = '#0a0612'; c.beginPath(); c.arc(x, h / 2 + SR * 0.2, pr, 0, 7); c.fill();
    const dx = Math.abs(x - W / 2); const inT = dx < SR; const flux = 1 - (inT ? depth * Math.min(1, (SR - dx) / pr + 0.5) : 0);
    curve.push([ph, flux]); if (curve.length > 400) curve.shift();
    const sorted = curve.slice().sort((a, b) => a[0] - b[0]);
    plotLines(lc, [{ color: '#B7FF3C', data: sorted }], { xr: [0, 1], yr: [1 - Math.max(depth * 1.6, 0.0004), 1 + depth * 0.3 + 0.0001], xl: 'fase', yl: 'brillo relativo', grid: 4 });
    $('#trr', el).innerHTML = `<div><small>Profundidad (Rp/R*)²</small><b>${fmt(depth * 100, 4)} %</b></div><div><small>En partes por millón</small><b>${fmt(depth * 1e6, 0)} ppm</b></div>`;
  });
  return () => L.stop();
}

// ---------- Peso en otros mundos ----------
export function peso(el) {
  const g = [['Mercurio', 3.7], ['Venus', 8.87], ['Tierra', 9.81], ['Luna', 1.62], ['Marte', 3.71], ['Júpiter (nubes)', 24.79], ['Saturno', 10.44], ['Urano', 8.69], ['Neptuno', 11.15], ['Titán', 1.35], ['Ceres', 0.28]];
  H(el, `<div class="panel"><div class="grid2"><label class="field"><span>Tu masa (kg)</span><input id="pm" class="input" type="number" min="1" max="500" value="75"></label><label class="field"><span>Tu salto vertical en la Tierra (cm)</span><input id="pj" class="input" type="number" min="5" max="120" value="45"></label></div>
    <div class="scroll"><table class="t"><thead><tr><th>Lugar</th><th>Gravedad</th><th>Peso equivalente</th><th>Salto</th></tr></thead><tbody id="pt"></tbody></table></div><p class="small muted">Tu masa no cambia; tu peso sí. Salto estimado con la misma velocidad de despegue (h ∝ 1/g), sin considerar trajes ni atmósfera.</p></div>`);
  const upd = () => { const m = +$('#pm', el).value || 0, j = +$('#pj', el).value || 0; $('#pt', el).innerHTML = g.map(([n, a]) => `<tr><td>${n}</td><td>${fmt(a, 2)} m/s²</td><td>${fmt((m * a) / 9.81, 1)} kgf</td><td>${fmt((j * 9.81) / a / 100, 2)} m</td></tr>`).join(''); };
  el.addEventListener('input', upd); upd();
}

// ---------- Basura espacial (resumen) ----------
export function basura(el) {
  H(el, `<div class="panel"><div class="readout"><div><small>Objetos rastreados y catalogados</small><b>≈ 47,450</b></div><div><small>Satélites funcionando</small><b>≈ 15,800</b></div><div><small>Fragmentos de 1 a 10 cm (modelo)</small><b>≈ 1.5 millones</b></div><div><small>Lanzamientos desde 1957</small><b>≈ 7,420</b></div></div>
    <p class="src">Fuente: <a href="https://sdup.esoc.esa.int/discosweb/statistics/" target="_blank" rel="noopener">ESA DISCOS, actualizado el 17 de noviembre de 2026</a>.</p>
    <a class="btn primary" href="#/misiones?capa=basura">Ver la nube de objetos en 3D</a></div>`);
}

// ---------- Autonomía ----------
export function autonomia(el) {
  const Q = [['El rover detecta una pendiente de 28° y su límite es 25°.', ['Seguir, la orden era avanzar', 'Detenerse y replanificar la ruta', 'Esperar 20 minutos a la Tierra'], 1], ['La batería baja a 18 % al atardecer marciano.', ['Entrar en modo seguro y orientar paneles', 'Seguir la ruta', 'Apagar todo'], 0], ['Una cámara envía imágenes corruptas.', ['Ignorar', 'Cambiar a la cámara redundante y reportar', 'Reiniciar todo el rover'], 1]];
  H(el, `<div class="panel">${Q.map(([q, o, k], i) => `<div class="card flat quiz" data-k="${k}"><p><b>${i + 1}.</b> ${q}</p>${o.map((t, j) => `<button class="opt" data-j="${j}">${t}</button>`).join('')}<p class="exp" hidden></p></div>`).join('')}<a class="btn primary" href="#/rovers">Jugar la misión rover</a></div>`);
  el.addEventListener('click', (e) => { const b = e.target.closest('.opt'); if (!b) return; const card = b.closest('.quiz'); const ok = +b.dataset.j === +card.dataset.k; b.classList.add(ok ? 'ok' : 'no'); const ex = $('.exp', card); ex.hidden = false; ex.textContent = ok ? 'Correcto: con retardo, la nave debe protegerse primero y reportar.' : 'Piensa en el retardo: la Tierra no puede reaccionar a tiempo.'; });
}

// ---------- Oportunidades ----------
export function oportunidades(el) {
  const c = content();
  H(el, `<div class="panel">${(c.oportunidades || []).map((o) => `<div class="card flat"><div class="row between gap wrap"><h3 style="margin:0">${esc(o.nombre)}</h3><span class="chip ${o.estado === 'verificado' ? 'green' : 'orange'}">${o.estado === 'verificado' ? 'Verificado' : 'Por documentar'}</span></div><p class="small muted" style="margin:6px 0">${esc(o.tipo)} · ${esc(o.que)}</p>${o.nota ? `<p class="small" style="margin:0 0 6px">${esc(o.nota)}</p>` : ''}<a class="small" href="${esc(o.web)}" target="_blank" rel="noopener">${esc(o.web)} ↗</a></div>`).join('')}<a class="btn" href="#/carrera?ver=ecosistema">Ver ecosistema en México</a></div>`);
}

export function agujero(el) {
  H(el, `<div class="panel"><p>${md('Un agujero negro no se ve: se ve **lo que lo rodea** (un disco de gas a millones de grados) y **cómo dobla la luz** de las estrellas detrás. El Event Horizon Telescope combinó radiotelescopios de todo el planeta para fotografiar la sombra de **M87*** (2019) y de **Sagitario A*** (2022).')}</p><a class="btn primary" href="#/telescopio?obj=agujero">Abrir el simulador de agujero negro</a></div>`);
}

export const WIDGETS = { espectro, retardo, orientacion, lanzamiento, clasificador, solar, basura, autonomia, oportunidades, transito, peso, agujero };
