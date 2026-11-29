// Efectos visuales de ÓRBITA: cosmos animado de fondo, salto warp entre secciones, estela de polvo estelar,
// aparición al hacer scroll, tarjetas con inclinación 3D y foco de luz, ondas en botones, explosiones de estrellas
// al ganar XP, barra de progreso de lectura y contadores animados. Respeta "reducir movimiento" y se puede apagar.
import { storage } from './util.js';

const RM = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const FINE = () => window.matchMedia?.('(pointer: fine)').matches;
const LOW = (navigator.hardwareConcurrency || 4) <= 2;
const COLORS = ['#B7FF3C', '#49DDF2', '#B79BFF', '#FF61C7', '#FFB454', '#F7F4FF'];
let enabled = true, warpT = 0, inited = false;
const parts = []; let pctx = null, pcv = null, pRaf = 0;

export const fxEnabled = () => enabled;
export function setFx(on) {
  enabled = !!on; storage.set('fx', enabled ? 'on' : 'off');
  document.documentElement.classList.toggle('fx-off', !enabled);
  if (!enabled) { parts.length = 0; pctx?.clearRect(0, 0, pcv.width, pcv.height); }
}

// ---------- Cosmos de fondo ----------
function cosmos() {
  const cv = document.createElement('canvas'); cv.id = 'cosmos'; cv.setAttribute('aria-hidden', 'true'); document.body.prepend(cv);
  const c = cv.getContext('2d'); let W = 0, H = 0, stars = [], mx = 0, my = 0, tmx = 0, tmy = 0;
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  const build = () => {
    W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.min(LOW ? 180 : 420, Math.round((W * H) / 3800));
    stars = Array.from({ length: n }, () => { const z = Math.random() ** 1.6; return { x: Math.random() * W, y: Math.random() * H * 2, z, r: 0.35 + z * 1.5, p: Math.random() * 6.28, s: 0.6 + Math.random() * 2.2, col: Math.random() < 0.12 ? COLORS[(Math.random() * 3) | 0] : '#ffffff' }; });
  };
  build(); addEventListener('resize', build);
  addEventListener('pointermove', (e) => { tmx = e.clientX / W - 0.5; tmy = e.clientY / H - 0.5; }, { passive: true });
  const shoot = []; let nextShoot = 2, sat = null, nextSat = 8, last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;
    if (document.hidden) { requestAnimationFrame(frame); return; }
    c.clearRect(0, 0, W, H);
    mx += (tmx - mx) * 0.04; my += (tmy - my) * 0.04;
    const sy = scrollY; const warp = enabled && !RM() ? Math.max(0, warpT) : 0; warpT -= dt * 2.2;
    const cx = W / 2, cy = H / 2;
    for (const s of stars) {
      const px = (s.x - mx * 40 * s.z) % W, py = ((((s.y - sy * (0.05 + s.z * 0.25) - my * 30 * s.z) % (H * 2)) + H * 2) % (H * 2)) - H * 0.5;
      if (py < -10 || py > H + 10) continue;
      const tw = enabled && !RM() ? 0.55 + 0.45 * Math.sin(t * s.s + s.p) : 0.8;
      c.globalAlpha = (0.25 + s.z * 0.75) * tw;
      if (warp > 0.02) {
        const dx = px - cx, dy = py - cy; const k = warp * (0.08 + s.z * 0.5);
        c.strokeStyle = s.col; c.lineWidth = s.r; c.beginPath(); c.moveTo(px, py); c.lineTo(px + dx * k, py + dy * k); c.stroke();
      } else { c.fillStyle = s.col; c.fillRect(px, py, s.r, s.r); if (s.z > 0.85) { c.globalAlpha *= 0.25; c.fillRect(px - s.r, py - s.r, s.r * 3, s.r * 3); } }
    }
    c.globalAlpha = 1;
    if (enabled && !RM()) {
      nextShoot -= dt; if (nextShoot <= 0) { nextShoot = 3 + Math.random() * 6; const a = 0.35 + Math.random() * 0.4; shoot.push({ x: Math.random() * W * 0.9, y: Math.random() * H * 0.45, vx: Math.cos(a) * 900, vy: Math.sin(a) * 900, l: 0 }); }
      for (let i = shoot.length - 1; i >= 0; i--) {
        const s = shoot[i]; s.l += dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.l > 0.9) { shoot.splice(i, 1); continue; }
        const g = c.createLinearGradient(s.x, s.y, s.x - s.vx * 0.16, s.y - s.vy * 0.16); g.addColorStop(0, `rgba(255,255,255,${0.9 * (1 - s.l)})`); g.addColorStop(1, 'rgba(183,255,60,0)');
        c.strokeStyle = g; c.lineWidth = 1.8; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - s.vx * 0.16, s.y - s.vy * 0.16); c.stroke();
      }
      nextSat -= dt; if (!sat && nextSat <= 0) { sat = { x: -40, y: H * (0.15 + Math.random() * 0.6), v: 18 + Math.random() * 16 }; nextSat = 25 + Math.random() * 20; }
      if (sat) { sat.x += sat.v * dt; const bl = Math.sin(t * 6) > 0.6; c.fillStyle = '#49DDF2'; c.globalAlpha = 0.7; c.fillRect(sat.x - 7, sat.y - 1, 5, 2); c.fillRect(sat.x + 3, sat.y - 1, 5, 2); c.fillStyle = '#fff'; c.fillRect(sat.x - 1.5, sat.y - 1.5, 3, 3); if (bl) { c.fillStyle = '#FF61C7'; c.globalAlpha = 1; c.fillRect(sat.x - 0.5, sat.y - 4, 1.5, 1.5); } c.globalAlpha = 1; if (sat.x > W + 40) sat = null; }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
