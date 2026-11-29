// Esquema de colecciones: define los formularios del panel y la validación del servidor.
// Tipos: id, text, textarea, number, date, url, select, bool, tags, list, numlist, group, repeater, ref, refs, color, image
const T = (k, l, t = 'text', o = {}) => ({ k, l, t, ...o });
const CATS = ['planetas', 'historia', 'misiones', 'ingenieria', 'astronomia', 'tierra', 'mexico', 'mixto'];
const TIPOS_JUEGO = ['arcade', 'contrarreloj', 'verdadero-falso', 'ordenar', 'parejas', 'quien-soy'];
const REGIONES = ['mexico', 'estados-unidos', 'europa', 'asia-pacifico', 'canada', 'latinoamerica', 'medio-oriente', 'africa'];

export const SCHEMA = {
  sitio: { titulo: 'Ajustes del sitio', icono: '⚙', label: 'id', single: true, fields: [
    T('id', 'Identificador', 'id'), T('heroTitulo1', 'Título de portada (línea 1)'), T('heroTitulo2', 'Título de portada (línea 2, en verde)'), T('heroSubtitulo', 'Subtítulo de portada', 'textarea'),
    T('dedicatoriaPara', 'Dedicatoria: para'), T('dedicatoriaDe', 'Dedicatoria: de'), T('dedicatoriaTexto', 'Texto de la dedicatoria', 'textarea'), T('mostrarIntro', 'Mostrar la intro animada al entrar', 'bool'), T('aviso', 'Aviso del pie de página', 'textarea')] },
  novedades: { titulo: 'Novedades', icono: '📰', label: 'titulo', orden: 'fecha', fields: [T('id', 'ID', 'id'), T('fecha', 'Fecha', 'date', { req: 1 }), T('titulo', 'Título', 'text', { req: 1 }), T('resumen', 'Resumen', 'textarea'), T('fuente', 'Fuente oficial', 'url')] },
  misiones: { titulo: 'Misiones', icono: '🚀', label: 'nombre', fields: [
    T('id', 'ID', 'id'), T('nombre', 'Nombre', 'text', { req: 1 }), T('agencias', 'Agencias y organizaciones', 'refs', { ref: 'agencias' }), T('region', 'Región principal', 'select', { opts: REGIONES }),
    T('destino', 'Destino', 'select', { opts: ['tierra', 'luna', 'marte', 'jupiter', 'mercurio', 'sol', 'asteroides', 'universo', 'espacio-interestelar', 'orbita-baja'] }),
    T('tipo', 'Tipo', 'select', { opts: ['tripulada', 'rover', 'orbitador', 'aterrizador', 'retorno-muestras', 'robots', 'telescopio', 'observatorio', 'observacion-tierra', 'meteorologico', 'navegacion', 'comunicaciones', 'cubesat', 'estacion', 'sobrevuelo', 'defensa-planetaria'] }),
    T('anio', 'Año de lanzamiento', 'number'), T('estado', 'Estado', 'select', { opts: ['activa', 'completada', 'en-ruta', 'planeada', 'cancelada', 'parcial'] }),
    T('objetivo', 'Objetivo', 'textarea', { req: 1 }), T('problema', 'Problema que aborda', 'textarea'), T('instrumentos', 'Instrumentos', 'textarea'), T('socios', 'Socios', 'textarea'), T('resultados', 'Resultados / estado actual', 'textarea'),
    T('como', '¿Cómo lo sabemos?', 'group', { fields: [T('instrumento', 'Instrumento'), T('dato', 'Dato producido'), T('limitacion', 'Limitación')] }),
    T('temas', 'Temas (etiquetas)', 'tags'), T('fuente', 'Fuente primaria', 'url'), T('verificado', 'Verificado el', 'date')] },
  agencias: { titulo: 'Agencias y organizaciones', icono: '🏛', label: 'siglas', fields: [
    T('id', 'ID', 'id'), T('siglas', 'Siglas', 'text', { req: 1 }), T('nombre', 'Nombre completo', 'text', { req: 1 }), T('pais', 'País o región'), T('region', 'Región', 'select', { opts: REGIONES }),
    T('tipo', 'Tipo', 'select', { opts: ['agencia-publica', 'empresa', 'universidad', 'org-internacional', 'centro-investigacion'] }), T('fundada', 'Año de fundación', 'number'),
    T('sede', 'Sede', 'group', { fields: [T('ciudad', 'Ciudad'), T('lat', 'Latitud', 'number'), T('lon', 'Longitud', 'number')] }),
    T('lanzamiento', 'Sitios de lanzamiento', 'repeater', { fields: [T('nombre', 'Nombre'), T('lat', 'Latitud', 'number'), T('lon', 'Longitud', 'number')] }),
    T('descripcion', 'Descripción', 'textarea'), T('nota', 'Nota de verificación', 'textarea'), T('web', 'Sitio oficial', 'url'), T('verificado', 'Verificado el', 'date')] },
  planetas: { titulo: 'Planetas y Sol', icono: '🪐', label: 'nombre', orden: 'orden', fields: [
    T('id', 'ID', 'id'), T('nombre', 'Nombre', 'text', { req: 1 }), T('tipo', 'Tipo'), T('orden', 'Orden', 'number'), T('radioKm', 'Radio (km)', 'number'), T('distanciaUA', 'Distancia media al Sol (UA)', 'number'),
    T('periodoOrbitalDias', 'Periodo orbital (días)', 'number'), T('rotacionHoras', 'Rotación (h, negativa = retrógrada)', 'number'), T('gravedad', 'Gravedad (m/s²)', 'number'), T('tempC', 'Temperatura'), T('atmosfera', 'Atmósfera', 'textarea'),
    T('composicion', 'Composición', 'textarea'), T('lunas', 'Lunas'), T('color', 'Color', 'color'), T('dato', 'Dato', 'textarea'), T('pregunta', 'Pregunta', 'textarea'), T('misiones', 'Misiones relacionadas', 'refs', { ref: 'misiones' }), T('fuente', 'Fuente', 'url'), T('verificado', 'Verificado el', 'date')] },
  lunas: { titulo: 'Lunas', icono: '🌙', label: 'nombre', fields: [T('id', 'ID', 'id'), T('nombre', 'Nombre', 'text', { req: 1 }), T('planeta', 'Planeta', 'ref', { ref: 'planetas' }), T('radioKm', 'Radio (km)', 'number'), T('dato', 'Dato', 'textarea'), T('importancia', 'Por qué importa', 'textarea'), T('pistas', 'Pistas para el juego (una por línea)', 'list'), T('misiones', 'Misiones', 'refs', { ref: 'misiones' })] },
  exoplanetas: { titulo: 'Exoplanetas', icono: '✨', label: 'nombre', fields: [T('id', 'ID', 'id'), T('nombre', 'Nombre', 'text', { req: 1 }), T('estrella', 'Estrella'), T('distanciaAL', 'Distancia (años luz)', 'number'), T('metodo', 'Método de descubrimiento'), T('anio', 'Año', 'number'), T('tipo', 'Tipo'), T('dato', 'Dato', 'textarea'), T('cautela', 'Cautela', 'textarea')] },
  hitos: { titulo: 'Hitos históricos', icono: '📅', label: 'titulo', orden: 'anio', fields: [T('id', 'ID', 'id'), T('anio', 'Año', 'number', { req: 1 }), T('titulo', 'Título', 'text', { req: 1 }), T('region', 'Región', 'select', { opts: REGIONES }), T('detalle', 'Detalle', 'textarea')] },
  lecciones: { titulo: 'Lecciones', icono: '🎓', label: 'titulo', fields: [
    T('id', 'ID', 'id'), T('titulo', 'Título', 'text', { req: 1 }), T('modulo', 'Módulo', 'ref', { ref: 'modulos' }), T('nivel', 'Nivel', 'select', { opts: ['basico', 'intermedio', 'avanzado'] }), T('minutos', 'Minutos', 'number'),
    T('resumen', 'Resumen', 'textarea'), T('secciones', 'Secciones', 'repeater', { fields: [T('titulo', 'Título'), T('texto', 'Texto (admite **negritas**)', 'textarea')] }),
    T('tecnico', 'Capa técnica (fórmulas)', 'textarea'), T('quiz', 'Preguntas del quiz', 'repeater', { fields: [T('p', 'Pregunta'), T('o', 'Opciones (una por línea)', 'list'), T('c', 'Índice de la correcta (0 = primera)', 'number'), T('e', 'Explicación', 'textarea')] }),
    T('actividad', 'Actividad', 'textarea'), T('laboratorio', 'Enlace a laboratorio (ej. #/ingenieria?lab=rueda)'), T('recursos', 'Recursos', 'repeater', { fields: [T('t', 'Título'), T('u', 'URL', 'url')] })] },
  modulos: { titulo: 'Módulos de la academia', icono: '🧩', label: 'nombre', fields: [T('id', 'ID', 'id'), T('nombre', 'Nombre', 'text', { req: 1 }), T('color', 'Color', 'color')] },
  relampago: { titulo: 'Misiones relámpago', icono: '⚡', label: 'titulo', fields: [T('id', 'ID', 'id'), T('titulo', 'Título', 'text', { req: 1 }), T('pregunta', 'Pregunta'), T('minutos', 'Minutos', 'number'), T('widget', 'Visualización', 'select', { opts: ['espectro', 'retardo', 'orientacion', 'lanzamiento', 'clasificador', 'solar', 'basura', 'autonomia', 'oportunidades', 'transito', 'peso', 'agujero'] }), T('texto', 'Texto', 'textarea'), T('actividad', 'Actividad', 'textarea'), T('siguiente', 'Lección siguiente (ID)')] },
  glosario: { titulo: 'Glosario', icono: '📖', label: 'termino', fields: [T('id', 'ID', 'id'), T('termino', 'Término', 'text', { req: 1 }), T('definicion', 'Definición', 'textarea', { req: 1 })] },
  examenes: { titulo: 'Exámenes', icono: '📝', label: 'titulo', fields: [T('id', 'ID', 'id'), T('titulo', 'Título', 'text', { req: 1 }), T('descripcion', 'Descripción corta', 'textarea'),
    T('categoria', 'Categoría', 'select', { opts: CATS }), T('nivel', 'Nivel', 'select', { opts: ['basico', 'intermedio', 'avanzado'] }), T('minutos', 'Tiempo límite en minutos (0 = sin límite)', 'number'),
    T('aprobar', 'Porcentaje para aprobar (ej. 70)', 'number'), T('mezclar', 'Mezclar el orden de preguntas y opciones', 'bool'), T('color', 'Color de la tarjeta', 'color'),
    T('preguntas', 'Preguntas', 'repeater', { h: 'Escribe cada opción en una línea. En "Respuesta correcta" pon el número de la opción buena: 1 = la primera.', fields: [T('p', 'Pregunta'), T('o', 'Opciones (una por línea)', 'list'), T('c', 'Respuesta correcta (1 = primera opción)', 'number'), T('e', 'Explicación que se muestra al responder', 'textarea')] }),
    T('oculto', 'Ocultar en el sitio (borrador)', 'bool')] },
  juegos: { titulo: 'Juegos', icono: '🎮', label: 'titulo', fields: [T('id', 'ID', 'id'), T('titulo', 'Título', 'text', { req: 1 }), T('descripcion', 'Descripción corta', 'textarea'),
    T('tipo', 'Tipo de juego', 'select', { req: 1, opts: TIPOS_JUEGO, h: 'arcade y contrarreloj usan las preguntas de los exámenes elegidos (o las de "Elementos" con Texto = pregunta, Opciones y Respuesta). verdadero-falso: Texto + Verdadero + Explicación. ordenar: Texto + Valor. parejas: Texto + Respuesta. quien-soy: Respuesta + Pistas (una por línea).' }),
    T('categoria', 'Categoría', 'select', { opts: CATS }), T('nivel', 'Nivel', 'select', { opts: ['basico', 'intermedio', 'avanzado'] }), T('color', 'Color de la tarjeta', 'color'),
    T('duracion', 'Duración en segundos (contrarreloj; 0 = la predeterminada)', 'number'), T('examenes', 'Preguntas de estos exámenes (arcade y contrarreloj)', 'refs', { ref: 'examenes' }),
    T('orden', 'Orden correcto (solo "ordenar")', 'select', { opts: ['ascendente', 'descendente'] }), T('unidad', 'Unidad del valor (solo "ordenar", ej. km)'),
    T('items', 'Elementos del juego', 'repeater', { fields: [T('texto', 'Texto / afirmación / pregunta'), T('respuesta', 'Respuesta / pareja'), T('opciones', 'Opciones incorrectas (una por línea; arcade/contrarreloj)', 'list'), T('valor', 'Valor numérico (ordenar)', 'number'), T('verdadero', 'Es verdadero (verdadero-falso)', 'bool'), T('pistas', 'Pistas (una por línea, de la más difícil a la más fácil)', 'list'), T('explicacion', 'Explicación', 'textarea')] }),
    T('oculto', 'Ocultar en el sitio (borrador)', 'bool')] },
  proyectos: { titulo: 'Proyectos guiados', icono: '🛠', label: 'titulo', fields: [
    T('id', 'ID', 'id'), T('titulo', 'Título', 'text', { req: 1 }), T('nivel', 'Nivel', 'select', { opts: ['inicial', 'intermedio', 'avanzado'] }), T('objetivo', 'Objetivo', 'textarea'), T('conceptos', 'Conceptos', 'textarea'), T('herramientas', 'Herramientas gratuitas', 'textarea'),
    T('pasos', 'Pasos (uno por línea)', 'list'), T('resultado', 'Resultado esperado', 'textarea'), T('criterios', 'Criterios de autoevaluación (uno por línea)', 'list'), T('dificultades', 'Dificultades comunes', 'textarea'), T('extension', 'Extensión opcional', 'textarea'),
    T('fuentes', 'Fuentes', 'repeater', { fields: [T('t', 'Título'), T('u', 'URL', 'url')] })] },
  temas: { titulo: 'Mapa de conocimientos', icono: '🗺', label: 'titulo', fields: [
    T('id', 'ID', 'id'), T('titulo', 'Título', 'text', { req: 1 }), T('categoria', 'Categoría', 'select', { opts: ['practica', 'explorado', 'por-investigar'] }), T('estado', 'Estado', 'select', { opts: ['experiencia práctica', 'explorado', 'en aprendizaje', 'por investigar'] }),
    T('que', 'Qué es', 'textarea'), T('importa', 'Por qué importa', 'textarea'), T('ya', 'Qué ya entiendo', 'textarea'), T('falta', 'Qué me falta', 'textarea'), T('prereq', 'Prerrequisitos', 'textarea'), T('actividad', 'Actividad inicial', 'textarea'), T('proyecto', 'Proyecto práctico', 'textarea'),
    T('recursos', 'Recursos', 'repeater', { fields: [T('t', 'Título'), T('u', 'URL', 'url')] }), T('indicador', 'Indicador de avance', 'textarea'), T('avanzado', 'Requiere matemáticas/programación avanzada', 'bool')] },
  trayectoria: { titulo: 'Un camino posible (trayectoria)', icono: '🧭', label: 'titulo', orden: 'orden', fields: [T('id', 'ID', 'id'), T('orden', 'Orden', 'number'), T('periodo', 'Periodo'), T('titulo', 'Título', 'text', { req: 1 }), T('lugar', 'Lugar'), T('rol', 'Rol'), T('descripcion', 'Descripción', 'textarea')] },
  roles: { titulo: 'Roles profesionales', icono: '👩‍🚀', label: 'nombre', fields: [T('id', 'ID', 'id'), T('nombre', 'Nombre', 'text', { req: 1 }), T('que', 'Qué hace', 'textarea'), T('estudiar', 'Qué estudiar', 'textarea'), T('mision', 'Misión de 2 minutos', 'textarea')] },
  ecosistema: { titulo: 'Ecosistema en México', icono: '🇲🇽', label: 'nombre', fields: [T('id', 'ID', 'id'), T('nombre', 'Nombre', 'text', { req: 1 }), T('tipo', 'Tipo', 'select', { opts: ['gobierno', 'universidad', 'centro', 'organizacion', 'empresa'] }), T('ciudad', 'Ciudad'), T('que', 'Qué hace', 'textarea'), T('web', 'Sitio', 'url'), T('estado', 'Verificación', 'select', { opts: ['verificado', 'por-documentar'] }), T('nota', 'Nota', 'textarea')] },
  oportunidades: { titulo: 'Oportunidades', icono: '🎯', label: 'nombre', fields: [T('id', 'ID', 'id'), T('nombre', 'Nombre', 'text', { req: 1 }), T('tipo', 'Tipo'), T('que', 'Descripción', 'textarea'), T('web', 'Sitio', 'url'), T('estado', 'Verificación', 'select', { opts: ['verificado', 'por-documentar'] }), T('nota', 'Nota', 'textarea')] },
  casosTierra: { titulo: 'Casos de la Tierra', icono: '🌎', label: 'titulo', fields: [
    T('id', 'ID', 'id'), T('titulo', 'Título', 'text', { req: 1 }), T('tipo', 'Tipo', 'select', { opts: ['huracan', 'inundacion', 'agua', 'incendio', 'volcan', 'urbano', 'bosque', 'sargazo'] }), T('lugar', 'Lugar'),
    T('bbox', 'Área [oeste, sur, este, norte] en grados', 'numlist'), T('antes', 'Fecha antes', 'date'), T('despues', 'Fecha después', 'date'), T('capa', 'Capa GIBS', 'text'), T('overlay', 'Capa superpuesta (opcional)', 'text'),
    T('contexto', 'Contexto', 'textarea'), T('preguntas', 'Preguntas guía (una por línea)', 'list'), T('limitaciones', 'Limitaciones', 'textarea')] },
  fuentes: { titulo: 'Fuentes y referencias', icono: '🔗', label: 'titulo', fields: [T('id', 'ID', 'id'), T('categoria', 'Categoría', 'text', { req: 1 }), T('titulo', 'Título', 'text', { req: 1 }), T('url', 'URL', 'url', { req: 1 }), T('nota', 'Nota', 'textarea'), T('verificado', 'Verificado el', 'date')] },
};

