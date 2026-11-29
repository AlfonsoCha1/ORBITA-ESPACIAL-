// Modelos procedurales: satélite de observación y CubeSat con subsistemas separables.
import { THREE } from './core.js';

function cellTexture(cols = 8, rows = 4, base = '#1a2a7a', line = '#7fa3ff') {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 256, 128); g.addColorStop(0, base); g.addColorStop(0.5, '#2b46c9'); g.addColorStop(1, base);
  c.fillStyle = g; c.fillRect(0, 0, 256, 128); c.strokeStyle = line; c.globalAlpha = 0.55; c.lineWidth = 1.2;
  for (let i = 0; i <= cols; i++) { c.beginPath(); c.moveTo((i * 256) / cols, 0); c.lineTo((i * 256) / cols, 128); c.stroke(); }
  for (let j = 0; j <= rows; j++) { c.beginPath(); c.moveTo(0, (j * 128) / rows); c.lineTo(256, (j * 128) / rows); c.stroke(); }
  c.globalAlpha = 0.15; c.fillStyle = '#fff'; for (let i = 0; i < 40; i++) c.fillRect(Math.random() * 256, Math.random() * 128, 2, 2);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function foilTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
  for (let i = 0; i < 400; i++) { const v = 150 + Math.random() * 105; c.fillStyle = `rgb(${v},${v * 0.78},${v * 0.25})`; c.fillRect(Math.random() * 128, Math.random() * 128, 6 + Math.random() * 16, 4 + Math.random() * 10); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Satélite de observación tipo "bus + alas + antena". */
export function satellite(scale = 1) {
  const g = new THREE.Group();
  const foil = new THREE.MeshStandardMaterial({ map: foilTexture(), metalness: 0.9, roughness: 0.35 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.42), foil); g.add(body);
  const panelMat = new THREE.MeshStandardMaterial({ map: cellTexture(10, 4), metalness: 0.4, roughness: 0.3, emissive: new THREE.Color('#0d1a55'), emissiveIntensity: 0.4 });
  for (const s of [-1, 1]) {
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.25), new THREE.MeshStandardMaterial({ color: '#c9c9d6', metalness: 0.8 }));
    boom.rotation.z = Math.PI / 2; boom.position.x = s * 0.37; g.add(boom);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.02, 0.42), panelMat); wing.position.x = s * 1.08; g.add(wing);
  }
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 3.2), new THREE.MeshStandardMaterial({ color: '#eef0ff', metalness: 0.3, roughness: 0.4, side: THREE.DoubleSide }));
  dish.rotation.x = -Math.PI / 2; dish.position.set(0, 0.32, 0.05); g.add(dish);
  const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18), new THREE.MeshStandardMaterial({ color: '#ddd' })); feed.position.set(0, 0.36, 0.05); g.add(feed);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.12, 24), new THREE.MeshStandardMaterial({ color: '#111', metalness: 0.6, roughness: 0.2 }));
  lens.position.set(0, -0.26, 0); g.add(lens);
  g.scale.setScalar(scale); return g;
}

/**
 * CubeSat 1U/3U con piezas etiquetadas por subsistema.
 * Devuelve { group, parts: {subsistema: [mesh]}, setExplode(0..1), setU(1|3), wheel }
 */
