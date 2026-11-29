// Tierra desde el espacio: imágenes reales de NASA GIBS con comparador antes/después, casos de México,
// laboratorios de espectro, resolución, NDVI y búsqueda de escenas de Planet a través del servidor.
import { $, $$, esc, fmt, icons, md, rng, makeNoise, clamp, copy } from '../core/util.js';
import { content, byId, apiUrl, DESTINOS } from '../core/content.js';
import { complete, addPortfolio } from '../core/store.js';
import { espectro, clasificador } from '../labs/widgets.js';

const LAYERS = [
  ['MODIS_Terra_CorrectedReflectance_TrueColor', 'Color verdadero · MODIS Terra', 'MODIS (Terra)', '250 m', 'Reflectancia corregida (color)'],
  ['MODIS_Terra_CorrectedReflectance_Bands721', 'Falso color 7-2-1 · agua y quemas', 'MODIS (Terra)', '250–500 m', 'Bandas 7-2-1: agua azul oscuro, vegetación verde, quemas rojizas'],
  ['MODIS_Aqua_CorrectedReflectance_TrueColor', 'Color verdadero · MODIS Aqua (tarde)', 'MODIS (Aqua)', '250 m', 'Reflectancia corregida (color)'],
  ['VIIRS_SNPP_CorrectedReflectance_TrueColor', 'Color verdadero · VIIRS Suomi NPP', 'VIIRS (Suomi NPP)', '250 m', 'Reflectancia corregida (color)'],
  ['MODIS_Terra_Land_Surface_Temp_Day', 'Temperatura de la superficie (día)', 'MODIS (Terra)', '1 km', 'Temperatura (escala de color)'],
  ['MODIS_Terra_NDVI_8Day', 'NDVI (compuesto de 8 días)', 'MODIS (Terra)', '250 m', 'Índice de vegetación'],
];
const gibs = (layer, bbox, date, w, h, png) => `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS=${encodeURIComponent(layer)}&STYLES=&SRS=EPSG:4326&BBOX=${bbox.join(',')}&WIDTH=${w}&HEIGHT=${h}&FORMAT=image/${png ? 'png&TRANSPARENT=TRUE' : 'jpeg'}&TIME=${date}`;
const worldview = (layer, bbox, date) => `https://worldview.earthdata.nasa.gov/?v=${bbox.join(',')}&l=${layer},Coastlines_15m&t=${date}-T12:00:00Z`;

export async function mount(el, params) {
  const lab = params.lab || 'casos';
  el.innerHTML = `<section class="wrap page-head"><div class="row gap"><span style="width:44px">${icons.layers}</span><h1 style="margin:0">Tierra desde el espacio</h1></div>
    <p class="lead" style="margin-top:10px">Imágenes satelitales reales de NASA para casos de México, con lo que se puede concluir y lo que no. Fuente, sensor, fecha y resolución siempre visibles.</p>
    <nav class="subnav">${[['casos', 'Comparar imágenes'], ['espectro', 'Espectro y sensores'], ['resolucion', 'Las 4 resoluciones'], ['ndvi', 'NDVI y clasificación'], ['planet', 'Planet (API comercial)'], ['misiones', 'Misiones de observación']].map(([k, t]) => `<a href="#/tierra?lab=${k}" class="${lab === k ? 'on' : ''}">${t}</a>`).join('')}</nav></section><section class="wrap" id="tv"></section>`;
  const tv = $('#tv', el);
  return ({ casos, espectro: espectroLab, resolucion, ndvi, planet, misiones })[lab]?.(tv, params);
}