const MAXS = 20000;
const slug = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 80);
const isUrl = (u) => u === '' || /^https?:\/\/[^\s<>"']+$/i.test(u) || /^(assets|api)\/[\w./-]+$/.test(u);

function coerce(f, v, errs, path) {
  const p = path + f.k;
  if (v === undefined || v === null) v = '';
  switch (f.t) {
    case 'number': { if (v === '') return null; const n = Number(v); if (!Number.isFinite(n)) errs.push(`${p}: no es un número`); return n; }
    case 'bool': return v === true || v === 'true' || v === 'on' || v === 1;
    case 'date': { const s = String(v).slice(0, 10); if (s && !/^\d{4}-\d{2}-\d{2}$/.test(s)) errs.push(`${p}: fecha inválida (AAAA-MM-DD)`); return s; }
    case 'url': case 'image': { const s = String(v).trim().slice(0, 2000); if (!isUrl(s)) errs.push(`${p}: URL no válida (usa https://…)`); return s; }
    case 'color': { const s = String(v).trim(); if (s && !/^#[0-9a-f]{3,8}$/i.test(s)) errs.push(`${p}: color inválido (#RRGGBB)`); return s; }
    case 'select': { const s = String(v); if (s && f.opts && !f.opts.includes(s)) errs.push(`${p}: opción no permitida`); return s; }
    case 'tags': case 'refs': return (Array.isArray(v) ? v : String(v).split(',')).map((x) => String(x).trim().slice(0, 200)).filter(Boolean).slice(0, 100);
    case 'list': return (Array.isArray(v) ? v : String(v).split('\n')).map((x) => String(x).trim().slice(0, 2000)).filter(Boolean).slice(0, 200);
    case 'numlist': { const a = (Array.isArray(v) ? v : String(v).split(',')).map((x) => Number(String(x).trim())).filter((x) => Number.isFinite(x)); return a.slice(0, 20); }
    case 'group': { const o = {}; for (const sf of f.fields) o[sf.k] = coerce(sf, v?.[sf.k], errs, p + '.'); return o; }
    case 'repeater': return (Array.isArray(v) ? v : []).filter((it) => it && Object.values(it).some((x) => (Array.isArray(x) ? x.length : x !== '' && x !== null && x !== undefined && x !== false))).slice(0, 200).map((it, i) => { const o = {}; for (const sf of f.fields) o[sf.k] = coerce(sf, it?.[sf.k], errs, `${p}[${i}].`); return o; });
    default: { const s = String(v); if (s.length > MAXS) errs.push(`${p}: demasiado largo`); return s.slice(0, MAXS); }
  }
}

/** Valida y normaliza un elemento. Conserva campos desconocidos del elemento previo. */
export function validateItem(col, input, prev, existingIds) {
  const S = SCHEMA[col]; if (!S) return { errs: ['Colección desconocida'] };
  const errs = []; const out = prev ? { ...prev } : {};
  for (const f of S.fields) {
    if (f.t === 'id') continue;
    if (input[f.k] === undefined && prev) continue;
    out[f.k] = coerce(f, input[f.k], errs, '');
    if (f.req && (out[f.k] === '' || out[f.k] == null || (Array.isArray(out[f.k]) && !out[f.k].length))) errs.push(`${f.l}: es obligatorio`);
  }
  if (!prev) {
    let id = slug(input.id || out[S.label] || out.nombre || out.titulo || 'elemento');
    if (!id) id = 'elemento'; let base = id, n = 2; while (existingIds.has(id)) id = `${base}-${n++}`;
    out.id = id;
  } else out.id = prev.id;
  return { item: out, errs };
}

export function publicSchema() { return SCHEMA; }
