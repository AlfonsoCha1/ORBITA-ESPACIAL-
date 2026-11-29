// Genera data/content.json a partir de los módulos de scripts/seed/.
// Uso: node scripts/build-content.mjs --force   (sobrescribe data/content.json: úsalo solo para reiniciar el contenido inicial)
import fs from 'node:fs';
import * as cosmos from './seed/cosmos.mjs';
import * as mis from './seed/misiones.mjs';
import * as aca from './seed/academia.mjs';
import * as pro from './seed/proyectos.mjs';
import { fuentes } from './seed/fuentes.mjs';
import * as jue from './seed/juegos.mjs';

const content = {
  meta: { nombre: 'ÓRBITA — Laboratorio espacial', version: 1, actualizado: new Date().toISOString(), verificado: '2026-11-29' },
  sitio: pro.sitio,
  novedades: mis.novedades,
  planetas: cosmos.planetas,
  lunas: cosmos.lunas,
  exoplanetas: cosmos.exoplanetas,
  agencias: mis.agencias,
  misiones: mis.misiones,
  hitos: mis.hitos,
  modulos: aca.modulos,
  lecciones: aca.lecciones,
  relampago: aca.relampago,
  glosario: aca.glosario,
  examenes: jue.examenes,
  juegos: jue.juegos,
  proyectos: pro.proyectos,
  roles: pro.roles,
  temas: pro.temas,
  trayectoria: pro.trayectoria,
  ecosistema: pro.ecosistema,
  oportunidades: pro.oportunidades,
  casosTierra: pro.casosTierra,
  fuentes,
};
// Validación mínima de referencias
const ag = new Set(content.agencias.map(a => a.id));
const ms = new Set(content.misiones.map(m => m.id));
for (const m of content.misiones) for (const a of m.agencias) if (!ag.has(a)) throw new Error(`Misión ${m.id}: agencia desconocida ${a}`);
for (const p of [...content.planetas, ...content.lunas]) for (const id of p.misiones || []) if (!ms.has(id)) throw new Error(`${p.id}: misión desconocida ${id}`);
for (const [k, v] of Object.entries(content)) if (Array.isArray(v)) { const ids = v.map(x => x.id); if (new Set(ids).size !== ids.length) throw new Error(`IDs duplicados en ${k}`); }
fs.mkdirSync('data', { recursive: true });
if (fs.existsSync('data/content.json') && !process.argv.includes('--force')) {
  console.error('data/content.json ya existe y podría tener cambios hechos desde el panel.\nPara reiniciarlo con el contenido inicial usa: node scripts/build-content.mjs --force');
  process.exit(1);
}
fs.writeFileSync('data/content.json', JSON.stringify(content, null, 1));
console.log('content.json', (fs.statSync('data/content.json').size / 1024).toFixed(0), 'KB', Object.fromEntries(Object.entries(content).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.length])));