// ---------------- Comparador de imágenes ----------------
function casos(tv, params) {
  const c = content(); let cs = byId('casosTierra', params.caso) || c.casosTierra[0]; let libre = false;
  let bbox = cs.bbox.slice(), antes = cs.antes, despues = cs.despues, layer = cs.capa, overlay = !!cs.overlay;
  tv.innerHTML = `<div class="chips" id="cs" style="margin-bottom:14px">${c.casosTierra.map((k) => `<button class="btn sm ${k.id === cs.id ? 'primary' : ''}" data-c="${k.id}">${esc(k.titulo)}</button>`).join('')}<button class="btn sm" data-c="__libre">Explora libre</button></div>
    <div class="split"><div class="panel">
      <div class="swipe" id="sw"><img class="bot" alt=""><img class="top" alt=""><img class="ov" alt="" style="pointer-events:none"><div class="handle"></div><span class="tagL">Antes</span><span class="tagR">Después</span><div class="msg" hidden></div></div>
      <input type="range" id="sx" min="0" max="100" value="50" aria-label="Deslizador antes/después">
      <div class="grid2"><label class="field"><span>Fecha "antes"</span><input type="date" id="da" class="input" min="2000-03-01"></label><label class="field"><span>Fecha "después"</span><input type="date" id="dd" class="input" min="2000-03-01"></label></div>
      <div class="row gap wrap"><select id="ly" class="input" style="width:auto">${LAYERS.map(([id, t]) => `<option value="${id}">${t}</option>`).join('')}</select><label class="chip orange"><input type="checkbox" id="ovc"> Anomalías térmicas (incendios)</label></div>
      <div class="card flat small" id="meta"></div>
    </div>
    <aside class="panel"><div class="card" id="info"></div><div class="card"><h3>Dónde estás mirando</h3><canvas id="mx" style="width:100%;aspect-ratio:1.55;border-radius:12px;background:#0b1530;cursor:crosshair"></canvas><p class="small muted" id="mxn">El rectángulo marca el área de la imagen.</p></div></aside></div>
    <div class="card" style="margin-top:16px"><h2>Tu análisis</h2><div class="grid2">
      <label class="field"><span>¿Qué cambió entre las dos fechas?</span><textarea class="input" id="q1"></textarea></label>
      <label class="field"><span>¿Qué puedes concluir con estas imágenes?</span><textarea class="input" id="q2"></textarea></label>
      <label class="field"><span>¿Qué NO puedes concluir? (nubes, resolución, falsos positivos)</span><textarea class="input" id="q3"></textarea></label>
      <label class="field"><span>¿Qué dato de campo o fuente confirmaría tu interpretación?</span><textarea class="input" id="q4"></textarea></label></div>
      <button class="btn primary" id="sv">Guardar ficha en mi portafolio</button></div>`;
  const sw = $('#sw', tv);
  const setX = (v) => sw.style.setProperty('--x', v + '%');
  $('#sx', tv).addEventListener('input', (e) => setX(e.target.value));
  let dragging = false; sw.addEventListener('pointerdown', (e) => { dragging = true; mv(e); }); window.addEventListener('pointerup', () => (dragging = false)); sw.addEventListener('pointermove', (e) => dragging && mv(e));
  function mv(e) { const r = sw.getBoundingClientRect(); const v = clamp(((e.clientX - r.left) / r.width) * 100, 0, 100); setX(v); $('#sx', tv).value = v; }
  const load = () => {
    const ratio = (bbox[2] - bbox[0]) / (bbox[3] - bbox[1]); sw.style.aspectRatio = String(clamp(ratio, 0.7, 2.2));
    const W = 1024, Hh = Math.round(W / ratio); const L = LAYERS.find((x) => x[0] === layer) || LAYERS[0];
    const bot = $('.bot', sw), top = $('.top', sw), ov = $('.ov', sw); const msg = $('.msg', sw); msg.hidden = true;
    $$('.sim-badge', sw).forEach((x) => x.remove());
    let failed = 0; const fail = (img, which) => { failed++; img.src = synthetic(cs, which, W, Hh); if (!$('.sim-badge', sw)) sw.insertAdjacentHTML('beforeend', '<span class="sim-badge">EJEMPLO SIMULADO · no es una observación real (sin conexión con NASA GIBS)</span>'); };
    bot.onerror = () => fail(bot, 'antes'); top.onerror = () => fail(top, 'despues');
    bot.src = gibs(layer, bbox, antes, W, Hh); top.src = gibs(layer, bbox, despues, W, Hh);
    ov.hidden = !overlay; if (overlay) { ov.onerror = () => (ov.hidden = true); ov.src = gibs(cs.overlay || 'MODIS_Terra_Thermal_Anomalies_All', bbox, despues, W, Hh, true); }
    $('#da', tv).value = antes; $('#dd', tv).value = despues; $('#ly', tv).value = layer; $('#ovc', tv).checked = overlay;
    $('#meta', tv).innerHTML = `<b>Fuente:</b> NASA GIBS / EOSDIS · <b>Sensor:</b> ${L[2]} · <b>Capa:</b> ${esc(L[1])} · <b>Resolución:</b> ${L[3]} · <b>Unidades:</b> ${L[4]} · <b>Área:</b> ${bbox.map((v) => fmt(v, 2)).join(', ')} (oeste, sur, este, norte) · <b>Fechas:</b> ${antes} / ${despues}<br>
      <a href="${esc(worldview(layer, bbox, despues))}" target="_blank" rel="noopener">Abrir en NASA Worldview ↗</a> · Si una imagen sale negra o con franjas, no hubo pasada útil ese día: prueba otra fecha.`;
    drawMx();
  };
  const info = () => {
    $('#info', tv).innerHTML = libre ? `<h3>Exploración libre</h3><p class="small">Toca el mapa de México para centrar el área (±1°) y elige fechas y capa. Busca días sin nubes.</p><div class="note cyan small">Consejo: en temporada de lluvias (junio–octubre) las imágenes ópticas suelen salir nubladas.</div>`
      : `<span class="chip ${({ huracan: 'pink', inundacion: '', agua: '', incendio: 'orange', volcan: 'purple' })[cs.tipo] || ''}">${esc(cs.tipo)}</span><h3 style="margin-top:8px">${esc(cs.titulo)}</h3><p class="small muted">${esc(cs.lugar)}</p><p class="small">${esc(cs.contexto)}</p><h3>Preguntas guía</h3><ul class="small">${cs.preguntas.map((q) => `<li>${esc(q)}</li>`).join('')}</ul><div class="note small"><b>Límites:</b> ${esc(cs.limitaciones)}</div>`;
  };
  $('#cs', tv).addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (!b) return; $$('#cs .btn', tv).forEach((x) => x.classList.toggle('primary', x === b));
    if (b.dataset.c === '__libre') { libre = true; } else { libre = false; cs = byId('casosTierra', b.dataset.c); bbox = cs.bbox.slice(); antes = cs.antes; despues = cs.despues; layer = cs.capa; overlay = !!cs.overlay; } info(); load(); });
  $('#da', tv).addEventListener('change', (e) => { antes = e.target.value; load(); });
  $('#dd', tv).addEventListener('change', (e) => { despues = e.target.value; load(); });
  $('#ly', tv).addEventListener('change', (e) => { layer = e.target.value; load(); });
  $('#ovc', tv).addEventListener('change', (e) => { overlay = e.target.checked; load(); });
  // Mapa de México
  let MX = null; fetch('assets/geo/mexico.json').then((r) => r.json()).then((j) => { MX = j; drawMx(); }).catch(() => {});
  const ext = [-118.6, 14.2, -86.5, 33];
  function drawMx() {
    const cv = $('#mx', tv); if (!cv) return; const d = Math.min(2, window.devicePixelRatio || 1); const W = cv.clientWidth, Hh = cv.clientHeight; cv.width = W * d; cv.height = Hh * d; const g = cv.getContext('2d'); g.scale(d, d);
    const X = (lo) => ((lo - ext[0]) / (ext[2] - ext[0])) * W, Y = (la) => Hh - ((la - ext[1]) / (ext[3] - ext[1])) * Hh;
    g.fillStyle = '#0b1530'; g.fillRect(0, 0, W, Hh);
    if (MX) { g.fillStyle = 'rgba(183,255,60,.12)'; g.strokeStyle = '#B7FF3C'; g.lineWidth = 1.2; const polys = MX.geometry.type === 'Polygon' ? [MX.geometry.coordinates] : MX.geometry.coordinates; for (const p of polys) { g.beginPath(); p[0].forEach(([lo, la], i) => (i ? g.lineTo(X(lo), Y(la)) : g.moveTo(X(lo), Y(la)))); g.closePath(); g.fill(); g.stroke(); } }
    g.strokeStyle = '#FF61C7'; g.lineWidth = 2; g.strokeRect(X(bbox[0]), Y(bbox[3]), X(bbox[2]) - X(bbox[0]), Y(bbox[1]) - Y(bbox[3]));
    c.casosTierra.forEach((k) => { const cx = (k.bbox[0] + k.bbox[2]) / 2, cy = (k.bbox[1] + k.bbox[3]) / 2; g.fillStyle = k.id === cs.id && !libre ? '#FF61C7' : '#49DDF2'; g.beginPath(); g.arc(X(cx), Y(cy), 4, 0, 7); g.fill(); });
  }
  $('#mx', tv).addEventListener('click', (e) => { const r = e.target.getBoundingClientRect(); const lo = ext[0] + ((e.clientX - r.left) / r.width) * (ext[2] - ext[0]); const la = ext[1] + (1 - (e.clientY - r.top) / r.height) * (ext[3] - ext[1]); libre = true; $$('#cs .btn', tv).forEach((x) => x.classList.toggle('primary', x.dataset.c === '__libre')); bbox = [lo - 1.1, la - 0.8, lo + 1.1, la + 0.8].map((v) => +v.toFixed(2)); info(); load(); });
  window.addEventListener('resize', drawMx);
  $('#sv', tv).addEventListener('click', () => {
    const d = { caso: libre ? 'Exploración libre' : cs.titulo, bbox, antes, despues, capa: layer, cambio: $('#q1', tv).value, concluir: $('#q2', tv).value, noConcluir: $('#q3', tv).value, validacion: $('#q4', tv).value, worldview: worldview(layer, bbox, despues) };
    if (!d.cambio.trim() || !d.noConcluir.trim()) return alertBox(tv, 'Escribe al menos qué cambió y qué no puedes concluir: separar observación de inferencia es la clave del ejercicio.');
    addPortfolio('tierra', 'Análisis satelital · ' + d.caso, d); complete('tierra-comparacion', 'ruta', 80, 'Observa la Tierra');
  });
  info(); setX(50); load();
  return () => window.removeEventListener('resize', drawMx);
}
function alertBox(root, msg) { const n = document.createElement('p'); n.className = 'note'; n.textContent = msg; $('#sv', root).before(n); setTimeout(() => n.remove(), 6000); }

