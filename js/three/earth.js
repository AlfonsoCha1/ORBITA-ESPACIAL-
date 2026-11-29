// Tierra 3D: costas reales (Natural Earth), luces urbanas (GeoNames), día/noche en tiempo real, nubes procedurales y atmósfera.
import { THREE, glowSprite } from './core.js';
import { subsolar } from '../labs/astro.js';

const D2R = Math.PI / 180;
/** lat/lon (grados) a vector en el marco de la textura equirrectangular de three.js. */
export function ll2v(lat, lon, r = 1) {
  const a = lat * D2R, b = lon * D2R;
  return new THREE.Vector3(r * Math.cos(a) * Math.cos(b), r * Math.sin(a), -r * Math.cos(a) * Math.sin(b));
}

const NOISE = `
float h3(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=0.5,s=0.0; for(int i=0;i<6;i++){ s+=a*n3(p); p=p*2.02+vec3(1.7,9.2,3.1); a*=0.5; } return s; }`;

let texPromise = null;
function loadTextures(renderer) {
  if (texPromise) return texPromise;
  const big = (window.innerWidth > 900 && (window.devicePixelRatio || 1) >= 1);
  const L = new THREE.TextureLoader();
  const ld = (u, srgb = true) => new Promise((res) => L.load(u, (t) => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); res(t); }, undefined, () => res(null)));
  texPromise = Promise.all([ld(big ? 'assets/textures/earth_day_4k.jpg' : 'assets/textures/earth_day_2k.jpg'), ld('assets/textures/earth_night.jpg'), ld('assets/textures/earth_masks.png', false)]);
  return texPromise;
}

/**
 * Crea la Tierra. mode: 'real' (fotorrealista) o 'atlas' (luces neón, fronteras y México resaltado).
 * Devuelve { group, earth, setSun(date), update(dt,t), ready }
 */
