// Rovers: diseñador con consecuencias físicas y misión "llega al punto científico" con telemetría y retardo marciano.
import { $, $$, esc, fmt, icons, makeNoise, rng, clamp, loop } from '../core/util.js';
import { content } from '../core/content.js';
import { complete, addPortfolio } from '../core/store.js';
import { distanciaTierra, tiempoLuzMin } from '../labs/astro.js';

const WHEELS = { rb6: { n: '6 ruedas · rocker-bogie', obs: 1.0, slope: 25, eff: 1.0, mass: 1.0 }, r4: { n: '4 ruedas · suspensión simple', obs: 0.5, slope: 20, eff: 0.9, mass: 0.8 }, track: { n: 'Orugas', obs: 0.7, slope: 32, eff: 1.35, mass: 1.25 } };
const POWER = { solar: { n: 'Paneles solares + baterías', night: false }, rtg: { n: 'Generador de radioisótopos (RTG)', night: true }, bat: { n: 'Solo baterías', night: false } };

export async function mount(el) {
  const c = content(); const herc = c.trayectoria.filter((t) => /herc|mate/.test(t.id));
  const lt = tiempoLuzMin(distanciaTierra('marte'));
  el.innerHTML = `<section class="wrap page-head"><div class="row gap"><span style="width:44px">${icons.rover}</span><h1 style="margin:0">Rovers y exploración robótica</h1></div>
    <p class="lead" style="margin-top:10px">Diseña un rover, entiende sus límites y llévalo a un objetivo científico con batería limitada, telemetría y, si te atreves, con el retardo real de Marte (hoy ≈ ${fmt(lt, 1)} min por sentido).</p></section>
  <section class="wrap"><div class="split r"><div class="panel">
    <div class="card"><h2>1 · Diseña tu rover</h2>
      <label class="field"><span>Movilidad</span><select class="input" id="w">${Object.entries(WHEELS).map(([k, v]) => `<option value="${k}">${v.n}</option>`).join('')}</select></label>
      <div class="ctrl"><label>Diámetro de rueda <output id="wdo"></output></label><input id="wd" type="range" min="15" max="60" value="35"></div>
      <label class="field"><span>Energía</span><select class="input" id="pw">${Object.entries(POWER).map(([k, v]) => `<option value="${k}">${v.n}</option>`).join('')}</select></label>
      <fieldset><legend>Sensores e instrumentos</legend><div class="chips">${[['stereo', 'Cámaras estéreo (autonavegación)', 1], ['imu', 'IMU', 1], ['lidar', 'LIDAR', 0], ['spec', 'Espectrómetro', 1], ['arm', 'Brazo robótico', 0]].map(([k, t, on]) => `<label class="chip-opt"><input type="checkbox" data-s="${k}" ${on ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>
      <div class="readout" id="spec"></div></div>
    <div class="card"><h3>Aprendizajes de HERC y ROV</h3><p class="small muted">El recorrido real de Jorge, con su rol en cada año:</p><div class="tl-v">${herc.map((t) => `<div><b>${esc(t.periodo)} · ${esc(t.titulo)}</b><br><span class="small">${esc(t.rol)}: ${esc(t.descripcion)}</span></div>`).join('')}</div>
      <p class="small" style="margin-top:12px">Lo que se lleva de esas competencias a un rover espacial: integración bajo presión, telemetría confiable, pruebas antes del día de la carrera y trabajo en equipo.</p></div>
  </div>
  <div class="panel"><div class="card"><div class="row between gap wrap"><h2 style="margin:0">2 · Misión: llega al punto científico</h2><div class="seg" id="mode"><button data-m="directo" class="on">Conducción directa</button><button data-m="marte">Retardo marciano</button></div></div>
    <div class="viz" style="height:440px;margin-top:12px;touch-action:none"><canvas id="map"></canvas><div class="hud"><span class="chip" id="hudb"></span><span class="chip muted" id="huds"></span></div></div>
    <div class="grid2" style="margin-top:12px"><div id="ctl"></div><div class="readout" id="tel"></div></div>
    <div class="console" id="log" style="margin-top:12px" aria-live="polite"></div>
    <div class="row gap wrap" style="margin-top:10px"><button class="btn sm" id="new">Nuevo terreno</button><button class="btn sm" id="save">Guardar bitácora de misión</button><span class="small muted">Teclado: flechas o WASD para moverte, E para analizar.</span></div></div></div></div></section>`;

  // ----- Diseño -----
  const D = { w: 'rb6', wd: 35, pw: 'solar', s: new Set(['stereo', 'imu', 'spec']) };
  const spec = () => {
    const W = WHEELS[D.w]; const mass = 18 * W.mass + D.wd * 0.12 + D.s.size * 2.2 + (D.pw === 'rtg' ? 12 : 0) + (D.s.has('arm') ? 4 : 0);
    const obs = (D.wd * W.obs) / 100; const speed = clamp(0.04 * (D.wd / 35) / W.eff, 0.01, 0.1);
    const cons = (25 + D.s.size * 6) * W.eff * (mass / 40); const gen = D.pw === 'rtg' ? 110 : D.pw === 'solar' ? 140 : 0;
    Object.assign(D, { mass, obs, speed, cons, gen, slope: W.slope });
    $('#wdo', el).textContent = D.wd + ' cm';
    $('#spec', el).innerHTML = `<div><small>Masa estimada</small><b>${fmt(mass, 0)} kg</b></div><div><small>Obstáculo máximo</small><b>${fmt(obs * 100, 0)} cm</b></div><div><small>Pendiente máxima</small><b>${W.slope}°</b></div><div><small>Velocidad</small><b>${fmt(speed * 100, 1)} cm/s</b></div><div><small>Consumo al conducir</small><b>${fmt(cons, 0)} W</b></div><div class="${D.pw === 'bat' ? 'warn' : ''}"><small>Generación</small><b>${gen ? gen + ' W' : 'ninguna'}</b></div>`;
  };
  el.addEventListener('change', (e) => { if (e.target.id === 'w') D.w = e.target.value; if (e.target.id === 'pw') D.pw = e.target.value; if (e.target.dataset.s) e.target.checked ? D.s.add(e.target.dataset.s) : D.s.delete(e.target.dataset.s); spec(); });
  $('#wd', el).addEventListener('input', (e) => { D.wd = +e.target.value; spec(); }); spec();

  // ----- Mundo -----
  const cv = $('#map', el); let G = null; let mode = 'directo'; let seed = 5; const keys = new Set(); let queue = [], inflight = [], L = null; const log = (m, k = '') => { const o = $('#log', el); o.insertAdjacentHTML('beforeend', `<div class="${k}">[sol ${G ? G.sol : 1} ${G ? fmtT(G.t) : ''}] ${esc(m)}</div>`); o.scrollTop = 1e9; };
  const fmtT = (t) => { const h = Math.floor(((t % 120) / 120) * 24); return `${String(h).padStart(2, '0')}:00`; };
  function newWorld() {
    const N = makeNoise(seed), R = rng(seed); const W = 220, H = 140; const hm = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) hm[y * W + x] = N(x / 40, y / 40, 5) * 40 + N(x / 9, y / 9, 3) * 4;
    const rocks = Array.from({ length: 70 }, () => ({ x: R() * W, y: R() * H, r: 0.6 + R() ** 2 * 3.2, h: 0.1 + R() ** 2 * 0.6 }));
    const targets = [['Roca estratificada', 'Capas finas paralelas: posible depósito sedimentario en agua.'], ['Mancha clara', 'El espectrómetro sugiere minerales hidratados (arcillas).'], ['Duna oscura', 'Arena basáltica movida por el viento; útil para estudiar el clima.']].map(([n, r], i) => ({ x: 40 + i * 70 + R() * 30, y: 20 + R() * 100, n, res: r, done: false }));
    const start = { x: 12, y: H / 2 };
    rocks.forEach((r) => { if (Math.hypot(r.x - start.x, r.y - start.y) < 8 || targets.some((t) => Math.hypot(r.x - t.x, r.y - t.y) < 6)) r.r = 0; });
    G = { W, H, hm, rocks: rocks.filter((r) => r.r > 0), targets, rv: { ...start, a: 0 }, bat: 100, odo: 0, t: 30, sol: 1, trail: [], dmg: 0, done: false };
    terrain = null; $('#log', el).innerHTML = ''; log('Rover desplegado. Objetivos científicos marcados en verde. Llega a cada uno y analiza (E).', 'i');
  }
  const slopeAt = (x, y) => { const { W, H, hm } = G; const xi = clamp(Math.round(x), 1, W - 2), yi = clamp(Math.round(y), 1, H - 2); const dx = hm[yi * W + xi + 1] - hm[yi * W + xi - 1], dy = hm[(yi + 1) * W + xi] - hm[(yi - 1) * W + xi]; return Math.atan(Math.hypot(dx, dy) / 2 * 0.35) * 180 / Math.PI * 1.6; };
  let terrain = null;
  function drawTerrain(Wp, Hp) {
    const off = document.createElement('canvas'); off.width = G.W; off.height = G.H; const c = off.getContext('2d'); const im = c.createImageData(G.W, G.H);
    for (let i = 0; i < G.W * G.H; i++) { const v = G.hm[i] / 44; const s = slopeAt(i % G.W, (i / G.W) | 0); const k = 0.7 + v * 0.5 - (s > D.slope ? 0.25 : 0); im.data.set([200 * k, 105 * k, 60 * k, 255], i * 4); }
    c.putImageData(im, 0, 0); terrain = off;
  }
  function move(dist, turn) {
    if (G.done) return; const rv = G.rv; if (turn) { rv.a += turn; G.bat -= Math.abs(turn) * 0.01; return; }
    const nx = rv.x + Math.cos(rv.a) * dist, ny = rv.y + Math.sin(rv.a) * dist;
    if (nx < 1 || ny < 1 || nx > G.W - 2 || ny > G.H - 2) return log('Límite del área de operación.', 'w');
    const s = slopeAt(nx, ny); if (s > D.slope) { log(`Pendiente de ${fmt(s, 0)}° supera el límite de ${D.slope}°. Movimiento abortado.`, 'w'); return false; }
    const rock = G.rocks.find((r) => Math.hypot(r.x - nx, r.y - ny) < r.r + 0.8);
    if (rock && rock.h > D.obs) { if (D.s.has('stereo') && mode === 'directo') { log('Autonavegación: roca demasiado alta detectada por las cámaras estéreo. Me detengo.', 'w'); return false; } G.dmg += 20; log(`¡Impacto con una roca de ${fmt(rock.h * 100, 0)} cm! Daño en la suspensión (${G.dmg} %).`, 'e'); if (G.dmg >= 100) { G.done = true; log('Rover inmovilizado. Fin de la misión.', 'e'); } return false; }
    const cost = (Math.abs(dist) * D.cons * (1 + s / 30)) / 900; if (G.bat - cost < 3) { log('Batería crítica: el rover entra en modo seguro.', 'e'); return false; }
    G.bat -= cost; rv.x = nx; rv.y = ny; G.odo += Math.abs(dist); G.trail.push([nx, ny]); if (G.trail.length > 4000) G.trail.shift(); return true;
  }
  function analyze() {
    if (!D.s.has('spec')) return log('No llevas espectrómetro: solo puedes tomar fotos.', 'w');
    const t = G.targets.find((x) => !x.done && Math.hypot(x.x - G.rv.x, x.y - G.rv.y) < 5); if (!t) return log('Ningún objetivo al alcance (acércate a menos de 5 m).', 'w');
    G.bat -= 4; t.done = true; log(`Análisis de "${t.n}": ${t.res}`, 'i');
    if (G.targets.every((x) => x.done)) { G.done = true; log(`¡Misión cumplida! Recorrido ${fmt(G.odo, 0)} m en ${G.sol} sol(es).`, 'i'); complete('rover-mision', 'ruta', 100, 'Diseña un rover'); }
  }
  const delay = () => (mode === 'marte' ? Math.max(4, Math.round(lt)) : 0);
  function renderCtl() {
    $('#ctl', el).innerHTML = mode === 'directo'
      ? `<div class="touchpad"><span></span><button data-c="f" aria-label="Avanzar">▲</button><span></span><button data-c="l" aria-label="Girar izquierda">◀</button><button data-c="e" aria-label="Analizar">E</button><button data-c="r" aria-label="Girar derecha">▶</button><span></span><button data-c="b" aria-label="Retroceder">▼</button><span></span></div>`
      : `<div class="panel"><div class="chips">${[['f5', 'Avanzar 5 m'], ['f15', 'Avanzar 15 m'], ['l45', 'Girar 45° izq.'], ['r45', 'Girar 45° der.'], ['l15', '15° izq.'], ['r15', '15° der.'], ['e', 'Analizar']].map(([k, t]) => `<button class="btn sm" data-q="${k}">${t}</button>`).join('')}</div>
        <p class="small">Plan: <b id="plan">${queue.length ? queue.join(' → ') : 'vacío'}</b></p><div class="row gap"><button class="btn primary sm" id="send">Enviar plan</button><button class="btn sm" id="clr">Borrar</button></div><p class="small muted">Retardo simulado: ${delay()} s (1 s ≈ 1 min real; hoy ≈ ${fmt(lt, 1)} min por sentido).</p></div>`;
  }
  $('#mode', el).addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (!b) return; mode = b.dataset.m; $$('#mode button', el).forEach((x) => x.classList.toggle('on', x === b)); queue = []; renderCtl(); log(mode === 'marte' ? 'Modo Marte: planifica comandos; llegarán con retardo.' : 'Conducción directa (como en la Luna o en pruebas en Tierra).', 'i'); });
  el.addEventListener('click', (e) => {
    const q = e.target.closest('[data-q]')?.dataset.q; if (q) { queue.push(q); renderCtl(); return; }
    if (e.target.id === 'clr') { queue = []; renderCtl(); } if (e.target.id === 'send' && queue.length) { const at = performance.now() / 1000 + delay(); inflight.push({ at, cmds: queue.slice() }); log(`Plan enviado (${queue.length} comandos). Llegará en ${delay()} s.`, 'i'); queue = []; renderCtl(); }
    const cmd = e.target.closest('[data-c]')?.dataset.c; if (cmd) { if (cmd === 'e') analyze(); else hold(cmd); }
  });
  let holdK = null, holdT = 0; const hold = (k) => { holdK = k; holdT = 0.25; };
  const kd = (e) => { if (e.target.closest('input,select,textarea')) return; const m = { ArrowUp: 'f', w: 'f', W: 'f', ArrowDown: 'b', s: 'b', S: 'b', ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r' }[e.key]; if (m && mode === 'directo') { keys.add(m); e.preventDefault(); } if ((e.key === 'e' || e.key === 'E') && mode === 'directo') analyze(); };
  const ku = (e) => { const m = { ArrowUp: 'f', w: 'f', W: 'f', ArrowDown: 'b', s: 'b', S: 'b', ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r' }[e.key]; if (m) keys.delete(m); };
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
  $('#new', el).addEventListener('click', () => { seed++; newWorld(); });
  $('#save', el).addEventListener('click', () => addPortfolio('rover', 'Bitácora de misión rover', { diseno: { movilidad: WHEELS[D.w].n, rueda_cm: D.wd, energia: POWER[D.pw].n, sensores: [...D.s] }, recorrido_m: Math.round(G.odo), soles: G.sol, objetivos: G.targets.map((t) => ({ nombre: t.n, analizado: t.done })), log: $('#log', el).innerText.split('\n').slice(-40) }));
  let exec = [];
  newWorld(); renderCtl();
  L = loop((dt) => {
    if (!G) return; const sp = D.speed * 60; // m/s de juego
    if (!G.done) { G.t += dt; if (G.t >= G.sol * 120) { G.sol++; log(`Comienza el sol ${G.sol}.`, 'i'); } }
    const day = ((G.t % 120) / 120) > 0.25 && ((G.t % 120) / 120) < 0.75; if (D.pw === 'rtg' || (D.pw === 'solar' && day)) G.bat = Math.min(100, G.bat + (D.gen / 3600) * dt * 20);
    G.bat -= 0.01 * dt;
    if (mode === 'directo' && !G.done) { const k = new Set(keys); if (holdK) { k.add(holdK); holdT -= dt; if (holdT <= 0) holdK = null; } if (k.has('l')) move(0, -1.6 * dt); if (k.has('r')) move(0, 1.6 * dt); if (k.has('f')) move(sp * dt); if (k.has('b')) move(-sp * dt * 0.6); }
    const now = performance.now() / 1000; inflight = inflight.filter((p) => { if (p.at <= now) { log('Plan recibido por el rover. Ejecutando…', 'i'); exec.push(...p.cmds.map((c) => ({ c, left: c[0] === 'f' ? +c.slice(1) : c === 'e' ? 1 : (+c.slice(1) * Math.PI) / 180 }))); return false; } return true; });
    if (exec.length && !G.done) { const e0 = exec[0]; if (e0.c === 'e') { analyze(); exec.shift(); } else if (e0.c[0] === 'f') { const d = Math.min(e0.left, sp * dt); if (move(d) === false) { exec = []; log('Plan abortado por seguridad. Esperando nuevas órdenes.', 'w'); } else { e0.left -= d; if (e0.left <= 0) exec.shift(); } } else { const d = Math.min(e0.left, 1.2 * dt); move(0, e0.c[0] === 'l' ? -d : d); e0.left -= d; if (e0.left <= 0) exec.shift(); } }
    draw();
  });
  function draw() {
    const d = Math.min(2, devicePixelRatio || 1); const Wp = cv.clientWidth, Hp = cv.clientHeight; if (cv.width !== Wp * d) { cv.width = Wp * d; cv.height = Hp * d; }
    const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); if (!terrain) drawTerrain();
    const sx = Wp / G.W, sy = Hp / G.H; c.imageSmoothingEnabled = true; c.drawImage(terrain, 0, 0, Wp, Hp);
    const night = ((G.t % 120) / 120); const dark = night < 0.25 || night > 0.75; if (dark) { c.fillStyle = 'rgba(10,6,30,.45)'; c.fillRect(0, 0, Wp, Hp); }
    G.rocks.forEach((r) => { c.fillStyle = r.h > D.obs ? '#3b1f14' : '#7a4a32'; c.beginPath(); c.arc(r.x * sx, r.y * sy, r.r * sx, 0, 7); c.fill(); if (r.h > D.obs) { c.strokeStyle = 'rgba(255,111,138,.6)'; c.stroke(); } });
    G.targets.forEach((t) => { c.strokeStyle = t.done ? '#49DDF2' : '#B7FF3C'; c.lineWidth = 2; c.beginPath(); c.arc(t.x * sx, t.y * sy, 5 * sx, 0, 7); c.stroke(); c.fillStyle = c.strokeStyle; c.font = '11px Inter'; c.fillText(t.done ? '✓ ' + t.n : t.n, t.x * sx + 8, t.y * sy - 8); });
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1; c.beginPath(); G.trail.forEach(([x, y], i) => (i ? c.lineTo(x * sx, y * sy) : c.moveTo(x * sx, y * sy))); c.stroke();
    const rv = G.rv; c.save(); c.translate(rv.x * sx, rv.y * sy); c.rotate(rv.a); c.fillStyle = '#eef0ff'; c.fillRect(-9, -6, 18, 12); c.fillStyle = '#B7FF3C'; c.fillRect(6, -2, 5, 4); c.fillStyle = '#222'; [-7, 0, 7].forEach((x) => { c.fillRect(x - 2, -8, 4, 3); c.fillRect(x - 2, 5, 4, 3); }); c.restore();
    if (dark && D.pw === 'solar') { c.fillStyle = '#FFB454'; c.font = '12px Inter'; c.fillText('Noche marciana: los paneles no generan', 10, Hp - 12); }
    $('#hudb', el).textContent = `Batería ${fmt(G.bat, 0)} %`; $('#hudb', el).className = 'chip ' + (G.bat < 20 ? 'pink' : 'green'); $('#huds', el).textContent = `Sol ${G.sol} · ${dark ? 'noche' : 'día'}`;
    const s = slopeAt(rv.x, rv.y);
    $('#tel', el).innerHTML = `<div><small>Rumbo</small><b>${fmt(((rv.a * 180) / Math.PI % 360 + 360) % 360, 0)}°</b></div><div class="${s > D.slope * 0.8 ? 'warn' : ''}"><small>Inclinación</small><b>${fmt(s, 1)}°</b></div><div><small>Odómetro</small><b>${fmt(G.odo, 0)} m</b></div><div><small>Objetivos</small><b>${G.targets.filter((t) => t.done).length}/3</b></div><div class="${G.dmg ? 'bad' : 'ok'}"><small>Daño</small><b>${G.dmg} %</b></div><div><small>Temp. exterior</small><b>${dark ? '−78' : '−12'} °C</b></div>`;
  }
  return () => { L?.stop(); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
}