/** Imagen de demostración claramente simulada (sin conexión). */
function synthetic(cs, which, W, Hh) {
  const cv = document.createElement('canvas'); cv.width = W / 2; cv.height = Hh / 2; const g = cv.getContext('2d'); const N = makeNoise(cs.id.length * 13); const im = g.createImageData(cv.width, cv.height);
  const after = which === 'despues';
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
    const u = x / cv.width, v = y / cv.height; const n = N(u * 6, v * 6, 5); const coast = u + (N(u * 3, v * 3) - 0.5) * 0.3 > 0.72;
    let col = coast ? [16, 52, 96] : [70 + n * 60, 100 + n * 60, 50 + n * 30];
    if (!coast && after) { if (cs.tipo === 'inundacion' && N(u * 4 + 9, v * 4) > 0.55) col = [20, 40, 70]; if (cs.tipo === 'huracan' && v < 0.6) col = [col[0] + 40, col[1] - 10, col[2]]; if (cs.tipo === 'agua' && n > 0.62) col = [150, 130, 90]; if (cs.tipo === 'incendio' && N(u * 7, v * 7 + 3) > 0.62) col = [90, 50, 40]; }
    if (cs.tipo === 'agua' && !after && Math.hypot(u - 0.4, v - 0.5) < 0.12) col = [20, 50, 90]; if (cs.tipo === 'agua' && after && Math.hypot(u - 0.4, v - 0.5) < 0.07) col = [20, 50, 90];
    const cl = N(u * 5 + (after ? 3 : 0), v * 5, 4); if (cl > 0.66) { const t = Math.min(1, (cl - 0.66) * 5); col = col.map((c) => c + (235 - c) * t); }
    im.data.set([col[0], col[1], col[2], 255], (y * cv.width + x) * 4);
  }
  g.putImageData(im, 0, 0); g.fillStyle = 'rgba(255,180,84,.9)'; g.font = 'bold 14px Inter'; g.textAlign = 'center'; g.fillText('EJEMPLO SIMULADO', cv.width / 2, 24); return cv.toDataURL('image/jpeg', 0.85);
}

