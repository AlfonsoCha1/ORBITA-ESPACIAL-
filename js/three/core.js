// Infraestructura 3D compartida: escena, renderizador, estrellas, texturas procedurales de planetas.
import * as THREE from '../../vendor/three.min.js';
import { OrbitControls } from '../../vendor/three.min.js';
import { makeNoise, rng, onVisible, reducedMotion } from '../core/util.js';
export { THREE, OrbitControls };

export function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

/** Crea un visor 3D dentro de `host`. Pausa cuando no se ve y se limpia con dispose(). */
export function createViewer(host, { fov = 45, near = 0.1, far = 5000, controls = true, alpha = true, pixelRatio = 2 } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(pixelRatio, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = 'gl';
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, near, far);
  let ctl = null;
  if (controls) {
    ctl = new OrbitControls(camera, renderer.domElement);
    ctl.enableDamping = true; ctl.dampingFactor = 0.08; ctl.enablePan = false; ctl.rotateSpeed = 0.6;
  }
  const updaters = new Set();
  const resize = () => {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize); ro.observe(host); resize();
  let visible = true, raf = 0, last = performance.now(), dead = false;
  const offVis = onVisible(host, (v) => { visible = v; if (v && !raf) frame(performance.now()); });
  const docVis = () => { if (!document.hidden && visible && !raf) frame(performance.now()); };
  document.addEventListener('visibilitychange', docVis);
  function frame(t) {
    raf = 0; if (dead || !visible || document.hidden) return;
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    for (const u of updaters) u(dt, t / 1000);
    ctl?.update(); renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return {
    renderer, scene, camera, controls: ctl, resize,
    onFrame(fn) { updaters.add(fn); return () => updaters.delete(fn); },
    dispose() {
      dead = true; cancelAnimationFrame(raf); ro.disconnect(); offVis(); document.removeEventListener('visibilitychange', docVis); ctl?.dispose();
      scene.traverse((o) => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : [m]).forEach((x) => { if (!x) return; for (const k in x) if (x[k]?.isTexture) x[k].dispose(); x.dispose?.(); }); });
      renderer.dispose(); renderer.domElement.remove();
    },
  };
}

