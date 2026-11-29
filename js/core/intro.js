// Intro cinematográfica: salto al hiperespacio, Júpiter, nave, estrellas fugaces y la dedicatoria.
import { $, esc, reducedMotion, makeNoise } from './util.js';

function renderJupiter(R) {
  const W = Math.ceil(R * 4), H = Math.ceil(R * 2); const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'); const img = c.createImageData(W, H); const N = makeNoise(42); const d = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H; const t = N(u * 6, v * 26, 3); const b = Math.sin((v + t * 0.05) * 38) * 0.5 + 0.5;
    const tur = N(u * 20, v * 60, 3);
    let r = 150 + 90 * b, g = 108 + 104 * b, bl = 78 + 110 * b; r -= tur * 30; g -= tur * 26; bl -= tur * 20;
    const dx = (u - 0.62) * 3.2, dy = (v - 0.66) * 8; const s = Math.exp(-(dx * dx + dy * dy) * 6);
    r = r * (1 - s) + 200 * s; g = g * (1 - s) + 92 * s; bl = bl * (1 - s) + 60 * s;
    const k = (y * W + x) * 4; d[k] = r; d[k + 1] = g; d[k + 2] = bl; d[k + 3] = 255;
  }
  c.putImageData(img, 0, 0); return cv;
}

