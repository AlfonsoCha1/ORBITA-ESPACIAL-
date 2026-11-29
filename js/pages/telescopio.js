// Telescopio: agujero negro con lente gravitacional (trazado de geodésicas en GPU), viaje de escalas
// hasta el universo observable y objetos del cielo profundo en distintas longitudes de onda.
import { $, $$, esc, fmt, icons, md, makeNoise, rng, reducedMotion, loop } from '../core/util.js';
import { complete } from '../core/store.js';
import { THREE, webglOK } from '../three/core.js';

const BH_FRAG = `precision highp float;
uniform vec2 res; uniform float time; uniform vec3 camPos; uniform mat3 camRot; uniform float diskOn; uniform float fovy; uniform float spin;
float hash(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=0.5,s=0.0; for(int i=0;i<5;i++){ s+=a*n3(p); p*=2.03; a*=0.5; } return s; }
vec3 bg(vec3 d){
  vec3 col=vec3(0.012,0.008,0.03);
  float n=fbm(d*2.6+vec3(3.0)); float m=fbm(d*4.5-vec3(7.0));
  col+=vec3(0.45,0.22,0.85)*pow(n,3.2)*0.55+vec3(0.12,0.55,0.65)*pow(m,4.0)*0.45+vec3(1.0,0.38,0.78)*pow(fbm(d*7.0),5.0)*0.35;
  for(int k=0;k<2;k++){ float sc=k==0?120.0:260.0; vec3 p=d*sc; vec3 i=floor(p); vec3 f=fract(p)-0.5; float h=hash(i+float(k)*17.0);
    if(h>(k==0?0.975:0.988)){ float s=1.0-smoothstep(0.0,0.22,length(f)); col+=mix(vec3(0.7,0.8,1.0),vec3(1.0,0.85,0.7),fract(h*91.0))*s*(k==0?2.6:1.2); } }
  return col;
}
void main(){
  vec2 uv=(gl_FragCoord.xy-0.5*res)/res.y;
  vec3 rd=normalize(camRot*vec3(uv*fovy,-1.0));
  vec3 pos=camPos; vec3 vel=rd; vec3 hv=cross(pos,vel); float h2=dot(hv,hv);
  vec3 col=vec3(0.0); float tr=1.0;
  for(int i=0;i<320;i++){
    float r=length(pos);
    if(r<1.0){ tr=0.0; break; }
    float st=0.06*max(0.35,r*0.32);
    vec3 acc=-1.5*h2*pos/pow(r,5.0);
    vec3 prev=pos; vel+=acc*st; pos+=vel*st;
    if(diskOn>0.5 && prev.y*pos.y<0.0){
      vec3 hit=mix(prev,pos,prev.y/(prev.y-pos.y)); float rr=length(hit.xz);
      if(rr>2.6 && rr<13.0){
        float ang=atan(hit.z,hit.x); float rot=ang-time*spin*1.8/pow(rr,1.5);
        float n=fbm(vec3(rr*1.7,cos(rot)*3.0,sin(rot)*3.0)); float rings=0.72+0.28*sin(rr*4.3+n*11.0)*(0.5+0.5*n);
        float temp=pow(2.6/rr,0.85);
        vec3 dcol=mix(vec3(1.0,0.32,0.08),vec3(1.0,0.93,0.82),temp)*(0.45+0.9*n)*rings;
        vec3 vd=normalize(vec3(-hit.z,0.0,hit.x))*sqrt(0.5/rr);
        float dop=clamp(1.0+1.8*dot(vd,-normalize(vel)),0.25,2.2); dcol*=pow(dop,3.0);
        float a=smoothstep(2.6,3.3,rr)*smoothstep(13.0,7.5,rr)*(0.55+0.45*n);
        col+=dcol*a*tr*1.3; tr*=(1.0-a*0.85); if(tr<0.02) break;
      }
    }
    if(r>45.0) break;
  }
  if(tr>0.0) col+=bg(normalize(vel))*tr;
  col=1.0-exp(-col*1.35);
  gl_FragColor=vec4(pow(col,vec3(0.92)),1.0);
}`;

