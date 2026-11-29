// Dedicatoria: un regalo de Alfonso para su hermano Jorge, con escena 3D y la intro repetible.
import { $, esc, icons } from '../core/util.js';
import { sitio } from '../core/content.js';
import { playIntro } from '../core/intro.js';
import { THREE, createViewer, starfield, nebulaSphere, makePlanet, webglOK } from '../three/core.js';
import { satellite } from '../three/models.js';

export async function mount(el) {
  const s = sitio();
  el.innerHTML = `<section class="gift"><div class="stage" aria-hidden="true"></div><div class="msg">
    <p class="chip pink" style="margin:0 auto 16px;width:max-content">${icons.heart.replace('<svg', '<svg width="16"')} Un regalo</p>
    <p style="letter-spacing:.3em;text-transform:uppercase;color:var(--cyan);font-weight:700;font-size:14px">Para mi hermano</p>
    <h1>${esc(s.dedicatoriaPara || 'Jorge Antonio Chavarín Montoya')}</h1>
    <p class="lead" style="color:var(--text);max-width:56ch;margin:16px auto">${esc(s.dedicatoriaTexto || '')}</p>
    <p class="from">— ${esc(s.dedicatoriaDe || 'Alfonso Chavarín')}</p>
    <div class="row gap wrap" style="justify-content:center;margin-top:26px"><button class="btn primary" id="again">Ver la intro otra vez</button><a class="btn outline" href="#/inicio">Entrar al laboratorio ${icons.arrow}</a></div>
  </div></section>`;
  $('#again', el).addEventListener('click', () => playIntro(s, { force: true }));
  let V = null;
  if (webglOK()) {
    V = createViewer($('.stage', el), { controls: false, fov: 45 }); const { scene, camera } = V;
    scene.add(starfield(4000, 700)); scene.add(nebulaSphere(800, [0.6, 0.3, 0.95], [1, 0.38, 0.78]));
    scene.add(new THREE.AmbientLight('#b9a7ff', 0.4)); const d = new THREE.DirectionalLight('#fff4e0', 2.6); d.position.set(-4, 3, 4); scene.add(d);
    const jup = makePlanet('jupiter', 2.6, 96); jup.position.set(4.2, -2.4, -3); jup.rotation.z = 0.05; scene.add(jup);
    const sat = makePlanet('saturno', 0.9, 64); sat.position.set(-5.2, 2.4, -6); sat.rotation.set(0.5, 0, 0.3); scene.add(sat);
    const s1 = satellite(0.35); scene.add(s1);
    camera.position.set(0, 0, 8);
    V.onFrame((dt, t) => { jup.rotation.y += dt * 0.08; sat.rotation.y += dt * 0.05; s1.position.set(Math.cos(t * 0.25) * 5, Math.sin(t * 0.18) * 1.2 + 1.2, Math.sin(t * 0.25) * 2 - 1); s1.rotation.y = t * 0.3; scene.children.forEach((o) => o.userData.tick?.(dt, t)); });
  }
  return () => V?.dispose();
}
