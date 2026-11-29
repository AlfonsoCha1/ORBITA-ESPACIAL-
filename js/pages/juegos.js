// Zona de juegos y exámenes: arcade "Cazador de respuestas", contrarreloj, ¿mito o realidad?, ordenar,
// memorama, ¿quién soy? y exámenes con certificado. Todo el contenido sale de las colecciones
// "juegos" y "examenes", editables desde el panel de administración sin tocar código.
import { $, $$, esc, toast, storage, modal, fechaLarga } from '../core/util.js';
import { content } from '../core/content.js';
import { complete, saveQuiz, addPortfolio, state } from '../core/store.js';
import { burst } from '../core/fx.js';

// ---------- utilidades ----------
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fmt = (n) => Math.round(n).toLocaleString('es-MX');
const NIVEL = { basico: 'Básico', intermedio: 'Intermedio', avanzado: 'Avanzado' };
const CAT = { planetas: '🪐 Planetas', historia: '📜 Historia', misiones: '🚀 Misiones', ingenieria: '🛰 Ingeniería', astronomia: '🌌 Astronomía', tierra: '🌍 Tierra', mexico: '🇲🇽 México', mixto: '✨ Mixto' };
const TIPO = { arcade: ['Arcade', '🚀'], contrarreloj: ['Contrarreloj', '⏱'], 'verdadero-falso': ['¿Mito o realidad?', '⚖'], ordenar: ['Ordenar', '↕'], parejas: ['Memorama', '🃏'], 'quien-soy': ['¿Quién soy?', '🔭'] };
const scores = () => storage.get('juegos', { best: {}, plays: {} });
function record(id, pts) {
  const s = scores(); const prev = s.best[id] || 0; s.plays[id] = (s.plays[id] || 0) + 1;
  const nuevo = pts > prev; if (nuevo) s.best[id] = Math.round(pts); storage.set('juegos', s); return { nuevo, prev };
}
const visibles = (list) => (list || []).filter((x) => !x.oculto);

// ---------- sonido (sintetizado, sin archivos) ----------
let AC = null; const sfxOn = () => storage.get('sfx', true) !== false;
function tone(f = 440, d = 0.12, type = 'sine', v = 0.08, slide = 0, delay = 0) {
  if (!sfxOn()) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const t = AC.currentTime + delay;
    const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d + 0.02);
  } catch { /* sin audio */ }
}
const SFX = {
  ok: () => { tone(660, 0.1, 'triangle', 0.09); tone(990, 0.16, 'triangle', 0.09, 0, 0.08); },
  bad: () => tone(180, 0.28, 'sawtooth', 0.06, -80),
  shoot: () => tone(1200, 0.08, 'square', 0.03, -700),
  boom: () => { tone(90, 0.35, 'sawtooth', 0.08, -50); tone(60, 0.4, 'triangle', 0.08, -20, 0.03); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.08, 0, i * 0.11)),
  tick: () => tone(1500, 0.03, 'square', 0.02),
  flip: () => tone(500, 0.06, 'triangle', 0.05, 200),
};

// ---------- banco de preguntas ----------
function pool(game) {
  const c = content(); const ids = game.examenes || []; const out = [];
  for (const ex of visibles(c.examenes)) if (!ids.length || ids.includes(ex.id)) for (const q of ex.preguntas || []) if (q.p && (q.o || []).length >= 2) out.push({ p: q.p, o: q.o, c: Math.max(1, Math.min(q.o.length, q.c || 1)) - 1, e: q.e || '', ex: ex.titulo });
  for (const it of game.items || []) if (it.texto && it.respuesta && (it.opciones || []).length) { const o = shuffle([it.respuesta, ...it.opciones]).slice(0, 4); if (!o.includes(it.respuesta)) o[0] = it.respuesta; out.push({ p: it.texto, o, c: o.indexOf(it.respuesta), e: it.explicacion || '' }); }
  return shuffle(out);
}
const mixQ = (q) => { const idx = shuffle(q.o.map((_, i) => i)); return { ...q, o: idx.map((i) => q.o[i]), c: idx.indexOf(q.c) }; };

// ---------- página ----------
export async function mount(el, params = {}) {
  const c = content();
  if (params.examen) return examView(el, params.examen);
  if (params.j) { const g = (c.juegos || []).find((x) => x.id === params.j); if (g) return gameView(el, g); }
  return hub(el);
}

function hub(el) {
  const c = content(); const s = scores(); const st = state();
  const juegos = visibles(c.juegos); const exams = visibles(c.examenes);
  const aprobados = exams.filter((e) => st.completado['examen:' + e.id]).length;
  const totalQ = exams.reduce((a, e) => a + (e.preguntas || []).length, 0);
  el.innerHTML = `<section class="wrap page-head"><div class="row gap"><span class="gp-ico" aria-hidden="true">🎮</span><h1 style="margin:0">Zona de juegos</h1></div>
      <p class="lead">Arcade, contrarreloj, memorama y exámenes con certificado sobre planetas, historia, satélites, astronomía y México. Gana XP, rompe tus récords y aprende jugando.</p>
      <div class="row gap wrap"><button class="btn sm" id="sfx">${sfxOn() ? '🔊 Sonido activado' : '🔇 Sonido apagado'}</button><a class="btn sm" href="#gx">Ir a exámenes</a></div></section>
    <section class="wrap"><div class="stats-row gp-stats">
      <div class="stat"><b data-count="${juegos.length}">0</b><span>juegos</span></div>
      <div class="stat"><b data-count="${exams.length}">0</b><span>exámenes</span></div>
      <div class="stat"><b data-count="${totalQ}">0</b><span>preguntas</span></div>
      <div class="stat"><b data-count="${Object.keys(s.best).length}">0</b><span>récords tuyos</span></div>
      <div class="stat"><b data-count="${aprobados}">0</b><span>exámenes aprobados</span></div></div></section>
    <section class="wrap band"><div class="section-head"><div><h2>Juegos</h2><p class="muted">Elige uno y supera tu récord.</p></div></div>
      <div class="gp-grid">${juegos.map((g) => { const [tn, ti] = TIPO[g.tipo] || ['Juego', '🎲']; const best = s.best[g.id]; return `<a class="card link gp-card" href="#/juegos?j=${esc(g.id)}" style="--gc:${esc(g.color || '#B7FF3C')}">
        <div class="gp-art" aria-hidden="true"><span>${ti}</span></div>
        <div class="row gap wrap"><span class="chip">${esc(tn)}</span>${g.categoria ? `<span class="chip muted">${esc(CAT[g.categoria] || g.categoria)}</span>` : ''}${g.nivel ? `<span class="chip muted">${esc(NIVEL[g.nivel] || g.nivel)}</span>` : ''}</div>
        <h3>${esc(g.titulo)}</h3><p class="muted">${esc(g.descripcion || '')}</p>
        <div class="row between"><span class="small">${best ? `🏆 Récord: <b>${fmt(best)}</b>` : 'Sin récord aún'}</span><span class="btn sm primary">Jugar</span></div></a>`; }).join('') || '<p class="empty">Aún no hay juegos. Agrégalos desde el panel.</p>'}</div></section>
    <section class="wrap band" id="gx"><div class="section-head"><div><h2>Exámenes</h2><p class="muted">Con retroalimentación en cada pregunta y certificado al aprobar.</p></div></div>
      <div class="gp-grid">${[{ id: 'gran-examen', titulo: 'Gran examen ÓRBITA', descripcion: '20 preguntas al azar de todos los exámenes. El reto final.', color: '#FFFFFF', categoria: 'mixto', nivel: 'avanzado', minutos: 15, preguntas: { length: 20 } }, ...exams].map((e) => { const q = st.quiz['examen:' + e.id]; const ok = st.completado['examen:' + e.id]; return `<a class="card link gp-card exam" href="#/juegos?examen=${esc(e.id)}" style="--gc:${esc(e.color || '#B79BFF')}">
        <div class="row gap wrap"><span class="chip">${esc(CAT[e.categoria] || '📝 Examen')}</span>${e.nivel ? `<span class="chip muted">${esc(NIVEL[e.nivel] || e.nivel)}</span>` : ''}${ok ? '<span class="chip green">✓ Aprobado</span>' : ''}</div>
        <h3>${esc(e.titulo)}</h3><p class="muted">${esc(e.descripcion || '')}</p>
        <div class="row between"><span class="small">${(e.preguntas || []).length} preguntas${e.minutos ? ` · ${e.minutos} min` : ''}${q ? ` · mejor: <b>${Math.round((q.aciertos / q.total) * 100)} %</b>` : ''}</span><span class="btn sm primary">Presentar</span></div></a>`; }).join('')}</div></section>`;
  $('#sfx', el).addEventListener('click', (e) => { storage.set('sfx', !sfxOn()); e.target.textContent = sfxOn() ? '🔊 Sonido activado' : '🔇 Sonido apagado'; if (sfxOn()) SFX.ok(); });
  $('a[href="#gx"]', el).addEventListener('click', (e) => { e.preventDefault(); $('#gx', el).scrollIntoView({ behavior: 'smooth' }); });
}