const ESCALAS = [
  { n: 'La Tierra', m: 1.27e7, t: 'Nuestro planeta: 12,742 km de diámetro. La luz lo cruza en 0.04 s.', k: 'tierra' },
  { n: 'La órbita de la Luna', m: 7.7e8, t: 'La Luna está a unos 384,400 km: 1.3 segundos luz. Artemis II rodeó su cara oculta en 2026.', k: 'luna' },
  { n: 'El Sistema Solar interior', m: 4.6e11, t: 'De Mercurio a Marte. La luz del Sol tarda 8.3 minutos en llegar a la Tierra.', k: 'interior' },
  { n: 'El Sistema Solar', m: 9e12, t: 'Hasta Neptuno, a 30 UA: la luz tarda unas 4 horas.', k: 'solar' },
  { n: 'Voyager 1', m: 5.2e13, t: 'Desde el 18 de noviembre de 2026 está a un día luz de la Tierra: el objeto humano más lejano.', k: 'voyager' },
  { n: 'Estrellas vecinas', m: 1e17, t: 'Proxima Centauri está a 4.2 años luz. A la velocidad de Voyager 1 tardaríamos decenas de miles de años.', k: 'vecinas' },
  { n: 'La Vía Láctea', m: 1e21, t: 'Unos 100,000 años luz de diámetro, cientos de miles de millones de estrellas y un agujero negro supermasivo en el centro (Sagitario A*).', k: 'galaxia' },
  { n: 'El Grupo Local', m: 1e23, t: 'Andrómeda está a unos 2.5 millones de años luz: la luz que ves hoy salió antes de que existieran los humanos modernos.', k: 'grupo' },
  { n: 'La red cósmica', m: 5e24, t: 'Las galaxias se agrupan en cúmulos y filamentos alrededor de enormes vacíos.', k: 'red' },
  { n: 'El universo observable', m: 8.8e26, t: 'Unos 93,000 millones de años luz de diámetro. Más allá de su borde no es que no haya nada: la luz no ha tenido tiempo de llegarnos en 13,800 millones de años.', k: 'cmb' },
];

const OBJETOS = [
  { id: 'orion', n: 'Nebulosa de Orión (M42)', d: '≈ 1,350 años luz', t: 'Una guardería de estrellas visible a simple vista bajo la "espada" de Orión.', k: 'nebula', c: [[255, 110, 170], [90, 180, 255]] },
  { id: 'pilares', n: 'Pilares de la Creación (M16)', d: '≈ 6,500 años luz', t: 'Columnas de gas y polvo donde nacen estrellas; Hubble y Webb las fotografiaron.', k: 'pilares', c: [[220, 150, 90], [80, 140, 160]] },
  { id: 'andromeda', n: 'Galaxia de Andrómeda (M31)', d: '≈ 2.5 millones de años luz', t: 'La gran galaxia espiral más cercana. Se acerca a la Vía Láctea; el futuro de ese encuentro se sigue estudiando.', k: 'galaxia', c: [[255, 230, 200], [150, 170, 255]] },
  { id: 'sgra', n: 'Sagitario A*', d: '≈ 27,000 años luz', t: 'El agujero negro del centro de nuestra galaxia, de unos 4 millones de masas solares. Su sombra se fotografió en 2022 (Event Horizon Telescope).', k: 'bh', c: [[255, 150, 60], [255, 230, 180]] },
  { id: 'm87', n: 'M87*', d: '≈ 55 millones de años luz', t: 'Primer agujero negro fotografiado (2019), de unos 6,500 millones de masas solares, con un chorro de partículas que sale de su galaxia.', k: 'bh', c: [[255, 120, 40], [255, 210, 120]] },
  { id: 'campo', n: 'Campo profundo de Webb (SMACS 0723)', d: 'Miles de millones de años luz', t: 'La primera imagen a todo color de Webb (2022): miles de galaxias, algunas deformadas por la gravedad de un cúmulo (lente gravitacional).', k: 'campo', c: [[255, 220, 180], [180, 160, 255]] },
  { id: 'cmb', n: 'Fondo cósmico de microondas', d: 'La luz más antigua: ≈ 380,000 años tras el Big Bang', t: 'El "eco" del universo temprano, medido por COBE, WMAP y Planck. Sus diminutas variaciones sembraron las galaxias.', k: 'cmb', c: [[255, 80, 60], [40, 90, 255]] },
];
const ONDAS = [['visible', 'Visible'], ['ir', 'Infrarrojo'], ['x', 'Rayos X'], ['radio', 'Radio']];

