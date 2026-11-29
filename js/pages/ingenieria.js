// Laboratorio de ingeniería: CubeSat 3D, rueda de reacción (PID), filtro de Kalman, diseñador de misión,
// mecánica orbital, presupuesto de enlace y ecuación del cohete. Todo es simulación educativa.
import { $, $$, esc, fmt, icons, md, plotLines, loop, clamp, rng, download, storage } from '../core/util.js';
import { complete, addPortfolio } from '../core/store.js';
import { THREE, createViewer, starfield, webglOK } from '../three/core.js';
import { cubesat } from '../three/models.js';
import { MU_EARTH, R_EARTH, vCirc, periodo, fraccionEclipse, hohmann, inclinacionSSO, vidaOrbital, fspl, slantRange } from '../labs/astro.js';

const LABS = [['cubesat', 'CubeSat 3D'], ['rueda', 'Rueda de reacción y PID'], ['kalman', 'Filtro de Kalman'], ['disenador', 'Diseñador de misión'], ['orbitas', 'Mecánica orbital'], ['enlace', 'Presupuesto de enlace'], ['cohete', 'Cohetes y Δv']];
let disposers = [];

export async function mount(el, params) {
  const lab = params.lab || 'cubesat';
  disposers.forEach((f) => f()); disposers = [];
  el.innerHTML = `<section class="wrap page-head"><div class="row between gap wrap"><div><h1 style="margin:0"><span style="color:var(--neon-green)">//</span> Laboratorio de ingeniería</h1><p class="lead" style="margin:6px 0 0">Diseña, configura y prueba en un entorno educativo e interactivo.</p></div><span class="sim-label">▶ Simulación educativa</span></div>
    <nav class="subnav" style="margin-top:16px">${LABS.map(([k, t]) => `<a href="#/ingenieria?lab=${k}" class="${lab === k ? 'on' : ''}">${t}</a>`).join('')}</nav></section><section class="wrap" id="lv"></section>`;
  const lv = $('#lv', el);
  ({ cubesat: cubesatLab, rueda, kalman, disenador, orbitas, enlace, cohete })[lab]?.(lv, params);
  return () => { disposers.forEach((f) => f()); disposers = []; };
}

