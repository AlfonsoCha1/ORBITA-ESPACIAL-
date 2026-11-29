// Punto de entrada para Vercel: todas las rutas /api/* llegan aquí (ver vercel.json).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApi } from '../server/core.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const api = createApi(root);
export default function handler(req, res) { return api(req, res); }