let disp = [];
export async function mount(el, params) {
  disp.forEach((f) => f()); disp = [];
  el.innerHTML = `<section class="wrap page-head"><div class="row gap"><span style="width:44px">${icons.scope}</span><h1 style="margin:0">Telescopio: más allá del Sistema Solar</h1></div>
    <p class="lead" style="margin-top:10px">Acércate a un agujero negro simulado con física real de la luz, viaja de la Tierra al borde del universo observable y mira el cielo profundo en otras longitudes de onda.</p></section>
  <section class="wrap"><div class="viz" id="bh" style="height:min(680px,78vh)">
    <div class="hud"><span class="sim-label">Simulación física aproximada</span><span class="chip muted">Arrastra para orbitar · rueda para acercarte</span></div>
    <div class="hud hud-r"><label class="chip"><input type="checkbox" id="disk" checked> Disco de acreción</label><button class="btn sm" id="tour">Recorrido automático</button></div>
    <div class="legend" style="max-width:min(420px,90%)"><b style="color:var(--text)">Agujero negro de Schwarzschild</b><br>La sombra negra es el horizonte de eventos amplificado por la gravedad; el anillo brillante son fotones que dan vueltas antes de escapar. El disco se ve <i>por encima y por debajo</i> porque su luz se curva. Un lado brilla más por el efecto Doppler relativista.</div></div>
    <div class="grid3" style="margin-top:16px"><div class="card"><h3>Lo que muestra</h3><p class="small">${md('La luz se curva al pasar cerca de una masa. Aquí cada píxel sigue un rayo de luz con la ecuación de las **geodésicas nulas de Schwarzschild** (en forma cartesiana) y se pinta lo que encuentra: el disco, el fondo de estrellas distorsionado o la nada del horizonte.')}</p></div>
      <div class="card"><h3>Lo que se ha observado</h3><p class="small">El Event Horizon Telescope, una red de radiotelescopios del tamaño de la Tierra, captó la sombra de <b>M87*</b> (2019) y de <b>Sagitario A*</b> (2022). El Gran Telescopio Milimétrico de México (INAOE) ha participado en esa red.</p></div>
      <div class="card tec"><div class="tec-box small">${md('d²x/dλ² = −(3/2)·h²·x/r⁵, con h = |x × v| y radio de Schwarzschild r_s = 1. El disco va de 2.6 r_s (cerca de la última órbita estable, 3 r_s) a 13 r_s; temperatura ∝ r^−0.85; brillo Doppler ∝ D³. Sin rotación del agujero (Kerr) ni corrimiento al rojo gravitacional completo.')}</div></div></div></section>
  <section class="wrap band"><div class="section-head"><div><h2>Viaje de escalas</h2><p class="muted">De nuestro planeta al borde de lo que podemos ver.</p></div></div>
    <div class="split"><div class="viz" style="height:440px"><canvas id="esc"></canvas><div class="hud"><span class="chip" id="escn"></span></div></div>
      <div class="card"><div class="ctrl"><label>Escala <output id="esco"></output></label><input id="escr" type="range" min="0" max="${ESCALAS.length - 1}" step="1" value="0"></div><h3 id="esct" style="margin-top:12px"></h3><p id="escd"></p><div class="readout" id="escx"></div><div class="row gap" style="margin-top:12px"><button class="btn sm" id="escp">◀ Acercar</button><button class="btn primary sm" id="escn2">Alejar ▶</button></div></div></div></section>
  <section class="wrap"><div class="section-head"><div><h2>Cielo profundo en otras longitudes de onda</h2><p class="muted">Ilustraciones procedurales inspiradas en objetos reales (no son fotografías). Cambia la banda para ver qué revela cada una.</p></div><div class="seg" id="wl">${ONDAS.map(([k, t], i) => `<button data-w="${k}" class="${i ? '' : 'on'}">${t}</button>`).join('')}</div></div>
    <div class="cards" id="objs">${OBJETOS.map((o) => `<article class="card"><canvas data-o="${o.id}" style="width:100%;aspect-ratio:4/3;border-radius:12px;background:#05030c"></canvas><h3 style="margin-top:12px">${esc(o.n)}</h3><p class="small muted" style="margin:0 0 6px">${esc(o.d)}</p><p class="small" style="margin:0">${esc(o.t)}</p></article>`).join('')}</div>
    <div class="note cyan" id="wlnote" style="margin-top:14px"></div></section>`;

  // ---- Agujero negro ----
  if (webglOK()) {
    const host = $('#bh', el); const renderer = new THREE.WebGLRenderer({ antialias: false }); host.append(renderer.domElement); renderer.domElement.className = 'gl';
    const low = window.innerWidth < 800 || (navigator.hardwareConcurrency || 4) <= 4; let scale = low ? 0.42 : 0.62;
    const scene = new THREE.Scene(); const cam = new THREE.Camera();
    const U = { res: { value: new THREE.Vector2() }, time: { value: 0 }, camPos: { value: new THREE.Vector3() }, camRot: { value: new THREE.Matrix3() }, diskOn: { value: 1 }, fovy: { value: 1.0 }, spin: { value: 1 } };
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.0,1.0); }', fragmentShader: BH_FRAG })));
    const size = () => { renderer.setPixelRatio(scale); renderer.setSize(host.clientWidth, host.clientHeight, false); const v = new THREE.Vector2(); renderer.getDrawingBufferSize(v); U.res.value.copy(v); };
    const ro = new ResizeObserver(size); ro.observe(host); size();
    let yaw = 0.6, pitch = 0.16, dist = 19, drag = null, tour = !reducedMotion(), frames = 0, tAcc = 0;
    host.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY, yaw, pitch]; tour = false; host.setPointerCapture(e.pointerId); });
    host.addEventListener('pointermove', (e) => { if (!drag) return; yaw = drag[2] - (e.clientX - drag[0]) * 0.006; pitch = Math.max(-1.3, Math.min(1.3, drag[3] + (e.clientY - drag[1]) * 0.005)); });
    host.addEventListener('pointerup', () => (drag = null));
    host.addEventListener('wheel', (e) => { e.preventDefault(); dist = Math.max(6, Math.min(40, dist * (1 + Math.sign(e.deltaY) * 0.08))); }, { passive: false });
    $('#disk', el).addEventListener('change', (e) => (U.diskOn.value = e.target.checked ? 1 : 0));
    $('#tour', el).addEventListener('click', () => (tour = !tour));
    let visible = true; const io = new IntersectionObserver((en) => (visible = en[0].isIntersecting)); io.observe(host);
    const L = loop((dt, t) => {
      if (!visible || document.hidden) return;
      if (tour) { yaw += dt * 0.12; pitch = 0.14 + Math.sin(t * 0.15) * 0.12; dist = 17 + Math.sin(t * 0.1) * 4; }
      const p = new THREE.Vector3(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)).multiplyScalar(dist);
      const z = p.clone().normalize(), x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x);
      U.camPos.value.copy(p); U.camRot.value.set(x.x, y.x, z.x, x.y, y.y, z.y, x.z, y.z, z.z); U.time.value = t;
      renderer.render(scene, cam);
      frames++; tAcc += dt; if (tAcc > 2) { const fps = frames / tAcc; if (fps < 24 && scale > 0.3) { scale *= 0.85; size(); } else if (fps > 55 && scale < 0.9) { scale *= 1.08; size(); } frames = 0; tAcc = 0; }
    });
    setTimeout(() => complete('tele:agujero', 'lab', 30, 'Te asomaste a un agujero negro'), 8000);
    disp.push(() => { L.stop(); ro.disconnect(); io.disconnect(); renderer.dispose(); renderer.domElement.remove(); });
  } else $('#bh', el).innerHTML = '<div class="empty" style="position:absolute;inset:20px">Tu navegador no tiene WebGL; la simulación del agujero negro no está disponible.</div>';

  // ---- Escalas ----
  const ecv = $('#esc', el); let lvl = 0, anim = 1, from = 0;
  const showLvl = (i) => { from = lvl; lvl = Math.max(0, Math.min(ESCALAS.length - 1, i)); anim = 0; $('#escr', el).value = lvl; const s = ESCALAS[lvl];
    const ly = s.m / 9.4607e15, lsec = s.m / 299792458;
    $('#esco', el).textContent = `10^${Math.log10(s.m).toFixed(0)} m`; $('#esct', el).textContent = s.n; $('#escd', el).textContent = s.t; $('#escn', el).textContent = s.n;
    $('#escx', el).innerHTML = `<div><small>Tamaño aproximado</small><b>${s.m < 1e12 ? fmt(s.m / 1000, 0) + ' km' : s.m < 1e16 ? fmt(s.m / 1.496e11, 0) + ' UA' : fmt(ly, ly < 100 ? 1 : 0) + ' años luz'}</b></div><div><small>La luz lo cruza en</small><b>${lsec < 60 ? fmt(lsec, 2) + ' s' : lsec < 86400 ? fmt(lsec / 3600, 1) + ' h' : lsec < 3.15e7 ? fmt(lsec / 86400, 1) + ' días' : fmt(ly, 0) + ' años'}</b></div>`;
    if (lvl === ESCALAS.length - 1) complete('tele:escalas', 'lab', 30, 'Viajaste al borde del universo observable'); };
  $('#escr', el).addEventListener('input', (e) => showLvl(+e.target.value));
  $('#escp', el).addEventListener('click', () => showLvl(lvl - 1)); $('#escn2', el).addEventListener('click', () => showLvl(lvl + 1));
  const NS = makeNoise(5); const R0 = rng(4); const starsBg = Array.from({ length: 300 }, () => [R0(), R0(), R0()]);
  const L2 = loop((dt, t) => {
    const d = Math.min(2, devicePixelRatio || 1); const W = ecv.clientWidth, H = ecv.clientHeight; if (!W) return; if (ecv.width !== W * d) { ecv.width = W * d; ecv.height = H * d; }
    const c = ecv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); anim = Math.min(1, anim + dt * 1.2); const e = 1 - (1 - anim) ** 3;
    c.fillStyle = '#05030c'; c.fillRect(0, 0, W, H); starsBg.forEach(([x, y, b]) => { c.fillStyle = `rgba(255,255,255,${0.2 + b * 0.6})`; c.fillRect(x * W, y * H, 1.2, 1.2); });
    const out = lvl >= from; const k = out ? 1 - e : e;
    if (anim < 1) { c.save(); c.globalAlpha = 1 - e; c.translate(W / 2, H / 2); c.scale(out ? 1 - e * 0.85 : 1 + e * 4, out ? 1 - e * 0.85 : 1 + e * 4); c.translate(-W / 2, -H / 2); drawScale(c, W, H, ESCALAS[from].k, t, NS); c.restore(); }
    c.save(); c.globalAlpha = anim < 1 ? e : 1; c.translate(W / 2, H / 2); const s0 = out ? 1 + k * 3 : 1 - k * 0.8; c.scale(s0, s0); c.translate(-W / 2, -H / 2); drawScale(c, W, H, ESCALAS[lvl].k, t, NS); c.restore();
  });
  disp.push(() => L2.stop()); showLvl(0); anim = 1;

  // ---- Objetos ----
  let wl = 'visible';
  const NOTES = { visible: 'En luz visible el polvo bloquea mucho de lo que ocurre dentro de las nebulosas y en el centro de la galaxia.', ir: 'El infrarrojo atraviesa el polvo: aparecen estrellas recién nacidas ocultas y galaxias muy lejanas cuya luz se estiró hacia el rojo. Es la especialidad de Webb.', x: 'Los rayos X muestran gas a millones de grados: discos alrededor de agujeros negros y restos de supernovas. Solo se observan desde el espacio (Chandra, XMM-Newton).', radio: 'El radio revela gas frío, chorros de partículas que salen de agujeros negros y el fondo cósmico. Con radiotelescopios unidos se fotografiaron M87* y Sagitario A*.' };
  const drawObjs = () => { $$('canvas[data-o]', el).forEach((cv) => renderObj(cv, OBJETOS.find((o) => o.id === cv.dataset.o), wl)); $('#wlnote', el).textContent = NOTES[wl]; };
  $('#wl', el).addEventListener('click', (e) => { const b = e.target.closest('[data-w]'); if (!b) return; wl = b.dataset.w; $$('#wl button', el).forEach((x) => x.classList.toggle('on', x === b)); drawObjs(); });
  drawObjs();
  return () => { disp.forEach((f) => f()); disp = []; };
}