// ======================= CubeSat 3D =======================
const SUBS = {
  aocs: ['AOCS / GNC', 'Control de actitud y navegación', 'Sensores (giroscopios, magnetómetro, sensores solares, rastreador de estrellas) y actuadores (ruedas de reacción, magnetorquers). Apunta la cámara y las antenas.', 'Precisión de apuntado: de ~10° (solo magnetorquers) a <0.1° (ruedas + rastreador de estrellas).'],
  energia: ['Energía (EPS)', 'Generación, almacenamiento y distribución', 'Paneles solares de triple unión (~29–30 % de eficiencia), baterías de ion litio y reguladores. Debe sobrevivir a cada eclipse.', 'Un 3U típico genera de unos pocos a ~20 W según tenga paneles fijos o desplegables.'],
  com: ['Comunicaciones (TT&C)', 'Enlace de datos y telemetría', 'Radios UHF/VHF para telemetría y comandos; banda S o X para bajar imágenes. Antenas desplegables.', 'UHF ~9.6 kbps; banda S ~1 Mbps; banda X decenas de Mbps (con estaciones más grandes).'],
  carga: ['Carga útil', 'Sensor o experimento', 'La razón de ser de la misión: cámara, espectrómetro, experimento biológico, demostrador tecnológico…', 'Define casi todos los demás requisitos.'],
  obdh: ['Computadora (OBDH)', 'Procesamiento y manejo de datos', 'Ejecuta el software de vuelo, guarda datos, gestiona modos (seguro, nominal) y detecta fallas.', 'Debe tolerar reinicios y errores por radiación.'],
  estructura: ['Estructura', 'Soporta el lanzamiento', 'Rieles de aluminio que encajan en el desplegador; dimensiones fijadas por la especificación CubeSat.', '1U ≈ 10 × 10 × 11.35 cm.'],
  termico: ['Control térmico', 'Ni muy frío ni muy caliente', 'Recubrimientos, cintas, mantas multicapa y a veces calentadores para la batería.', 'La batería suele ser lo más sensible al frío.'],
};
function cubesatLab(lv) {
  const cfg = storage.get('cubesat:cfg') || { aocs: 'ruedas', energia: 'fijos', com: 'uhf', carga: 'rgb' };
  const checks = storage.get('cubesat:checks') || {};
  const CHK = [['mision', 'Definir misión educativa'], ['subs', 'Seleccionar subsistemas'], ['aocs', 'Configurar AOCS / GNC'], ['rueda', 'Probar la rueda de reacción'], ['3ejes', 'Simular control de actitud (3 ejes)'], ['energia', 'Revisar presupuesto de energía'], ['doc', 'Documentar el diseño']];
  lv.innerHTML = `<div class="split"><div class="panel">
    <div class="card"><div class="row between gap wrap"><h2 style="margin:0">${icons.sat.replace('<svg', '<svg width="30" style="display:inline;vertical-align:middle;color:var(--neon-green)"')} Diseña tu CubeSat</h2><div class="seg" id="u"><button data-u="1" class="on">1U</button><button data-u="3">3U</button></div></div>
      <div class="viz" id="cv3" style="height:430px;margin-top:12px"><div class="hud"><span class="chip">CubeSat <b id="ulbl">1U</b> · 10 × 10 × <span id="ulen">10</span> cm</span></div><div class="hud hud-r"><span class="chip muted hint-d">Arrastra para girar</span></div>
        <div class="legend" style="min-width:220px"><div class="ctrl"><label>Vista explosionada <output id="exo">0 %</output></label><input id="ex" type="range" min="0" max="100" value="0"></div></div></div></div>
    <div class="card"><h3>Subsistemas <span class="muted small">(selecciona para resaltar)</span></h3><div class="grid4" id="subs">${Object.entries(SUBS).slice(0, 4).map(([k, [t, s]]) => `<button class="card link flat" data-s="${k}" style="text-align:left;padding:14px;cursor:pointer;color:var(--text);font:inherit"><b>${t}</b><br><small class="muted">${s}</small></button>`).join('')}</div>
      <div class="row gap wrap" style="margin-top:10px">${Object.entries(SUBS).slice(4).map(([k, [t]]) => `<button class="btn sm" data-s="${k}">${t}</button>`).join('')}</div><div id="subinfo" class="note cyan" style="margin-top:12px">Toca un subsistema para ver qué hace y dónde está.</div></div>
    <div class="card"><div class="row between gap wrap"><h3 style="margin:0">Control de actitud (AOCS) · 3 ejes</h3><label class="switch" style="margin:0"><input type="checkbox" id="auto" checked><span></span> Control automático (PD)</label></div>
      <div class="grid2" style="margin-top:10px"><div class="panel">${['Alabeo (X)', 'Cabeceo (Y)', 'Guiñada (Z)'].map((t, i) => `<div class="ctrl"><label>${t} objetivo <output id="to${i}">0°</output></label><input type="range" id="tg${i}" min="-90" max="90" value="${[25, -15, 40][i]}"></div>`).join('')}</div>
      <div class="readout" id="att"></div></div>
      <div class="chart" style="height:180px;margin-top:10px"><canvas id="ap"></canvas></div>
      <div class="card flat" style="margin-top:10px"><div class="row between wrap gap"><b>Prueba la rueda de reacción (guiñada, modo manual)</b><div class="row gap"><button class="btn sm primary" id="wp">▶</button><button class="btn sm" id="ws">■</button></div></div>
        <div class="ctrl"><label>Velocidad de la rueda <output id="wo">0 rpm</output></label><input id="wr" type="range" min="-6000" max="6000" step="50" value="3000"></div><p class="small muted" style="margin:0">Al acelerar la rueda, el cuerpo gira en sentido contrario: el momento angular total se conserva.</p></div></div>
  </div>
  <aside class="panel">
    <div class="card"><h3>${icons.gear.replace('<svg', '<svg width="22" style="display:inline;vertical-align:middle"')} Configuración del CubeSat</h3>
      ${[['aocs', 'AOCS / GNC', [['ruedas', 'Ruedas de reacción (3 ejes) + rastreador de estrellas'], ['mtq', 'Solo magnetorquers'], ['pasivo', 'Pasivo (imán permanente)']]], ['energia', 'Energía', [['fijos', 'Paneles fijos + batería Li-ion'], ['despl', 'Paneles desplegables + batería Li-ion']]], ['com', 'Comunicaciones', [['uhf', 'UHF (telemetría, 9.6 kbps)'], ['s', 'Banda S (≈1 Mbps)'], ['x', 'Banda X (≈50 Mbps)']]], ['carga', 'Carga útil', [['rgb', 'Cámara RGB'], ['ms', 'Cámara multiespectral'], ['ir', 'Cámara térmica (LWIR)']]]].map(([k, t, o]) => `<label class="field"><span>${t}</span><select class="input" data-cfg="${k}">${o.map(([v, n]) => `<option value="${v}" ${cfg[k] === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`).join('')}
      <a class="btn primary" href="#/ingenieria?lab=disenador" style="width:100%">Calcular presupuestos ${icons.arrow}</a></div>
    <div class="card"><h3>Progreso del proyecto</h3><div class="row gap"><div class="meter grow"><i id="pm"></i></div><b id="pp"></b></div>
      <ul class="checklist" style="margin-top:12px">${CHK.map(([k, t]) => `<li><label><input type="checkbox" data-ck="${k}" ${checks[k] ? 'checked' : ''}> ${t}</label></li>`).join('')}</ul></div>
    <div class="card" style="border-color:var(--warm-orange)"><h3 style="color:var(--warm-orange)">⚠ Atención</h3><p class="small" style="margin:0">Ajusta los parámetros y verifica el consumo de energía antes de continuar con la simulación. Un CubeSat real requiere equipo, autorizaciones (frecuencias, licencia), pruebas ambientales, presupuesto y un lanzamiento contratado.</p></div>
  </aside></div>`;
  const updChecks = () => { const n = CHK.filter(([k]) => checks[k]).length; $('#pm', lv).style.width = (n / CHK.length) * 100 + '%'; $('#pp', lv).textContent = Math.round((n / CHK.length) * 100) + ' %'; storage.set('cubesat:checks', checks); };
  lv.addEventListener('change', (e) => { const k = e.target.dataset.ck; if (k) { checks[k] = e.target.checked; updChecks(); } const cf = e.target.dataset.cfg; if (cf) { cfg[cf] = e.target.value; storage.set('cubesat:cfg', cfg); checks.subs = true; if (cf === 'aocs') checks.aocs = true; $(`[data-ck=subs]`, lv).checked = true; updChecks(); } });
  updChecks();
  let model = null; let V = null;
  const body = { ang: [0, 0, 0], w: [0, 0, 0], ww: [0, 0, 0] }; const Ib = [0.0022, 0.0022, 0.0022]; const Iw = 2e-5, WMAX = 628, TMAX = 1e-3;
  let manual = false, manualTarget = 0; const hist = [];
  if (webglOK()) {
    V = createViewer($('#cv3', lv), { fov: 40 }); const { scene, camera, controls } = V; controls.minDistance = 2.2; controls.maxDistance = 9;
    scene.add(starfield(1500, 200)); scene.add(new THREE.AmbientLight('#b9a7ff', 0.55)); const d1 = new THREE.DirectionalLight('#ffffff', 2.4); d1.position.set(3, 4, 5); scene.add(d1); const d2 = new THREE.DirectionalLight('#49DDF2', 0.8); d2.position.set(-4, -2, -3); scene.add(d2);
    model = cubesat(); const holder = new THREE.Group(); holder.add(model.group); scene.add(holder);
    const ax = new THREE.AxesHelper(1.3); ax.material.transparent = true; ax.material.opacity = 0.7; holder.add(ax);
    camera.position.set(2.8, 2.0, 3.6);
    V.onFrame((dt, t) => {
      step(dt);
      holder.rotation.set((body.ang[0] * Math.PI) / 180, (body.ang[2] * Math.PI) / 180, (body.ang[1] * Math.PI) / 180, 'XYZ');
      if (model.wheel) model.wheel.rotation.y += body.ww[2] * dt * 0.02 + 0.02;
      scene.children.forEach((o) => o.userData.tick?.(dt, t));
    });
    disposers.push(() => V.dispose());
  } else { const tk = loop(step); disposers.push(() => tk.stop()); }
  function step(dt) {
    dt = Math.min(dt, 0.05);
    for (let i = 0; i < 3; i++) {
      let tau = 0;
      if (manual && i === 2) { const target = manualTarget; const dw = clamp(target - body.ww[2], -TMAX / Iw * dt, TMAX / Iw * dt); body.ww[2] += dw; body.w[2] -= (Iw * dw) / Ib[2]; body.ang[2] += (body.w[2] * 180) / Math.PI * dt; continue; }
      if ($('#auto', lv)?.checked) { const tgt = +$('#tg' + i, lv).value; const e = ((tgt - body.ang[i]) * Math.PI) / 180; tau = clamp(0.0018 * e - 0.0042 * body.w[i], -TMAX, TMAX); }
      const wNew = body.ww[i] - (tau / Iw) * dt; if (Math.abs(wNew) > WMAX) tau = 0; else body.ww[i] = wNew;
      body.w[i] += (tau / Ib[i]) * dt; body.ang[i] += ((body.w[i] * 180) / Math.PI) * dt;
      body.ang[i] = ((body.ang[i] + 540) % 360) - 180;
    }
    hist.push([performance.now() / 1000, ...body.ang]); while (hist.length && hist[hist.length - 1][0] - hist[0][0] > 120) hist.shift();
    updHUD();
  }
  let lastH = 0;
  function updHUD() {
    const now = performance.now(); if (now - lastH < 120) return; lastH = now;
    ['to0', 'to1', 'to2'].forEach((id, i) => ($('#' + id, lv).textContent = $('#tg' + i, lv).value + '°'));
    $('#att', lv).innerHTML = ['Alabeo (X)', 'Cabeceo (Y)', 'Guiñada (Z)'].map((t, i) => `<div><small>${t}</small><b>${body.ang[i] >= 0 ? '+' : ''}${fmt(body.ang[i], 1)}°</b></div>`).join('') + `<div class="${Math.abs(body.ww[2]) > WMAX * 0.95 ? 'bad' : ''}"><small>Rueda Z</small><b>${fmt((body.ww[2] * 60) / (2 * Math.PI), 0)} rpm</b></div>`;
    const t0 = hist[0]?.[0] || 0; const cols = ['#49DDF2', '#B7FF3C', '#FFB454'];
    plotLines($('#ap', lv), cols.map((c, k) => ({ color: c, data: hist.map((h) => [h[0] - t0, h[k + 1]]) })), { yr: [-100, 100], xl: 's', yl: 'Actitud vs. tiempo (X cian · Y verde · Z naranja)', grid: 4 });
  }
  const setU = (u) => { $$('#u button', lv).forEach((b) => b.classList.toggle('on', +b.dataset.u === u)); $('#ulbl', lv).textContent = u + 'U'; $('#ulen', lv).textContent = u * 10; model?.setU(u); if (u === 3) { Ib[0] = Ib[1] = 0.0333; Ib[2] = 0.0067; } else Ib.fill(0.0022); };
  $('#u', lv).addEventListener('click', (e) => { const b = e.target.closest('[data-u]'); if (b) setU(+b.dataset.u); });
  $('#ex', lv).addEventListener('input', (e) => { model?.setExplode(e.target.value / 100); $('#exo', lv).textContent = e.target.value + ' %'; });
  lv.addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (!b) return; const k = b.dataset.s; const [t, s, d, n] = SUBS[k]; model?.highlight(k); $('#subinfo', lv).innerHTML = `<b>${t}</b> — ${s}. ${d}<br><span class="muted">${n}</span>`; $$('[data-s]', lv).forEach((x) => (x.style.borderColor = x === b ? 'var(--neon-green)' : '')); });
  $('#wr', lv).addEventListener('input', (e) => { $('#wo', lv).textContent = fmt(e.target.value) + ' rpm'; if (manual) manualTarget = (e.target.value * 2 * Math.PI) / 60; });
  $('#wo', lv).textContent = '3,000 rpm';
  $('#wp', lv).addEventListener('click', () => { manual = true; $('#auto', lv).checked = false; manualTarget = (+$('#wr', lv).value * 2 * Math.PI) / 60; checks.rueda = true; $('[data-ck=rueda]', lv).checked = true; updChecks(); });
  $('#ws', lv).addEventListener('click', () => { manual = false; manualTarget = 0; });
  $('#auto', lv).addEventListener('change', (e) => { if (e.target.checked) { manual = false; checks['3ejes'] = true; $('[data-ck="3ejes"]', lv).checked = true; updChecks(); } });
}

// ======================= Rueda de reacción (1 eje) =======================
function rueda(lv) {
  lv.innerHTML = `<div class="split"><div class="panel"><div class="card"><h2>Un eje, una rueda, un controlador</h2><div class="viz" style="height:300px"><canvas id="rc"></canvas></div>
    <div class="chart" style="height:220px;margin-top:12px"><canvas id="rp"></canvas></div><div class="readout" id="rm" style="margin-top:10px"></div></div></div>
    <aside class="panel"><div class="card"><h3>Controlador</h3>
      <div class="ctrl"><label>Ángulo objetivo <output id="o-t"></output></label><input id="k-t" type="range" min="-180" max="180" value="90"></div>
      <div class="ctrl"><label>Kp (proporcional) <output id="o-p"></output></label><input id="k-p" type="range" min="0" max="0.02" step="0.0002" value="0.004"></div>
      <div class="ctrl"><label>Ki (integral) <output id="o-i"></output></label><input id="k-i" type="range" min="0" max="0.002" step="0.00002" value="0"></div>
      <div class="ctrl"><label>Kd (derivativo) <output id="o-d"></output></label><input id="k-d" type="range" min="0" max="0.03" step="0.0002" value="0.009"></div>
      <div class="ctrl"><label>Par de perturbación <output id="o-x"></output></label><input id="k-x" type="range" min="0" max="0.0002" step="0.000005" value="0"></div>
      <div class="row gap wrap"><button class="btn primary sm" id="go">Reiniciar y ejecutar</button><button class="btn sm" id="pre">Ajuste sugerido</button></div></div>
      <div class="card tec"><div class="tec-box">${md('Modelo: I_b·θ̈ = τ_c + τ_d, con τ_c = −(par de la rueda) limitado a ±1 mN·m y la rueda saturando a ±6,000 rpm (I_w = 2×10⁻⁵ kg·m², I_b = 0.0022 kg·m², un CubeSat 1U). PID continuo con integración por pasos de 10 ms. Con perturbación constante, el término integral elimina el error estacionario… hasta que la rueda se satura.')}</div></div>
      <div class="note small">Reto: llega a 90° en menos de 20 s con sobrepaso menor a 5°.</div></aside></div>`;
  const P = { t: 90, p: 0.004, i: 0, d: 0.009, x: 0 };
  const ids = { t: ['k-t', 'o-t', (v) => v + '°'], p: ['k-p', 'o-p', (v) => (+v).toFixed(4)], i: ['k-i', 'o-i', (v) => (+v).toFixed(5)], d: ['k-d', 'o-d', (v) => (+v).toFixed(4)], x: ['k-x', 'o-x', (v) => fmt(v * 1e6, 0) + ' µN·m'] };
  const read = () => Object.entries(ids).forEach(([k, [i, o, f]]) => { P[k] = +$('#' + i, lv).value; $('#' + o, lv).textContent = f($('#' + i, lv).value); });
  lv.addEventListener('input', read); read();
  const Ib = 0.0022, Iw = 2e-5, WMAX = 628, TMAX = 0.001;
  let S, data, L;
  const reset = () => { S = { th: 0, w: 0, ww: 0, ie: 0, t: 0, sat: false }; data = { th: [], ww: [] }; };
  const run = () => {
    reset(); L?.stop();
    L = loop((dtr) => { for (let k = 0; k < 6 && S.t < 60; k++) { const dt = 0.01; const e = ((P.t - S.th) * Math.PI) / 180; S.ie += e * dt; let tau = clamp(P.p * e + P.i * S.ie - P.d * S.w, -TMAX, TMAX); const wn = S.ww - (tau / Iw) * dt; if (Math.abs(wn) > WMAX) { tau = 0; S.sat = true; } else S.ww = wn; S.w += ((tau + P.x) / Ib) * dt; S.th += ((S.w * 180) / Math.PI) * dt; S.t += dt; if (Math.round(S.t * 100) % 5 === 0) { data.th.push([S.t, S.th]); data.ww.push([S.t, (S.ww * 60) / (2 * Math.PI) / 100]); } } draw(); });
  };
  const metrics = () => { const th = data.th; if (!th.length) return {}; const tgt = P.t; const max = tgt >= 0 ? Math.max(...th.map((p) => p[1])) : Math.min(...th.map((p) => p[1])); const over = Math.abs(max - tgt); let ts = null; for (let i = th.length - 1; i >= 0; i--) if (Math.abs(th[i][1] - tgt) > Math.max(2, Math.abs(tgt) * 0.02)) { ts = th[i + 1]?.[0] ?? null; break; } if (ts === null && th.length) ts = th[0][0]; return { over, ts: Math.abs(th.at(-1)[1] - tgt) <= Math.max(2, Math.abs(tgt) * 0.02) ? ts : null, err: th.at(-1)[1] - tgt }; };
  const cv = $('#rc', lv);
  function draw() {
    const d = Math.min(2, devicePixelRatio || 1); const W = cv.clientWidth, H = cv.clientHeight; cv.width = W * d; cv.height = H * d; const c = cv.getContext('2d'); c.scale(d, d); c.clearRect(0, 0, W, H);
    const cx = W * 0.38, cy = H / 2, s = Math.min(W, H) * 0.28;
    c.strokeStyle = 'rgba(183,255,60,.5)'; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos((-P.t * Math.PI) / 180) * s * 1.6, cy + Math.sin((-P.t * Math.PI) / 180) * s * 1.6); c.stroke(); c.setLineDash([]);
    c.save(); c.translate(cx, cy); c.rotate((-S.th * Math.PI) / 180); c.fillStyle = '#2B214A'; c.strokeStyle = '#B79BFF'; c.lineWidth = 2; c.fillRect(-s * 0.6, -s * 0.6, s * 1.2, s * 1.2); c.strokeRect(-s * 0.6, -s * 0.6, s * 1.2, s * 1.2);
    c.fillStyle = '#1e2f8a'; c.fillRect(s * 0.6, -s * 0.25, s * 0.9, s * 0.5); c.fillRect(-s * 1.5, -s * 0.25, s * 0.9, s * 0.5);
    c.fillStyle = '#49DDF2'; c.beginPath(); c.arc(s * 0.6, 0, 5, 0, 7); c.fill();
    c.rotate(S.ww * 0.05 * (performance.now() / 1000)); c.strokeStyle = '#B7FF3C'; c.beginPath(); c.arc(0, 0, s * 0.35, 0, 7); c.stroke(); c.beginPath(); c.moveTo(-s * 0.35, 0); c.lineTo(s * 0.35, 0); c.stroke(); c.restore();
    const Hw = Iw * S.ww * 1000, Hb = Ib * S.w * 1000, x0 = W * 0.74, bw = 26, mh = H * 0.36, sc = mh / 13;
    [['Rueda', Hw, '#B7FF3C'], ['Cuerpo', Hb, '#49DDF2'], ['Total', Hw + Hb, '#FF61C7']].forEach(([n, v, col], i) => { const x = x0 + i * (bw + 14); c.fillStyle = col; c.fillRect(x, cy - Math.max(0, v) * sc, bw, Math.abs(v) * sc); c.fillStyle = '#C4BADB'; c.font = '11px Inter'; c.fillText(n, x - 4, H - 12); });
    c.fillStyle = '#C4BADB'; c.fillText('Momento angular (mN·m·s)', x0 - 10, 18); c.strokeStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.moveTo(x0 - 6, cy); c.lineTo(x0 + 3 * (bw + 14), cy); c.stroke();
    plotLines($('#rp', lv), [{ color: '#B7FF3C', data: data.th }, { color: '#FFB454', data: data.ww, dash: [4, 4] }, { color: 'rgba(255,255,255,.4)', data: [[0, P.t], [60, P.t]], dash: [2, 6] }], { xr: [0, 60], yr: [Math.min(-20, P.t * 1.4, -70), Math.max(20, P.t * 1.4, 70)], xl: 's', yl: 'ángulo (°) · rueda (rpm/100, punteada)' });
    const m = metrics();
    $('#rm', lv).innerHTML = `<div><small>Tiempo</small><b>${fmt(S.t, 1)} s</b></div><div class="${m.over > 5 ? 'warn' : 'ok'}"><small>Sobrepaso</small><b>${fmt(m.over || 0, 1)}°</b></div><div class="${m.ts && m.ts < 20 ? 'ok' : ''}"><small>Asentamiento (±2 %)</small><b>${m.ts ? fmt(m.ts, 1) + ' s' : '—'}</b></div><div><small>Error actual</small><b>${fmt(m.err || 0, 2)}°</b></div><div class="${S.sat ? 'bad' : 'ok'}"><small>Rueda</small><b>${S.sat ? 'SATURADA' : fmt((S.ww * 60) / (2 * Math.PI), 0) + ' rpm'}</b></div>`;
    if (S.t >= 59.9 && m.ts && m.ts < 20 && m.over < 5 && Math.abs(P.t) >= 60) complete('lab:pid', 'lab', 60, 'Sintonizaste un controlador de actitud');
  }
  $('#go', lv).addEventListener('click', run);
  $('#pre', lv).addEventListener('click', () => { $('#k-p', lv).value = 0.0036; $('#k-d', lv).value = 0.0098; $('#k-i', lv).value = 0; read(); run(); });
  run(); disposers.push(() => L?.stop());
}

// ======================= Filtro de Kalman =======================
function kalman(lv) {
  lv.innerHTML = `<div class="split"><div class="card"><h2>Fusión de sensores para estimar actitud</h2><p class="muted small">Un giroscopio mide la velocidad de giro con un sesgo que deriva; un rastreador de estrellas mide el ángulo con ruido y solo de vez en cuando. El filtro de Kalman estima el ángulo <i>y</i> el sesgo.</p>
    <div class="chart" style="height:300px"><canvas id="kc"></canvas></div><div class="chart" style="height:160px;margin-top:8px"><canvas id="ke"></canvas></div><div class="readout" id="kr" style="margin-top:10px"></div></div>
    <aside class="panel"><div class="card">
      <div class="ctrl"><label>Sesgo del giroscopio <output id="o1"></output></label><input id="g1" type="range" min="0" max="0.5" step="0.01" value="0.15"></div>
      <div class="ctrl"><label>Ruido del giroscopio (σ) <output id="o2"></output></label><input id="g2" type="range" min="0.01" max="0.5" step="0.01" value="0.08"></div>
      <div class="ctrl"><label>Ruido del rastreador (σ) <output id="o3"></output></label><input id="g3" type="range" min="0.05" max="3" step="0.05" value="0.8"></div>
      <div class="ctrl"><label>Intervalo de medición estelar <output id="o4"></output></label><input id="g4" type="range" min="0.2" max="10" step="0.2" value="2"></div>
      <div class="ctrl"><label>Confianza en el modelo (Q) <output id="o5"></output></label><input id="g5" type="range" min="-3" max="2" step="0.1" value="0"></div>
      <button class="btn primary sm" id="kn">Nueva corrida (otro ruido)</button></div>
      <div class="card"><p class="small"><span style="color:#fff">━</span> verdad · <span style="color:#FF61C7">━</span> solo giroscopio · <span style="color:#FFB454">●</span> rastreador · <span style="color:#B7FF3C">━</span> Kalman</p></div>
      <div class="card tec"><div class="tec-box">${md('Estado x = [θ, b]. Predicción: θ⁻ = θ + (ω_m − b)Δt, b⁻ = b; F = [[1, −Δt],[0, 1]]; P⁻ = F·P·Fᵀ + Q, con Q = diag(σ_g²Δt², σ_b²Δt)·10^q. Actualización cuando llega la medición: K = P⁻Hᵀ(HP⁻Hᵀ + R)⁻¹, H = [1, 0], R = σ_s².')}</div></div></aside></div>`;
  let seed = 7;
  const run = () => {
    const bias = +$('#g1', lv).value, sg = +$('#g2', lv).value, ss = +$('#g3', lv).value, iv = +$('#g4', lv).value, q = 10 ** +$('#g5', lv).value;
    $('#o1', lv).textContent = bias.toFixed(2) + ' °/s'; $('#o2', lv).textContent = sg.toFixed(2) + ' °/s'; $('#o3', lv).textContent = ss.toFixed(2) + '°'; $('#o4', lv).textContent = iv.toFixed(1) + ' s'; $('#o5', lv).textContent = '×10^' + (+$('#g5', lv).value).toFixed(1);
    const R = rng(seed); const g = () => { let u = 0, v = 0; while (!u) u = R(); v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    const dt = 0.1, T = 120; let th = 0, b = bias, thG = 0; let x = [0, 0], Pm = [[10, 0], [0, 1]]; const sb = 0.002;
    const Tr = [], Gy = [], St = [], Kf = [], Ek = [], Eg = []; let nextS = 0; let se2k = 0, se2g = 0, n = 0;
    for (let t = 0; t <= T; t += dt) {
      const w = 2 * Math.sin(0.08 * t) + 1.2 * Math.sin(0.23 * t); th += w * dt; b += sb * Math.sqrt(dt) * g(); const wm = w + b + sg * g();
      thG += wm * dt;
      x = [x[0] + (wm - x[1]) * dt, x[1]]; const F = [[1, -dt], [0, 1]]; const Q = [[sg * sg * dt * dt * q, 0], [0, sb * sb * dt * q]];
      const FP = [[F[0][0] * Pm[0][0] + F[0][1] * Pm[1][0], F[0][0] * Pm[0][1] + F[0][1] * Pm[1][1]], [Pm[1][0], Pm[1][1]]];
      Pm = [[FP[0][0] * F[0][0] + FP[0][1] * F[0][1] + Q[0][0], FP[0][1] * F[1][1]], [FP[1][0] * F[0][0] + FP[1][1] * F[0][1], FP[1][1] + Q[1][1]]];
      if (t >= nextS) { nextS += iv; const z = th + ss * g(); St.push([t, z]); const S = Pm[0][0] + ss * ss; const K = [Pm[0][0] / S, Pm[1][0] / S]; const y = z - x[0]; x = [x[0] + K[0] * y, x[1] + K[1] * y]; Pm = [[(1 - K[0]) * Pm[0][0], (1 - K[0]) * Pm[0][1]], [Pm[1][0] - K[1] * Pm[0][0], Pm[1][1] - K[1] * Pm[0][1]]]; }
      if (Math.round(t * 10) % 3 === 0) { Tr.push([t, th]); Gy.push([t, thG]); Kf.push([t, x[0]]); Ek.push([t, x[0] - th]); Eg.push([t, thG - th]); }
      se2k += (x[0] - th) ** 2; se2g += (thG - th) ** 2; n++;
    }
    const all = [...Tr, ...Kf].map((p) => p[1]); const lo = Math.min(...all) - 5, hi = Math.max(...all) + 5;
    plotLines($('#kc', lv), [{ color: '#FF61C7', data: Gy, width: 1.5 }, { color: '#ffffff', data: Tr }, { color: '#B7FF3C', data: Kf, width: 2.4 }], { xr: [0, T], yr: [lo, hi], xl: 's', yl: 'ángulo (°)' });
    const c = $('#kc', lv).getContext('2d'); const W = $('#kc', lv).clientWidth, H = $('#kc', lv).clientHeight; c.fillStyle = '#FFB454'; St.forEach(([t, z]) => { const X = 44 + (t / T) * (W - 54), Y = H - 28 - ((z - lo) / (hi - lo)) * (H - 38); c.beginPath(); c.arc(X, Y, 2.6, 0, 7); c.fill(); });
    plotLines($('#ke', lv), [{ color: '#FF61C7', data: Eg, width: 1.3 }, { color: '#B7FF3C', data: Ek }], { xr: [0, T], yr: [-Math.max(4, ss * 3), Math.max(4, ss * 3)], xl: 's', yl: 'error (°)' });
    const rk = Math.sqrt(se2k / n), rg = Math.sqrt(se2g / n);
    $('#kr', lv).innerHTML = `<div class="bad"><small>Error RMS solo giroscopio</small><b>${fmt(rg, 2)}°</b></div><div><small>σ del rastreador</small><b>${fmt(ss, 2)}°</b></div><div class="ok"><small>Error RMS Kalman</small><b>${fmt(rk, 2)}°</b></div><div><small>Sesgo estimado / real</small><b>${fmt(x[1], 3)} / ${fmt(b, 3)}</b></div>`;
    if (rk < ss * 0.6) complete('lab:kalman', 'lab', 60, 'Tu filtro supera al mejor sensor');
  };
  lv.addEventListener('input', run); $('#kn', lv).addEventListener('click', () => { seed++; run(); });
  const ro = new ResizeObserver(run); ro.observe($('#kc', lv)); disposers.push(() => ro.disconnect());
}

// ======================= Diseñador de misión =======================
const PAYLOADS = { rgb: { n: 'Cámara RGB', m: 0.3, p: 1.5, u: 0.5, pitch: 3.45e-6, f: 0.08, px: 2048, bands: 3, bits: 10 }, ms: { n: 'Cámara multiespectral VNIR', m: 0.6, p: 3, u: 1, pitch: 5.5e-6, f: 0.15, px: 2048, bands: 5, bits: 12 }, ir: { n: 'Cámara térmica LWIR (microbolómetro)', m: 0.5, p: 2.5, u: 1, pitch: 17e-6, f: 0.05, px: 640, bands: 1, bits: 14 } };
const RADIOS = { uhf: { n: 'UHF', rate: 9.6e3, p: 2.5, m: 0.1 }, s: { n: 'Banda S', rate: 1e6, p: 5, m: 0.2 }, x: { n: 'Banda X', rate: 50e6, p: 12, m: 0.35 } };
const AOCS = { ruedas: { n: 'Ruedas + rastreador de estrellas', m: 0.45, p: 1.6, apunt: 0.1, u: 0.5 }, mtq: { n: 'Magnetorquers', m: 0.15, p: 0.4, apunt: 10, u: 0.2 }, pasivo: { n: 'Pasivo (imán)', m: 0.05, p: 0, apunt: 25, u: 0.1 } };
function disenador(lv) {
  const cfg = storage.get('cubesat:cfg') || {};
  const d = { objetivo: 'deteccion', formato: 3, h: 500, orbita: 'sso', carga: cfg.carga || 'ir', energia: cfg.energia || 'despl', bat: 40, com: cfg.com || 's', aocs: cfg.aocs || 'ruedas', imagenes: 40, estaciones: 1, nombre: 'Misión de detección de incendios' };
  const sel = (k, opts) => `<select class="input" data-k="${k}">${opts.map(([v, t]) => `<option value="${v}" ${String(d[k]) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  lv.innerHTML = `<div class="note" style="margin-bottom:14px"><b>Simulación educativa.</b> Los modelos son simplificados y las cifras de costo son ficticias. Un CubeSat real requiere equipo, licencia de frecuencias, autorizaciones, pruebas ambientales, presupuesto y un lanzamiento.</div>
  <div class="split"><div class="panel">
    <div class="card"><h3>1 · Objetivo</h3><label class="field"><span>Nombre de la misión</span><input class="input" data-k="nombre" value="${esc(d.nombre)}" maxlength="60"></label>${sel('objetivo', [['deteccion', 'Detección temprana de incendios'], ['cicatrices', 'Mapeo de áreas quemadas'], ['humo', 'Seguimiento de humo y calidad del aire']])}</div>
    <div class="card"><h3>2 · Formato y órbita</h3><div class="grid2"><label class="field"><span>Formato</span>${sel('formato', [[1, '1U'], [3, '3U'], [6, '6U']])}</label><label class="field"><span>Tipo de órbita</span>${sel('orbita', [['sso', 'Heliosíncrona (hora local fija)'], ['iss', 'Inclinada 51.6° (desde la ISS)']])}</label></div><div class="ctrl"><label>Altitud <output data-o="h"></output></label><input type="range" data-k="h" min="350" max="800" step="10" value="${d.h}"></div></div>
    <div class="card"><h3>3 · Carga útil</h3>${sel('carga', Object.entries(PAYLOADS).map(([k, v]) => [k, v.n]))}<div class="ctrl" style="margin-top:10px"><label>Imágenes por día <output data-o="imagenes"></output></label><input type="range" data-k="imagenes" min="1" max="200" value="${d.imagenes}"></div></div>
    <div class="card"><h3>4 · Energía</h3><div class="grid2"><label class="field"><span>Paneles</span>${sel('energia', [['fijos', 'Fijos en las caras'], ['despl', 'Desplegables']])}</label><label class="field"><span>Batería</span>${sel('bat', [[10, '10 Wh'], [20, '20 Wh'], [40, '40 Wh'], [80, '80 Wh']])}</label></div></div>
    <div class="card"><h3>5 · Comunicaciones y control</h3><div class="grid2"><label class="field"><span>Enlace de bajada</span>${sel('com', Object.entries(RADIOS).map(([k, v]) => [k, v.n]))}</label><label class="field"><span>Estaciones terrenas</span>${sel('estaciones', [[1, '1 (México)'], [2, '2'], [4, '4 (red comercial)']])}</label></div><label class="field"><span>Control de actitud</span>${sel('aocs', Object.entries(AOCS).map(([k, v]) => [k, v.n]))}</label></div>
  </div><aside class="panel" id="out"></aside></div>`;
  const calc = () => {
    const P = PAYLOADS[d.carga], Rr = RADIOS[d.com], A = AOCS[d.aocs]; const h = +d.h, U = +d.formato;
    const a = R_EARTH + h, T = periodo(a) / 60, v = vCirc(h), ecl = fraccionEclipse(h), tEcl = T * ecl;
    const inc = d.orbita === 'sso' ? inclinacionSSO(h) : 51.6; const orbsDay = 1440 / T;
    const gsd = (h * 1000 * P.pitch) / P.f, swath = (gsd * P.px) / 1000;
    const access = swath + 2 * h * Math.tan((30 * Math.PI) / 180) * (A.apunt < 1 ? 1 : 0);
    const revisit = (40075 * Math.cos((20 * Math.PI) / 180)) / (orbsDay * Math.max(swath, access)) * (d.orbita === 'iss' ? 0.8 : 1);
    const faceA = 0.01 * (U === 1 ? 1 : U === 3 ? 3 : 6), area = d.energia === 'despl' ? faceA * (U === 1 ? 2 : 3.2) : faceA * 1.3;
    const pGen = area * 1361 * 0.295 * (d.energia === 'despl' ? 0.62 : 0.42) * (1 - ecl) * 0.85;
    const contact = (d.estaciones * 4 * 8) / 60; const txDuty = contact / 24; const payDuty = Math.min(0.5, (d.imagenes * 15) / 86400 * 4 + 0.05);
    const pBase = 0.4 + 0.2 + A.p + 0.3; const pLoad = pBase + P.p * payDuty + Rr.p * txDuty;
    const eEcl = (pBase + P.p * payDuty) * (tEcl / 60); const dod = eEcl / d.bat;
    const imgMB = (P.px * P.px * P.bands * P.bits) / 8 / 1e6 / 2; const dataGen = d.imagenes * imgMB; const dataDown = (Rr.rate * contact * 3600 * 0.7) / 8 / 1e6;
    const massLim = { 1: 2, 3: 6, 6: 12 }[U]; const mStruct = 0.12 * U + 0.1, mEps = 0.15 + area * 1.4 + d.bat * 0.006; const mass = (mStruct + mEps + P.m + Rr.m + A.m + 0.1 + 0.08) * 1.2;
    const vol = P.u + A.u + 0.3 + 0.25 + (d.bat > 40 ? 0.3 : 0.15) + (d.com === 'x' ? 0.3 : 0.1);
    const life = vidaOrbital(h); const lifeLong = h >= 550;
    const cost = 60 * U + { rgb: 30, ms: 90, ir: 120 }[d.carga] + { uhf: 8, s: 35, x: 90 }[d.com] + { ruedas: 70, mtq: 15, pasivo: 3 }[d.aocs] + mass * 30 + d.estaciones * 20;
    const warns = [];
    if (pGen < pLoad * 1.2) warns.push(['bad', `Balance de energía insuficiente: generas ${fmt(pGen, 1)} W y consumes ${fmt(pLoad, 1)} W en promedio (se busca ≥ 20 % de margen).`]);
    if (dod > 0.3) warns.push(['warn', `La batería se descarga ${fmt(dod * 100, 0)} % en cada eclipse; por encima de ~30 % se degrada rápido en miles de ciclos.`]);
    if (mass > massLim) warns.push(['bad', `Masa estimada ${fmt(mass, 2)} kg supera el límite típico de ${massLim} kg para ${U}U (verifica la especificación del desplegador).`]);
    if (vol > U) warns.push(['bad', `El volumen estimado (${fmt(vol, 1)}U) no cabe en ${U}U.`]);
    if (dataGen > dataDown) warns.push(['warn', `Generas ${fmt(dataGen, 0)} MB/día pero solo bajas ${fmt(dataDown, 0)} MB/día: necesitas más estaciones, mejor radio o procesar a bordo (enviar solo alertas).`]);
    if (A.apunt > 2 && gsd < 60) warns.push(['warn', `Con ${A.n.toLowerCase()} (~${A.apunt}° de apuntado) una cámara de ${fmt(gsd, 0)} m/píxel no apuntará con precisión al objetivo.`]);
    if (d.objetivo === 'deteccion' && d.carga !== 'ir') warns.push(['warn', 'Para detectar fuego activo conviene el infrarrojo (térmico o medio): en visible el humo y las nubes ocultan la señal.']);
    if (lifeLong) warns.push(['warn', `A ${h} km la vida orbital natural es de ${life}: para cumplir reglas como la de 5 años de la FCC (EE. UU.) necesitarías un dispositivo de desorbitación.`]);
    if (gsd > 300) warns.push(['warn', `Con ${fmt(gsd, 0)} m/píxel solo verás incendios grandes; considera una óptica de mayor focal.`]);
    const R = { d: { ...d }, T, v, inc, ecl, tEcl, gsd, swath, revisit, pGen, pLoad, dod, dataGen, dataDown, mass, massLim, vol, life, cost, warns };
    const row = (t, val, cls = '') => `<div class="${cls}"><small>${t}</small><b>${val}</b></div>`;
    $('#out', lv).innerHTML = `<div class="card" style="border-color:var(--neon-green)"><span class="sim-label">Ficha de misión</span><h2 style="margin:10px 0 4px">${esc(d.nombre)}</h2><p class="muted small">CubeSat ${U}U · ${PAYLOADS[d.carga].n} · ${RADIOS[d.com].n} · ${AOCS[d.aocs].n}</p>
      <h3>Órbita</h3><div class="readout">${row('Periodo', fmt(T, 1) + ' min')}${row('Velocidad', fmt(v, 2) + ' km/s')}${row('Inclinación', fmt(inc, 1) + '°')}${row('Eclipse máx.', fmt(tEcl, 0) + ' min')}${row('Vida orbital', life, lifeLong ? 'warn' : 'ok')}</div>
      <h3>Imagen</h3><div class="readout">${row('Resolución (GSD)', fmt(gsd, 1) + ' m')}${row('Ancho de barrido', fmt(swath, 1) + ' km')}${row('Revisita aprox. (20°N)', fmt(revisit, 1) + ' días')}</div>
      <h3>Presupuestos</h3><div class="readout">${row('Energía generada', fmt(pGen, 1) + ' W', pGen >= pLoad * 1.2 ? 'ok' : 'bad')}${row('Consumo promedio', fmt(pLoad, 1) + ' W')}${row('Descarga en eclipse', fmt(dod * 100, 0) + ' %', dod > 0.3 ? 'warn' : 'ok')}${row('Masa (+20 %)', fmt(mass, 2) + ' / ' + massLim + ' kg', mass > massLim ? 'bad' : 'ok')}${row('Volumen', fmt(vol, 1) + ' / ' + U + 'U', vol > U ? 'bad' : 'ok')}${row('Datos generados', fmt(dataGen, 0) + ' MB/día')}${row('Datos descargables', fmt(dataDown, 0) + ' MB/día', dataDown >= dataGen ? 'ok' : 'warn')}${row('Costo ficticio', 'USD ' + fmt(cost, 0) + ' k')}</div>
      <h3>Alertas de diseño (${warns.length})</h3>${warns.length ? warns.map(([k, t]) => `<div class="note ${k === 'bad' ? '' : 'cyan'} small" style="margin-bottom:6px;${k === 'bad' ? 'border-color:#ff6f8a;background:rgba(255,111,138,.08)' : ''}">${esc(t)}</div>`).join('') : '<div class="note green small">Diseño consistente con los modelos simplificados. Siguiente: plan de pruebas.</div>'}
      <h3>Plan de pruebas</h3><ul class="small">${['Pruebas funcionales de cada subsistema (en mesa)', 'Integración y prueba de "satélite plano"', 'Vibración y choque según el lanzador', 'Termovacío con ciclos', 'Compatibilidad electromagnética', 'Despliegue de paneles y antenas', 'Pruebas de comunicación de extremo a extremo con la estación terrena', 'Prueba de "día en la vida" con el software de vuelo'].map((x) => `<li>${x}</li>`).join('')}</ul>
      <div class="row gap wrap"><button class="btn primary" id="save">Guardar en portafolio</button><button class="btn" id="md">Exportar (Markdown)</button></div>
      <div class="tec tec-box small" style="margin-top:12px">${md('GSD = h·p/f. Periodo T = 2π√(a³/μ). Eclipse = asin(R/(R+h))/π del periodo (peor caso, β = 0). Potencia = A·1361·η·cos̄·(1 − f_eclipse)·0.85. Datos = píxeles²·bandas·bits/8, compresión 2:1. Descarga = tasa·tiempo de contacto·0.7 (eficiencia). Inclinación heliosíncrona por J2.')}</div></div>`;
    $('#save', lv).onclick = () => { addPortfolio('cubesat', 'Diseño CubeSat · ' + d.nombre, R); complete('cubesat-diseno', 'ruta', 100, 'Construye un CubeSat'); };
    $('#md', lv).onclick = () => download(`mision-${d.nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`, toMarkdown(R), 'text/markdown');
    lv.querySelectorAll('[data-o]').forEach((o) => (o.textContent = o.dataset.o === 'h' ? d.h + ' km' : d[o.dataset.o]));
  };
  lv.addEventListener('input', (e) => { const k = e.target.dataset.k; if (!k) return; d[k] = e.target.type === 'range' || /^\d+$/.test(e.target.value) ? +e.target.value : e.target.value; calc(); });
  calc();
}
function toMarkdown(R) {
  const d = R.d; return `# ${d.nombre}\n\n> Simulación educativa de ÓRBITA. Cifras de costo ficticias; modelos simplificados.\n\n## Configuración\n- Formato: ${d.formato}U\n- Órbita: ${d.orbita === 'sso' ? 'heliosíncrona' : 'inclinada 51.6°'} a ${d.h} km (i = ${R.inc.toFixed(1)}°)\n- Carga útil: ${PAYLOADS[d.carga].n}\n- Enlace: ${RADIOS[d.com].n}, ${d.estaciones} estación(es)\n- Control de actitud: ${AOCS[d.aocs].n}\n\n## Resultados\n| Parámetro | Valor |\n|---|---|\n| Periodo | ${R.T.toFixed(1)} min |\n| Eclipse máximo | ${R.tEcl.toFixed(0)} min |\n| GSD | ${R.gsd.toFixed(1)} m |\n| Barrido | ${R.swath.toFixed(1)} km |\n| Revisita aprox. | ${R.revisit.toFixed(1)} días |\n| Energía generada / consumo | ${R.pGen.toFixed(1)} / ${R.pLoad.toFixed(1)} W |\n| Descarga de batería en eclipse | ${(R.dod * 100).toFixed(0)} % |\n| Masa con margen | ${R.mass.toFixed(2)} / ${R.massLim} kg |\n| Datos generados / descargables | ${R.dataGen.toFixed(0)} / ${R.dataDown.toFixed(0)} MB/día |\n| Vida orbital | ${R.life} |\n\n## Alertas\n${R.warns.map(([, t]) => `- ${t}`).join('\n') || '- Ninguna'}\n`;
}

// ======================= Mecánica orbital =======================
function orbitas(lv) {
  lv.innerHTML = `<div class="split"><div class="card"><h2>El cañón de Newton</h2><div class="viz" style="height:440px"><canvas id="nc"></canvas></div>
    <div class="grid2" style="margin-top:12px"><div class="ctrl"><label>Altura del cañón <output id="no1"></output></label><input id="nh" type="range" min="100" max="2000" step="10" value="400"></div><div class="ctrl"><label>Velocidad horizontal <output id="no2"></output></label><input id="nv" type="range" min="1" max="12" step="0.05" value="7.0"></div></div>
    <div class="row gap wrap"><button class="btn primary sm" id="nf">Disparar</button><button class="btn sm" id="nclr">Borrar trayectorias</button><span id="nres" class="small"></span></div><div class="readout" id="nr" style="margin-top:10px"></div></div>
    <aside class="panel"><div class="card"><h3>Transferencia de Hohmann</h3><div class="grid2"><label class="field"><span>Altitud inicial (km)</span><input id="h1" class="input" type="number" value="400" min="160"></label><label class="field"><span>Altitud final (km)</span><input id="h2" class="input" type="number" value="35786" min="160"></label></div>
      <div class="chips"><button class="btn sm" data-hh="400,35786">ISS → GEO</button><button class="btn sm" data-hh="500,20200">LEO → GNSS</button><button class="btn sm" data-hh="200,384400">LEO → distancia lunar</button></div><div class="readout" id="hr" style="margin-top:10px"></div></div>
    <div class="card"><h3>Calculadora de órbita circular</h3><div class="ctrl"><label>Altitud <output id="co"></output></label><input id="ca" type="range" min="200" max="1500" step="10" value="700"></div><div class="readout" id="cr"></div></div></aside></div>`;
  const cv = $('#nc', lv); const trails = []; let shot = null, L = null;
  const draw = () => {
    const d = Math.min(2, devicePixelRatio || 1); const W = cv.clientWidth, H = cv.clientHeight; cv.width = W * d; cv.height = H * d; const c = cv.getContext('2d'); c.scale(d, d);
    const sc = (Math.min(W, H) * 0.42) / (R_EARTH * 1.9); const cx = W / 2, cy = H / 2;
    c.fillStyle = '#05030c'; c.fillRect(0, 0, W, H); const g = c.createRadialGradient(cx - 30, cy - 30, 10, cx, cy, R_EARTH * sc); g.addColorStop(0, '#5fb0ff'); g.addColorStop(1, '#123a7a'); c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R_EARTH * sc, 0, 7); c.fill();
    c.strokeStyle = 'rgba(73,221,242,.25)'; c.beginPath(); c.arc(cx, cy, (R_EARTH + 100) * sc, 0, 7); c.stroke();
    const h = +$('#nh', lv).value; c.fillStyle = '#FFB454'; c.fillRect(cx - 3, cy - (R_EARTH + h) * sc - 3, 6, 6);
    [...trails, shot].filter(Boolean).forEach((tr, i) => { c.strokeStyle = tr === shot ? '#B7FF3C' : `hsla(${(i * 47) % 360},80%,70%,.55)`; c.lineWidth = 2; c.beginPath(); tr.pts.forEach(([x, y], k) => (k ? c.lineTo(cx + x * sc, cy + y * sc) : c.moveTo(cx + x * sc, cy + y * sc))); c.stroke(); });
    if (shot) { const [x, y] = shot.pts.at(-1); c.fillStyle = '#fff'; c.beginPath(); c.arc(cx + x * sc, cy + y * sc, 4, 0, 7); c.fill(); }
  };
  const info = () => { const h = +$('#nh', lv).value, v = +$('#nv', lv).value; $('#no1', lv).textContent = h + ' km'; $('#no2', lv).textContent = v.toFixed(2) + ' km/s'; const vc = vCirc(h), ve = vc * Math.SQRT2;
    $('#nr', lv).innerHTML = `<div><small>Velocidad circular</small><b>${fmt(vc, 2)} km/s</b></div><div><small>Velocidad de escape</small><b>${fmt(ve, 2)} km/s</b></div><div><small>Periodo circular</small><b>${fmt(periodo(R_EARTH + h) / 60, 1)} min</b></div>`;
    $('#nres', lv).textContent = v < vc * 0.995 ? 'Predicción: cae a la Tierra (trayectoria suborbital) o queda en órbita elíptica rozando la atmósfera.' : v < vc * 1.005 ? 'Predicción: órbita casi circular.' : v < ve ? 'Predicción: órbita elíptica.' : 'Predicción: escapa de la Tierra.'; draw(); };
  const fire = () => {
    if (shot) trails.push(shot); if (trails.length > 6) trails.shift(); const h = +$('#nh', lv).value, v = +$('#nv', lv).value;
    let s = [0, -(R_EARTH + h), v, 0]; shot = { pts: [[s[0], s[1]]] }; let t = 0; L?.stop();
    const f = (q) => { const r3 = Math.hypot(q[0], q[1]) ** 3; return [q[2], q[3], (-MU_EARTH * q[0]) / r3, (-MU_EARTH * q[1]) / r3]; };
    L = loop(() => { for (let k = 0; k < 40; k++) { const dt = 4; const a = f(s), b = f(s.map((x, i) => x + (dt / 2) * a[i])), c2 = f(s.map((x, i) => x + (dt / 2) * b[i])), d = f(s.map((x, i) => x + dt * c2[i])); s = s.map((x, i) => x + (dt / 6) * (a[i] + 2 * b[i] + 2 * c2[i] + d[i])); t += dt; const r = Math.hypot(s[0], s[1]);
      if (k % 4 === 0) shot.pts.push([s[0], s[1]]); if (r < R_EARTH) { $('#nres', lv).innerHTML = '<b style="color:#ff8aa0">Impacto:</b> la velocidad no alcanzó para orbitar.'; L.stop(); break; } if (r > R_EARTH * 12) { $('#nres', lv).innerHTML = '<b style="color:var(--cyan)">Escape:</b> superó la velocidad de escape.'; L.stop(); break; } if (t > periodo(Math.max(R_EARTH + 200, r)) * 1.05 && shot.pts.length > 200) { $('#nres', lv).innerHTML = '<b style="color:var(--neon-green)">Órbita completa.</b> ¡El proyectil cae alrededor de la Tierra!'; complete('lab:newton', 'lab', 30, 'Pusiste algo en órbita'); L.stop(); break; } } draw(); });
  };
  $('#nf', lv).addEventListener('click', fire); $('#nclr', lv).addEventListener('click', () => { trails.length = 0; shot = null; draw(); });
  $('#nh', lv).addEventListener('input', info); $('#nv', lv).addEventListener('input', info); new ResizeObserver(draw).observe(cv); info();
  const hoh = () => { const a = R_EARTH + +$('#h1', lv).value, b = R_EARTH + +$('#h2', lv).value; const r = hohmann(a, b); $('#hr', lv).innerHTML = `<div><small>Δv₁</small><b>${fmt(r.dv1, 3)} km/s</b></div><div><small>Δv₂</small><b>${fmt(r.dv2, 3)} km/s</b></div><div><small>Δv total</small><b>${fmt(r.total, 3)} km/s</b></div><div><small>Tiempo de transferencia</small><b>${r.tof > 86400 ? fmt(r.tof / 86400, 2) + ' días' : fmt(r.tof / 3600, 2) + ' h'}</b></div>`; };
  lv.addEventListener('click', (e) => { const b = e.target.closest('[data-hh]'); if (!b) return; const [x, y] = b.dataset.hh.split(','); $('#h1', lv).value = x; $('#h2', lv).value = y; hoh(); });
  $('#h1', lv).addEventListener('input', hoh); $('#h2', lv).addEventListener('input', hoh); hoh();
  const circ = () => { const h = +$('#ca', lv).value; $('#co', lv).textContent = h + ' km'; const T = periodo(R_EARTH + h) / 60; const f = fraccionEclipse(h); $('#cr', lv).innerHTML = `<div><small>Periodo</small><b>${fmt(T, 1)} min</b></div><div><small>Velocidad</small><b>${fmt(vCirc(h), 2)} km/s</b></div><div><small>Vueltas al día</small><b>${fmt(1440 / T, 2)}</b></div><div><small>Eclipse máx.</small><b>${fmt(T * f, 1)} min</b></div><div><small>Inclinación heliosíncrona</small><b>${fmt(inclinacionSSO(h), 2)}°</b></div><div><small>Vida orbital natural</small><b style="font-size:14px">${vidaOrbital(h)}</b></div>`; };
  $('#ca', lv).addEventListener('input', circ); circ(); disposers.push(() => L?.stop());
}

// ======================= Presupuesto de enlace =======================
function enlace(lv) {
  const PRE = { uhf: { f: 437, ptx: 1, gtx: 0, grx: 14, tsys: 1000, rate: 9600, reqEbN0: 10.5, perd: 3 }, s: { f: 2200, ptx: 2, gtx: 6, grx: 31, tsys: 250, rate: 1e6, reqEbN0: 4.5, perd: 3 }, x: { f: 8200, ptx: 5, gtx: 15, grx: 48, tsys: 180, rate: 50e6, reqEbN0: 4.5, perd: 4 } };
  let P = { ...PRE.uhf, h: 500, el: 10 };
  const f = (k, t, min, max, step, u) => `<div class="ctrl"><label>${t} <output data-o="${k}"></output></label><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${P[k]}" data-u="${u}"></div>`;
  lv.innerHTML = `<div class="split"><div class="card"><h2>Presupuesto de enlace (bajada)</h2><div class="seg" id="lp"><button data-p="uhf" class="on">UHF 437 MHz</button><button data-p="s">Banda S 2.2 GHz</button><button data-p="x">Banda X 8.2 GHz</button></div><div id="lf" style="margin-top:14px"></div></div>
    <aside class="panel"><div class="card" id="lo"></div><div class="card tec"><div class="tec-box">${md('EIRP = P_tx(dBW) + G_tx. FSPL = 20log₁₀(d_km) + 20log₁₀(f_MHz) + 32.44. C/N₀ = EIRP − FSPL − L + G_rx − 10log₁₀(T_sys) + 228.6. Eb/N₀ = C/N₀ − 10log₁₀(R). Margen = Eb/N₀ − Eb/N₀ requerido. La distancia se calcula para la elevación mínima (peor caso).')}</div></div></aside></div>`;
  const form = () => { $('#lf', lv).innerHTML = f('ptx', 'Potencia del transmisor', 0.1, 20, 0.1, 'W') + f('gtx', 'Ganancia antena del satélite', -3, 25, 0.5, 'dBi') + f('grx', 'Ganancia antena terrena', 0, 55, 0.5, 'dBi') + f('tsys', 'Temperatura de ruido del sistema', 100, 2000, 10, 'K') + f('rate', 'Tasa de datos', 1200, 2e8, 1200, 'bps') + f('reqEbN0', 'Eb/N₀ requerido', 1, 14, 0.1, 'dB') + f('perd', 'Pérdidas (apuntado, atmósfera, cables)', 0, 10, 0.1, 'dB') + f('h', 'Altitud del satélite', 300, 1200, 10, 'km') + f('el', 'Elevación mínima', 5, 45, 1, '°'); calc(); };
  const calc = () => {
    lv.querySelectorAll('[data-o]').forEach((o) => { const k = o.dataset.o; o.textContent = k === 'rate' ? (P.rate >= 1e6 ? fmt(P.rate / 1e6, 2) + ' Mbps' : fmt(P.rate / 1e3, 1) + ' kbps') : fmt(P[k], P[k] < 10 ? 1 : 0) + ' ' + lv.querySelector(`[data-k=${k}]`).dataset.u; });
    const d = slantRange(P.h, P.el); const L = fspl(d, P.f); const eirp = 10 * Math.log10(P.ptx) + P.gtx; const cn0 = eirp - L - P.perd + P.grx - 10 * Math.log10(P.tsys) + 228.6; const eb = cn0 - 10 * Math.log10(P.rate); const m = eb - P.reqEbN0;
    $('#lo', lv).innerHTML = `<h3>Resultado</h3><div class="readout"><div><small>Distancia (elev. mín.)</small><b>${fmt(d, 0)} km</b></div><div><small>Pérdida espacio libre</small><b>${fmt(L, 1)} dB</b></div><div><small>EIRP</small><b>${fmt(eirp, 1)} dBW</b></div><div><small>C/N₀</small><b>${fmt(cn0, 1)} dB-Hz</b></div><div><small>Eb/N₀</small><b>${fmt(eb, 1)} dB</b></div><div class="${m >= 3 ? 'ok' : m >= 0 ? 'warn' : 'bad'}"><small>Margen</small><b>${m >= 0 ? '+' : ''}${fmt(m, 1)} dB</b></div></div>
      <p class="small" style="margin-top:10px">${m >= 3 ? 'Enlace cerrado con margen saludable (≥ 3 dB).' : m >= 0 ? 'Enlace cerrado pero justo: cualquier pérdida extra lo rompe.' : 'El enlace no cierra: baja la tasa, sube potencia o ganancia, o usa una estación mayor.'}</p>`;
    if (m >= 3 && P.rate >= 1e6) complete('lab:enlace', 'lab', 40, 'Cerraste un enlace de alta tasa');
  };
  $('#lp', lv).addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (!b) return; $$('#lp button', lv).forEach((x) => x.classList.toggle('on', x === b)); P = { ...PRE[b.dataset.p], h: P.h, el: P.el }; form(); });
  lv.addEventListener('input', (e) => { const k = e.target.dataset.k; if (!k) return; P[k] = +e.target.value; calc(); }); form();
}

