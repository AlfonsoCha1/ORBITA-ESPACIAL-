// Construye el frontend estático (siempre encendido) en ./public para Render Static Sites.
// Uso: ORBITA_API_URL=https://tu-backend.onrender.com node scripts/build-static.mjs
// El backend (panel + API) sigue siendo el servicio Node; aquí solo se copia el sitio público.
import fs from 'node:fs';
import path from 'node:path';

const OUT = 'public';
const API = String(process.env.ORBITA_API_URL || '').trim().replace(/\/+$/, '');
if (API && !/^(https:\/\/[a-z0-9.-]+|http:\/\/localhost(:\d+)?)$/i.test(API)) { console.error('ORBITA_API_URL debe ser una URL https sin ruta, ej. https://mi-backend.onrender.com'); process.exit(1); }

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const dir of ['css', 'js', 'assets', 'vendor']) fs.cpSync(dir, path.join(OUT, dir), { recursive: true });
fs.mkdirSync(path.join(OUT, 'data'), { recursive: true });
fs.copyFileSync('data/content.json', path.join(OUT, 'data/content.json'));
fs.rmSync(path.join(OUT, 'js/admin.js'), { force: true });

const csp = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "font-src 'self' https://fonts.gstatic.com",
  `img-src 'self' data: blob: https://*.earthdata.nasa.gov${API ? ' ' + API : ''}`, `connect-src 'self' https://celestrak.org${API ? ' ' + API : ''}`, "base-uri 'self'", "form-action 'self'",
].join('; ');
const head = `<meta http-equiv="Content-Security-Policy" content="${csp}">\n  <meta name="referrer" content="strict-origin-when-cross-origin">${API ? `\n  <meta name="orbita-api" content="${API}/">` : ''}`;

let index = fs.readFileSync('index.html', 'utf8');
index = index.replace(/<meta charset="utf-8">/i, (m) => `${m}\n  ${head}`);
if (!index.includes('orbita-api') && API) throw new Error('No se pudo inyectar la configuración en index.html');
fs.writeFileSync(path.join(OUT, 'index.html'), index);

// admin.html del frontend: puente que despierta al backend y redirige al panel real.
const bridge = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  ${head}
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>Panel de administración · ÓRBITA</title>
  <link rel="icon" href="assets/favicon.svg">
  <link rel="stylesheet" href="css/styles.css">
</head>
<body>
  <main class="wrap" style="min-height:100vh;display:grid;place-items:center;text-align:center">
    <div class="card" style="max-width:520px">
      <b style="font:800 30px var(--display)">ÓRBITA</b>
      <p class="muted">Panel de administración</p>
      <p id="msg">Despertando el servidor del panel… puede tardar hasta un minuto la primera vez.</p>
      <div class="bar" style="height:6px;border-radius:9px;background:var(--surface-raised);overflow:hidden"><div id="bar" style="height:100%;width:5%;background:var(--neon-green);transition:width .8s"></div></div>
      <p class="small" style="margin-top:16px"><a id="go" href="${API ? API + '/admin.html' : './'}">Ir al panel ahora</a> · <a href="./">Volver al sitio</a></p>
    </div>
  </main>
  <script type="module" src="js/admin-bridge.js"></script>
</body>
</html>
`;
fs.writeFileSync(path.join(OUT, 'admin.html'), bridge);
fs.writeFileSync(path.join(OUT, 'js/admin-bridge.js'), `// Espera a que el backend responda y abre el panel.
const api = document.querySelector('meta[name="orbita-api"]')?.content || '';
const go = document.getElementById('go'); const bar = document.getElementById('bar'); const msg = document.getElementById('msg');
if (!api) { msg.textContent = 'Este sitio no tiene un servidor de panel configurado.'; }
else {
  const t0 = Date.now(); let n = 0;
  const tick = async () => {
    n++; bar.style.width = Math.min(95, 5 + n * 6) + '%';
    try { const r = await fetch(api + 'api/health', { cache: 'no-store' }); if (r.ok) { bar.style.width = '100%'; location.href = api + 'admin.html'; return; } } catch { /* sigue esperando */ }
    if (Date.now() - t0 > 120000) { msg.textContent = 'El servidor tarda más de lo normal. Usa el enlace "Ir al panel ahora".'; return; }
    setTimeout(tick, 3000);
  };
  tick();
}
`);
fs.writeFileSync(path.join(OUT, 'robots.txt'), 'User-agent: *\nDisallow: /admin.html\n');
const size = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((a, e) => a + (e.isDirectory() ? size(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0);
console.log(`Frontend estático listo en ./${OUT} (${(size(OUT) / 1048576).toFixed(1)} MB) · API: ${API || '(ninguna)'}`);