export function cubesat() {
  const group = new THREE.Group(); const parts = { estructura: [], energia: [], obdh: [], aocs: [], com: [], carga: [], termico: [] };
  const alu = new THREE.MeshStandardMaterial({ color: '#c8ccd8', metalness: 0.85, roughness: 0.32 });
  const panel = new THREE.MeshStandardMaterial({ map: cellTexture(4, 4), metalness: 0.35, roughness: 0.28, emissive: new THREE.Color('#0b1650'), emissiveIntensity: 0.5 });
  const pcb = new THREE.MeshStandardMaterial({ color: '#1f7a3c', roughness: 0.6, metalness: 0.15 });
  const chip = new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.4 });
  const items = []; // {mesh, base:Vector3, dir:Vector3, part}
  const add = (mesh, part, explodeDir = [0, 0, 0]) => { group.add(mesh); parts[part].push(mesh); items.push({ mesh, base: mesh.position.clone(), dir: new THREE.Vector3(...explodeDir), part }); return mesh; };
  let U = 1; const S = 1; // 1 unidad = 10 cm → 1.0
  const build = () => {
    items.splice(0).forEach((it) => group.remove(it.mesh)); Object.keys(parts).forEach((k) => (parts[k] = []));
    const H = S * U;
    for (const x of [-0.47, 0.47]) for (const z of [-0.47, 0.47]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, H + 0.07, 0.08), alu); r.position.set(x, 0, z); add(r, 'estructura'); }
    for (const y of [-H / 2, H / 2]) { const f = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.04, 1.0), alu); f.position.y = y; add(f, 'estructura', [0, Math.sign(y) * 0.6, 0]); }
    const faces = [[[0, 0, 0.5], [0, 0, 0], [0, 0, 1]], [[0, 0, -0.5], [0, Math.PI, 0], [0, 0, -1]], [[0.5, 0, 0], [0, Math.PI / 2, 0], [1, 0, 0]], [[-0.5, 0, 0], [0, -Math.PI / 2, 0], [-1, 0, 0]]];
    for (const [p, r, d] of faces) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.86, H - 0.04), panel); m.position.set(...p).multiplyScalar(1.02); m.rotation.set(...r); add(m, 'energia', d.map((v) => v * 0.9)); }
    const top = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.86), panel); top.rotation.x = -Math.PI / 2; top.position.y = H / 2 + 0.03; add(top, 'energia', [0, 1.1, 0]);
    const stackY = (i, n) => -H / 2 + 0.15 + (i * (H - 0.3)) / Math.max(1, n - 1);
    const nBoards = U === 1 ? 4 : 7; const labels = ['obdh', 'energia', 'com', 'obdh', 'carga', 'aocs', 'energia'];
    for (let i = 0; i < nBoards; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.025, 0.86), pcb); b.position.y = stackY(i, nBoards); const part = labels[i % labels.length];
      add(b, part, [0, (i - nBoards / 2) * 0.12, 0]);
      for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.14), chip); c.position.set(-0.25 + k * 0.25, b.position.y + 0.025, (k % 2 ? 0.2 : -0.15)); add(c, part, [0, (i - nBoards / 2) * 0.12, 0]); }
    }
    const batt = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.35), new THREE.MeshStandardMaterial({ color: '#2b2f45', metalness: 0.3 })); batt.position.set(0, stackY(1, nBoards) + 0.09, 0); add(batt, 'energia', [-1.2, 0, 0]);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 40), new THREE.MeshStandardMaterial({ color: '#9aa7ff', metalness: 0.95, roughness: 0.15 }));
    wheel.position.set(0, U === 1 ? stackY(2, nBoards) + 0.1 : 0, 0); add(wheel, 'aocs', [1.3, 0, 0]);
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.04), new THREE.MeshStandardMaterial({ color: '#B7FF3C', emissive: '#B7FF3C', emissiveIntensity: 0.5 })); wheel.add(spoke);
    group.userData.wheel = wheel;
    const lensG = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.18, 32), new THREE.MeshStandardMaterial({ color: '#0c0c12', metalness: 0.7, roughness: 0.15 }));
    lensG.position.y = -H / 2 - 0.08; add(lensG, 'carga', [0, -1.0, 0]);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.13, 32), new THREE.MeshStandardMaterial({ color: '#49DDF2', metalness: 1, roughness: 0, emissive: '#0a3a55' })); glass.rotation.x = Math.PI / 2; glass.position.y = -H / 2 - 0.175; add(glass, 'carga', [0, -1.0, 0]);
    for (const [a, b] of [[0.42, 0.42], [-0.42, -0.42]]) {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.1), new THREE.MeshStandardMaterial({ color: '#d4a24a', metalness: 0.9, roughness: 0.3 }));
      ant.position.set(a, H / 2 + 0.5, b); ant.rotation.set(0.5 * Math.sign(b), 0, -0.5 * Math.sign(a)); add(ant, 'com', [Math.sign(a) * 0.4, 0.6, Math.sign(b) * 0.4]);
    }
    const mlI = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.3), new THREE.MeshStandardMaterial({ color: '#f3f3f3', roughness: 0.9 })); mlI.position.set(0, H / 2 - 0.06, 0); add(mlI, 'termico', [0, 0.4, 0]);
  };
  build();
  let ex = 0;
  return {
    group, parts,
    get wheel() { return group.userData.wheel; },
    setExplode(v) { ex = v; for (const it of items) it.mesh.position.copy(it.base).addScaledVector(it.dir, v); },
    setU(u) { U = u; build(); this.setExplode(ex); },
    highlight(part) {
      for (const it of items) {
        if (!it.orig) it.orig = it.mesh.material;
        it.mesh.material = it.orig;
        if (part && it.part === part) {
          if (!it.hl) { it.hl = it.orig.clone(); if (it.hl.emissive) { it.hl.emissive = new THREE.Color('#B7FF3C'); it.hl.emissiveIntensity = 0.55; } else it.hl.color = new THREE.Color('#B7FF3C'); }
          it.mesh.material = it.hl;
        }
      }
    },
  };
}