// ---------- marco común de juego ----------
function frame(el, g, inner) {
  const [tn, ti] = TIPO[g.tipo] || ['Juego', '🎲'];
  el.innerHTML = `<section class="wrap page-head gp-head"><a class="small" href="#/juegos">← Zona de juegos</a>
    <div class="row between gap wrap"><div class="row gap"><span class="gp-ico" aria-hidden="true">${ti}</span><div><h1 style="margin:0">${esc(g.titulo)}</h1><p class="muted" style="margin:4px 0 0">${esc(tn)} · ${esc(g.descripcion || '')}</p></div></div>
    <div class="gp-hud"><div><small>Puntos</small><b id="pts">0</b></div><div><small>Récord</small><b>${fmt(scores().best[g.id] || 0)}</b></div><button class="btn sm" id="sfx" title="Sonido">${sfxOn() ? '🔊' : '🔇'}</button></div></div></section>
    <section class="wrap"><div class="gp-stage" style="--gc:${esc(g.color || '#B7FF3C')}">${inner}</div></section>`;
  $('#sfx', el).addEventListener('click', (e) => { storage.set('sfx', !sfxOn()); e.target.textContent = sfxOn() ? '🔊' : '🔇'; });
  return { setPts: (n) => { const p = $('#pts', el); if (p) { p.textContent = fmt(n); p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); } } };
}
function endScreen(host, g, pts, extra = '', replay) {
  const { nuevo, prev } = record(g.id, pts);
  const firstXp = complete('juego:' + g.id, 'juego', 60, g.titulo);
  SFX.win();
  host.innerHTML = `<div class="gp-over"><div class="gp-trophy" aria-hidden="true">${nuevo && pts > 0 ? '🏆' : '🚀'}</div><h2>${nuevo && pts > 0 ? '¡Nuevo récord!' : 'Misión terminada'}</h2>
    <p class="gp-final" data-count="${Math.round(pts)}">0</p><p class="muted">puntos${prev && !nuevo ? ` · tu récord: ${fmt(prev)}` : ''}${firstXp ? ' · +60 XP' : ''}</p>${extra}
    <div class="row gap wrap" style="justify-content:center;margin-top:16px"><button class="btn primary" data-again>Jugar otra vez</button><a class="btn" href="#/juegos">Otros juegos</a></div></div>`;
  const b = host.getBoundingClientRect(); if (nuevo && pts > 0) burst(b.left + b.width / 2, b.top + 120, 60, 420, true);
  $('[data-again]', host).addEventListener('click', replay);
}
function startScreen(host, g, how, go) {
  host.innerHTML = `<div class="gp-over"><div class="gp-trophy" aria-hidden="true">${(TIPO[g.tipo] || [])[1] || '🎲'}</div><h2>${esc(g.titulo)}</h2><div class="gp-how">${how}</div>
    <button class="btn primary lg" data-go>¡Comenzar!</button></div>`;
  $('[data-go]', host).addEventListener('click', () => { tone(1, 0.001); go(); });
}

function gameView(el, g) {
  const f = frame(el, g, '<div class="gp-box" id="box"></div>'); const box = $('#box', el);
  const ENG = { arcade, contrarreloj, 'verdadero-falso': vf, ordenar, parejas, 'quien-soy': quienSoy };
  const run = ENG[g.tipo]; if (!run) { box.innerHTML = '<p class="empty">Tipo de juego desconocido.</p>'; return; }
  let stop = null; const restart = () => { stop?.(); stop = run(box, g, f, restart); };
  restart();
  return () => stop?.();
}

