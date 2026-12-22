/**
 * ASN 4.0 — Sismos
 *
 * Módulo nuevo: el repositorio no tenía ninguna parte de sismos.
 * Lee los feeds públicos del USGS (sin clave), filtra la región de Argentina
 * y estima la intensidad esperada en un lugar a partir de:
 *
 *   - Magnitud → energía sísmica (Gutenberg–Richter):
 *         log10(E[J]) = 4,8 + 1,5·M
 *   - Magnitud y distancia → intensidad instrumental aproximada (MMI):
 *         I = 1,5·M − 3,0·log10(R) + 2,2     (R = distancia hipocentral, km)
 *     El término 2,2 se calibró con eventos argentinos/chilenos reales
 *     (ver docs/SISMOS.md, tabla de calibración).
 *   - Distancia epicentral con haversine.
 *   - Nivel de alerta 0..4 equivalente a la escala de cinco colores de ASN.
 *
 * La relación de atenuación es una aproximación empírica de trabajo para
 * la placa de Sudamérica; no es un dictamen oficial de INPRES ni del SSN.
 * Los datos de origen sí son oficiales (USGS).
 */

const R_TIERRA_KM = 6371;
const rad = x => x * Math.PI / 180;

export const RADIO_ALERTA_KM = 700;
export const CAJA_ARGENTINA = { latMin: -56.5, latMax: -21.0, lonMin: -75.5, lonMax: -51.5 };