// ======================= Cohetes =======================
function cohete(lv) {
  const PRE = { una: [[400, 25, 300]], dos: [[400, 25, 290], [100, 6, 340]], tres: [[400, 25, 280], [100, 6, 330], [20, 2, 350]] };
  let st = PRE.dos.map((s) => s.slice()); let carga = 10;
  lv.innerHTML = `<div class="split"><div class="card"><h2>Ecuación de Tsiolkovsky por etapas</h2><p class="small muted">Masas en toneladas. Cifras genéricas, no de un cohete específico.</p><div class="chips" id="cp"><button class="btn sm" data-p="una">1 etapa</button><button class="btn sm primary" data-p="dos">2 etapas</button><button class="btn sm" data-p="tres">3 etapas</button></div><div id="cs" style="margin-top:12px"></div><label class="field"><span>Carga útil (t)</span><input class="input" id="pl" type="number" min="0" step="0.5" value="${carga}"></label></div>
    <aside class="panel"><div class="card" id="co"></div><div class="card tec"><div class="tec-box">${md('Δv_i = Isp_i · g₀ · ln(m₀,i / m_f,i), con m₀,i = masa de la etapa i (propelente + estructura) + todo lo que va encima. g₀ = 9.80665 m/s². Llegar a órbita baja requiere ≈ 9.3–9.5 km/s incluyendo pérdidas por gravedad y arrastre.')}</div></div></aside></div>`;
  const render = () => { $('#cs', lv).innerHTML = st.map(([p, s, isp], i) => `<div class="card flat" style="margin-bottom:8px"><b>Etapa ${i + 1}</b><div class="grid3"><label class="field"><span>Propelente (t)</span><input class="input" data-i="${i}" data-j="0" type="number" min="0" value="${p}"></label><label class="field"><span>Estructura (t)</span><input class="input" data-i="${i}" data-j="1" type="number" min="0.1" step="0.1" value="${s}"></label><label class="field"><span>Isp (s)</span><input class="input" data-i="${i}" data-j="2" type="number" min="100" max="470" value="${isp}"></label></div></div>`).join(''); calc(); };
  const calc = () => {
    carga = +$('#pl', lv).value || 0; let dvs = []; let above = carga;
    for (let i = st.length - 1; i >= 0; i--) { const [p, s, isp] = st[i]; const m0 = p + s + above, mf = s + above; dvs[i] = (isp * 9.80665 * Math.log(m0 / mf)) / 1000; above = m0; }
    const tot = dvs.reduce((a, b) => a + b, 0); const ok = tot >= 9.4; const m0 = above; const frac = carga / m0;
    $('#co', lv).innerHTML = `<h3>Resultado</h3>${dvs.map((d, i) => `<div class="row between small"><span>Etapa ${i + 1}</span><b>${fmt(d, 2)} km/s</b></div><div class="meter" style="margin:4px 0 8px"><i style="width:${Math.min(100, (d / 9.4) * 100)}%;background:hsl(${90 + i * 60},90%,60%)"></i></div>`).join('')}
      <div class="readout"><div class="${ok ? 'ok' : 'bad'}"><small>Δv total</small><b>${fmt(tot, 2)} km/s</b></div><div><small>Masa al despegue</small><b>${fmt(m0, 1)} t</b></div><div><small>Fracción de carga útil</small><b>${fmt(frac * 100, 2)} %</b></div></div>
      <p class="small" style="margin-top:10px">${ok ? '<b style="color:var(--neon-green)">¡Llegas a órbita baja!</b> (≥ 9.4 km/s)' : `Te faltan ${fmt(9.4 - tot, 2)} km/s. Prueba otra etapa, menos estructura o mayor Isp.`}</p>`;
    if (ok && st.length === 1) complete('lab:ssto', 'lab', 50, 'Lograste órbita con una sola etapa (en papel)');
  };
  $('#cp', lv).addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (!b) return; $$('#cp .btn', lv).forEach((x) => x.classList.toggle('primary', x === b)); st = PRE[b.dataset.p].map((s) => s.slice()); render(); });
  lv.addEventListener('input', (e) => { if (e.target.dataset.i != null) { st[+e.target.dataset.i][+e.target.dataset.j] = +e.target.value; calc(); } if (e.target.id === 'pl') calc(); }); render();
}
