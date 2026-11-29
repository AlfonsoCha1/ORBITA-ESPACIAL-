# ÓRBITA — Laboratorio espacial

> **Un regalo para mi hermano Jorge Antonio Chavarín Montoya — de Alfonso Chavarín.**

**🌐 Sitio:** https://orbita-laboratorio-espacial.vercel.app · **🛠 Panel:** https://orbita-laboratorio-espacial.onrender.com/admin.html

ÓRBITA es una plataforma web educativa **3D y 2D** para explorar el universo, entender la Tierra desde el espacio y diseñar misiones: satélites, CubeSats, rovers, órbitas, control de actitud, telescopios y agujeros negros. Todo en español, con datos verificados en fuentes oficiales (con fecha de verificación) y un **panel de administración** para agregar, editar y eliminar contenido **sin tocar el código**.

No es una demo: los laboratorios calculan física real (órbitas, Kepler, Hohmann, Tsiolkovsky, presupuestos de enlace, PID, filtro de Kalman, geodésicas de luz alrededor de un agujero negro), la Tierra 3D muestra el día y la noche **en tiempo real**, y la ISS se calcula con elementos orbitales (TLE) reales de CelesTrak.

---

## Índice

1. [Qué incluye](#qué-incluye)
2. [Secciones del sitio](#secciones-del-sitio)
3. [Panel de administración](#panel-de-administración)
4. [Cómo ejecutarlo en tu computadora](#cómo-ejecutarlo-en-tu-computadora)
5. [Publicarlo en internet (Render, Vercel o GitHub Pages)](#publicarlo-en-internet)
6. [Llaves y seguridad](#llaves-y-seguridad)
7. [Planet (docs.planet.com)](#planet-docsplanetcom)
8. [Estructura del proyecto](#estructura-del-proyecto)
9. [Datos, fuentes y licencias](#datos-fuentes-y-licencias)
10. [Privacidad](#privacidad)
11. [Créditos](#créditos)

---

## Qué incluye

- **Intro cinematográfica** al entrar: salto al hiperespacio, Júpiter con su Gran Mancha Roja y sus lunas, nave cruzando, satélite en órbita, estrellas fugaces y la dedicatoria *"UN REGALO PARA MI HERMANO JORGE ANTONIO CHAVARÍN MONTOYA — DE ALFONSO CHAVARÍN"*. Se puede saltar, volver a ver o desactivar desde el panel.
- **Tierra 3D en tiempo real**: línea día/noche calculada con la posición real del Sol, luces de ciudades, nubes procedurales, atmósfera y costas reales (Natural Earth).
- **Sistema Solar 3D** con posiciones aproximadas del día de hoy, órbitas excéntricas, escalas comprimidas o reales (y avisos honestos sobre qué está a escala).
- **Agujero negro** simulado en la GPU trazando geodésicas de luz de Schwarzschild: lente gravitacional, disco de acreción con efecto Doppler y anillo de fotones.
- **23 lecciones** en 5 módulos con capa técnica (ecuaciones), quiz con explicación, actividad y enlace a laboratorio.
- **12 misiones relámpago** de 5–15 minutos con visualizaciones interactivas.
- **Glosario** de 45 términos, **44 misiones**, **28 agencias y organizaciones**, **16 hitos históricos**, **47 fuentes** ordenadas.
- **Progreso, XP y rangos** (Cadete → Comandante de misión), portafolio y bitácora de ingeniería guardados en el navegador, con exportación/importación en JSON.
- **Búsqueda global** (Ctrl + K) en planetas, lunas, misiones, agencias, lecciones, glosario, proyectos y fuentes.
- **Efectos visuales**: cosmos animado con paralaje, estrellas fugaces, salto warp entre secciones, estela de polvo estelar con el cursor, tarjetas con inclinación 3D, apariciones al hacer scroll, cohete que despega, astronauta flotante, cinta de datos en vivo y contadores animados (se pueden apagar desde el perfil y respetan *reducir movimiento*).
- **Diseño responsivo** (computadora, tableta y celular), modo de movimiento reducido y navegación con teclado.

## Secciones del sitio

| Ruta | Qué hay |
|---|---|
| **Inicio** | Portada "Del aula al espacio" con Tierra 3D en tiempo real, Saturno, satélites en órbita, progreso, novedades y contador de Voyager 1. |
| **Explorar** | Sistema Solar 3D, ficha de cada mundo (radio, gravedad, atmósfera, distancia a la Tierra hoy y tiempo luz), lunas destacadas, misiones relacionadas, exoplanetas con simulador de tránsito, comparador de mundos y "¿cuánto pesarías?", minijuegos y "¿Cómo lo sabemos?". |
| **Atlas espacial** | Globo 3D con sedes de agencias y sitios de lanzamiento, filtros por región/agencia/destino/tipo/estado/año, ISS en vivo (TLE de CelesTrak) con predicción de pases sobre ciudades de México, basura espacial ilustrativa, línea del tiempo, comparador de misiones y "¿Quién hace qué?". |
| **Tierra desde el espacio** | Casos de México (Huracán Otis, Tabasco 2020, Valle de Bravo, Cuitzeo, incendios, Popocatépetl) con imágenes reales de NASA GIBS antes/después, comparador deslizable, capa de incendios, "Explora libre", espectro y sensores (Landsat OLI, Sentinel-2 MSI), las 4 resoluciones, NDVI y clasificación, búsqueda de escenas de **Planet** y misiones de observación. |
| **Laboratorio de ingeniería** | CubeSat 3D (1U/3U, vista explosionada, subsistemas, control de actitud de 3 ejes), rueda de reacción con PID y saturación, filtro de Kalman, diseñador de misión (presupuestos de masa, energía y datos con exportación a Markdown), mecánica orbital (cañón de Newton RK4, Hohmann), presupuesto de enlace (UHF/S/X) y cohetes multietapa (Δv). |
| **Rovers** | Diseñador de rover (ruedas, energía, sensores) y misión 2D con terreno, rocas, pendientes, batería, día/noche, telemetría y **retardo real de comunicación con Marte** (cola de comandos). |
| **Telescopio** | Agujero negro interactivo (arrastra, acércate, recorrido automático), viaje de escalas de la Tierra al universo observable y objetos de cielo profundo en luz visible, infrarroja, rayos X y radio. |
| **Academia** | Ruta de 6 etapas, lecciones, misiones relámpago, **Cielo de hoy** (fase lunar y planetas visibles calculados) y glosario. |
| **🎮 Juegos** | Zona de juegos: *Cazador de respuestas* (arcade de asteroides con nave), *Contrarreloj espacial*, *¿Mito o realidad?* (tarjetas deslizables), *Línea del tiempo* y *Planetas por tamaño* (ordenar), *Memorama de misiones* y *¿Quién soy?* (pistas). Exámenes de planetas, historia, satélites y órbitas, astronomía y México, más el *Gran examen ÓRBITA* (20 preguntas al azar), con retroalimentación, revisión y **certificado descargable**. Récords, XP y sonidos sintetizados. |
| **Proyectos** | 11 proyectos guiados con criterios de avance, notas, portafolio y exportación. |
| **Carrera** | Mapa honesto de conocimientos (practicado / explorado / por investigar), un camino posible con la trayectoria real de Jorge, radar de habilidades, roles profesionales, bitácora y ecosistema espacial en México con oportunidades. |
| **Regalo** | Página de dedicatoria con Júpiter y Saturno en 3D. |
| **Fuentes** | Lista ordenada y numerada de todas las fuentes consultadas, con título, enlace y nota, agrupadas por tema y con buscador. |

## Panel de administración

Abre **`/admin.html`** (o `/admin`) en el sitio desplegado.

- **Juegos y exámenes sin código**: en *Juegos* eliges el tipo (arcade, contrarreloj, verdadero-falso, ordenar, parejas o quién soy) y llenas sus elementos; en *Exámenes* agregas preguntas, opciones y la respuesta correcta. Aparecen al instante en la Zona de juegos (o se guardan como borrador).
- **Colecciones editables**: ajustes del sitio (títulos de portada, dedicatoria, intro on/off, aviso), novedades, misiones, agencias, planetas, lunas, exoplanetas, hitos, lecciones (con secciones, capa técnica, quiz y recursos), módulos, misiones relámpago, glosario, proyectos, mapa de conocimientos, trayectoria, roles, ecosistema, oportunidades, casos de la Tierra y fuentes.
- **Agregar, editar, duplicar, eliminar y reordenar** (arrastrando).
- Formularios automáticos con validación: textos, números, fechas, enlaces, listas, etiquetas, colores, referencias entre colecciones, grupos y bloques repetibles.
- **Historial**: cada guardado crea una versión que se puede restaurar.
- **Respaldo**: exporta todo a JSON e impórtalo (se valida antes de aplicar).
- **Subida de imágenes** (PNG, JPG, GIF, WebP; máx. 2.5 MB).
- Botón **"Ver en el sitio"** para revisar cada cambio.
- Los textos admiten `**negritas**` y enlaces `[texto](https://…)`.

**Dónde se guardan los cambios**

| Modo | Cuándo | Persistencia |
|---|---|---|
| Archivo local | Ejecutando en tu computadora | Permanente en `data/content.json` (+ historial en `data/history/`). |
| **GitHub** (recomendado en hosting gratuito) | Si defines `GITHUB_TOKEN` y `GITHUB_REPO` | Cada guardado es un **commit** en este repositorio; el historial es el de Git. |
| Archivo temporal | Render sin `GITHUB_TOKEN` | Funciona, pero se pierde al reiniciar el servicio. |
| Solo lectura | Vercel sin `GITHUB_TOKEN` | El panel muestra los datos pero no guarda. |

## Cómo ejecutarlo en tu computadora

Requisito: **Node.js 18 o superior**. No hay dependencias que instalar.

```bash
git clone https://github.com/AlfonsoCha1/ORBITA-ESPACIAL-.git
cd ORBITA-ESPACIAL-
npm start
```

- Sitio: <http://localhost:3000>
- Panel: <http://localhost:3000/admin.html> — la primera vez te pedirá **crear una contraseña** (se guarda cifrada con scrypt en `data/.admin.json`, que nunca se sube a GitHub).

Otros comandos:

```bash
npm run check          # valida data/content.json contra el esquema y busca referencias rotas
npm run reset:content  # regenera el contenido inicial desde scripts/seed (¡sobrescribe tus cambios!)
```

## Publicarlo en internet

### Arquitectura recomendada en Render (gratis y sin esperas)

| Parte | Tipo en Render | ¿Se duerme? | Para qué |
|---|---|---|---|
| **Frontend** | Vercel (o Render Static Site) | **Nunca** | El sitio que ven todos. Se construye con `node scripts/build-static.mjs` (salida `public/`, variable `ORBITA_API_URL`). |
| **Backend** | Web Service (Node) | Sí, tras 15 min sin uso (plan gratis) | Panel de administración y API (ISS en vivo, Planet). El frontend lo "despierta" en segundo plano al abrirse. |

Variables: el Static Site usa `ORBITA_API_URL` (URL del backend) y el backend usa `FRONTEND_ORIGIN` (URL del frontend, para permitir CORS solo en rutas públicas). Con `GITHUB_TOKEN` en el backend, cada guardado del panel es un commit y el frontend se vuelve a publicar solo en 1–2 minutos.

> ¿Por qué no mantener despierto el backend gratis con "pings"? Render da **750 horas gratis al mes por workspace, compartidas** entre todos tus servicios gratuitos; un servicio despierto 24/7 consume ~744 h y, al agotarse, Render suspende **todos** los servicios gratis hasta el mes siguiente. Si quieres el backend siempre encendido, cambia su instancia a *Starter* (de pago).

### Opción A — Render (sitio + panel)

1. En <https://render.com> elige **New → Blueprint** y conecta este repositorio (usa `render.yaml`).
2. Cuando te lo pida, define las variables de entorno:
   - `ADMIN_PASSWORD` — contraseña del panel (mínimo 10 caracteres).
   - `GITHUB_TOKEN` y `GITHUB_REPO` (`AlfonsoCha1/ORBITA-ESPACIAL-`) — para que los cambios del panel se guarden como commits (ver abajo).
   - `PLANET_API_KEY` — opcional.
   - `SESSION_SECRET` se genera solo.
3. Listo: el sitio queda en `https://<tu-servicio>.onrender.com` y el panel en `/admin.html`.

> En el plan gratuito, Render "duerme" el servicio tras 15 minutos sin visitas; la primera visita después tarda unos segundos en despertar.

### Opción B — Vercel

1. Importa el repositorio en <https://vercel.com/new> (sin comando de build).
2. En **Settings → Environment Variables** agrega `ADMIN_PASSWORD`, `SESSION_SECRET`, `GITHUB_TOKEN`, `GITHUB_REPO` y opcionalmente `PLANET_API_KEY`.
3. `vercel.json` ya enruta `/api/*` a la función `api/index.mjs` y agrega los encabezados de seguridad.

### Opción C — GitHub Pages (solo lectura)

**Settings → Pages → Deploy from branch → main / (root)**. El sitio funciona completo con `data/content.json`, pero sin panel, sin proxy de ISS en vivo (usa una órbita ilustrativa) y sin Planet.

### Token de GitHub para guardar desde el panel

1. GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. *Repository access*: **Only select repositories** → este repositorio.
3. *Permissions → Repository permissions → Contents*: **Read and write**. Nada más.
4. Copia el token y pégalo **solo** en la variable `GITHUB_TOKEN` de Render o Vercel.

## Llaves y seguridad

- **Ninguna llave vive en el código ni en el navegador.** Contraseña del panel, token de GitHub y llave de Planet se leen de variables de entorno del servidor. Usa `.env.example` como guía; el archivo `.env` está en `.gitignore`.
- Sesiones con cookie **HttpOnly + SameSite=Strict** firmada con HMAC (8 h).
- Contraseñas con **scrypt** y comparación en tiempo constante.
- **Límite de intentos**: 8 fallos → bloqueo de 15 minutos.
- Protección CSRF: encabezado obligatorio `X-Orbita-Admin` + verificación de `Origin`.
- Validación de esquema en el servidor para cada cambio y control de versiones optimista (evita sobrescribir cambios simultáneos).
- Subidas verificadas por "bytes mágicos" (solo imágenes reales).
- **Content-Security-Policy** estricta y encabezados `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`.
- El servidor bloquea el acceso a `/server`, `/scripts`, `/data/.*`, `/data/history`, `.env` y `.git`.
- Planet y CelesTrak se consultan **desde el servidor** (proxy con caché y límite de peticiones): la llave nunca llega al navegador.

## Planet (docs.planet.com)

[Planet](https://docs.planet.com/) opera constelaciones comerciales (PlanetScope, SkySat) con imágenes casi diarias de toda la Tierra. ÓRBITA lo integra así:

- **Lección** "APIs de imágenes y cómo proteger tus llaves" y fuentes en la sección *Planet*.
- **Laboratorio "Planet (API comercial)"** en *Tierra desde el espacio*: explica qué ofrece Planet frente a datos abiertos (Landsat, Sentinel), y con una llave configurada permite **buscar escenas reales** sobre un caso de México por fechas y nubosidad usando la *Data API* (`quick-search`) y ver sus miniaturas.
- Para activarlo: crea una cuenta en Planet, obtén tu API key y agrégala como `PLANET_API_KEY` en Render/Vercel. Sin llave, el laboratorio funciona en modo explicativo.

## Estructura del proyecto

```
index.html            Sitio (SPA con rutas #/…)
admin.html            Panel de administración
css/                  Estilos (sistema de diseño morado + verde neón)
js/main.js            Rutas, navegación, búsqueda, perfil, intro
js/core/              Utilidades, contenido, progreso (localStorage), intro animada
js/labs/              Astronomía (efemérides, órbitas, enlaces) y widgets
js/three/             Escenas 3D: Tierra, planetas, CubeSat, satélites
js/pages/             Una página por sección
js/admin.js           Interfaz del panel
server/               API sin dependencias: esquema, almacenamiento, sesiones
api/index.mjs         Entrada para Vercel
data/content.json     Todo el contenido editable
assets/               Texturas de la Tierra (generadas), geografía, favicon
vendor/               three.js y satellite.js empaquetados (MIT)
scripts/              Semillas de contenido, verificador y generador de texturas
```

## Datos, fuentes y licencias

- Datos dinámicos (estados de misiones, cifras) **verificados el 29 de noviembre de 2026** en fuentes oficiales (NASA, ESA, JAXA, ISRO, CNSA, AEM, USGS, NOAA, CelesTrak y otras). Cuando algo no se pudo confirmar, el sitio lo marca como "por documentar". La lista completa está en la sección **Fuentes** del sitio.
- Imágenes de la Tierra: **NASA GIBS / Worldview** (datos abiertos de NASA EOSDIS). Si no hay conexión, se muestra un ejemplo marcado como **"EJEMPLO SIMULADO"**.
- Órbita de la ISS: TLE de **CelesTrak**.
- Costas y fronteras: **Natural Earth** (dominio público) vía *world-atlas*.
- Luces de ciudades: **GeoNames** (CC BY 4.0) vía *cities.json*.
- **three.js** (MIT) y **satellite.js** (MIT).
- Texturas de planetas, Júpiter de la intro y objetos de cielo profundo: generadas por código (sin imágenes con derechos de terceros).

Código: licencia MIT (ver `LICENSE`).

## Privacidad

El progreso, el portafolio y la bitácora se guardan **solo en el navegador** (localStorage). No hay cuentas de usuario, rastreadores ni analíticas. Puedes exportar o borrar tus datos desde el menú de perfil.

## Créditos

Idea, dirección y regalo: **Alfonso Chavarín**, para su hermano **Jorge Antonio Chavarín Montoya** — Ingeniero en Mecatrónica (Tec de Monterrey) y Maestro en Ingeniería Espacial (University of Surrey).

*"Del aula al espacio. Explora el universo. Entiende la Tierra. Diseña el futuro."*