// ---------- 1. Arcade: Cazador de respuestas ----------
function arcade(box, g, f, restart) {
  let raf = 0, alive = true; const P = pool(g);
  if (!P.length) { box.innerHTML = '<p class="empty">Este juego no tiene preguntas. Elige exámenes en el panel.</p>'; return () => {}; }
  startScreen(box, g, '<p>Mueve la nave con el mouse, el dedo o ← →. Dispara con clic, toque o <kbd>Espacio</kbd>.</p><p>Destruye el asteroide con la <b>respuesta correcta</b>. Si fallas o llega abajo pierdes un escudo. ¡Cada 5 aciertos sube la velocidad!</p>', play);
  function play() {
    box.innerHTML = `<div class="ar-wrap"><canvas class="ar-cv"></canvas><div class="ar-q" aria-live="polite"></div><div class="ar-info"><span id="lv">Nivel 1</span><span id="cmb"></span><span id="lives">🛡🛡🛡</span></div><div class="ar-exp"></div></div>`;
    const cv = $('.ar-cv', box), ctx = cv.getContext('2d'), qEl = $('.ar-q', box), expEl = $('.ar-exp', box);
    let W = 0, H = 0, dpr = Math.min(2, devicePixelRatio || 1);
    const size = () => { const r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size(); const ro = new ResizeObserver(size); ro.observe(cv);
    const stars = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), z: Math.random() }));
    const ship = { x: 0.5, tx: 0.5 }; let shots = [], rocks = [], fx = [], texts = [];
    let qi = 0, q = null, pts = 0, lives = 3, combo = 0, ok = 0, level = 1, lock = false, last = performance.now(), cool = 0;
    const keys = {};
    function wrap(t, maxW) { ctx.font = '600 13px Inter, sans-serif'; const words = String(t).split(' '); const lines = []; let l = ''; for (const w of words) { const tt = l ? l + ' ' + w : w; if (ctx.measureText(tt).width > maxW && l) { lines.push(l); l = w; } else l = tt; } if (l) lines.push(l); return lines.slice(0, 3); }
    function next() {
      q = mixQ(P[qi++ % P.length]); if (qi % P.length === 0) P.splice(0, P.length, ...shuffle(P));
      qEl.innerHTML = `<small>${esc(q.ex || 'Pregunta')}</small>${esc(q.p)}`; qEl.classList.remove('in'); void qEl.offsetWidth; qEl.classList.add('in');
      const n = q.o.length, cols = Math.max(1, Math.min(n, Math.floor(W / 175))), rows = Math.ceil(n / cols), cw = W / cols;
      const top = qEl.offsetTop + qEl.offsetHeight + 46; rocks = q.o.map((t, i) => { const col = i % cols, row = (i / cols) | 0; const lw = Math.min(160, cw - 16); return { x: cw * col + cw / 2, y: top + (rows - 1 - row) * 118, age: 0, r: 26 + Math.random() * 6, t, lines: wrap(t, lw), ok: i === q.c, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 1.5, shape: Array.from({ length: 10 }, () => 0.75 + Math.random() * 0.35), dead: false, fade: 1 }; });
      lock = false;
    }
    function hud() { $('#lives', box).textContent = '🛡'.repeat(Math.max(0, lives)) + '·'.repeat(Math.max(0, 3 - lives)); $('#lv', box).textContent = 'Nivel ' + level; $('#cmb', box).textContent = combo > 1 ? `Combo ×${Math.min(combo, 5)}` : ''; f.setPts(pts); }
    function boom(x, y, col, n = 26) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 60 + Math.random() * 260; fx.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 0, L: 0.5 + Math.random() * 0.6, col }); } }
    function explain(good) { expEl.innerHTML = `<b>${good ? '¡Correcto!' : 'Era: ' + esc(q.o[q.c])}</b> ${esc(q.e || '')}`; expEl.className = 'ar-exp show ' + (good ? 'good' : 'bad'); setTimeout(() => expEl.classList.remove('show'), good ? 2200 : 3200); }
    function resolve(rock, hitByShot) {
      if (lock) return; lock = true;
      if (rock && rock.ok) {
        combo++; ok++; const gain = 100 * Math.min(combo, 5) * level; pts += gain; texts.push({ x: rock.x, y: rock.y, t: '+' + gain, l: 0, col: '#B7FF3C' });
        boom(rock.x, rock.y, '#B7FF3C', 40); rock.dead = true; SFX.boom(); SFX.ok(); explain(true);
        if (ok % 5 === 0) { level++; texts.push({ x: W / 2, y: H / 2, t: '¡NIVEL ' + level + '!', l: 0, col: '#49DDF2', big: true }); }
        rocks.forEach((r) => { if (!r.dead) r.fade = 0.999; });
      } else {
        combo = 0; lives--; if (rock) { boom(rock.x, rock.y, '#FF5470', 30); rock.dead = true; } SFX.bad(); explain(false);
        box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
        rocks.forEach((r) => { if (r.ok) r.reveal = true; else if (!r.dead) r.fade = 0.999; });
      }
      hud();
      setTimeout(() => { if (!alive) return; if (lives <= 0) return over(); next(); }, rock && rock.ok ? 900 : 1500);
    }
    function over() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); cleanupInput(); endScreen(box, g, pts, `<p class="small muted">Aciertos: ${ok} · Nivel alcanzado: ${level}</p>`, restart); }
    const shoot = () => { if (cool > 0 || lock) return; cool = 0.22; shots.push({ x: ship.x * W, y: H - 58 }); SFX.shoot(); };
    const onMove = (e) => { const r = cv.getBoundingClientRect(); ship.tx = Math.min(0.97, Math.max(0.03, (e.clientX - r.left) / r.width)); };
    const onDown = (e) => { onMove(e); shoot(); };
    const onKey = (e) => { if (['ArrowLeft', 'ArrowRight', ' ', 'a', 'd'].includes(e.key)) e.preventDefault(); keys[e.key] = e.type === 'keydown'; if (e.type === 'keydown' && e.key === ' ') shoot(); };
    cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerdown', onDown); addEventListener('keydown', onKey); addEventListener('keyup', onKey);
    const cleanupInput = () => { removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); };
    function drawRock(r) {
      ctx.save(); ctx.translate(r.x, r.y); ctx.globalAlpha = r.fade; ctx.rotate(r.rot);
      const gr = ctx.createRadialGradient(-r.r * 0.3, -r.r * 0.3, 2, 0, 0, r.r * 1.1); gr.addColorStop(0, r.reveal ? '#d9ffb0' : '#a99cc8'); gr.addColorStop(1, r.reveal ? '#4c7a1a' : '#3b2f5c');
      ctx.fillStyle = gr; ctx.beginPath(); r.shape.forEach((k, i) => { const a = (i / r.shape.length) * 6.283; ctx.lineTo(Math.cos(a) * r.r * k, Math.sin(a) * r.r * k); }); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = r.reveal ? '#B7FF3C' : 'rgba(204,184,255,.5)'; ctx.lineWidth = r.reveal ? 3 : 1.2; ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(r.r * 0.25, r.r * 0.1, r.r * 0.22, 0, 6.3); ctx.arc(-r.r * 0.3, r.r * 0.35, r.r * 0.12, 0, 6.3); ctx.fill();
      ctx.restore();
      ctx.save(); ctx.globalAlpha = r.fade; ctx.font = '600 13px Inter, sans-serif'; ctx.textAlign = 'center';
      const lw = Math.max(...r.lines.map((l) => ctx.measureText(l).width)) + 18, lh = r.lines.length * 16 + 10, ly = r.y + r.r + 8;
      ctx.fillStyle = r.reveal ? 'rgba(183,255,60,.95)' : 'rgba(9,6,21,.86)'; ctx.strokeStyle = r.reveal ? '#B7FF3C' : 'rgba(204,184,255,.45)';
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(r.x - lw / 2, ly, lw, lh, 9); else ctx.rect(r.x - lw / 2, ly, lw, lh); ctx.fill(); ctx.stroke();
      ctx.fillStyle = r.reveal ? '#0a0a12' : '#F7F4FF'; r.lines.forEach((l, i) => ctx.fillText(l, r.x, ly + 19 + i * 16)); ctx.restore();
    }
    function drawShip(x, y, t) {
      ctx.save(); ctx.translate(x, y); ctx.rotate((ship.tx - ship.x) * 1.2);
      const fl = 14 + Math.sin(t * 40) * 5; const fg = ctx.createLinearGradient(0, 14, 0, 14 + fl); fg.addColorStop(0, '#fff6c8'); fg.addColorStop(0.5, '#FFB454'); fg.addColorStop(1, 'rgba(255,97,199,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-7, 12); ctx.lineTo(0, 14 + fl); ctx.lineTo(7, 12); ctx.fill();
      ctx.fillStyle = '#8B5CF6'; ctx.beginPath(); ctx.moveTo(-10, 4); ctx.lineTo(-24, 16); ctx.lineTo(-8, 14); ctx.fill(); ctx.beginPath(); ctx.moveTo(10, 4); ctx.lineTo(24, 16); ctx.lineTo(8, 14); ctx.fill();
      const bg = ctx.createLinearGradient(-10, 0, 10, 0); bg.addColorStop(0, '#cfc8e8'); bg.addColorStop(0.5, '#fff'); bg.addColorStop(1, '#9d92c4');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(0, -26); ctx.quadraticCurveTo(12, -8, 10, 14); ctx.lineTo(-10, 14); ctx.quadraticCurveTo(-12, -8, 0, -26); ctx.fill();
      ctx.fillStyle = '#2B214A'; ctx.beginPath(); ctx.arc(0, -6, 5, 0, 6.3); ctx.fill(); ctx.strokeStyle = '#49DDF2'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#B7FF3C'; ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(4, -18); ctx.lineTo(-4, -18); ctx.fill();
      ctx.restore();
    }
    function loop(now) {
      if (!alive) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000; cool -= dt;
      if (keys.ArrowLeft || keys.a) ship.tx = Math.max(0.03, ship.tx - dt * 0.9); if (keys.ArrowRight || keys.d) ship.tx = Math.min(0.97, ship.tx + dt * 0.9);
      ship.x += (ship.tx - ship.x) * Math.min(1, dt * 12);
      ctx.clearRect(0, 0, W, H);
      for (const s of stars) { s.y += dt * (0.02 + s.z * 0.12) * (1 + level * 0.15); if (s.y > 1) { s.y = 0; s.x = Math.random(); } ctx.globalAlpha = 0.3 + s.z * 0.7; ctx.fillStyle = '#fff'; ctx.fillRect(s.x * W, s.y * H, 1 + s.z * 1.4, 1 + s.z * 3 * (level > 2 ? 1.5 : 1)); }
      ctx.globalAlpha = 1;
      const speed = (H / 15) * (1 + (level - 1) * 0.18);
      for (const r of rocks) { if (r.dead) continue; r.age += dt; if (!lock && r.age > 0.6) r.y += speed * dt; r.rot += r.vr * dt; if (r.fade < 1) r.fade = Math.max(0, r.fade - dt * 1.5); const sc = Math.min(1, r.age / 0.45); ctx.save(); ctx.translate(r.x, r.y); ctx.scale(0.4 + 0.6 * sc, 0.4 + 0.6 * sc); ctx.translate(-r.x, -r.y); drawRock(r); ctx.restore(); }
      if (!lock && rocks.some((r) => !r.dead && r.y > H - 90)) resolve(null);
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i]; s.y -= 900 * dt; ctx.strokeStyle = '#B7FF3C'; ctx.lineWidth = 3; ctx.shadowColor = '#B7FF3C'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x, s.y + 16); ctx.stroke(); ctx.shadowBlur = 0;
        if (s.y < -20) { shots.splice(i, 1); continue; }
        const hit = rocks.find((r) => !r.dead && r.fade >= 1 && Math.hypot(r.x - s.x, r.y - s.y) < r.r + 8 + (Math.abs(r.x - s.x) < 70 && s.y > r.y + r.r && s.y < r.y + r.r + 60 ? 60 : 0));
        if (hit && !lock) { shots.splice(i, 1); resolve(hit, true); }
      }
      for (let i = fx.length - 1; i >= 0; i--) { const p = fx[i]; p.l += dt; if (p.l > p.L) { fx.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; ctx.globalAlpha = 1 - p.l / p.L; ctx.fillStyle = p.col; ctx.fillRect(p.x, p.y, 3, 3); }
      ctx.globalAlpha = 1;
      for (let i = texts.length - 1; i >= 0; i--) { const x = texts[i]; x.l += dt; if (x.l > 1.2) { texts.splice(i, 1); continue; } ctx.globalAlpha = 1 - x.l / 1.2; ctx.fillStyle = x.col; ctx.font = `800 ${x.big ? 40 : 22}px Sora, sans-serif`; ctx.textAlign = 'center'; ctx.fillText(x.t, x.x, x.y - x.l * 50); }
      ctx.globalAlpha = 1;
      drawShip(ship.x * W, H - 40, t);
      raf = requestAnimationFrame(loop);
    }
    hud(); next(); raf = requestAnimationFrame(loop);
    box._stop = () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); cleanupInput(); };
  }
  return () => { alive = false; box._stop?.(); };
}

