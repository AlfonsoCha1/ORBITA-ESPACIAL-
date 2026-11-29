// Revisión rápida: valida data/content.json contra el esquema del panel y busca referencias rotas.
// Uso: npm run check
import fs from 'node:fs';
import { SCHEMA, validateItem } from '../server/schema.mjs';

const data = JSON.parse(fs.readFileSync('data/content.json', 'utf8'));
let errores = 0;
for (const [col, def] of Object.entries(SCHEMA)) {
  const list = data[col];
  if (!Array.isArray(list)) { console.log(`✗ falta la colección ${col}`); errores++; continue; }
  const ids = new Set();
  for (const it of list) {
    if (ids.has(it.id)) { console.log(`✗ ${col}: id duplicado ${it.id}`); errores++; }
    const { errs } = validateItem(col, it, it, ids); ids.add(it.id);
    errs.forEach((e) => { console.log(`✗ ${col}/${it.id}: ${e}`); errores++; });
    for (const f of def.fields) {
      if (f.t === 'ref' && it[f.k] && !(data[f.ref] || []).some((x) => x.id === it[f.k])) { console.log(`✗ ${col}/${it.id}.${f.k} → ${f.ref}/${it[f.k]} no existe`); errores++; }
      if (f.t === 'refs') for (const r of it[f.k] || []) if (!(data[f.ref] || []).some((x) => x.id === r)) { console.log(`✗ ${col}/${it.id}.${f.k} → ${f.ref}/${r} no existe`); errores++; }
    }
  }
  console.log(`✓ ${col}: ${list.length}`);
}
console.log(errores ? `\n${errores} problema(s)` : '\nTodo en orden');
process.exit(errores ? 1 : 0);