export function warp(strength = 1) { if (enabled && !RM()) warpT = Math.max(warpT, strength); }

// ---------- Partículas (estela, clics, explosiones) ----------
function particles() {
  pcv = document.createElement('canvas'); pcv.id = 'fxp'; pcv.setAttribute('aria-hidden', 'true'); document.body.append(pcv);
  pctx = pcv.getContext('2d'); const dpr = Math.min(2, window.devicePixelRatio || 1);
  const size = () => { pcv.width = innerWidth * dpr; pcv.height = innerHeight * dpr; pctx.setTransform(dpr, 0, 0, dpr, 0, 0); }; size(); addEventListener('resize', size);
  let lx = 0, ly = 0;
  addEventListener('pointermove', (e) => {
    if (!enabled || RM() || e.pointerType !== 'mouse') return;
    const d = Math.hypot(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY; if (d < 2) return;
    const n = Math.min(3, 1 + (d / 18) | 0); for (let i = 0; i < n; i++) emit(e.clientX, e.clientY, { speed: 30, life: 0.55 + Math.random() * 0.5, size: 0.8 + Math.random() * 1.8 });
  }, { passive: true });
  addEventListener('pointerdown', (e) => { if (!enabled || RM()) return; if (e.target.closest('canvas.gl, .viz, .gp-box, input, textarea, select')) return; burst(e.clientX, e.clientY, 14, 160); }, { passive: true });
}
function emit(x, y, { speed = 60, life = 0.8, size = 2, col, vx = 0, vy = 0, g = 0, star = false } = {}) {
  if (parts.length > (LOW ? 220 : 600)) return;
  const a = Math.random() * 6.283, s = speed * (0.3 + Math.random());
  parts.push({ x, y, vx: Math.cos(a) * s + vx, vy: Math.sin(a) * s + vy, l: 0, L: life, r: size, col: col || COLORS[(Math.random() * 4) | 0], g, star });
  if (!pRaf) { let last = performance.now(); const loop = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; stepParts(dt); pRaf = parts.length ? requestAnimationFrame(loop) : 0; if (!pRaf) pctx.clearRect(0, 0, pcv.width, pcv.height); }; pRaf = requestAnimationFrame(loop); }
}
function stepParts(dt) {
  const c = pctx; c.clearRect(0, 0, pcv.width, pcv.height); c.globalCompositeOperation = 'lighter';
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.l += dt; if (p.l >= p.L) { parts.splice(i, 1); continue; }
    p.vx *= 0.97; p.vy = p.vy * 0.97 + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const k = 1 - p.l / p.L;
    c.globalAlpha = k; c.fillStyle = p.col;
    if (p.star) { const r = p.r * (0.6 + k); c.beginPath(); for (let j = 0; j < 8; j++) { const rr = j % 2 ? r * 0.4 : r * 1.6; const a = (j / 8) * 6.283 + p.l * 4; c.lineTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr); } c.fill(); }
    else { c.beginPath(); c.arc(p.x, p.y, p.r * k + 0.3, 0, 6.283); c.fill(); }
  }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
}
export function burst(x, y, n = 30, speed = 260, star = false) { if (!enabled || RM() || !pctx) return; for (let i = 0; i < n; i++) emit(x, y, { speed, life: 0.7 + Math.random() * 0.7, size: star ? 3 + Math.random() * 3 : 1.2 + Math.random() * 2.2, g: star ? 260 : 60, star }); }