// ---------- 2. Contrarreloj ----------
function contrarreloj(box, g, f, restart) {
  const P = pool(g); let alive = true, tm = 0;
  if (!P.length) { box.innerHTML = '<p class="empty">Este juego no tiene preguntas.</p>'; return () => {}; }
  const DUR = g.duracion > 0 ? g.duracion : 60;
  startScreen(box, g, `<p>Tienes <b>${DUR} segundos</b>. Cada acierto suma +1 s y multiplica tu racha (hasta ×5). Cada error resta 3 s.</p><p>Atajos: teclas <kbd>1</kbd>–<kbd>4</kbd>.</p>`, play);
  function play() {
    let left = DUR, pts = 0, combo = 0, ok = 0, bad = 0, i = 0, last = performance.now(), q = null, lock = false;
    box.innerHTML = `<div class="cr"><div class="cr-top"><div class="cr-bar"><i></i></div><b class="cr-t">${DUR}</b></div><div class="cr-combo"></div><div class="cr-q"></div><div class="cr-opts"></div></div>`;
    const bar = $('.cr-bar i', box), tEl = $('.cr-t', box);
    const show = () => { q = mixQ(P[i++ % P.length]); lock = false; $('.cr-q', box).innerHTML = esc(q.p); $('.cr-q', box).classList.remove('in'); void box.offsetWidth; $('.cr-q', box).classList.add('in');
      $('.cr-opts', box).innerHTML = q.o.map((o, k) => `<button class="opt" data-k="${k}"><kbd>${k + 1}</kbd> ${esc(o)}</button>`).join(''); };
    const answer = (k, btn) => {
      if (lock || !alive) return; lock = true; const good = k === q.c;
      if (good) { combo++; ok++; const gain = 100 * Math.min(combo, 5); pts += gain; left = Math.min(DUR, left + 1); SFX.ok(); btn.classList.add('good'); const r = btn.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 16, 200); }
      else { combo = 0; bad++; left -= 3; SFX.bad(); btn.classList.add('bad'); $$('.opt', box)[q.c]?.classList.add('good'); box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake'); }
      $('.cr-combo', box).textContent = combo > 1 ? `🔥 Racha ×${Math.min(combo, 5)}` : ''; f.setPts(pts);
      setTimeout(() => alive && left > 0 && show(), good ? 380 : 900);
    };
    box.onclick = (e) => { const b = e.target.closest('.opt'); if (b) answer(+b.dataset.k, b); };
    const key = (e) => { const n = +e.key; if (n >= 1 && n <= 4) { const b = $$('.opt', box)[n - 1]; if (b) answer(n - 1, b); } };
    addEventListener('keydown', key);
    const tick = (now) => { if (!alive) return; left -= (now - last) / 1000; last = now; const pct = Math.max(0, left / DUR); bar.style.transform = `scaleX(${pct})`; bar.classList.toggle('low', left < 10); tEl.textContent = Math.max(0, Math.ceil(left));
      if (left <= 0) { alive = false; removeEventListener('keydown', key); endScreen(box, g, pts, `<p class="small muted">Aciertos: ${ok} · Errores: ${bad}</p>`, () => { alive = true; restart(); }); return; }
      tm = requestAnimationFrame(tick); };
    show(); tm = requestAnimationFrame(tick);
    box._stop = () => { alive = false; cancelAnimationFrame(tm); removeEventListener('keydown', key); };
  }
  return () => { alive = false; box._stop?.(); };
}