/** Campo de estrellas con colores y parpadeo sutil. */
export function starfield(count = 4000, radius = 900, seed = 3) {
  const r = rng(seed); const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), size = new Float32Array(count);
  const palette = [[1, 1, 1], [0.75, 0.82, 1], [1, 0.9, 0.75], [0.83, 0.74, 1], [0.7, 1, 0.9]];
  for (let i = 0; i < count; i++) {
    const u = r() * 2 - 1, th = r() * Math.PI * 2, s = Math.sqrt(1 - u * u), rr = radius * (0.7 + 0.3 * r());
    pos.set([rr * s * Math.cos(th), rr * u, rr * s * Math.sin(th)], i * 3);
    const c = palette[Math.floor(r() * palette.length)]; col.set(c, i * 3); size[i] = 0.6 + r() ** 4 * 3.2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, px: { value: Math.min(2, window.devicePixelRatio || 1) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC; varying float vT; uniform float t; uniform float px;
      void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.0); vT=0.75+0.25*sin(t*1.7+position.x*0.37+position.y*0.11);
      gl_PointSize=size*px*vT; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vC; varying float vT; void main(){ vec2 p=gl_PointCoord-0.5; float d=length(p); float a=smoothstep(0.5,0.0,d); a*=a; gl_FragColor=vec4(vC*vT,a); }`,
  });
  const pts = new THREE.Points(g, m); pts.userData.tick = (dt, t) => { m.uniforms.t.value = reducedMotion() ? 0 : t; };
  return pts;
}

/** Nebulosa de fondo (esfera con gradientes procedurales). */
export function nebulaSphere(radius = 950, tint = [0.55, 0.36, 0.96], tint2 = [0.29, 0.86, 0.95]) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { c1: { value: new THREE.Color(...tint) }, c2: { value: new THREE.Color(...tint2) } },
    vertexShader: 'varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; uniform vec3 c1; uniform vec3 c2;
      float h(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
      float n(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fbm(vec3 p){ float a=0.5,s=0.0; for(int i=0;i<5;i++){ s+=a*n(p); p*=2.03; a*=0.5; } return s; }
      void main(){ float band=exp(-pow(vP.y*2.6+0.35*sin(vP.x*3.0),2.0)); float f=fbm(vP*3.2); float g=fbm(vP*6.0+4.0);
        vec3 col=c1*pow(f,2.6)*band*0.55 + c2*pow(g,3.2)*band*0.28 + vec3(0.035,0.02,0.07);
        gl_FragColor=vec4(col,1.0); }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), m);
}

// ---- Texturas procedurales de planetas ----
const cache = new Map();
export function planetTexture(id, W = 512, H = 256) {
  if (cache.has(id)) return cache.get(id);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const img = c.createImageData(W, H); const d = img.data; const N = makeNoise(id.length * 97 + 13); const R = rng(id.length * 31);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const put = (x, y, col) => { const k = (y * W + x) * 4; d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = 255; };
  const P = {
    mercurio: (u, v) => { const n = N(u * 8, v * 8, 5); return mix([88, 84, 80], [176, 170, 162], n); },
    venus: (u, v) => { const n = N(u * 3 + N(u * 6, v * 6) * 2, v * 9, 4); return mix([196, 150, 82], [246, 220, 160], n); },
    marte: (u, v) => { const n = N(u * 6, v * 6, 5); let c = mix([120, 52, 30], [214, 110, 62], n); const pol = Math.abs(v - 0.5) * 2; if (pol > 0.88) c = mix(c, [240, 236, 230], Math.min(1, (pol - 0.88) * 12)); return c; },
    jupiter: (u, v) => { const t = N(u * 4, v * 20, 3); const band = Math.sin((v + t * 0.06) * 34) * 0.5 + 0.5; let c = mix([150, 110, 80], [236, 220, 196], band); c = mix(c, [190, 140, 100], N(u * 12, v * 40, 3) * 0.4); const dx = (u - 0.68) * 2.2, dy = (v - 0.63) * 6; const s = Math.exp(-(dx * dx + dy * dy) * 7); return mix(c, [196, 90, 60], s * 0.9); },
    saturno: (u, v) => { const t = N(u * 3, v * 14, 3); const band = Math.sin((v + t * 0.04) * 26) * 0.5 + 0.5; return mix([190, 160, 110], [242, 224, 180], band); },
    urano: (u, v) => { const band = Math.sin(v * 12) * 0.5 + 0.5; return mix([120, 206, 214], [170, 232, 236], band * 0.4 + N(u * 4, v * 8) * 0.2); },
    neptuno: (u, v) => { const band = Math.sin((v + N(u * 4, v * 6) * 0.05) * 18) * 0.5 + 0.5; let c = mix([40, 72, 190], [100, 140, 236], band); const dx = (u - 0.35) * 3, dy = (v - 0.6) * 7; return mix(c, [20, 30, 110], Math.exp(-(dx * dx + dy * dy) * 6) * 0.8); },
    luna: (u, v) => { const n = N(u * 6, v * 6, 5); const mare = N(u * 2 + 3, v * 2, 3) > 0.58 ? 0.55 : 1; return mix([80, 80, 84], [196, 196, 198], n * mare); },
    sol: (u, v) => { const n = N(u * 10, v * 10, 5); return mix([255, 140, 30], [255, 236, 160], n); },
  };
  const f = P[id] || P.luna;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) put(x, y, f(x / W, y / H));
  c.putImageData(img, 0, 0);
  if (['mercurio', 'luna', 'marte'].includes(id)) {
    for (let i = 0; i < (id === 'marte' ? 60 : 220); i++) {
      const x = R() * W, y = H * (0.1 + 0.8 * R()), r = 1 + R() ** 3 * 14;
      const g = c.createRadialGradient(x, y, r * 0.2, x, y, r); g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(0.8, 'rgba(0,0,0,.08)'); g.addColorStop(1, 'rgba(255,255,255,.12)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    }
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.wrapS = THREE.RepeatWrapping;
  cache.set(id, tex); return tex;
}

export function ringTexture() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 8; const c = cv.getContext('2d'); const R = rng(9);
  for (let x = 0; x < 512; x++) {
    const t = x / 512; let a = 0.25 + 0.6 * R(); if (t > 0.58 && t < 0.63) a *= 0.08; if (t < 0.05 || t > 0.97) a *= 0.2;
    const b = 180 + 60 * Math.sin(t * 40); c.fillStyle = `rgba(${b},${b - 20},${b - 50},${a})`; c.fillRect(x, 0, 1, 8);
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

/** Sprite de brillo radial (para el Sol y marcadores). */
export function glowSprite(color = '#FFB454', size = 10, opacity = 1) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cv);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity }));
  s.scale.set(size, size, 1); return s;
}

/** Proyecta un objeto 3D a coordenadas de pantalla dentro de host. */
export function toScreen(obj, camera, host) {
  const v = new THREE.Vector3(); obj.getWorldPosition(v); v.project(camera);
  return { x: (v.x * 0.5 + 0.5) * host.clientWidth, y: (-v.y * 0.5 + 0.5) * host.clientHeight, behind: v.z > 1 };
}

export function makePlanet(id, radius, segs = 48) {
  const mat = id === 'sol'
    ? new THREE.MeshBasicMaterial({ map: planetTexture('sol') })
    : new THREE.MeshStandardMaterial({ map: planetTexture(id), roughness: 0.95, metalness: 0 });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, segs, Math.round(segs * 0.66)), mat);
  if (id === 'saturno' || id === 'urano') {
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 1.25, radius * (id === 'saturno' ? 2.3 : 1.7), 96, 1),
      new THREE.MeshBasicMaterial({ map: ringTexture(), side: THREE.DoubleSide, transparent: true, opacity: id === 'saturno' ? 0.95 : 0.35, depthWrite: false }));
    const pos = ring.geometry.attributes.position, uv = ring.geometry.attributes.uv, v3 = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) { v3.fromBufferAttribute(pos, i); const t = (v3.length() - radius * 1.25) / (radius * (id === 'saturno' ? 1.05 : 0.45)); uv.setXY(i, t, 0.5); }
    ring.rotation.x = Math.PI / 2; mesh.add(ring);
  }
  return mesh;
}
