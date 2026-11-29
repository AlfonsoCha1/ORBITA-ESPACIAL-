// Utilidades compartidas: HTML seguro, markdown mínimo, formato, almacenamiento, toasts, modales, descargas.

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

/** URL segura: solo http(s), mailto o rutas internas. */
export function safeUrl(u) {
  const s = String(u ?? '').trim();
  if (/^(https?:)?\/\//i.test(s) || /^mailto:/i.test(s) || /^#/.test(s) || /^[\w./-]+$/.test(s)) {
    if (/^javascript:/i.test(s)) return '#';
    return s;
  }
  return '#';
}

/** Markdown mínimo y seguro: **negritas**, *itálicas*, `código`, [texto](url) y saltos de línea. */
export function md(text) {
  let s = esc(text);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => `<a href="${esc(safeUrl(u.replace(/&amp;/g, '&')))}" target="_blank" rel="noopener">${t}</a>`);
  return s.replace(/\n/g, '<br>');
}

export const fmt = (n, d = 0) => (Number.isFinite(+n) ? (+n).toLocaleString('es-MX', { maximumFractionDigits: d, minimumFractionDigits: d }) : '—');
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const debounce = (fn, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export const slug = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
export const fechaLarga = (iso) => { try { return new Date(iso + (iso.length <= 10 ? 'T12:00:00' : '')).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }); } catch { return iso; } };