// ---------- 3. ¿Mito o realidad? ----------
function vf(box, g, f, restart) {
  const items = shuffle((g.items || []).filter((x) => x.texto)); let alive = true;
  if (!items.length) { box.innerHTML = '<p class="empty">Agrega afirmaciones desde el panel.</p>'; return () => {}; }
  startScreen(box, g, '<p>Lee cada afirmación y decide: <b>¿realidad o mito?</b></p><p>Desliza la tarjeta a la derecha (realidad) o a la izquierda (mito), usa los botones o las flechas ← →.</p>', play);
  function play() {
    let i = 0, pts = 0, streak = 0, ok = 0, lock = false;
    box.innerHTML = `<div class="vf"><div class="vf-prog"></div><div class="vf-deck"></div><div class="row gap" style="justify-content:center"><button class="btn vf-no" data-a="0">✗ Mito</button><button class="btn primary vf-si" data-a="1">✓ Realidad</button></div></div>`;
    const deck = $('.vf-deck', box);
    const show = () => {
      if (i >= items.length) { alive = false; return endScreen(box, g, pts, `<p class="small muted">${ok} de ${items.length} correctas</p>`, restart); }
      lock = false; $('.vf-prog', box).textContent = `${i + 1} / ${items.length}${streak > 1 ? ` · 🔥 racha ${streak}` : ''}`;
      deck.innerHTML = `<div class="vf-card in"><p>${esc(items[i].texto)}</p><span class="vf-l">MITO</span><span class="vf-r">REALIDAD</span></div>`;
      const card = $('.vf-card', deck); let sx = null, dx = 0;
      card.addEventListener('pointerdown', (e) => { sx = e.clientX; card.setPointerCapture(e.pointerId); card.style.transition = 'none'; });
      card.addEventListener('pointermove', (e) => { if (sx == null) return; dx = e.clientX - sx; card.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`; card.classList.toggle('to-r', dx > 40); card.classList.toggle('to-l', dx < -40); });
      card.addEventListener('pointerup', () => { if (sx == null) return; sx = null; card.style.transition = ''; if (Math.abs(dx) > 90) answer(dx > 0); else { card.style.transform = ''; card.classList.remove('to-r', 'to-l'); } dx = 0; });
    };
    const answer = (saysTrue) => {
      if (lock) return; lock = true; const it = items[i]; const good = !!it.verdadero === saysTrue; const card = $('.vf-card', deck);
      if (good) { streak++; ok++; pts += 100 + Math.min(streak, 5) * 20; SFX.ok(); } else { streak = 0; SFX.bad(); }
      f.setPts(pts);
      card.style.transform = `translateX(${saysTrue ? 140 : -140}%) rotate(${saysTrue ? 24 : -24}deg)`; card.style.opacity = '0';
      setTimeout(() => {
        deck.innerHTML = `<div class="vf-card flip ${good ? 'good' : 'bad'}"><b>${good ? '¡Correcto!' : 'No exactamente'} · ${it.verdadero ? 'Es REALIDAD' : 'Es MITO'}</b><p>${esc(it.explicacion || '')}</p><button class="btn sm" data-n>Siguiente →</button></div>`;
        if (good) { const r = deck.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + 60, 22, 240); }
        $('[data-n]', deck).addEventListener('click', () => { i++; show(); }); $('[data-n]', deck).focus();
      }, 280);
    };
    box.onclick = (e) => { const b = e.target.closest('[data-a]'); if (b && !lock) answer(b.dataset.a === '1'); };
    const key = (e) => { if (!alive) return; if (e.key === 'ArrowRight') answer(true); if (e.key === 'ArrowLeft') answer(false); };
    addEventListener('keydown', key); box._stop = () => removeEventListener('keydown', key);
    show();
  }
  return () => { alive = false; box._stop?.(); };
}

// ---------- 4. Ordenar ----------
function ordenar(box, g, f, restart) {
  const items = (g.items || []).filter((x) => x.texto && x.valor !== '' && x.valor != null);
  if (items.length < 2) { box.innerHTML = '<p class="empty">Agrega elementos con valor desde el panel.</p>'; return () => {}; }
  const desc = g.orden === 'descendente';
  const goal = items.slice().sort((a, b) => (desc ? b.valor - a.valor : a.valor - b.valor));
  startScreen(box, g, `<p>Arrastra las tarjetas (o usa ▲ ▼) para ordenarlas <b>${desc ? 'de mayor a menor' : 'de menor a mayor'}</b>. Después toca <b>Comprobar</b>.</p>`, play);
  function play() {
    let list = shuffle(items); if (list.every((x, k) => x === goal[k])) list = list.reverse(); let t0 = performance.now(), tries = 0;
    const draw = (check = false) => {
      box.innerHTML = `<div class="ord"><p class="muted small" style="text-align:center">${desc ? '↑ Mayor' : '↑ Menor'}</p><ol class="ord-list">${list.map((x, k) => `<li class="ord-it ${check ? (x === goal[k] ? 'good' : 'bad') : ''}" data-k="${k}" style="--i:${k}"><span class="grip" aria-hidden="true">⋮⋮</span><span class="t">${esc(x.texto)}</span>${check ? `<b class="v">${Number(x.valor).toLocaleString('es-MX')}${g.unidad ? ' ' + esc(g.unidad) : ''}</b>` : `<span class="mv"><button data-u="${k}" aria-label="Subir">▲</button><button data-d="${k}" aria-label="Bajar">▼</button></span>`}</li>`).join('')}</ol><p class="muted small" style="text-align:center">${desc ? '↓ Menor' : '↓ Mayor'}</p>
        <div class="row gap" style="justify-content:center">${check ? '' : '<button class="btn primary" data-c>Comprobar</button>'}</div></div>`;
      if (!check) dnd();
    };
    const dnd = () => {
      const ol = $('.ord-list', box); let drag = null, ph = null, offY = 0;
      ol.addEventListener('pointerdown', (e) => {
        const li = e.target.closest('.ord-it'); if (!li || e.target.closest('button')) return; e.preventDefault();
        const r = li.getBoundingClientRect(); offY = e.clientY - r.top; drag = li; ph = document.createElement('li'); ph.className = 'ord-ph'; ph.style.height = r.height + 'px';
        li.after(ph); li.classList.add('drag'); li.style.width = r.width + 'px'; li.style.top = r.top + 'px'; li.style.left = r.left + 'px'; li.setPointerCapture(e.pointerId); SFX.flip();
        const move = (ev) => { drag.style.top = ev.clientY - offY + 'px'; const sib = [...ol.querySelectorAll('.ord-it:not(.drag)')]; const after = sib.find((s) => ev.clientY < s.getBoundingClientRect().top + s.offsetHeight / 2); if (after) ol.insertBefore(ph, after); else ol.append(ph); };
        const up = () => { li.removeEventListener('pointermove', move); li.removeEventListener('pointerup', up); ph.replaceWith(drag); drag.classList.remove('drag'); drag.style.cssText = ''; const order = [...ol.querySelectorAll('.ord-it')].map((x) => list[+x.dataset.k]); list = order; drag = null; draw(); };
        li.addEventListener('pointermove', move); li.addEventListener('pointerup', up);
      });
    };
    box.onclick = (e) => {
      const u = e.target.closest('[data-u]'), d = e.target.closest('[data-d]');
      if (u) { const k = +u.dataset.u; if (k > 0) { [list[k - 1], list[k]] = [list[k], list[k - 1]]; SFX.flip(); draw(); } }
      if (d) { const k = +d.dataset.d; if (k < list.length - 1) { [list[k + 1], list[k]] = [list[k], list[k + 1]]; SFX.flip(); draw(); } }
      if (e.target.closest('[data-c]')) {
        tries++; const good = list.filter((x, k) => x === goal[k]).length; draw(true);
        if (good === list.length) { const secs = (performance.now() - t0) / 1000; const pts = Math.max(200, list.length * 150 - (tries - 1) * 120 - Math.round(secs * 2)); f.setPts(pts); SFX.ok(); setTimeout(() => endScreen(box, g, pts, `<p class="small muted">Intentos: ${tries} · Tiempo: ${Math.round(secs)} s</p>`, restart), 1700); }
        else { SFX.bad(); const row = document.createElement('div'); row.className = 'row gap'; row.style.justifyContent = 'center'; row.innerHTML = `<p style="margin:8px 0">${good} de ${list.length} en su lugar.</p><button class="btn primary" data-r>Seguir ordenando</button>`; $('.ord', box).append(row); $('[data-r]', box).addEventListener('click', () => draw()); }
      }
    };
    draw();
  }
  return () => { box.onclick = null; };
}

// ---------- 5. Memorama ----------
function parejas(box, g, f, restart) {
  const items = shuffle((g.items || []).filter((x) => x.texto && x.respuesta)).slice(0, 10);
  if (items.length < 2) { box.innerHTML = '<p class="empty">Agrega parejas desde el panel.</p>'; return () => {}; }
  let tm = 0;
  startScreen(box, g, `<p>Voltea dos cartas a la vez y encuentra las <b>${items.length} parejas</b>. Menos movimientos y menos tiempo = más puntos.</p>`, play);
  function play() {
    const cards = shuffle(items.flatMap((it, k) => [{ k, t: it.texto, a: 1 }, { k, t: it.respuesta, a: 0 }]));
    let open = [], found = 0, moves = 0, t0 = performance.now(), lock = false;
    box.innerHTML = `<div class="mm"><div class="mm-hud"><span id="mv">0 movimientos</span><span id="tt">0 s</span></div><div class="mm-grid" style="--n:${cards.length % 5 === 0 && cards.length > 12 ? 5 : cards.length % 6 === 0 && cards.length > 16 ? 6 : 4}">${cards.map((c, i) => `<button class="mm-card" data-i="${i}" style="--i:${i}"><span class="back" aria-hidden="true">✦</span><span class="front ${c.a ? 'a' : 'b'}">${esc(c.t)}</span></button>`).join('')}</div></div>`;
    const tick = () => { $('#tt', box) && ($('#tt', box).textContent = Math.round((performance.now() - t0) / 1000) + ' s'); };
    tm = setInterval(tick, 500);
    box.onclick = (e) => {
      const b = e.target.closest('.mm-card'); if (!b || lock || b.classList.contains('open') || b.classList.contains('done')) return;
      b.classList.add('open'); SFX.flip(); open.push(b);
      if (open.length === 2) {
        moves++; $('#mv', box).textContent = moves + ' movimientos'; lock = true;
        const [x, y] = open.map((n) => cards[+n.dataset.i]);
        if (x.k === y.k && x !== y) { setTimeout(() => { open.forEach((n) => n.classList.add('done')); const r = open[1].getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 18, 200); SFX.ok(); open = []; lock = false; found++;
          const pts = Math.max(100, 1000 + items.length * 120 - moves * 25 - Math.round((performance.now() - t0) / 1000) * 3); f.setPts(found === items.length ? pts : found * 100);
          if (found === items.length) { clearInterval(tm); setTimeout(() => endScreen(box, g, pts, `<p class="small muted">${moves} movimientos · ${Math.round((performance.now() - t0) / 1000)} s</p>`, restart), 700); } }, 380); }
        else setTimeout(() => { open.forEach((n) => n.classList.remove('open')); open = []; lock = false; }, 950);
      }
    };
  }
  return () => { clearInterval(tm); box.onclick = null; };
}

// ---------- 6. ¿Quién soy? ----------
function quienSoy(box, g, f, restart) {
  const items = shuffle((g.items || []).filter((x) => x.respuesta && (x.pistas || []).length)).slice(0, 8);
  if (!items.length) { box.innerHTML = '<p class="empty">Agrega elementos con pistas desde el panel.</p>'; return () => {}; }
  startScreen(box, g, '<p>Te daremos pistas una por una. Adivina con <b>menos pistas</b> para ganar más puntos (300 → 200 → 100).</p>', play);
  function play() {
    let i = 0, pts = 0, ok = 0;
    const round = () => {
      if (i >= items.length) return endScreen(box, g, pts, `<p class="small muted">${ok} de ${items.length} adivinados</p>`, restart);
      const it = items[i]; let shown = 1; const others = shuffle(items.concat((g.items || [])).filter((x) => x.respuesta !== it.respuesta).map((x) => x.respuesta)); const opts = shuffle([it.respuesta, ...[...new Set(others)].slice(0, 3)]);
      const render = () => {
        const val = Math.max(100, 300 - (shown - 1) * 100);
        box.innerHTML = `<div class="qs"><p class="muted small">Ronda ${i + 1} de ${items.length} · vale <b>${val}</b> puntos</p><ul class="qs-clues">${it.pistas.slice(0, shown).map((p, k) => `<li style="--i:${k}">🔭 ${esc(p)}</li>`).join('')}</ul>
          <div class="cr-opts">${opts.map((o, k) => `<button class="opt" data-o="${esc(o)}"><kbd>${k + 1}</kbd> ${esc(o)}</button>`).join('')}</div>
          ${shown < it.pistas.length ? '<button class="btn sm" data-more>Otra pista (−100)</button>' : ''}</div>`;
      };
      render();
      box.onclick = (e) => {
        if (e.target.closest('[data-more]')) { shown++; SFX.flip(); render(); return; }
        const b = e.target.closest('.opt'); if (!b) return; box.onclick = null; const good = b.dataset.o === it.respuesta;
        $$('.opt', box).forEach((x) => { if (x.dataset.o === it.respuesta) x.classList.add('good'); }); if (!good) b.classList.add('bad');
        if (good) { ok++; pts += Math.max(100, 300 - (shown - 1) * 100); SFX.ok(); const r = b.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 20, 220); } else SFX.bad();
        f.setPts(pts);
        const rest = it.pistas.slice(shown).map((p) => `<li>🔭 ${esc(p)}</li>`).join('');
        box.querySelector('.qs').insertAdjacentHTML('beforeend', `<div class="qs-reveal ${good ? 'good' : 'bad'}"><b>${good ? '¡Exacto!' : 'Era ' + esc(it.respuesta)}</b>${rest ? `<ul class="qs-clues">${rest}</ul>` : ''}<button class="btn primary sm" data-next>Siguiente →</button></div>`);
        $('[data-next]', box).addEventListener('click', () => { i++; round(); });
      };
    };
    round();
  }
  return () => { box.onclick = null; };
}

// ---------- Exámenes ----------
function examView(el, id) {
  const c = content(); let ex = visibles(c.examenes).find((x) => x.id === id);
  if (id === 'gran-examen') { const all = visibles(c.examenes).flatMap((e) => (e.preguntas || []).map((q) => ({ ...q, _ex: e.titulo }))); ex = { id, titulo: 'Gran examen ÓRBITA', descripcion: '20 preguntas al azar de todos los exámenes.', minutos: 15, aprobar: 70, mezclar: true, color: '#B7FF3C', preguntas: shuffle(all).slice(0, 20) }; }
  if (!ex) { el.innerHTML = '<section class="wrap page-head"><h1>Examen no encontrado</h1><a class="btn" href="#/juegos">Volver</a></section>'; return; }
  const qs0 = (ex.preguntas || []).filter((q) => q.p && (q.o || []).length >= 2).map((q) => ({ p: q.p, o: q.o, c: Math.max(1, Math.min(q.o.length, q.c || 1)) - 1, e: q.e || '' }));
  const aprobar = ex.aprobar > 0 ? ex.aprobar : 70; let timer = 0;
  el.innerHTML = `<section class="wrap page-head"><a class="small" href="#/juegos#gx">← Exámenes</a><div class="row gap"><span class="gp-ico" aria-hidden="true">📝</span><h1 style="margin:0">${esc(ex.titulo)}</h1></div><p class="lead">${esc(ex.descripcion || '')}</p></section>
    <section class="wrap"><div class="gp-stage ex-stage" style="--gc:${esc(ex.color || '#B79BFF')}"><div class="gp-box" id="xb"></div></div></section>`;
  const box = $('#xb', el);
  const intro = () => {
    box.innerHTML = `<div class="gp-over"><div class="gp-trophy" aria-hidden="true">📝</div><h2>Tu misión: aprobar este examen</h2>
      <div class="ex-facts"><div><b>${qs0.length}</b><small>preguntas</small></div><div><b>${ex.minutos ? ex.minutos + ' min' : 'Libre'}</b><small>tiempo</small></div><div><b>${aprobar} %</b><small>para aprobar</small></div></div>
      <p class="muted">Verás la explicación después de cada respuesta. Si apruebas, ganas XP y un certificado descargable.</p><button class="btn primary lg" data-go>Comenzar examen</button></div>`;
    $('[data-go]', box).addEventListener('click', () => { tone(1, 0.001); start(); });
  };
  const start = () => {
    const qs = (ex.mezclar !== false ? shuffle(qs0) : qs0).map((q) => (ex.mezclar !== false ? mixQ(q) : q)); const ans = []; let i = 0; let left = (ex.minutos || 0) * 60; const t0 = performance.now();
    box.innerHTML = `<div class="ex"><div class="ex-top"><div class="ex-steps">${qs.map((_, k) => `<i data-s="${k}"></i>`).join('')}</div><b class="ex-time">${left ? '' : ''}</b></div><div class="ex-body"></div></div>`;
    const body = $('.ex-body', box), tEl = $('.ex-time', box);
    if (left) timer = setInterval(() => { left--; tEl.textContent = `⏱ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; tEl.classList.toggle('low', left <= 30); if (left <= 0) { clearInterval(timer); finish(); } }, 1000);
    const show = () => {
      if (i >= qs.length) return finish(); const q = qs[i];
      $$('.ex-steps i', box).forEach((s, k) => s.className = k < i ? (ans[k]?.ok ? 'ok' : 'bad') : k === i ? 'cur' : '');
      body.innerHTML = `<p class="muted small">Pregunta ${i + 1} de ${qs.length}</p><h2 class="ex-q">${esc(q.p)}</h2><div class="cr-opts ex-opts">${q.o.map((o, k) => `<button class="opt" data-k="${k}" style="--i:${k}"><kbd>${'ABCDEF'[k]}</kbd> ${esc(o)}</button>`).join('')}</div><div class="ex-fb"></div>`;
    };
    const pick = (k, b) => {
      if (ans[i]) return; const q = qs[i]; const ok = k === q.c; ans[i] = { k, ok };
      $$('.opt', body).forEach((x, n) => { x.disabled = true; if (n === q.c) x.classList.add('good'); }); if (!ok) b.classList.add('bad');
      if (ok) { SFX.ok(); const r = b.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 18, 220); } else SFX.bad();
      $('.ex-fb', body).innerHTML = `<div class="qs-reveal ${ok ? 'good' : 'bad'}"><b>${ok ? '¡Correcto!' : 'Respuesta correcta: ' + esc(q.o[q.c])}</b><p>${esc(q.e)}</p><button class="btn primary" data-next>${i + 1 < qs.length ? 'Siguiente →' : 'Ver resultado'}</button></div>`;
      $('[data-next]', body).focus();
    };
    body.addEventListener('click', (e) => { const b = e.target.closest('.opt'); if (b) pick(+b.dataset.k, b); if (e.target.closest('[data-next]')) { i++; show(); } });
    const key = (e) => { const k = 'abcdef'.indexOf(e.key.toLowerCase()); const n = +e.key; const idx = k >= 0 ? k : n >= 1 ? n - 1 : -1; const b = $$('.opt', body)[idx]; if (b && !b.disabled) pick(idx, b); };
    addEventListener('keydown', key);
    const finish = () => {
      clearInterval(timer); removeEventListener('keydown', key);
      const right = ans.filter((a) => a?.ok).length, pct = Math.round((right / qs.length) * 100), pass = pct >= aprobar, secs = Math.round((performance.now() - t0) / 1000);
      saveQuiz('examen:' + ex.id, right, qs.length);
      const gotXp = pass ? complete('examen:' + ex.id, 'examen', 100, 'Examen: ' + ex.titulo) : false;
      if (pass) SFX.win(); else SFX.bad();
      box.innerHTML = `<div class="gp-over ex-res"><div class="ring" style="--p:${pct}"><b data-count="${pct}" data-suffix=" %">0 %</b></div>
        <h2>${pass ? '¡Aprobado! 🚀' : 'Casi: sigue entrenando'}</h2><p class="muted">${right} de ${qs.length} correctas · ${Math.floor(secs / 60)} min ${secs % 60} s${gotXp ? ' · +100 XP' : ''}</p>
        <div class="row gap wrap" style="justify-content:center">${pass ? '<button class="btn primary" data-cert>🎖 Obtener certificado</button>' : ''}<button class="btn" data-again>Intentar de nuevo</button><a class="btn" href="#/juegos#gx">Otros exámenes</a></div>
        <details class="ex-rev"><summary>Revisar respuestas</summary><ol>${qs.map((q, k) => `<li class="${ans[k]?.ok ? 'good' : 'bad'}"><b>${esc(q.p)}</b><br><span>${ans[k] ? (ans[k].ok ? '✓ ' : '✗ Tu respuesta: ' + esc(q.o[ans[k].k]) + ' · ') : '— Sin responder · '}${ans[k]?.ok ? esc(q.o[q.c]) : 'Correcta: ' + esc(q.o[q.c])}</span>${q.e ? `<br><small class="muted">${esc(q.e)}</small>` : ''}</li>`).join('')}</ol></details></div>`;
      const r = box.getBoundingClientRect(); if (pass) burst(r.left + r.width / 2, r.top + 140, 70, 460, true);
      $('[data-again]', box).addEventListener('click', intro);
      $('[data-cert]', box)?.addEventListener('click', () => certificado(ex, pct));
    };
    show();
    box._stop = () => { clearInterval(timer); removeEventListener('keydown', key); };
  };
  intro();
  return () => { clearInterval(timer); box._stop?.(); };
}

