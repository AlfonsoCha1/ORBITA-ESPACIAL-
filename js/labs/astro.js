// Cálculos astronómicos aproximados (órbitas circulares coplanares + correcciones simples).
// Suficientes para fines educativos; se indica siempre que son aproximaciones.
export const AU_KM = 149597870.7;
export const C_KMS = 299792.458;
export const MU_EARTH = 398600.4418; // km^3/s^2
export const R_EARTH = 6378.137;
export const MU_SUN = 1.32712440018e11;
const D2R = Math.PI / 180;

export const julian = (d = new Date()) => d.getTime() / 86400000 + 2440587.5;
export const daysJ2000 = (d = new Date()) => julian(d) - 2451545.0;

// Elementos medios J2000 (a [UA], periodo [días], L0 [°], e, perihelio [°]) — aproximación educativa
export const ORBITAS = {
  mercurio: { a: 0.387, T: 87.969, L0: 252.25, e: 0.2056, w: 77.46 },
  venus: { a: 0.723, T: 224.701, L0: 181.98, e: 0.0068, w: 131.56 },
  tierra: { a: 1.0, T: 365.256, L0: 100.46, e: 0.0167, w: 102.94 },
  marte: { a: 1.524, T: 686.98, L0: 355.45, e: 0.0934, w: 336.04 },
  jupiter: { a: 5.203, T: 4332.59, L0: 34.4, e: 0.0484, w: 14.75 },
  saturno: { a: 9.537, T: 10759.22, L0: 49.94, e: 0.0539, w: 92.43 },
  urano: { a: 19.19, T: 30688.5, L0: 313.23, e: 0.0473, w: 170.96 },
  neptuno: { a: 30.07, T: 60182, L0: 304.88, e: 0.0086, w: 44.97 },
};

/** Posición heliocéntrica eclíptica aproximada [UA] con ecuación del centro de primer orden. */
export function helio(id, date = new Date()) {
  const o = ORBITAS[id]; if (!o) return { x: 0, y: 0, lon: 0, r: 0 };
  const d = daysJ2000(date);
  const L = (o.L0 + (360 / o.T) * d) % 360;
  const M = (L - o.w) * D2R;
  const v = M + 2 * o.e * Math.sin(M) + 1.25 * o.e * o.e * Math.sin(2 * M);
  const r = (o.a * (1 - o.e * o.e)) / (1 + o.e * Math.cos(v));
  const lon = v + o.w * D2R;
  return { x: r * Math.cos(lon), y: r * Math.sin(lon), lon: ((lon / D2R) % 360 + 360) % 360, r };
}

export function distanciaTierra(id, date = new Date()) {
  const p = helio(id, date), t = helio('tierra', date);
  return Math.hypot(p.x - t.x, p.y - t.y); // UA
}
export const tiempoLuzMin = (ua) => (ua * AU_KM) / C_KMS / 60;

/** Elongación (ángulo Sol-Tierra-planeta) y si es vespertino (este del Sol) o matutino. */
export function elongacion(id, date = new Date()) {
  const p = helio(id, date), t = helio('tierra', date);
  const sx = -t.x, sy = -t.y, px = p.x - t.x, py = p.y - t.y;
  const ang = Math.acos((sx * px + sy * py) / (Math.hypot(sx, sy) * Math.hypot(px, py))) / D2R;
  const cross = sx * py - sy * px; // >0: planeta al este del Sol
  return { grados: ang, vespertino: cross > 0 };
}

export function visibilidadPlanetas(date = new Date()) {
  return ['mercurio', 'venus', 'marte', 'jupiter', 'saturno'].map((id) => {
    const e = elongacion(id, date);
    const lim = id === 'mercurio' ? 18 : 15;
    let cuando = 'No visible (muy cerca del Sol)';
    if (e.grados > lim) {
      if (e.grados > 150) cuando = 'Toda la noche (cerca de oposición)';
      else cuando = e.vespertino ? 'Al anochecer, hacia el oeste' : 'Antes del amanecer, hacia el este';
    }
    return { id, elong: e.grados, cuando, visible: e.grados > lim };
  });
}