export function createEarth(renderer, { radius = 1, mode = 'real', clouds = true } = {}) {
  const group = new THREE.Group();
  const blank = new THREE.DataTexture(new Uint8Array([20, 40, 90, 255]), 1, 1); blank.needsUpdate = true;
  const uni = {
    dayTex: { value: blank }, nightTex: { value: blank }, maskTex: { value: blank },
    sunDir: { value: new THREE.Vector3(1, 0.2, 0.4).normalize() }, time: { value: 0 },
    nightColor: { value: mode === 'atlas' ? new THREE.Color('#B7FF3C') : new THREE.Color('#FFD48A') },
    nightBoost: { value: mode === 'atlas' ? 2.4 : 1.9 },
    borderAmt: { value: mode === 'atlas' ? 0.55 : 0.0 }, borderColor: { value: new THREE.Color('#49DDF2') },
    mexAmt: { value: mode === 'atlas' ? 0.32 : 0.0 }, mexColor: { value: new THREE.Color('#B7FF3C') },
    cloudAmt: { value: clouds ? (mode === 'atlas' ? 0.35 : 0.85) : 0 },
    atmColor: { value: new THREE.Color(mode === 'atlas' ? '#49DDF2' : '#6FB8FF') },
    dayAmt: { value: mode === 'atlas' ? 0.55 : 1.0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vO;
      void main(){ vUv=uv; vO=position; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform sampler2D dayTex, nightTex, maskTex; uniform vec3 sunDir, nightColor, borderColor, mexColor, atmColor; uniform float time, nightBoost, borderAmt, mexAmt, cloudAmt, dayAmt;
      varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vO; ${NOISE}
      void main(){
        vec3 N=normalize(vN); vec3 V=normalize(cameraPosition-vW); float d=dot(N,normalize(sunDir));
        float dayMix=smoothstep(-0.14,0.2,d);
        vec3 day=texture2D(dayTex,vUv).rgb; vec3 mk=texture2D(maskTex,vUv).rgb; float land=mk.r;
        float ln=fbm(normalize(vO)*11.0)*0.6+fbm(normalize(vO)*29.0)*0.4; day*=mix(1.0,0.72+0.56*ln,land*0.9); day=mix(day,day*vec3(0.92,1.05,0.95),land*smoothstep(0.55,0.7,ln));
        vec3 q=normalize(vO)*2.4; q.x+=time*0.006;
        float c=fbm(q*1.6+vec3(0.0,0.0,time*0.004)); float c2=fbm(q*5.0-vec3(time*0.01));
        float cl=smoothstep(0.52,0.78,c*0.75+c2*0.35)*cloudAmt;
        vec3 lit=pow(day,vec3(0.8))*(0.1+1.85*pow(max(d,0.0),0.8))*dayAmt;
        vec3 R=reflect(-normalize(sunDir),N); float sp=pow(max(dot(R,V),0.0),38.0)*(1.0-land)*0.55*dayMix;
        lit+=vec3(1.0,0.95,0.85)*sp;
        lit=mix(lit,vec3(0.95,0.97,1.0)*(0.05+1.05*max(d,0.0)),cl*0.92);
        vec3 night=texture2D(nightTex,vUv).rgb*nightColor*nightBoost*(1.0-cl*0.75)+day*0.025;
        vec3 col=mix(night,lit,dayMix);
        col+=borderColor*mk.g*borderAmt*(0.35+0.65*(1.0-dayMix));
        col+=mexColor*mk.b*mexAmt*(0.6+0.4*sin(time*1.6));
        float fres=pow(1.0-max(dot(N,V),0.0),3.0);
        col+=atmColor*fres*(0.22+0.9*dayMix);
        float tw=smoothstep(-0.2,0.0,d)*smoothstep(0.25,0.0,d); col+=vec3(1.0,0.45,0.2)*tw*0.12*(1.0-land*0.5);
        gl_FragColor=vec4(col,1.0); }`,
  });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 96), mat);
  group.add(earth);
  const atm = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.075, 96, 64), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    uniforms: { c: { value: new THREE.Color(mode === 'atlas' ? '#49DDF2' : '#5AA8FF') }, sunDir: uni.sunDir, k: { value: mode === 'atlas' ? 1.25 : 1.0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vW; void main(){ vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform vec3 c; uniform vec3 sunDir; uniform float k; varying vec3 vN; varying vec3 vW;
      void main(){ vec3 V=normalize(cameraPosition-vW); float r=1.0-abs(dot(normalize(vN),V)); float i=pow(r,2.2)*pow(1.0-r,0.6)*2.4;
      float s=0.35+0.65*smoothstep(-0.3,0.5,dot(-normalize(vN),normalize(sunDir))); gl_FragColor=vec4(c*i*s*k,i*0.9); }`,
  }));
  group.add(atm);

  const ready = loadTextures(renderer).then(([day, night, mask]) => {
    if (day) uni.dayTex.value = day; if (night) uni.nightTex.value = night; if (mask) uni.maskTex.value = mask;
    return !!day;
  });

  const ecefSun = new THREE.Vector3();
  function setSun(date = new Date()) { const s = subsolar(date); ecefSun.copy(ll2v(s.lat, s.lon, 1)); }
  setSun();
  const tmp = new THREE.Vector3();
  function update(dt, t) {
    uni.time.value = t;
    tmp.copy(ecefSun).applyQuaternion(earth.getWorldQuaternion(new THREE.Quaternion())).normalize();
    uni.sunDir.value.copy(tmp);
  }
  return { group, earth, uniforms: uni, setSun, update, ready };
}

/** Marcador sobre la superficie (punto + halo). */
export function marker(lat, lon, { color = '#B7FF3C', size = 0.018, r = 1.005, shape = 'dot' } = {}) {
  const g = new THREE.Group(); const p = ll2v(lat, lon, r); g.position.copy(p);
  const geo = shape === 'cone' ? new THREE.ConeGeometry(size * 0.9, size * 2.6, 3) : new THREE.SphereGeometry(size, 12, 8);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color }));
  if (shape === 'cone') { m.lookAt(p.clone().multiplyScalar(2)); m.rotateX(Math.PI / 2); m.position.copy(p.clone().normalize().multiplyScalar(size * 1.2)); }
  g.add(m); const s = glowSprite(color, size * 7, 0.8); g.add(s); g.userData = { lat, lon };
  return g;
}

/** Órbita circular inclinada como línea (radio en unidades de radio terrestre). */
export function orbitLine(radius, incDeg, raanDeg = 0, color = '#49DDF2', opacity = 0.6, seg = 256) {
  const pts = [];
  for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius)); }
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
  line.rotation.set(0, raanDeg * D2R, incDeg * D2R, 'YXZ');
  return line;
}

/** Arco entre dos puntos de la superficie (para conexiones del atlas). */
export function arc(lat1, lon1, lat2, lon2, color = '#B7FF3C', h = 0.25) {
  const a = ll2v(lat1, lon1), b = ll2v(lat2, lon2); const pts = [];
  for (let i = 0; i <= 64; i++) { const t = i / 64; const p = a.clone().lerp(b, t).normalize(); p.multiplyScalar(1 + Math.sin(Math.PI * t) * h * a.distanceTo(b) * 0.5 + 0.003); pts.push(p); }
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.55 }));
}