// ---------- Certificado (imagen PNG generada en el navegador) ----------
function certificado(ex, pct) {
  const m = modal(`<label class="field"><span>Nombre que aparecerá</span><input class="input" id="cn" maxlength="60" value="${esc(storage.get('nombre', ''))}" placeholder="Tu nombre"></label><canvas id="cc" class="cert-cv" width="1600" height="1131"></canvas>
    <div class="row gap wrap"><button class="btn primary" id="cd">Descargar PNG</button><button class="btn" id="cp">Guardar en mi portafolio</button></div><p class="small muted">Reconocimiento interno de ÓRBITA, sin valor oficial.</p>`, { title: 'Tu certificado de misión', wide: true });
  const cv = $('#cc', m.el), g = cv.getContext('2d'); const W = 1600, H = 1131;
  const draw = () => {
    const name = $('#cn', m.el).value.trim() || 'Explorador(a) espacial'; storage.set('nombre', $('#cn', m.el).value.trim());
    const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#120c2b'); bg.addColorStop(0.6, '#1c1240'); bg.addColorStop(1, '#0a0716'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 380; i++) { const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * W, y = (Math.sin(i * 47.3 + 1) * 0.5 + 0.5) * H; g.globalAlpha = 0.2 + ((i * 37) % 10) / 14; g.fillStyle = '#fff'; g.fillRect(x, y, i % 9 === 0 ? 2.4 : 1.3, i % 9 === 0 ? 2.4 : 1.3); }
    g.globalAlpha = 1; const neb = g.createRadialGradient(W * 0.82, H * 0.2, 10, W * 0.82, H * 0.2, 520); neb.addColorStop(0, 'rgba(139,92,246,.45)'); neb.addColorStop(1, 'rgba(139,92,246,0)'); g.fillStyle = neb; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#B7FF3C'; g.lineWidth = 4; g.strokeRect(40, 40, W - 80, H - 80); g.strokeStyle = 'rgba(183,155,255,.6)'; g.lineWidth = 1.5; g.strokeRect(58, 58, W - 116, H - 116);
    g.textAlign = 'center'; g.fillStyle = '#F7F4FF'; g.font = '800 64px Sora, sans-serif'; g.fillText('ÓRBITA', W / 2, 170);
    g.strokeStyle = '#49DDF2'; g.lineWidth = 4; g.beginPath(); g.ellipse(W / 2 + 120, 150, 60, 18, -0.2, Math.PI * 1.1, Math.PI * 1.95); g.stroke();
    g.fillStyle = '#B7FF3C'; g.font = '700 28px Inter, sans-serif'; g.fillText('CERTIFICADO DE MISIÓN', W / 2, 250);
    g.fillStyle = '#C4BADB'; g.font = '400 30px Inter, sans-serif'; g.fillText('Se otorga a', W / 2, 360);
    const ng = g.createLinearGradient(W / 2 - 400, 0, W / 2 + 400, 0); ng.addColorStop(0, '#B7FF3C'); ng.addColorStop(1, '#49DDF2'); g.fillStyle = ng; g.font = `800 ${name.length > 26 ? 60 : 80}px Sora, sans-serif`; g.fillText(name, W / 2, 470);
    g.fillStyle = '#F7F4FF'; g.font = '400 32px Inter, sans-serif'; g.fillText(`por aprobar el examen «${ex.titulo}»`, W / 2, 570);
    g.fillStyle = '#B7FF3C'; g.font = '800 46px Sora, sans-serif'; g.fillText(`${pct} % de aciertos`, W / 2, 650);
    g.fillStyle = '#C4BADB'; g.font = '400 26px Inter, sans-serif'; g.fillText(fechaLarga(new Date().toISOString().slice(0, 10)), W / 2, 720);
    const sx = W - 280, sy = H - 250; g.save(); g.translate(sx, sy); for (let k = 0; k < 24; k++) { g.rotate(Math.PI / 12); g.fillStyle = k % 2 ? '#8B5CF6' : '#B79BFF'; g.beginPath(); g.moveTo(0, -118); g.lineTo(12, -96); g.lineTo(-12, -96); g.fill(); }
    g.fillStyle = '#2B214A'; g.beginPath(); g.arc(0, 0, 100, 0, 7); g.fill(); g.strokeStyle = '#B7FF3C'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#B7FF3C'; g.font = '800 30px Sora, sans-serif'; g.fillText('ÓRBITA', 0, 0); g.font = '600 15px Inter, sans-serif'; g.fillStyle = '#F7F4FF'; g.fillText('MISIÓN CUMPLIDA', 0, 30); g.restore();
    g.textAlign = 'left'; g.fillStyle = '#C4BADB'; g.font = '400 22px Inter, sans-serif'; g.fillText('Laboratorio espacial ÓRBITA', 120, H - 170); g.fillText('Del aula al espacio', 120, H - 136);
    g.strokeStyle = 'rgba(204,184,255,.5)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(120, H - 200); g.lineTo(560, H - 200); g.stroke();
    g.font = '400 16px Inter, sans-serif'; g.fillStyle = 'rgba(196,186,219,.7)'; g.fillText('Reconocimiento interno de ÓRBITA, sin valor oficial.', 120, H - 96);
  };
  draw(); $('#cn', m.el).addEventListener('input', draw);
  $('#cd', m.el).addEventListener('click', () => cv.toBlob((b) => { const u = URL.createObjectURL(b); const a = document.createElement('a'); a.href = u; a.download = `certificado-orbita-${ex.id}.png`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 3000); }, 'image/png'));
  $('#cp', m.el).addEventListener('click', () => { addPortfolio('certificado', `Certificado: ${ex.titulo}`, { examen: ex.titulo, porcentaje: pct, nombre: $('#cn', m.el).value.trim(), fecha: new Date().toISOString() }); toast('Certificado guardado 🎖'); });
}