// ---------------- Espectro y sensores ----------------
function espectroLab(tv) {
  tv.innerHTML = `<div class="split"><div class="card"><h2>Explora el espectro</h2><div id="ew"></div></div><div class="card"><h2>Firmas espectrales y bandas</h2><div class="chart" style="height:300px"><canvas id="sig"></canvas></div><div class="seg" id="sn" style="margin-top:10px"><button data-s="oli" class="on">Landsat OLI</button><button data-s="msi">Sentinel-2 MSI</button><button data-s="none">Sin bandas</button></div><p class="small muted">Curvas típicas aproximadas (reflectancia vs. longitud de onda). Las franjas muestran dónde mide cada sensor.</p></div></div>
    <div class="card scroll" style="margin-top:16px"><h2>Sensores para cada pregunta</h2><table class="t stack"><thead><tr><th>Pregunta</th><th>Sensor o misión</th><th>Por qué</th><th>Cuidado con</th></tr></thead><tbody>
    ${[['¿Dónde hay incendios activos hoy?', 'MODIS y VIIRS (anomalías térmicas); GOES-19 para seguimiento continuo', 'Infrarrojo medio sensible al calor; pasadas frecuentes', 'Quemas agrícolas e industria también son "anomalías"'], ['¿Cuánta área se quemó?', 'Landsat 8/9, Sentinel-2 (dNBR)', 'Resolución de 10–30 m y banda SWIR', 'Nubes y humo; comparar fechas equivalentes'], ['¿Qué se inundó bajo las nubes?', 'Sentinel-1, NISAR, SAOCOM (radar)', 'Las microondas atraviesan las nubes', 'Vegetación inundada confunde la señal'], ['¿Se está hundiendo la ciudad?', 'InSAR con Sentinel-1 o NISAR', 'Mide cambios de centímetros', 'Requiere series largas y procesamiento experto'], ['¿Cómo cambia un cultivo cada semana?', 'Sentinel-2, PlanetScope', 'Alta revisita y resolución', 'Datos comerciales requieren licencia'], ['¿Dónde está el sargazo?', 'Sentinel-2, MODIS, Sentinel-3 (índices de algas flotantes)', 'Contraste en el infrarrojo cercano', 'Nubes, brillo solar y espuma generan falsos positivos']].map((r) => `<tr>${r.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  espectro($('#ew', tv));
  const BANDS = { oli: [[0.433, 0.453], [0.45, 0.515], [0.525, 0.6], [0.63, 0.68], [0.845, 0.885], [1.56, 1.66], [2.1, 2.3]], msi: [[0.459, 0.525], [0.542, 0.578], [0.649, 0.68], [0.697, 0.712], [0.733, 0.748], [0.773, 0.793], [0.78, 0.886], [0.855, 0.875], [1.565, 1.655], [2.1, 2.28]], none: [] };
  const veg = (w) => (w < 0.5 ? 0.05 : w < 0.55 ? 0.05 + (w - 0.5) * 1.2 : w < 0.68 ? 0.11 - (w - 0.55) * 0.5 : w < 0.75 ? 0.045 + (w - 0.68) * 6 : w < 1.3 ? 0.47 : w < 1.45 ? 0.47 - (w - 1.3) * 2.2 : w < 1.65 ? 0.25 + (w - 1.45) * 0.4 : w < 1.9 ? 0.33 - (w - 1.65) * 1 : 0.12 + (w > 2.1 && w < 2.3 ? 0.06 : 0));
  const soil = (w) => 0.12 + (w - 0.4) * 0.14 - (w > 1.4 && w < 1.5 ? 0.04 : 0) - (w > 1.9 && w < 2 ? 0.06 : 0);
  const water = (w) => (w < 0.6 ? 0.08 - (w - 0.4) * 0.15 : Math.max(0.005, 0.05 - (w - 0.6) * 0.12));
  const draw = (s) => {
    const cv = $('#sig', tv); const dpr = Math.min(2, devicePixelRatio || 1); const W = cv.clientWidth, Hh = cv.clientHeight; cv.width = W * dpr; cv.height = Hh * dpr; const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const X = (w) => 40 + ((w - 0.4) / 2.1) * (W - 50), Y = (r) => Hh - 26 - (r / 0.6) * (Hh - 40);
    g.clearRect(0, 0, W, Hh); g.fillStyle = 'rgba(73,221,242,.10)'; BANDS[s].forEach(([a, b]) => g.fillRect(X(a), 10, Math.max(2, X(b) - X(a)), Hh - 36));
    g.fillStyle = 'rgba(196,186,219,.8)'; g.font = '11px Inter'; [0.5, 1, 1.5, 2, 2.5].forEach((w) => g.fillText(w + ' µm', X(w) - 12, Hh - 8)); [0, 0.2, 0.4, 0.6].forEach((r) => g.fillText(r.toFixed(1), 6, Y(r) + 4));
    [['Vegetación', veg, '#B7FF3C'], ['Suelo', soil, '#FFB454'], ['Agua', water, '#49DDF2']].forEach(([n, f, col], k) => { g.strokeStyle = col; g.lineWidth = 2.2; g.beginPath(); for (let w = 0.4; w <= 2.5; w += 0.01) { const y = Y(Math.max(0, f(w))); w === 0.4 ? g.moveTo(X(w), y) : g.lineTo(X(w), y); } g.stroke(); g.fillStyle = col; g.fillText(n, W - 90, 18 + k * 14); });
  };
  $('#sn', tv).addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (!b) return; $$('#sn button', tv).forEach((x) => x.classList.toggle('on', x === b)); draw(b.dataset.s); });
  new ResizeObserver(() => draw($('#sn .on', tv).dataset.s)).observe($('#sig', tv));
}

