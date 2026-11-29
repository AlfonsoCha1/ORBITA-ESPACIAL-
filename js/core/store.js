// Estado del estudiante guardado SOLO en este navegador (localStorage). Nada se envía a ningún servidor.
import { storage, toast } from './util.js';

const KEY = 'v1:estado';
const base = () => ({
  perfil: { alias: '', etapa: 'profesional', nivel: 'avanzado', intereses: [], tiempo: '30', dispositivo: 'computadora', tecnico: true, configurado: false },
  completado: {},   // id -> { tipo, fecha, xp }
  quiz: {},         // leccionId -> { aciertos, total, fecha }
  portafolio: [],   // { id, tipo, titulo, fecha, datos }
  bitacora: [],     // { id, fecha, intento, fallo, aprendi, siguiente, tags }
  proyectos: {},    // id -> { estado, notas, criterios:{} }
  temas: {},        // id -> { ya, falta, estado }
  habilidades: {},  // id -> 1..5
  favoritos: [],
});

let S = { ...base(), ...(storage.get(KEY) || {}) };
S.perfil = { ...base().perfil, ...(S.perfil || {}) };
const subs = new Set();
const save = () => { storage.set(KEY, S); subs.forEach((f) => f(S)); };

export const state = () => S;
export const subscribe = (fn) => { subs.add(fn); return () => subs.delete(fn); };
export function setPerfil(p) { S.perfil = { ...S.perfil, ...p }; save(); document.documentElement.classList.toggle('tecnico', !!S.perfil.tecnico); }

export function complete(id, tipo, xp = 50, titulo = '') {
  if (S.completado[id]) return false;
  S.completado[id] = { tipo, fecha: new Date().toISOString(), xp, titulo }; save();
  toast(`+${xp} XP · ${titulo || 'Actividad completada'}`);
  return true;
}
export const isDone = (id) => !!S.completado[id];

export function saveQuiz(id, aciertos, total) {
  const prev = S.quiz[id];
  if (!prev || aciertos > prev.aciertos) S.quiz[id] = { aciertos, total, fecha: new Date().toISOString() };
  save();
}

export function addPortfolio(tipo, titulo, datos) {
  const item = { id: tipo + '-' + Date.now().toString(36), tipo, titulo, fecha: new Date().toISOString(), datos };
  S.portafolio.unshift(item); save(); toast('Guardado en tu portafolio');
  return item;
}
export function removePortfolio(id) { S.portafolio = S.portafolio.filter((p) => p.id !== id); save(); }

export function addBitacora(e) { S.bitacora.unshift({ id: 'b' + Date.now().toString(36), fecha: new Date().toISOString(), ...e }); save(); }
export function removeBitacora(id) { S.bitacora = S.bitacora.filter((b) => b.id !== id); save(); }
export function setProyecto(id, patch) { S.proyectos[id] = { estado: 'no-iniciado', notas: '', criterios: {}, ...(S.proyectos[id] || {}), ...patch }; save(); }
export function setTema(id, patch) { S.temas[id] = { ...(S.temas[id] || {}), ...patch }; save(); }
export function setHabilidad(id, v) { S.habilidades[id] = v; save(); }

export const xp = () => Object.values(S.completado).reduce((a, c) => a + (c.xp || 0), 0);
const RANGOS = [[0, 'Cadete'], [250, 'Especialista de misión'], [700, 'Ingeniero de vuelo'], [1500, 'Director de vuelo'], [3000, 'Comandante de misión']];
export function rango() {
  const x = xp(); let i = 0; while (i + 1 < RANGOS.length && x >= RANGOS[i + 1][0]) i++;
  const next = RANGOS[i + 1]; return { nombre: RANGOS[i][1], xp: x, siguiente: next?.[1], falta: next ? next[0] - x : 0, pct: next ? (x - RANGOS[i][0]) / (next[0] - RANGOS[i][0]) : 1 };
}

export function exportAll() { return JSON.stringify({ app: 'ORBITA', version: 1, exportado: new Date().toISOString(), estado: S }, null, 2); }
export function importAll(text) {
  const j = JSON.parse(text); if (j.app !== 'ORBITA' || !j.estado) throw new Error('Archivo no reconocido');
  S = { ...base(), ...j.estado }; save(); return true;
}
export function resetAll() { S = base(); save(); }

document.documentElement.classList.toggle('tecnico', !!S.perfil.tecnico);
