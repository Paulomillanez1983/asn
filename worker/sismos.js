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
      tsunami: p.tsunami === 1,
      fuente: 'USGS'
    });
  }
  return out;
}

/** Normaliza un GeoJSON de EMSC (seismicportal.eu) a la misma forma plana. */
export function parseEmsc(json) {
  const feats = (json && json.features) || [];
  const out = [];
  for (const f of feats) {
    const p = f && f.properties;
    if (!p) continue;
    const g = f.geometry && f.geometry.coordinates;
    const lon = Number(p.lon != null ? p.lon : (g && g[0]));
    const lat = Number(p.lat != null ? p.lat : (g && g[1]));
    const mag = Number(p.mag);
    if (![lat, lon, mag].every(Number.isFinite)) continue;
    out.push({
      id: p.unid || p.source_id || null,
      mag,
      place: p.flynn_region || p.region || 'Sismo',
      time: p.time ? Date.parse(p.time) : null,
      lat, lon,
      depthKm: Number.isFinite(Number(p.depth)) ? Number(p.depth) : null,
      url: null,
      title: null,
      tsunami: false,
      fuente: 'EMSC'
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

/** Feed público de EMSC (seismicportal.eu) para la región argentina, últimos 7 días. */
export function emscUrl(nowMs = Date.now()) {
  const end = new Date(nowMs).toISOString().slice(0, 10);
  const start = new Date(nowMs - 7 * 86400000).toISOString().slice(0, 10);
  return 'https://www.seismicportal.eu/fdsnws/event/1/query?format=json&limit=100' +
    '&starttime=' + start + '&endtime=' + end + '&minmagnitude=2.5' +
    '&minlatitude=-56.5&maxlatitude=-21&minlongitude=-75.5&maxlongitude=-51.5';
}

/** Feed FDSN de GEOFON (GFZ Potsdam), formato texto separado por barras. */
export function geofonUrl(nowMs = Date.now()) {
  const end = new Date(nowMs).toISOString().slice(0, 10);
  const start = new Date(nowMs - 7 * 86400000).toISOString().slice(0, 10);
  return 'https://geofon.gfz-potsdam.de/fdsnws/event/1/query?format=text' +
    '&starttime=' + start + '&endtime=' + end + '&minmagnitude=2.5' +
    '&minlatitude=-56.5&maxlatitude=-21&minlongitude=-75.5&maxlongitude=-51.5';
}

/**
 * Normaliza el texto FDSN de GEOFON.
 * Columnas: EventID|Time|Latitude|Longitude|Depth/km|Author|Catalog|Contributor|
 *           ContributorID|MagType|Magnitude|MagAuthor|EventLocationName|EventType
 * La hora viene en UTC sin sufijo: se le agrega 'Z' para no depender del reloj local.
 */
export function parseGeofon(texto) {
  const out = [];
  if (typeof texto !== 'string') return out;
  for (const linea of texto.split(/\r?\n/)) {
    if (!linea || linea.startsWith('#')) continue;
    const c = linea.split('|');
    if (c.length < 13) continue;
    const id = (c[0] || '').trim();
    const lat = Number(c[2]), lon = Number(c[3]);
    const mag = Number(c[10]);
    if (!id || ![lat, lon, mag].every(Number.isFinite)) continue;
    const t = String(c[1] || '').trim();
    const time = t ? Date.parse(/[Zz]|[+-]\d\d:?\d\d$/.test(t) ? t : t + 'Z') : NaN;
    out.push({
      id,
      mag,
      place: (c[12] || '').trim() || 'Sismo',
      time: Number.isFinite(time) ? time : null,
      lat, lon,
      depthKm: Number.isFinite(Number(c[4])) && String(c[4]).trim() !== '' ? Number(c[4]) : null,
      url: null,
      title: null,
      tsunami: false,
      fuente: 'GEOFON'
    });
  }
  return out;
}

export async function leerSismos({ fetchImpl = fetch, timeoutMs = 8000 } = {}) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    /* Tres fuentes independientes: USGS (dos feeds), EMSC y GEOFON. Cada una
       tiene su formato; si una falla o no está, las otras siguen valiendo. */
    const fuentes = [
      ...USGS_FEEDS.map(u => ({ u, tipo: 'json', parse: parseUsgs })),
      { u: emscUrl(), tipo: 'json', parse: parseEmsc },
      { u: geofonUrl(), tipo: 'text', parse: parseGeofon }
    ];
    const results = await Promise.allSettled(fuentes.map(f =>
      fetchImpl(f.u, { signal: ctl.signal, headers: { accept: f.tipo === 'json' ? 'application/json' : 'text/plain' } })
        .then(r => (r.ok ? (f.tipo === 'json' ? r.json() : r.text()) : null))
    ));
    const todos = [];
    const vistos = new Set();
    let fuentesLeidas = 0;
    for (let i = 0; i < results.length; i++) {
      const r = results[i];
      if (r.status !== 'fulfilled' || !r.value) continue;
      fuentesLeidas++;
      const lista = fuentes[i].parse(r.value);
      for (const ev of lista) {
        /* Las tres fuentes pueden reportar el mismo sismo con ids distintos:
           se deduplica por ventana de 2 min y posición redondeada. */
        const key = `${Math.round((ev.time || 0) / 120000)}:${Number(ev.lat).toFixed(1)}:${Number(ev.lon).toFixed(1)}`;
        if (vistos.has(key)) continue;
        vistos.add(key);
        if (dentroDeArgentina(ev)) todos.push(ev);
      }
    }
    if (!fuentesLeidas) return { ok: false, eventos: [], error: 'feeds USGS/EMSC/GEOFON no disponibles' };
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