// ---------------- Resoluciones ----------------
function resolucion(tv) {
  tv.innerHTML = `<div class="split"><div class="card"><h2>Resolución espacial</h2><canvas id="rs" style="width:100%;aspect-ratio:1;border-radius:12px;image-rendering:pixelated"></canvas>
    <div class="seg" id="gsd" style="margin-top:12px">${[[5, '5 m · clase PlanetScope'], [10, '10 m · Sentinel-2'], [30, '30 m · Landsat'], [250, '250 m · MODIS'], [1000, '1 km']].map(([v, t], i) => `<button data-g="${v}" class="${i === 0 ? 'on' : ''}">${t}</button>`).join('')}</div>
    <p class="small muted">Escena simulada de 5.12 × 5.12 km (río, ciudad, parcelas y bosque). A 1 km, toda la escena cabe en 5 × 5 píxeles.</p></div>
    <div class="panel"><div class="card"><h2>Resolución radiométrica</h2><canvas id="rr" style="width:100%;height:120px;border-radius:10px"></canvas><div class="ctrl"><label>Bits por píxel <output id="bo"></output></label><input id="bits" type="range" min="1" max="12" value="8"></div><p class="small muted" id="bt"></p></div>
    <div class="card"><h2>Resolución temporal</h2><table class="t"><tbody>${[['GOES-19 (disco completo)', 'cada 10 min'], ['MODIS (Terra + Aqua)', '1–2 veces al día'], ['PlanetScope', '≈ diaria'], ['Sentinel-2 (2A + 2B/2C)', '≈ 5 días en el ecuador'], ['Landsat 8 + 9', '8 días combinados']].map(([a, b]) => `<tr><td>${a}</td><td><b>${b}</b></td></tr>`).join('')}</tbody></table><p class="small muted">Más frecuencia suele implicar menor resolución espacial: siempre hay un compromiso.</p></div>
    <div class="card"><h2>Resolución espectral</h2><p class="small">Una cámara de celular mide 3 bandas; Sentinel-2, 13; MODIS, 36; un sensor hiperespectral, cientos. Más bandas permiten separar materiales parecidos (ver "Espectro y sensores").</p><a class="btn sm" href="#/aprender?leccion=resoluciones">Lección completa</a></div></div></div>`;
  const base = sceneCanvas(1024); const cv = $('#rs', tv);
  const draw = (gsd) => { const n = Math.max(1, Math.round(5120 / gsd)); const tmp = document.createElement('canvas'); tmp.width = tmp.height = n; const t = tmp.getContext('2d'); t.imageSmoothingEnabled = true; t.drawImage(base, 0, 0, n, n); cv.width = cv.height = 512; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(tmp, 0, 0, 512, 512); };
  $('#gsd', tv).addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (!b) return; $$('#gsd button', tv).forEach((x) => x.classList.toggle('on', x === b)); draw(+b.dataset.g); }); draw(5);
  const rad = () => { const bits = +$('#bits', tv).value; const lv = 2 ** bits; $('#bo', tv).textContent = `${bits} bits = ${fmt(lv)} niveles`; const c2 = $('#rr', tv); const W = c2.clientWidth, Hh = c2.clientHeight; c2.width = W; c2.height = Hh; const g = c2.getContext('2d'); for (let x = 0; x < W; x++) { const v = Math.floor((x / W) * Math.min(lv, 256)) / (Math.min(lv, 256) - 1 || 1); g.fillStyle = `rgb(${v * 255},${v * 255},${v * 255})`; g.fillRect(x, 0, 1, Hh); }
    $('#bt', tv).textContent = bits > 8 ? 'Tu pantalla muestra 256 niveles (8 bits), pero los datos de 12 bits (como Landsat 8/9) guardan detalle en sombras y zonas brillantes que se recupera al ajustar el contraste.' : bits < 4 ? 'Con tan pocos niveles aparecen escalones (bandas) en el degradado.' : 'Más bits = diferencias de brillo más finas.'; };
  $('#bits', tv).addEventListener('input', rad); rad();
}
function sceneCanvas(S) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'); const N = makeNoise(77); const R = rng(3);
  const im = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S; const n = N(u * 18, v * 18, 4); let col = [40 + n * 40, 80 + n * 60, 35 + n * 20]; if (u < 0.45 && v > 0.5) { const p = ((u * 14) | 0) + ((v * 14) | 0); col = p % 3 === 0 ? [150, 140, 90] : p % 3 === 1 ? [90, 150, 60] : [120, 170, 70]; } im.data.set([col[0], col[1], col[2], 255], (y * S + x) * 4); }
  g.putImageData(im, 0, 0);
  g.strokeStyle = '#2a5a8a'; g.lineWidth = S * 0.018; g.beginPath(); for (let x = 0; x <= S; x += 8) { const y = S * 0.42 + Math.sin(x / S * 7) * S * 0.08; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  for (let i = 0; i < 260; i++) { const x = S * (0.6 + R() * 0.38), y = S * (0.55 + R() * 0.42); g.fillStyle = R() < 0.5 ? '#b9b4ad' : '#8d8a86'; g.fillRect(x, y, S * (0.004 + R() * 0.012), S * (0.004 + R() * 0.012)); }
  g.strokeStyle = '#5c5a58'; g.lineWidth = S * 0.004; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(S * 0.58, S * (0.55 + i * 0.075)); g.lineTo(S, S * (0.55 + i * 0.075)); g.stroke(); }
  return cv;
}