// ---------- Aparición al hacer scroll ----------
const SEL = '.page-head h1, .page-head .lead, .section-head, .card, .fcard, .mitem, .src-group, .kpi, .stat, .stats-row > *, .ticker, .subnav, .route-steps, .gift .msg > *';
let io = null;
function scan(root) {
  if (!enabled || RM() || !io) return;
  const els = [...root.querySelectorAll(SEL)].filter((el) => !el.classList.contains('rv') && !el.closest('.modal-wrap, .viz, .stage, .hero-copy') && !el.parentElement?.closest('.rv'));
  const counts = new Map();
  els.forEach((el) => { const p = el.parentElement; const i = counts.get(p) || 0; counts.set(p, i + 1); el.style.setProperty('--rd', `${Math.min(i, 7) * 70}ms`); el.classList.add('rv'); io.observe(el); });
}
function reveal() {
  io = 'IntersectionObserver' in window ? new IntersectionObserver((ents) => ents.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px', threshold: 0.06 }) : null;
  const app = document.getElementById('app'); if (!app || !io) return;
  let tm = 0; new MutationObserver(() => { clearTimeout(tm); tm = setTimeout(() => { scan(app); count(app); }, 30); }).observe(app, { childList: true, subtree: true });
}

// ---------- Contadores animados: <b data-count="44">0</b> ----------
function count(root) {
  root.querySelectorAll('[data-count]:not([data-counted])').forEach((el) => {
    el.dataset.counted = '1'; const to = +el.dataset.count, suf = el.dataset.suffix || ''; const fmt = (v) => Math.round(v).toLocaleString('es-MX') + suf;
    if (!enabled || RM() || !io) { el.textContent = fmt(to); return; }
    const o = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; o.disconnect(); const t0 = performance.now(), D = 1400 + Math.min(1200, to / 4); const step = (now) => { const k = Math.min(1, (now - t0) / D); el.textContent = fmt(to * (1 - (1 - k) ** 4)); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); });
    o.observe(el);
  });
}

// ---------- Tarjetas: inclinación 3D + foco de luz ----------
const TILT = '.card.link, .fcard, .mitem, .cards > a.card, .tilt, .pf-grid > .card, .lab-card';
function tilt() {
  let cur = null;
  const reset = (el) => { el.style.transform = ''; el.classList.remove('tilting'); };
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const el = e.target.closest?.('.card, .fcard, .mitem');
    if (cur && cur !== el) { reset(cur); cur = null; }
    if (!el) return;
    const r = el.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--mx', `${x * 100}%`); el.style.setProperty('--my', `${y * 100}%`); el.classList.add('spot');
    if (!enabled || RM() || !el.matches(TILT) || r.width > 700) return;
    cur = el; el.classList.add('tilting');
    el.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 7}deg) rotateY(${(x - 0.5) * 9}deg) translateY(-4px)`;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { if (cur) reset(cur); cur = null; });
}

// ---------- Ondas en botones ----------
function ripples() {
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest?.('.btn, .subnav button, .subnav a, .seg button'); if (!b || !enabled || RM()) return;
    const r = b.getBoundingClientRect(); const s = document.createElement('span'); s.className = 'ripple';
    const d = Math.max(r.width, r.height) * 2.2; s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    b.append(s); setTimeout(() => s.remove(), 650);
  });
}

// ---------- XP: lluvia de estrellas cuando aparece un aviso de logro ----------
function xpWatch() {
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
    if (n.nodeType !== 1) return;
    if (n.id === 'toasts') { xpObserve(n); return; }
  }))).observe(document.body, { childList: true });
  const t = document.getElementById('toasts'); if (t) xpObserve(t);
}
function xpObserve(root) {
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
    if (n.nodeType !== 1 || !/XP|logro|Logro|rango|Rango/.test(n.textContent || '')) return;
    n.classList.add('xp');
    requestAnimationFrame(() => { const r = n.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 46, 380, true); });
  }))).observe(root, { childList: true });
}

// ---------- Barra de progreso de lectura y cabecera ----------
function scrollUi() {
  const bar = document.createElement('div'); bar.id = 'scrollbar'; bar.setAttribute('aria-hidden', 'true'); document.body.append(bar);
  const top = document.getElementById('top');
  const on = () => { const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`; top?.classList.toggle('scrolled', scrollY > 10); };
  addEventListener('scroll', on, { passive: true }); on();
}

