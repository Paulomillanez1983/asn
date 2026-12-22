/**
 * Unidades de Gestión Hídrica (UGH) oficiales de Córdoba — APRHI / IDECOR.
 *
 * Se usan para dos cosas concretas:
 *  1. Decir, para cualquier punto, cuál es la UGH oficial que lo contiene
 *     (código, sistema, cuenca y área), sin depender de los polígonos de
 *     trabajo del modelo.
 *  2. Servir de referencia pública en /api/ugh.
 *
 * El modelo hidrológico sigue usando los polígonos de trabajo de
 * cuenca-datos.js para las cuencas serranas pequeñas; la UGH oficial es la
 * referencia administrativa y de cobertura.
 */
import { UGH, UGH_FUENTE } from './ugh-datos.js';

export { UGH_FUENTE };

/* bounding box por unidad para descartar rápido */
const CAJAS = UGH.map(u => {
  let xmin = 999, xmax = -999, ymin = 999, ymax = -999;
  for (const p of u.r) {
    if (p[0] < xmin) xmin = p[0];
    if (p[0] > xmax) xmax = p[0];
    if (p[1] < ymin) ymin = p[1];
    if (p[1] > ymax) ymax = p[1];
  }
  return { u, xmin, xmax, ymin, ymax };
});

function enAnillo(lon, lat, anillo) {
  let dentro = false;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const xi = anillo[i][0], yi = anillo[i][1];
    const xj = anillo[j][0], yj = anillo[j][1];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

/** UGH oficial que contiene el punto, o null si está fuera de Córdoba. */
export function ughDePunto(lon, lat) {
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
  for (const c of CAJAS) {
    if (lon < c.xmin || lon > c.xmax || lat < c.ymin || lat > c.ymax) continue;
    if (enAnillo(lon, lat, c.u.r)) return ughResumen(c.u);
  }
  return null;
}

export function ughResumen(u) {
  return { codigo: u.c, sistema: u.n, cuenca: u.cu, codigo_cuenca: u.cc, area_km2: u.a };
}

/** Catálogo completo sin geometría (para /api/ugh). */
export function ughCatalogo() {
  return UGH.map(ughResumen);
}