/** Almacenamiento local tolerante a fallos (navegadores privados o marcos restringidos). */
const mem = new Map();
export const storage = {
  get(k, def = null) { try { const v = localStorage.getItem('orbita:' + k); return v == null ? (mem.has(k) ? mem.get(k) : def) : JSON.parse(v); } catch { return mem.has(k) ? mem.get(k) : def; } },
  set(k, v) { mem.set(k, v); try { localStorage.setItem('orbita:' + k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { mem.delete(k); try { localStorage.removeItem('orbita:' + k); } catch { /* sin almacenamiento */ } },
  session(k, v) { try { if (v === undefined) return sessionStorage.getItem('orbita:' + k); sessionStorage.setItem('orbita:' + k, v); } catch { return null; } },
};

/** Generador pseudoaleatorio con semilla (mulberry32). */
export function rng(seed = 1) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Ruido de valor 2D suave con octavas (para texturas procedurales). */
export function makeNoise(seed = 7) {
  const r = rng(seed); const P = new Uint8Array(512); const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  const V = new Float32Array(256).map(() => r());
  const s = (t) => t * t * (3 - 2 * t);
  const n2 = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const a = V[P[(xi & 255) + P[yi & 255]]], b = V[P[((xi + 1) & 255) + P[yi & 255]]];
    const c = V[P[(xi & 255) + P[(yi + 1) & 255]]], d = V[P[((xi + 1) & 255) + P[(yi + 1) & 255]]];
    const u = s(xf), v = s(yf); return lerp(lerp(a, b, u), lerp(c, d, u), v);
  };
  return (x, y, oct = 4) => { let f = 1, a = 0.5, t = 0, n = 0; for (let i = 0; i < oct; i++) { t += a * n2(x * f, y * f); n += a; f *= 2; a *= 0.5; } return t / n; };
}

/** Toast accesible. */
export function toast(msg, kind = 'ok') {
  let root = $('#toasts');
  if (!root) { root = document.createElement('div'); root.id = 'toasts'; root.setAttribute('aria-live', 'polite'); document.body.append(root); }
  const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = msg; root.append(t);
  setTimeout(() => t.classList.add('out'), 3200); setTimeout(() => t.remove(), 3700);
}

/** Modal accesible. Devuelve { el, close }. */
export function modal(html, { title = '', wide = false, onClose } = {}) {
  const prev = document.activeElement;
  const wrap = document.createElement('div'); wrap.className = 'modal-wrap';
  wrap.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <button class="modal-x" aria-label="Cerrar">✕</button>${title ? `<h2 class="modal-title">${esc(title)}</h2>` : ''}<div class="modal-body">${html}</div></div>`;
  document.body.append(wrap); document.body.classList.add('no-scroll');
  const close = () => { wrap.remove(); if (!$('.modal-wrap')) document.body.classList.remove('no-scroll'); document.removeEventListener('keydown', onKey); prev?.focus?.(); onClose?.(); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
  $('.modal-x', wrap).addEventListener('click', close);
  setTimeout(() => ($('input,select,textarea,button:not(.modal-x)', wrap) || $('.modal-x', wrap)).focus(), 30);
  return { el: $('.modal-body', wrap), close };
}

/** Descarga un archivo; si el entorno la bloquea, ofrece copiar. */
export function download(name, text, type = 'text/plain') {
  try {
    const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('Descarga iniciada: ' + name);
  } catch { copy(text); }
}
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Copiado al portapapeles'); }
  catch { const m = modal(`<p>Copia el texto manualmente:</p><textarea class="input mono" rows="12" readonly>${esc(text)}</textarea>`, { title: 'Copiar' }); m.el.querySelector('textarea').select(); }
}

/** Gráfica de líneas simple en canvas (con DPR). series: [{color, data:[[x,y]...]}] */
export function plotLines(canvas, series, { xr, yr, xl = '', yl = '', grid = 5 } = {}) {
  const dpr = Math.min(2, window.devicePixelRatio || 1); const W = canvas.clientWidth, H = canvas.clientHeight;
  if (!W || !H) return; canvas.width = W * dpr; canvas.height = H * dpr;
  const c = canvas.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  const pad = { l: 44, r: 10, t: 10, b: 28 };
  const all = series.flatMap((s) => s.data);
  const [x0, x1] = xr || [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0]))];
  let [y0, y1] = yr || [Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))];
  if (y0 === y1) { y0 -= 1; y1 += 1; }
  const X = (x) => pad.l + ((x - x0) / (x1 - x0 || 1)) * (W - pad.l - pad.r);
  const Y = (y) => H - pad.b - ((y - y0) / (y1 - y0)) * (H - pad.t - pad.b);
  c.font = '11px Inter, system-ui, sans-serif'; c.fillStyle = 'rgba(196,186,219,.8)'; c.strokeStyle = 'rgba(204,184,255,.12)'; c.lineWidth = 1;
  for (let i = 0; i <= grid; i++) {
    const yy = y0 + ((y1 - y0) * i) / grid; c.beginPath(); c.moveTo(pad.l, Y(yy)); c.lineTo(W - pad.r, Y(yy)); c.stroke();
    c.fillText(fmt(yy, Math.abs(y1 - y0) < 10 ? 1 : 0), 4, Y(yy) + 4);
  }
  for (let i = 0; i <= 4; i++) { const xx = x0 + ((x1 - x0) * i) / 4; c.fillText(fmt(xx, 0), X(xx) - 8, H - 10); }
  if (xl) c.fillText(xl, W - pad.r - c.measureText(xl).width, H - 10);
  if (yl) c.fillText(yl, pad.l + 4, pad.t + 10);
  for (const s of series) {
    c.strokeStyle = s.color; c.lineWidth = s.width || 2; c.setLineDash(s.dash || []); c.beginPath();
    s.data.forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(clamp(y, y0, y1))) : c.moveTo(X(x), Y(clamp(y, y0, y1))))); c.stroke(); c.setLineDash([]);
  }
}

/** Observa visibilidad para pausar animaciones fuera de pantalla. */
export function onVisible(el, cb) {
  if (!('IntersectionObserver' in window)) { cb(true); return () => {}; }
  const io = new IntersectionObserver((en) => cb(en[0].isIntersecting), { threshold: 0.01 });
  io.observe(el); return () => io.disconnect();
}

/** Bucle de animación con pausa automática. */
export function loop(fn) {
  let id = 0, last = performance.now(), on = true;
  const tick = (t) => { if (!on) return; const dt = Math.min(0.05, (t - last) / 1000); last = t; fn(dt, t / 1000); id = requestAnimationFrame(tick); };
  id = requestAnimationFrame(tick);
  return { stop() { on = false; cancelAnimationFrame(id); }, start() { if (!on) { on = true; last = performance.now(); id = requestAnimationFrame(tick); } } };
}

export const icons = {
  planet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="5.5"/><path d="M3.5 15.5c-1.6 2.3-1.9 4 .1 4.4 2.6.6 8.4-2.1 12.7-6.4S22.6 5.6 20 5c-1.2-.3-2.9.4-4.6 1.6"/></svg>',
  globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>',
  layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5M3 17.5l9 5 9-5"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 12h15M13 6l6 6-6 6"/></svg>',
  map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
  cap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3.5 2.5 8.5 2.5 12 0v-5"/></svg>',
  bars: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20V12M9 20V6M14 20v-9M19 20V4"/></svg>',
  rocket: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2c3 2.5 4.5 6 4.5 10L12 17l-4.5-5C7.5 8 9 4.5 12 2z"/><circle cx="12" cy="9" r="1.6"/><path d="M7.5 12L5 15l2.5 1M16.5 12L19 15l-2.5 1M10 19l2 3 2-3"/></svg>',
  scope: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 14l13-6 2 4-13 6z"/><path d="M16 8l3-1.5 1.5 3L18 12M8 17l-2 5M10 16l3 6"/></svg>',
  rover: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="8" width="14" height="6" rx="1.5"/><circle cx="6" cy="18" r="2"/><circle cx="12" cy="18" r="2"/><circle cx="18" cy="18" r="2"/><path d="M12 8V4h3"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 19V5M8 7h7"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  sat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 12H3M21 12h-6M3 9v6M21 9v6M12 9V6m0 0a3 3 0 013-3"/></svg>',
};