function drawScale(c, W, H, k, t, N) {
  const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.36;
  const glow = (x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const orbit = (r, col = 'rgba(183,155,255,.35)') => { c.strokeStyle = col; c.lineWidth = 1; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.stroke(); };
  const lab = (txt, x, y) => { c.fillStyle = '#C4BADB'; c.font = '12px Inter'; c.fillText(txt, x, y); };
  if (k === 'tierra') { const g = c.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R); g.addColorStop(0, '#7cc4ff'); g.addColorStop(0.55, '#1d5fbf'); g.addColorStop(1, '#061433'); c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill(); c.fillStyle = 'rgba(90,170,80,.8)'; c.beginPath(); c.ellipse(cx - R * 0.25, cy - R * 0.05, R * 0.25, R * 0.42, 0.5, 0, 7); c.fill(); glow(cx, cy, R * 1.15, 'rgba(90,168,255,.25)'); }
  if (k === 'luna') { orbit(R); glow(cx, cy, 8, '#5fb0ff'); c.fillStyle = '#5fb0ff'; c.beginPath(); c.arc(cx, cy, 5, 0, 7); c.fill(); const a = t * 0.4; c.fillStyle = '#ddd'; c.beginPath(); c.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R, 3, 0, 7); c.fill(); lab('Tierra', cx + 8, cy - 8); lab('Luna', cx + Math.cos(a) * R + 6, cy + Math.sin(a) * R - 6); }
  if (k === 'interior' || k === 'solar') { glow(cx, cy, 30, '#FFB454'); const P = k === 'interior' ? [[0.39, '#aaa'], [0.72, '#e8c27a'], [1, '#5fb0ff'], [1.52, '#d0623c']] : [[1, '#5fb0ff'], [5.2, '#d9b38c'], [9.5, '#e3cf95'], [19.2, '#7fdde8'], [30, '#3f6fe0']]; const mx = P.at(-1)[0];
    P.forEach(([a, col], i) => { const r = (a / mx) * R * 1.15; orbit(r); const ang = t * (0.6 / Math.sqrt(a)) + i; c.fillStyle = col; c.beginPath(); c.arc(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 3.5, 0, 7); c.fill(); }); }
  if (k === 'voyager') { glow(cx, cy, 14, '#FFB454'); orbit(R * 0.18); c.strokeStyle = 'rgba(73,221,242,.5)'; c.setLineDash([4, 6]); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + R * 1.1, cy - R * 0.5); c.stroke(); c.setLineDash([]); c.fillStyle = '#B7FF3C'; c.beginPath(); c.arc(cx + R * 1.1, cy - R * 0.5, 4, 0, 7); c.fill(); lab('Voyager 1 · 1 día luz', cx + R * 1.1 - 60, cy - R * 0.5 - 12); lab('Neptuno', cx + R * 0.18 + 4, cy + 4); c.strokeStyle = 'rgba(255,97,199,.25)'; c.beginPath(); c.arc(cx, cy, R * 0.95, 0, 7); c.stroke(); lab('heliopausa (aprox.)', cx - R * 0.95, cy + R * 0.95 * 0.2); }
  if (k === 'vecinas') { const R2 = rng(2); for (let i = 0; i < 40; i++) { const x = cx + (R2() - 0.5) * W * 0.9, y = cy + (R2() - 0.5) * H * 0.9; glow(x, y, 3 + R2() * 8, `hsla(${30 + R2() * 200},80%,75%,.9)`); } glow(cx, cy, 10, '#FFB454'); lab('Sol', cx + 8, cy - 8); glow(cx + R * 0.35, cy + R * 0.12, 6, '#ff7a5c'); lab('Proxima Centauri (4.2 a. l.)', cx + R * 0.35 + 8, cy + R * 0.12); }
  if (k === 'galaxia' || k === 'grupo') { const spiral = (x, y, s, rot, n) => { const R3 = rng(n); for (let i = 0; i < n; i++) { const arm = i % 2, u = R3() ** 0.7, a = u * 9 + arm * Math.PI + rot, r = u * s; const px = x + Math.cos(a) * r + (R3() - 0.5) * s * 0.12, py = y + Math.sin(a) * r * 0.45 + (R3() - 0.5) * s * 0.06; c.fillStyle = `hsla(${u < 0.2 ? 40 : 220 + R3() * 60},80%,${70 + R3() * 20}%,${0.5 + R3() * 0.4})`; c.fillRect(px, py, 1.4, 1.4); } glow(x, y, s * 0.18, 'rgba(255,220,170,.9)'); };
    if (k === 'galaxia') { spiral(cx, cy, R * 1.2, t * 0.02, 5000); lab('Sol (≈ 27,000 a. l. del centro)', cx + R * 0.55, cy + R * 0.25); c.fillStyle = '#B7FF3C'; c.beginPath(); c.arc(cx + R * 0.5, cy + R * 0.18, 3, 0, 7); c.fill(); }
    else { spiral(cx - R * 0.6, cy + R * 0.2, R * 0.35, 0.3, 1600); spiral(cx + R * 0.6, cy - R * 0.25, R * 0.45, 1.2, 2000); glow(cx + R * 0.1, cy + R * 0.4, 10, 'rgba(200,180,255,.8)'); lab('Vía Láctea', cx - R * 0.8, cy + R * 0.55); lab('Andrómeda', cx + R * 0.45, cy + R * 0.25); lab('Triángulo', cx + R * 0.15, cy + R * 0.55); } }
  if (k === 'red') { for (let i = 0; i < 2600; i++) { const R4 = rng(i + 1); const x = R4() * W, y = R4() * H; const f = N(x / 90, y / 90, 4); if (f > 0.55) { c.fillStyle = `rgba(${150 + f * 100},${120 + f * 80},255,${(f - 0.5) * 1.6})`; c.fillRect(x, y, 1.6, 1.6); } } lab('Cada punto es una galaxia o un cúmulo', 12, H - 14); }
  if (k === 'cmb') { c.save(); c.beginPath(); c.ellipse(cx, cy, W * 0.42, H * 0.36, 0, 0, 7); c.clip(); const im = c.createImageData(W, H); for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { const v = N(x / 14, y / 14, 5); const r = 255 * Math.min(1, v * 1.6), b = 255 * Math.min(1, (1 - v) * 1.6); for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const kx = ((y + dy) * W + x + dx) * 4; im.data[kx] = r; im.data[kx + 1] = 80 + v * 60; im.data[kx + 2] = b; im.data[kx + 3] = 255; } } c.putImageData(im, 0, 0); c.restore(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(cx, cy, W * 0.42, H * 0.36, 0, 0, 7); c.stroke(); lab('Mapa ilustrativo del fondo cósmico de microondas (variaciones exageradas)', 12, H - 14); }
}