// ---------------- NDVI ----------------
function ndvi(tv) {
  const P = [['Bosque denso', 0.04, 0.45], ['Cultivo sano', 0.06, 0.5], ['Pasto seco', 0.15, 0.25], ['Suelo desnudo', 0.25, 0.3], ['Agua', 0.05, 0.02], ['Ciudad', 0.2, 0.25], ['Nube', 0.6, 0.6], ['Área quemada', 0.08, 0.12]];
  tv.innerHTML = `<div class="grid2"><div class="card"><h2>Calculadora de NDVI</h2><div class="chips" id="pre">${P.map(([n], i) => `<button class="btn sm" data-i="${i}">${n}</button>`).join('')}</div>
    <div class="ctrl" style="margin-top:12px"><label>Reflectancia en el rojo <output id="ro"></output></label><input id="r" type="range" min="0" max="0.7" step="0.005" value="0.06"></div>
    <div class="ctrl"><label>Reflectancia en el infrarrojo cercano <output id="no"></output></label><input id="n" type="range" min="0" max="0.7" step="0.005" value="0.5"></div>
    <div style="height:18px;border-radius:9px;background:linear-gradient(90deg,#2a5a8a,#8a7a5a 45%,#c9d36a 60%,#2e9b3c);position:relative;margin:16px 0 8px"><span id="mk" style="position:absolute;top:-6px;width:4px;height:30px;background:#fff;border-radius:2px"></span></div>
    <div class="readout"><div><small>NDVI</small><b id="nv"></b></div><div><small>Interpretación</small><b id="ni" style="font-size:15px"></b></div></div>
    <div class="tec tec-box">NDVI = (NIR − Rojo)/(NIR + Rojo). Satura en vegetación muy densa (por eso existen índices como EVI) y es sensible al suelo de fondo y a la atmósfera.</div></div>
    <div class="card"><h2>Clasifica píxeles</h2><div id="cl"></div></div></div>`;
  const upd = () => { const r = +$('#r', tv).value, n = +$('#n', tv).value; const v = (n - r) / (n + r || 1); $('#ro', tv).textContent = r.toFixed(3); $('#no', tv).textContent = n.toFixed(3); $('#nv', tv).textContent = v.toFixed(2); $('#mk', tv).style.left = `calc(${((v + 1) / 2) * 100}% - 2px)`; $('#ni', tv).textContent = v < 0 ? 'Agua o nube' : v < 0.15 ? 'Suelo, ciudad o área quemada' : v < 0.35 ? 'Vegetación escasa o seca' : v < 0.6 ? 'Vegetación moderada' : 'Vegetación densa y sana'; };
  $('#pre', tv).addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; const [, r, n] = P[+b.dataset.i]; $('#r', tv).value = r; $('#n', tv).value = n; upd(); });
  tv.addEventListener('input', upd); upd(); clasificador($('#cl', tv));
}