/** Fase lunar aproximada a partir de una luna nueva de referencia. */
export function faseLunar(date = new Date()) {
  const SYN = 29.530588853;
  const ref = Date.UTC(2000, 0, 6, 18, 14) / 86400000;
  const age = ((date.getTime() / 86400000 - ref) % SYN + SYN) % SYN;
  const frac = age / SYN;
  const ilum = (1 - Math.cos(2 * Math.PI * frac)) / 2;
  const nombres = ['Luna nueva', 'Creciente', 'Cuarto creciente', 'Gibosa creciente', 'Luna llena', 'Gibosa menguante', 'Cuarto menguante', 'Menguante'];
  const idx = Math.floor(((frac + 1 / 16) % 1) * 8);
  const diasLlena = ((0.5 - frac + 1) % 1) * SYN;
  const diasNueva = ((1 - frac) % 1) * SYN;
  return { edad: age, frac, ilum, nombre: nombres[idx], diasLlena, diasNueva };
}

/** Dirección aproximada del Sol en ECI (para iluminar el globo y estimar pases visibles). */
export function solECI(date = new Date()) {
  const n = daysJ2000(date);
  const L = (280.46 + 0.9856474 * n) * D2R, g = (357.528 + 0.9856003 * n) * D2R;
  const lam = L + (1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * D2R, eps = 23.439 * D2R;
  return { x: Math.cos(lam), y: Math.cos(eps) * Math.sin(lam), z: Math.sin(eps) * Math.sin(lam) };
}
/** Tiempo sidéreo de Greenwich en radianes. */
export function gmst(date = new Date()) {
  const d = daysJ2000(date); return ((280.46061837 + 360.98564736629 * d) % 360) * D2R;
}
/** Subpunto solar (lat, lon) en grados. */
export function subsolar(date = new Date()) {
  const s = solECI(date); const lat = Math.asin(s.z) / D2R;
  let lon = (Math.atan2(s.y, s.x) - gmst(date)) / D2R; lon = ((lon + 540) % 360) - 180;
  return { lat, lon };
}
/** Elevación del Sol (°) para un observador. */
export function elevSol(lat, lon, date = new Date()) {
  const s = subsolar(date); const p1 = lat * D2R, p2 = s.lat * D2R, dl = (lon - s.lon) * D2R;
  return Math.asin(Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(dl)) / D2R;
}

// --- Mecánica orbital ---
export const vCirc = (hKm, mu = MU_EARTH, R = R_EARTH) => Math.sqrt(mu / (R + hKm));
export const periodo = (aKm, mu = MU_EARTH) => 2 * Math.PI * Math.sqrt(aKm ** 3 / mu);
export function fraccionEclipse(hKm) { return Math.asin(R_EARTH / (R_EARTH + hKm)) / Math.PI; }
export function hohmann(r1, r2, mu = MU_EARTH) {
  const a = (r1 + r2) / 2;
  const dv1 = Math.sqrt(mu / r1) * (Math.sqrt((2 * r2) / (r1 + r2)) - 1);
  const dv2 = Math.sqrt(mu / r2) * (1 - Math.sqrt((2 * r1) / (r1 + r2)));
  return { dv1, dv2, total: Math.abs(dv1) + Math.abs(dv2), tof: Math.PI * Math.sqrt(a ** 3 / mu), a };
}
/** Inclinación heliosíncrona para órbita circular (J2). */
export function inclinacionSSO(hKm) {
  const J2 = 1.08263e-3, a = R_EARTH + hKm, n = Math.sqrt(MU_EARTH / a ** 3);
  const rate = (2 * Math.PI) / (365.2422 * 86400);
  const c = -(2 * rate * a ** 2) / (3 * J2 * R_EARTH ** 2 * n);
  return Math.abs(c) <= 1 ? Math.acos(c) / D2R : NaN;
}
/** Vida orbital indicativa (orden de magnitud) por altitud, actividad solar media. */
export function vidaOrbital(hKm) {
  if (hKm < 300) return 'días a semanas';
  if (hKm < 400) return 'meses';
  if (hKm < 500) return '1 a 5 años';
  if (hKm < 600) return '5 a 25 años';
  if (hKm < 700) return '25 a 100 años';
  return 'más de un siglo';
}
/** Pérdida en espacio libre (dB). */
export const fspl = (dKm, fMHz) => 20 * Math.log10(dKm) + 20 * Math.log10(fMHz) + 32.44;
/** Distancia oblicua para elevación dada. */
export function slantRange(hKm, elevDeg) {
  const R = R_EARTH, e = elevDeg * D2R;
  return Math.sqrt((R + hKm) ** 2 - (R * Math.cos(e)) ** 2) - R * Math.sin(e);
}