function renderObj(cv, o, wl) {
  const d = Math.min(2, devicePixelRatio || 1); const W = cv.clientWidth || 300, H = cv.clientHeight || 225; cv.width = W * d; cv.height = H * d; const c = cv.getContext('2d'); c.scale(d, d);
  const N = makeNoise(o.id.length * 31 + 7); const R = rng(o.id.length * 13 + 1); c.fillStyle = '#05030c'; c.fillRect(0, 0, W, H);
  const glow = (x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const starCount = wl === 'ir' ? 260 : wl === 'x' ? 25 : wl === 'radio' ? 0 : 110;
  for (let i = 0; i < starCount; i++) { const x = R() * W, y = R() * H, b = R(); c.fillStyle = wl === 'ir' ? `rgba(255,${180 + b * 60},${150 + b * 40},${0.4 + b * 0.6})` : `rgba(255,255,255,${0.3 + b * 0.7})`; c.fillRect(x, y, b > 0.95 ? 2 : 1, b > 0.95 ? 2 : 1); }
  const im = c.getImageData(0, 0, W * d, H * d); const D = im.data; const step = 2;
  const tint = { visible: (a, b, f) => [a[0] * f + b[0] * (1 - f), a[1] * f + b[1] * (1 - f), a[2] * f + b[2] * (1 - f)], ir: (a, b, f) => [255 * f, 140 * f + 40, 60 * f + 20], x: (a, b, f) => [120 * f, 170 * f, 255 * f], radio: (a, b, f) => [255 * f, 90 * f, 30 * f] }[wl];
  if (o.k === 'nebula' || o.k === 'pilares') {
    for (let y = 0; y < H * d; y += step) for (let x = 0; x < W * d; x += step) { const u = x / (W * d), v = y / (H * d); let f = N(u * 4, v * 4, 6); if (o.k === 'pilares') { const col = Math.abs(((u * 3.2) % 1) - 0.5) < 0.12 + N(u * 6, v * 2) * 0.1 && v > 0.25 + N(u * 5, 0) * 0.3; f = col ? (wl === 'ir' ? 0.25 : 0.05) : f; }
      let a = Math.max(0, (f - (wl === 'x' ? 0.62 : 0.38)) * (wl === 'x' ? 4 : 1.9)); if (wl === 'radio') a = Math.max(0, (f - 0.45) * 1.4);
      if (wl === 'ir' && o.k === 'nebula') a *= 0.7; const col = tint(o.c[0], o.c[1], Math.min(1, N(u * 7 + 3, v * 7) * 1.4)); for (let dy = 0; dy < step; dy++) for (let dx = 0; dx < step; dx++) { const k = ((y + dy) * W * d + x + dx) * 4; D[k] = Math.min(255, D[k] + col[0] * a); D[k + 1] = Math.min(255, D[k + 1] + col[1] * a); D[k + 2] = Math.min(255, D[k + 2] + col[2] * a); } }
    c.putImageData(im, 0, 0); if (o.k === 'nebula' && wl !== 'radio') for (let i = 0; i < 4; i++) glow(W * (0.45 + R() * 0.1), H * (0.45 + R() * 0.1), wl === 'x' ? 10 : 6, wl === 'x' ? 'rgba(160,200,255,1)' : 'rgba(255,255,255,1)');
  } else if (o.k === 'galaxia') {
    c.putImageData(im, 0, 0); const cx = W / 2, cy = H / 2;
    if (wl === 'radio') { glow(cx, cy, W * 0.35, 'rgba(255,90,30,.35)'); for (let i = 0; i < 1200; i++) { const a = R() * 7, r = R() ** 0.5 * W * 0.4; c.fillStyle = 'rgba(255,120,60,.25)'; c.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.32, 2, 2); } }
    else if (wl === 'x') { glow(cx, cy, 16, 'rgba(160,200,255,1)'); for (let i = 0; i < 30; i++) glow(cx + (R() - 0.5) * W * 0.6, cy + (R() - 0.5) * H * 0.3, 4, 'rgba(150,190,255,.9)'); }
    else { for (let i = 0; i < 7000; i++) { const arm = i % 2, u = R() ** 0.75, a = u * 8 + arm * Math.PI, r = u * W * 0.42; const px = cx + Math.cos(a) * r + (R() - 0.5) * 18, py = cy + (Math.sin(a) * r + (R() - 0.5) * 18) * 0.34; c.fillStyle = wl === 'ir' ? `rgba(255,${150 + u * 60},90,${0.35 + R() * 0.3})` : `hsla(${u < 0.25 ? 40 : 225},70%,${72 + R() * 20}%,${0.35 + R() * 0.4})`; c.fillRect(px, py, 1.3, 1.3); } glow(cx, cy, W * 0.12, wl === 'ir' ? 'rgba(255,170,90,.95)' : 'rgba(255,235,200,.95)'); }
  } else if (o.k === 'bh') {
    c.putImageData(im, 0, 0); const cx = W / 2, cy = H / 2, r = Math.min(W, H) * 0.22;
    if (wl === 'radio' || wl === 'visible') { const g = c.createRadialGradient(cx, cy, r * 0.55, cx, cy, r * 1.35); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.35, wl === 'radio' ? 'rgba(255,120,40,1)' : 'rgba(255,170,80,.9)'); g.addColorStop(0.6, 'rgba(255,90,20,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r * 1.35, 0, 7); c.fill(); c.fillStyle = '#000'; c.beginPath(); c.arc(cx, cy, r * 0.55, 0, 7); c.fill(); c.fillStyle = 'rgba(255,220,160,.35)'; c.beginPath(); c.arc(cx - r * 0.2, cy + r * 0.25, r * 0.6, Math.PI * 0.2, Math.PI * 0.9); c.lineTo(cx, cy); c.fill(); }
    if (o.id === 'm87' && wl !== 'x') { c.strokeStyle = wl === 'radio' ? 'rgba(255,140,60,.7)' : 'rgba(160,190,255,.5)'; c.lineWidth = 6; c.beginPath(); c.moveTo(cx, cy); c.lineTo(W * 0.98, H * 0.12); c.stroke(); }
    if (wl === 'x') glow(cx, cy, r * 0.8, 'rgba(160,200,255,.95)'); if (wl === 'ir') { glow(cx, cy, r * 1.2, 'rgba(255,160,80,.7)'); for (let i = 0; i < 40; i++) glow(cx + (R() - 0.5) * W * 0.8, cy + (R() - 0.5) * H * 0.8, 3, 'rgba(255,200,150,.9)'); }
  } else if (o.k === 'campo') {
    c.putImageData(im, 0, 0); for (let i = 0; i < 160; i++) { const x = R() * W, y = R() * H, s = 1 + R() ** 3 * 9; c.save(); c.translate(x, y); c.rotate(R() * 3); const col = wl === 'ir' ? `rgba(255,${120 + R() * 80},70,.85)` : wl === 'x' ? (R() < 0.08 ? 'rgba(150,190,255,.9)' : 'rgba(0,0,0,0)') : wl === 'radio' ? (R() < 0.1 ? 'rgba(255,110,40,.8)' : 'rgba(0,0,0,0)') : `hsla(${20 + R() * 220},70%,75%,.85)`; c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, s, s * (0.3 + R() * 0.6), 0, 0, 7); c.fill(); c.restore(); }
    if (wl !== 'radio') { c.strokeStyle = 'rgba(255,240,220,.55)'; c.lineWidth = 2; c.beginPath(); c.arc(W * 0.5, H * 0.5, W * 0.22, 3.6, 4.6); c.stroke(); c.beginPath(); c.arc(W * 0.5, H * 0.5, W * 0.27, 0.4, 1.2); c.stroke(); }
    if (wl === 'x') glow(W / 2, H / 2, W * 0.3, 'rgba(120,160,255,.45)');
  } else if (o.k === 'cmb') {
    for (let y = 0; y < H * d; y += step) for (let x = 0; x < W * d; x += step) { const u = x / (W * d), v = y / (H * d); const e = ((u - 0.5) / 0.48) ** 2 + ((v - 0.5) / 0.42) ** 2; if (e > 1) continue; const f = N(u * 12, v * 12, 5); const col = wl === 'radio' || wl === 'visible' ? [255 * Math.min(1, f * 1.6), 70 + f * 70, 255 * Math.min(1, (1 - f) * 1.6)] : [30, 30, 50]; for (let dy = 0; dy < step; dy++) for (let dx = 0; dx < step; dx++) { const k = ((y + dy) * W * d + x + dx) * 4; D[k] = col[0]; D[k + 1] = col[1]; D[k + 2] = col[2]; } }
    c.putImageData(im, 0, 0); if (wl === 'ir' || wl === 'x') { c.fillStyle = '#C4BADB'; c.font = '13px Inter'; c.fillText('El fondo cósmico es luz de microondas:', 14, H - 30); c.fillText('en esta banda casi no se ve.', 14, H - 12); }
  }
}