// ---------- Cohete: despega desde un botón y luego navega ----------
export function launch(fromEl, href) {
  if (!enabled || RM()) { location.hash = href.replace(/^#/, ''); return; }
  const r = fromEl.getBoundingClientRect(); const x0 = r.left + r.width / 2, y0 = r.top;
  const el = document.createElement('div'); el.className = 'rocket-fly'; el.innerHTML = ROCKET; document.body.append(el);
  const t0 = performance.now(); const D = 1100;
  const step = (now) => {
    const k = Math.min(1, (now - t0) / D); const e = k * k * k; const x = x0 + Math.sin(k * 3) * 30 * k, y = y0 - e * (y0 + 200);
    el.style.transform = `translate(${x - 22}px, ${y - 60}px) rotate(${Math.cos(k * 3) * 8 * k}deg)`;
    for (let i = 0; i < 3; i++) emit(x + (Math.random() - 0.5) * 10, y + 50, { speed: 40, vy: 140 + Math.random() * 120, life: 0.6 + Math.random() * 0.6, size: 3 + Math.random() * 5, col: Math.random() < 0.5 ? '#FFB454' : (Math.random() < 0.5 ? '#FF61C7' : '#C4BADB'), g: 40 });
    if (k < 1) requestAnimationFrame(step); else { el.remove(); warp(1.3); location.hash = href.replace(/^#/, ''); }
  };
  burst(x0, y0 + r.height / 2, 30, 220); requestAnimationFrame(step);
}
export const ROCKET = `<svg viewBox="0 0 44 120" width="44" height="120" aria-hidden="true"><defs><linearGradient id="rk" x1="0" x2="1"><stop offset="0" stop-color="#cfc8e8"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#9d92c4"/></linearGradient><linearGradient id="fl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c8"/><stop offset=".4" stop-color="#FFB454"/><stop offset="1" stop-color="#FF61C7" stop-opacity="0"/></linearGradient></defs><path d="M22 2c9 10 13 26 13 44v26H9V46C9 28 13 12 22 2z" fill="url(#rk)"/><circle cx="22" cy="36" r="6" fill="#2B214A" stroke="#49DDF2" stroke-width="2"/><path d="M9 56 0 76v8l9-6zM35 56l9 20v8l-9-6z" fill="#8B5CF6"/><rect x="13" y="72" width="18" height="6" rx="2" fill="#5b4f86"/><path class="flame" d="M14 78h16c0 14-4 30-8 40-4-10-8-26-8-40z" fill="url(#fl)"/><path d="M22 2c3 4 5 8 6 12H16c1-4 3-8 6-12z" fill="#B7FF3C"/></svg>`;

// ---------- Inicio ----------
export function initFX() {
  if (inited) return; inited = true;
  enabled = storage.get('fx', 'on') !== 'off'; document.documentElement.classList.toggle('fx-off', !enabled);
  cosmos(); particles(); reveal(); tilt(); ripples(); xpWatch(); scrollUi();
}
export function afterRoute() { const app = document.getElementById('app'); if (!app) return; app.classList.remove('enter'); void app.offsetWidth; app.classList.add('enter'); scan(app); count(app); }