// ---------------- Planet ----------------
async function planet(tv) {
  const c = content();
  tv.innerHTML = `<div class="split"><div class="panel">
    <div class="card"><span class="chip">Constelación comercial</span><h2 style="margin-top:8px">Planet: la Tierra casi todos los días</h2>
    <p>Planet opera cientos de satélites pequeños (<b>PlanetScope</b>) que fotografían casi toda la superficie terrestre a diario con unos 3 m de resolución, y la constelación <b>SkySat</b> para alta resolución bajo pedido. Sus datos se consultan con APIs: la <b>Data API</b> busca escenas por área, fecha y nubosidad; otras APIs ordenan, entregan o procesan.</p>
    <div class="note cyan small">ÓRBITA consulta Planet <b>desde el servidor</b>: la llave API vive como variable de entorno (por ejemplo en Render o Vercel) y nunca llega a tu navegador ni al repositorio.</div>
    <p class="src" style="margin-top:10px">Documentación: <a href="https://docs.planet.com" target="_blank" rel="noopener">docs.planet.com</a> · <a href="https://docs.planet.com/develop/authentication/" target="_blank" rel="noopener">autenticación</a> · <a href="https://docs.planet.com/develop/apis/data/" target="_blank" rel="noopener">Data API</a></p></div>
    <div class="card" id="pl"><p class="muted">Comprobando si el servidor tiene acceso a Planet…</p></div></div>
    <aside class="panel"><div class="card"><h3>Cómo obtener acceso</h3><ol class="small"><li>Crea una cuenta (hay prueba gratuita) o solicita el programa <a href="https://www.planet.com/industries/education-and-research/" target="_blank" rel="noopener">Educación e Investigación</a> con correo universitario.</li><li>Copia tu llave API desde tu cuenta de Planet.</li><li>En Render o Vercel agrega la variable <code>PLANET_API_KEY</code> (no la pegues en el código).</li><li>Reinicia el servicio y vuelve aquí.</li></ol></div>
    <div class="card"><h3>Ejemplo en Python</h3><pre><code>import os, requests
r = requests.post(
  "https://api.planet.com/data/v1/quick-search",
  auth=(os.environ["PL_API_KEY"], ""),
  json={"item_types": ["PSScene"],
        "filter": {"type": "AndFilter", "config": [
          {"type": "DateRangeFilter", "field_name": "acquired",
           "config": {"gte": "2024-04-01T00:00:00Z"}},
          {"type": "RangeFilter", "field_name": "cloud_cover",
           "config": {"lte": 0.1}}]}})
print(len(r.json()["features"]), "escenas")</code></pre><button class="btn sm" id="cp">Copiar</button></div></aside></div>`;
  $('#cp', tv).addEventListener('click', () => copy($('pre', tv).textContent));
  $('#pl', tv).innerHTML = '<h3>Búsqueda de escenas</h3><p class="muted small">Conectando con el servidor de ÓRBITA… si estaba en reposo puede tardar hasta un minuto.</p>';
  let ok = false; try { const r = await fetch(apiUrl('planet/status'), { cache: 'no-store' }); ok = r.ok && (await r.json()).configurado; } catch { ok = false; }
  const pl = $('#pl', tv);
  if (!ok) { pl.innerHTML = `<h3>Búsqueda de escenas</h3><div class="note">El servidor de ÓRBITA no tiene configurada una llave de Planet (o estás viendo la versión estática del sitio). Sigue los pasos de la derecha para activarla. Mientras tanto, usa las imágenes abiertas de NASA en "Comparar imágenes".</div>`; return; }
  pl.innerHTML = `<h3>Buscar escenas PlanetScope</h3><div class="grid2"><label class="field"><span>Área</span><select id="pa" class="input">${c.casosTierra.map((k) => `<option value="${k.id}">${esc(k.titulo)}</option>`).join('')}</select></label><label class="field"><span>Nubosidad máxima</span><select id="pc" class="input"><option value="0.1">10 %</option><option value="0.3">30 %</option><option value="0.6">60 %</option></select></label>
    <label class="field"><span>Desde</span><input id="pd1" type="date" class="input" value="2024-04-01"></label><label class="field"><span>Hasta</span><input id="pd2" type="date" class="input" value="2024-04-30"></label></div><button class="btn primary" id="pgo">Buscar</button><div id="pres" style="margin-top:12px"></div>`;
  $('#pgo', tv).addEventListener('click', async () => {
    const k = byId('casosTierra', $('#pa', tv).value); const out = $('#pres', tv); out.innerHTML = '<p class="muted">Buscando…</p>';
    try { const r = await fetch(apiUrl('planet/search'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bbox: k.bbox, desde: $('#pd1', tv).value, hasta: $('#pd2', tv).value, nubes: +$('#pc', tv).value }) }); const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status);
      out.innerHTML = j.escenas.length ? `<p class="small muted">${j.escenas.length} escenas (máximo 24).</p><div class="pf-grid">${j.escenas.map((s) => `<div class="card flat"><img src="${apiUrl('planet/thumb/')}${encodeURIComponent(s.tipo)}/${encodeURIComponent(s.id)}" alt="Vista previa ${esc(s.id)}" loading="lazy" style="width:100%;border-radius:8px;background:#0b1530;aspect-ratio:1;object-fit:cover"><p class="small" style="margin:8px 0 0"><b>${esc(s.fecha.slice(0, 16).replace('T', ' '))} UTC</b><br>Nubes: ${fmt(s.nubes * 100, 0)} % · Satélite ${esc(s.satelite || '—')}<br><span class="muted">${esc(s.id)}</span></p></div>`).join('')}</div>` : '<p class="muted">Sin escenas con esos filtros.</p>';
    } catch (e) { out.innerHTML = `<p class="note">No se pudo consultar Planet: ${esc(e.message)}</p>`; }
  });
}

// ---------------- Misiones de observación ----------------
function misiones(tv) {
  const c = content(); const ms = c.misiones.filter((m) => m.destino === 'tierra' && ['observacion-tierra', 'meteorologico'].includes(m.tipo));
  tv.innerHTML = `<div class="cards">${ms.map((m) => `<a class="card link" href="#/misiones?m=${m.id}"><div class="row between gap"><h3 style="margin:0">${esc(m.nombre)}</h3><span class="chip muted">${m.anio}</span></div><p class="small muted" style="margin:6px 0">${esc(m.instrumentos)}</p><p class="small" style="margin:0">${esc(m.objetivo)}</p></a>`).join('')}</div>`;
}