export function playIntro(s = {}, { force = false } = {}) {
  return new Promise((resolve) => {
    const host = $('#intro'); if (!host) return resolve();
    const para = s.dedicatoriaPara || 'Jorge Antonio Chavarín Montoya';
    const de = s.dedicatoriaDe || 'Alfonso Chavarín';
    const texto = s.dedicatoriaTexto || '';
    const rm = reducedMotion();
    let li = 0; const letters = para.toUpperCase().split(/\s+/).filter(Boolean).map((w) => `<span class="iw">${[...w].map((ch) => `<span style="--i:${li++}">${esc(ch)}</span>`).join('')}</span>`).join(' ');
    host.hidden = false; host.className = 'intro' + (rm ? ' rm' : '');
    host.innerHTML = `<canvas></canvas>
      <div class="intro-txt" role="dialog" aria-label="Dedicatoria">
        <p class="i1">Un regalo para mi hermano</p>
        <h1 class="i2" aria-label="${esc(para)}">${letters}</h1>
        <p class="i3">de <b>${esc(de)}</b></p>
        ${texto ? `<p class="i4">${esc(texto)}</p>` : ''}
        <div class="i5"><span class="ilogo">ÓRBITA</span><span class="isub">Laboratorio espacial</span></div>
        <button class="btn primary i6" data-go>Entrar al laboratorio <svg viewBox="0 0 24 24" width="20"><path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2"/></svg></button>
      </div>
      <button class="intro-skip" data-go>Saltar intro ›</button>`;
    document.body.classList.add('no-scroll');
    const cv = $('canvas', host); const c = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1;
    const size = () => { dpr = Math.min(2, window.devicePixelRatio || 1); W = host.clientWidth; H = host.clientHeight; cv.width = W * dpr; cv.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size(); window.addEventListener('resize', size);
    const stars = Array.from({ length: 1100 }, () => ({ x: (Math.random() - 0.5) * 2, y: (Math.random() - 0.5) * 2, z: Math.random(), h: Math.random() }));
    const JR = Math.min(W, H) * 0.42; const jup = renderJupiter(Math.max(120, Math.round(JR / 1.6)));
    const shooting = []; let nextShoot = 0.8;
    const t0 = performance.now(); let raf = 0, closing = 0, done = false;
    const ship = { x: -0.2, y: 0.32 };
    function drawShip(x, y, sc, t) {
      c.save(); c.translate(x, y); c.rotate(-0.12); c.scale(sc, sc);
      const pl = c.createLinearGradient(-90, 0, -10, 0); pl.addColorStop(0, 'rgba(73,221,242,0)'); pl.addColorStop(1, 'rgba(73,221,242,.9)');
      c.fillStyle = pl; c.beginPath(); c.moveTo(-14, -6); c.lineTo(-90 - 10 * Math.sin(t * 30), 0); c.lineTo(-14, 6); c.fill();
      c.fillStyle = '#2B214A'; c.strokeStyle = '#B79BFF'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(40, 0); c.quadraticCurveTo(18, -14, -14, -9); c.lineTo(-14, 9); c.quadraticCurveTo(18, 14, 40, 0); c.fill(); c.stroke();
      c.fillStyle = '#1a2a7a'; c.strokeStyle = '#49DDF2';
      for (const s of [-1, 1]) { c.beginPath(); c.rect(-6, s * 12 - (s < 0 ? 22 : 0), 22, 22); c.fill(); c.stroke(); }
      c.fillStyle = '#B7FF3C'; c.beginPath(); c.arc(20, 0, 3.2, 0, 7); c.fill();
      c.restore();
    }
    function frame(now) {
      const t = (now - t0) / 1000; const ct = closing ? (now - closing) / 1000 : 0;
      c.fillStyle = '#05030c'; c.fillRect(0, 0, W, H);
      const neb = c.createRadialGradient(W * 0.3, H * 0.35, 0, W * 0.3, H * 0.35, Math.max(W, H) * 0.7);
      neb.addColorStop(0, 'rgba(139,92,246,.22)'); neb.addColorStop(0.5, 'rgba(255,97,199,.06)'); neb.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = neb; c.fillRect(0, 0, W, H);
      const neb2 = c.createRadialGradient(W * 0.85, H * 0.2, 0, W * 0.85, H * 0.2, W * 0.5); neb2.addColorStop(0, 'rgba(73,221,242,.12)'); neb2.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = neb2; c.fillRect(0, 0, W, H);
      const warp = rm ? 0 : Math.max(0, 1 - t / 2.4) ** 2 + (closing ? Math.min(1.5, ct * 2.5) : 0);
      const speed = 0.02 + warp * 1.4; const cx = W / 2, cy = H / 2, F = Math.min(W, H) * 0.6;
      for (const s of stars) {
        const pz = s.z; s.z -= speed * 0.016 * (rm ? 0 : 1); if (s.z <= 0.02) { s.z = 1; s.x = (Math.random() - 0.5) * 2; s.y = (Math.random() - 0.5) * 2; }
        const sx = cx + (s.x / s.z) * F, sy = cy + (s.y / s.z) * F; if (sx < -50 || sx > W + 50 || sy < -50 || sy > H + 50) continue;
        const a = Math.min(1, (1 - s.z) * 1.4) * (0.6 + 0.4 * Math.sin(t * 2 + s.h * 9));
        const col = s.h < 0.15 ? `rgba(183,255,60,${a})` : s.h < 0.3 ? `rgba(73,221,242,${a})` : `rgba(247,244,255,${a})`;
        if (warp > 0.05) { const px = cx + (s.x / pz) * F, py = cy + (s.y / pz) * F; c.strokeStyle = col; c.lineWidth = (1 - s.z) * 2.2; c.beginPath(); c.moveTo(px, py); c.lineTo(sx, sy); c.stroke(); }
        else { c.fillStyle = col; const r = (1 - s.z) * 1.6 + 0.2; c.fillRect(sx - r / 2, sy - r / 2, r, r); }
      }
      // Júpiter que asciende
      const rise = rm ? 1 : Math.min(1, Math.max(0, (t - 1.2) / 3.2)); const e = 1 - (1 - rise) ** 3;
      const jx = W * (W < 700 ? 0.92 : 0.87), jy = H + JR - e * JR * 1.3;
      const halo = c.createRadialGradient(jx, jy, JR * 0.95, jx, jy, JR * 1.25); halo.addColorStop(0, 'rgba(183,155,255,.35)'); halo.addColorStop(1, 'rgba(183,155,255,0)'); c.fillStyle = halo; c.beginPath(); c.arc(jx, jy, JR * 1.25, 0, 7); c.fill();
      c.save(); c.beginPath(); c.arc(jx, jy, JR, 0, 7); c.clip();
      const off = ((t * 18) % jup.width); const sc = (JR * 2) / jup.height;
      const x0 = jx - JR - off * sc, tw = jup.width * sc;
      c.drawImage(jup, x0, jy - JR, tw, JR * 2); c.drawImage(jup, x0 + tw, jy - JR, tw, JR * 2);
      const sh = c.createRadialGradient(jx - JR * 0.45, jy - JR * 0.4, JR * 0.1, jx, jy, JR * 1.05); sh.addColorStop(0, 'rgba(255,255,255,.08)'); sh.addColorStop(0.65, 'rgba(0,0,0,.05)'); sh.addColorStop(1, 'rgba(10,4,30,.92)');
      c.fillStyle = sh; c.fillRect(jx - JR, jy - JR, JR * 2, JR * 2); c.restore();
      for (const [k, r, sp, col] of [[0, 1.35, 0.6, '#E8D36A'], [1, 1.6, 0.42, '#D9E6F2'], [2, 1.95, 0.3, '#B9A58E']]) {
        const a = t * sp + k * 2; const mx = jx + Math.cos(a) * JR * r, my = jy + Math.sin(a) * JR * r * 0.22 - JR * 0.15;
        if (Math.sin(a) < 0 || Math.hypot(mx - jx, my - jy) > JR) { c.fillStyle = col; c.beginPath(); c.arc(mx, my, Math.max(2, JR * 0.025), 0, 7); c.fill(); }
      }
      // Estrellas fugaces
      if (!rm && t > nextShoot) { nextShoot = t + 0.5 + Math.random() * 1.1; shooting.push({ x: Math.random() * W * 0.8, y: Math.random() * H * 0.4, vx: 600 + Math.random() * 500, vy: 220 + Math.random() * 200, life: 0 }); }
      for (let i = shooting.length - 1; i >= 0; i--) {
        const s = shooting[i]; s.life += 0.016; s.x += s.vx * 0.016; s.y += s.vy * 0.016; if (s.life > 1.1) { shooting.splice(i, 1); continue; }
        const g = c.createLinearGradient(s.x, s.y, s.x - s.vx * 0.18, s.y - s.vy * 0.18); g.addColorStop(0, `rgba(255,255,255,${1 - s.life})`); g.addColorStop(1, 'rgba(183,255,60,0)');
        c.strokeStyle = g; c.lineWidth = 2; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - s.vx * 0.18, s.y - s.vy * 0.18); c.stroke();
      }
      // Nave que cruza
      if (!rm && t > 2.6) { const p = (t - 2.6) / 7; ship.x = -0.15 + p * 1.35; ship.y = 0.34 - p * 0.12 + Math.sin(t * 1.3) * 0.01; if (ship.x < 1.2) drawShip(ship.x * W, ship.y * H, Math.min(W, H) / 900 + 0.35, t); }
      // Satélite en órbita alrededor de Júpiter
      const sa = t * 0.8; const sx = jx + Math.cos(sa) * JR * 1.15, sy = jy - JR * 0.55 + Math.sin(sa) * JR * 0.18;
      if (e > 0.5) { c.fillStyle = '#49DDF2'; c.fillRect(sx - 8, sy - 1.5, 16, 3); c.fillStyle = '#fff'; c.fillRect(sx - 2.5, sy - 2.5, 5, 5); }
      if (closing) { c.fillStyle = `rgba(9,6,21,${Math.min(1, ct * 1.6)})`; c.fillRect(0, 0, W, H); if (ct > 0.75) return finish(); }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    const auto = setTimeout(() => close(), 16000);
    function close() { if (closing || done) return; closing = performance.now(); host.classList.add('out'); }
    function finish() {
      if (done) return; done = true; cancelAnimationFrame(raf); clearTimeout(auto); window.removeEventListener('resize', size); window.removeEventListener('keydown', key);
      host.hidden = true; host.innerHTML = ''; document.body.classList.remove('no-scroll'); resolve();
    }
    const key = (e) => { if (e.key === 'Escape' || e.key === 'Enter') close(); };
    window.addEventListener('keydown', key);
    host.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', close));
    setTimeout(() => host.querySelector('.intro-skip')?.focus(), 100);
    if (force) host.classList.add('again');
  });
}
