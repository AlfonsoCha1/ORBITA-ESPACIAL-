// Carga el contenido: primero desde el backend (api/content), si no existe, desde data/content.json.
// En el frontend estático (Render Static Site) la API vive en otro dominio: <meta name="orbita-api" content="https://…/">.
let DATA = null;
const META_API = (typeof document !== 'undefined' && document.querySelector('meta[name="orbita-api"]')?.content) || '';
export const API_BASE = META_API ? META_API.replace(/\/?$/, '/') : '';
export const remoteApi = !!API_BASE;
export const apiUrl = (p) => API_BASE + 'api/' + p;
let SOURCE = 'estático';

async function tryFetch(url, ms) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, { signal: ctl.signal, cache: 'no-store' }); if (!r.ok) throw new Error(r.status); const j = await r.json(); if (!j || !j.misiones) throw new Error('formato'); return j; }
  finally { clearTimeout(t); }
}

export async function loadContent() {
  if (DATA) return DATA;
  if (remoteApi) {
    // Frontend siempre encendido: contenido publicado (se actualiza con cada guardado del panel vía GitHub)
    // y, en segundo plano, se "despierta" el backend para que ISS en vivo y Planet respondan rápido.
    fetch(apiUrl('health'), { cache: 'no-store', mode: 'cors' }).catch(() => {});
    DATA = await tryFetch('data/content.json', 15000); SOURCE = 'publicado';
    return DATA;
  }
  try { DATA = await tryFetch('api/content', 2500); SOURCE = 'servidor'; }
  catch { DATA = await tryFetch('data/content.json', 15000); SOURCE = 'estático'; }
  return DATA;
}

export const content = () => DATA;
export const contentSource = () => SOURCE;
export const sitio = () => (DATA?.sitio?.[0]) || {};
export const byId = (col, id) => (DATA?.[col] || []).find((x) => x.id === id);
export const agencyName = (id) => byId('agencias', id)?.siglas || id;

export const REGIONES = {
  mexico: 'México', 'estados-unidos': 'Estados Unidos', europa: 'Europa', 'asia-pacifico': 'Asia-Pacífico', canada: 'Canadá',
  latinoamerica: 'América Latina', 'medio-oriente': 'Medio Oriente', africa: 'África',
};
export const TIPOS_AGENCIA = { 'agencia-publica': 'Agencia pública', empresa: 'Empresa', universidad: 'Universidad', 'org-internacional': 'Organización internacional', 'centro-investigacion': 'Centro de investigación' };
export const ESTADOS = { activa: 'Activa', completada: 'Completada', 'en-ruta': 'En ruta', planeada: 'Planeada', cancelada: 'Cancelada', parcial: 'Parcialmente lograda' };
export const DESTINOS = { tierra: 'Tierra', luna: 'Luna', marte: 'Marte', jupiter: 'Júpiter', mercurio: 'Mercurio', sol: 'Sol', asteroides: 'Asteroides', universo: 'Universo', 'espacio-interestelar': 'Espacio interestelar', 'orbita-baja': 'Órbita baja' };
export const TIPOS_MISION = { tripulada: 'Tripulada', rover: 'Rover', orbitador: 'Orbitador', aterrizador: 'Aterrizador', 'retorno-muestras': 'Retorno de muestras', robots: 'Microrrobots', telescopio: 'Telescopio', observatorio: 'Observatorio solar', 'observacion-tierra': 'Observación de la Tierra', meteorologico: 'Meteorológico', navegacion: 'Navegación', comunicaciones: 'Comunicaciones', cubesat: 'CubeSat', estacion: 'Estación espacial', sobrevuelo: 'Sobrevuelo', 'defensa-planetaria': 'Defensa planetaria' };