export function distanciaKm(aLat, aLon, bLat, bLon) {
  const dLat = rad(bLat - aLat);
  const dLon = rad(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R_TIERRA_KM * Math.asin(Math.sqrt(h));
}

/** Energía sísmica irradiada (J) por Gutenberg–Richter. */
export function energiaJoules(mag) {
  if (!Number.isFinite(mag)) return 0;
  return Math.pow(10, 4.8 + 1.5 * mag);
}

/** Equivalente en toneladas de TNT (1 t TNT = 4,184·10⁹ J). */
export function energiaTNT(energiaJ) {
  return energiaJ / 4.184e9;
}

/**
 * Intensidad instrumental aproximada (MMI) para una magnitud y una distancia
 * epicentral en km. Se usa distancia hipocentral si se conoce la profundidad.
 */
export function intensidadMMI(mag, distKm, profundidadKm = 10) {
  if (!Number.isFinite(mag) || !Number.isFinite(distKm)) return 0;
  const R = Math.max(5, Math.sqrt(distKm * distKm + Math.max(0, profundidadKm) ** 2));
  const I = 1.5 * mag - 3.0 * Math.log10(R) + 2.2;
  return Math.max(1, Math.min(12, I));
}

/** Percepción esperada, en palabras. No es una escala oficial. */
export function percepcionSismo(mmi) {
  if (mmi >= 7.5) return 'Muy fuerte';
  if (mmi >= 6.0) return 'Fuerte';
  if (mmi >= 4.8) return 'Sentido';
  if (mmi >= 3.2) return 'Leve';
  return 'No sentido';
}

/** Nivel ASN 0..4 a partir de magnitud, distancia e intensidad estimada. */
export function nivelSismo({ mag, distKm, mmi }) {
  const I = mmi != null ? mmi : intensidadMMI(mag, distKm);
  let lv = 0;
  /* Umbrales ajustados con la tabla de calibración de docs/SISMOS.md. */
  if (I >= 8.0) lv = 4;
  else if (I >= 6.2) lv = 3;
  else if (I >= 4.8) lv = 2;
  else if (I >= 3.2) lv = 1;

  /* Un sismo grande cerca no se reduce por la fórmula: piso por magnitud. */
  if (mag >= 7.5 && distKm <= 250) lv = Math.max(lv, 4);
  else if (mag >= 7.0 && distKm <= 250) lv = Math.max(lv, 3);
  else if (mag >= 6.5 && distKm <= 150) lv = Math.max(lv, 3);
  else if (mag >= 5.5 && distKm <= 100) lv = Math.max(lv, 2);
  else if (mag >= 4.5 && distKm <= 50) lv = Math.max(lv, 1);
  return lv;
}

/** Normaliza el GeoJSON de USGS a una lista plana. */
export function parseUsgs(json) {
  const feats = (json && json.features) || [];
  const out = [];
  for (const f of feats) {
    const p = f && f.properties;
    const g = f && f.geometry;
    if (!p || !g || !Array.isArray(g.coordinates)) continue;
    const [lon, lat, depth] = g.coordinates;
    const mag = Number(p.mag);
    if (![lat, lon, mag].every(Number.isFinite)) continue;
    out.push({
      id: f.id || p.code || null,
      mag,
      place: p.place || 'Sismo',
      time: Number(p.time) || null,
      lat: Number(lat),
      lon: Number(lon),
      depthKm: Number.isFinite(Number(depth)) ? Number(depth) : null,
      url: p.url || null,
      title: p.title || null,
      tsunami: p.tsunami === 1
    });
  }
  return out;
}

export function dentroDeArgentina(ev) {
  const c = CAJA_ARGENTINA;
  return !!ev && ev.lat >= c.latMin && ev.lat <= c.latMax &&
    ev.lon >= c.lonMin && ev.lon <= c.lonMax;
}

/** Eventos de la región argentina (incluye Chile y Pacífico cercano). */
export function filtrarRegion(events) {
  return (events || []).filter(dentroDeArgentina);
}

/**
 * Evalúa un evento para un lugar.
 * @param {object} ev     evento normalizado
 * @param {{lat:number,lon:number}} place
 */
export function evaluarEvento(ev, place) {
  if (!ev || !place) return null;
  const d = distanciaKm(place.lat, place.lon, ev.lat, ev.lon);
  const mmi = intensidadMMI(ev.mag, d, ev.depthKm || 10);
  const level = nivelSismo({ mag: ev.mag, distKm: d, mmi });
  return {
    ...ev,
    distKm: Math.round(d * 10) / 10,
    mmi: Math.round(mmi * 10) / 10,
    percepcion: percepcionSismo(mmi),
    level,
    energiaJ: energiaJoules(ev.mag),
    tntTon: energiaTNT(energiaJoules(ev.mag))
  };
}

/** Eventos evaluados y ordenados por nivel y cercanía. */
export function eventosParaLugar(events, place, radioKm = RADIO_ALERTA_KM) {
  const list = (events || [])
    .map(ev => evaluarEvento(ev, place))
    .filter(e => e && e.distKm <= radioKm)
    .sort((a, b) => (b.level - a.level) || (a.distKm - b.distKm) || (b.mag - a.mag));
  return list;
}

/**
 * Resumen para la interfaz:
 * { ok, level, evento, eventos, datos:true }
 */
export function resumenSismos(events, place, radioKm = RADIO_ALERTA_KM) {
  const todos = eventosParaLugar(events, place, radioKm);
  const conNivel = todos.filter(e => e.level >= 1);
  const top = conNivel[0] || todos[0] || null;
  return {
    ok: true,
    level: top ? top.level : 0,
    evento: top,
    eventos: todos.slice(0, 5),
    evaluados: todos.length
  };
}

/* ------------------------------------------------------------------ */
/* Lectura de feeds USGS (funciones de red, no usadas por los tests)   */
/* ------------------------------------------------------------------ */
export const USGS_FEEDS = [
  'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson',
  'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson'
];

export async function leerSismos({ fetchImpl = fetch, timeoutMs = 8000 } = {}) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const results = await Promise.allSettled(USGS_FEEDS.map(u =>
      fetchImpl(u, { signal: ctl.signal, headers: { accept: 'application/json' } })
        .then(r => (r.ok ? r.json() : null))
    ));
    const todos = [];
    const vistos = new Set();
    let fuentesLeidas = 0;
    for (const r of results) {
      if (r.status !== 'fulfilled' || !r.value) continue;
      fuentesLeidas++;
      for (const ev of parseUsgs(r.value)) {
        const key = ev.id || `${ev.time}:${ev.lat}:${ev.lon}`;
        if (vistos.has(key)) continue;
        vistos.add(key);
        if (dentroDeArgentina(ev)) todos.push(ev);
      }
    }
    if (!fuentesLeidas) return { ok: false, eventos: [], error: 'feeds USGS no disponibles' };
    return { ok: true, eventos: todos, leido: Date.now() };
  } catch (e) {
    return { ok: false, eventos: [], error: String((e && e.message) || e) };
  } finally {
    clearTimeout(timer);
  }
}

/** Texto llano para la tarjeta. */
export function textoSismo(ev) {
  if (!ev) return '';
  const mag = Number(ev.mag).toFixed(1);
  const prof = ev.depthKm != null ? ` · ${Math.round(ev.depthKm)} km de profundidad` : '';
  return `Sismo de magnitud ${mag} a ${ev.distKm} km${prof}.`;
}
