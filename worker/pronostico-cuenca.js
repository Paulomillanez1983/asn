/**
 * ASN 4.0 — Lluvia pronosticada + humedad del suelo por cuenca
 *
 * Genérico para CUALQUIER cuenca o subcuenca del registro CUENCAS:
 *   - toma puntos representativos de la cuenca alta (checkpoints)
 *   - pide a Open-Meteo pronóstico horario, lluvia de los últimos 7 días
 *     y humedad del suelo (0–7 cm y 7–28 cm)
 *   - resume lluvia de 6 h / 24 h, lluvia previa de 5 días y humedad radicular
 *   - evalúa un nivel de aviso de crecida con tiempo de llegada al punto
 *     más cercano al lugar consultado
 *
 * La humedad de Open-Meteo es de modelo (reanálisis), no un sensor in-situ:
 * se usa como condición inicial y se contrasta con la lluvia previa (API5).
 */

import { calcularCuenca } from './hidro-calculo.js';
import { UMBRALES_LLUVIA } from './umbrales-datos.js';

const POROSIDAD = 0.45; // porosidad efectiva de referencia del suelo

function redondear(v, d = 1) {
  const f = Math.pow(10, d);
  return Math.round(v * f) / f;
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const rad = x => x * Math.PI / 180;
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Puntos de la cuenca alta + centro, sin duplicados, máximo 4. */
export function puntosMuestra(c) {
  const l = Math.max(1, Number(c.L_km) || 1);
  const cps = (c.checkpoints || []).filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon));
  const salida = [];
  const add = p => {
    if (p && Number.isFinite(p.lat) && Number.isFinite(p.lon) &&
      !salida.some(x => Math.abs(x.lat - p.lat) < 0.02 && Math.abs(x.lon - p.lon) < 0.02)) salida.push(p);
  };
  // naciente y tercio superior: es donde nace la crecida
  add(cps.find(p => (p.km || 0) <= l * 0.05));
  add(cps.find(p => (p.km || 0) >= l * 0.15 && (p.km || 0) <= l * 0.40));
  add(cps.find(p => (p.km || 0) >= l * 0.45 && (p.km || 0) <= l * 0.70));
  // centro del polígono como respaldo
  let sx = 0, sy = 0, n = 0;
  for (const anillo of c.r || []) for (const [lon, lat] of anillo) { sx += lon; sy += lat; n++; }
  if (n) add({ lat: sy / n, lon: sx / n, name: c.n });
  return salida.slice(0, 4);
}

/** Serie de un punto: extrae totales y humedad. */
export function parseSerie(x, ahoraMs = Date.now()) {
  const h = (x && x.hourly) || {};
  const times = h.time || [];
  const prec = h.precipitation || [];
  const sm0 = h.soil_moisture_0_to_7cm || [];
  const sm1 = h.soil_moisture_7_to_28cm || [];
  if (!times.length) return null;
  let i = 0;
  for (let k = 0; k < times.length; k++) {
    const t = Date.parse(times[k] + 'Z');
    if (Number.isFinite(t) && t <= ahoraMs) i = k; else break;
  }
  const num = (arr, k) => (k >= 0 && k < arr.length && Number.isFinite(Number(arr[k]))) ? Number(arr[k]) : 0;
  const suma = (a, b) => {
    let s = 0;
    for (let k = Math.max(0, a); k <= Math.min(arrLen(), b); k++) s += num(prec, k);
    return s;
  };
  const arrLen = () => times.length - 1;
  const v0 = Number(sm0[i]), v1 = Number(sm1[i]);
  const humedad = Number.isFinite(v0) && Number.isFinite(v1)
    ? (7 * v0 + 21 * v1) / 28
    : (Number.isFinite(v0) ? v0 : null);
  return {
    hora: times[i],
    humedad: humedad != null ? redondear(humedad, 3) : null,
    humedad_0_7: Number.isFinite(v0) ? redondear(v0, 3) : null,
    humedad_7_28: Number.isFinite(v1) ? redondear(v1, 3) : null,
    lluvia5d_mm: redondear(suma(i - 120, i - 1), 1),
    lluvia24h_mm: redondear(suma(i - 24, i - 1), 1),
    lluvia6h_mm: redondear(suma(i, i + 5), 1),
    lluvia24h_futura_mm: redondear(suma(i, i + 23), 1)
  };
}

export function resumenPronostico(series) {
  const ok = series.filter(Boolean);
  if (!ok.length) return { ok: false };
  const max = k => Math.max(...ok.map(s => s[k]));
  const prom = k => {
    const v = ok.map(s => s[k]).filter(x => x != null && Number.isFinite(x));
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  const humedad = prom('humedad');
  return {
    ok: true,
    puntos: ok.length,
    humedad: humedad != null ? redondear(humedad, 3) : null,
    saturacion_pct: humedad != null ? Math.round(humedad / POROSIDAD * 100) : null,
    lluvia5d_mm: max('lluvia5d_mm'),
    lluvia24h_mm: max('lluvia24h_mm'),
    lluvia6h_mm: max('lluvia6h_mm'),
    lluvia24h_futura_mm: max('lluvia24h_futura_mm'),
    detalle: ok
  };
}

/** Consulta Open-Meteo para los puntos de muestra de la cuenca. */
export async function pronosticoCuenca(c, fetchFn = fetch, ahoraMs = Date.now()) {
  const pts = puntosMuestra(c);
  if (!pts.length) return { ok: false, error: 'sin puntos de muestra' };
  const lats = pts.map(p => Number(p.lat).toFixed(3)).join(',');
  const lons = pts.map(p => Number(p.lon).toFixed(3)).join(',');
  const u = 'https://api.open-meteo.com/v1/forecast?latitude=' + lats + '&longitude=' + lons +
    '&hourly=precipitation,soil_moisture_0_to_7cm,soil_moisture_7_to_28cm' +
    '&past_days=7&forecast_days=2&timezone=UTC';
  const opts = { cf: { cacheTtl: 900, cacheEverything: true } };
  if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) opts.signal = AbortSignal.timeout(7000);
  const r = await fetchFn(u, opts);
  if (!r.ok) return { ok: false, error: 'Open-Meteo HTTP ' + r.status };
  const j = await r.json();
  const list = Array.isArray(j) ? j : [j];
  const series = list.map(x => parseSerie(x, ahoraMs)).filter(Boolean);
  const out = resumenPronostico(series);
  out.cuenca = c.id;
  out.puntos_muestra = pts.map(p => ({ n: p.name || null, lat: p.lat, lon: p.lon }));
  return out;
}

/**
 * Nivel de aviso de crecida por cuenca. Es una primera regla, explícita y
 * calibrable: lluvia esperada del evento, corregida por saturación del suelo.
 *   AMC III (suelo húmedo) → factor 1,25
 *   AMC I   (suelo seco)   → factor 0,80
 * Umbrales de lluvia del evento: 25 / 50 / 80 / 120 mm.
 */
export function nivelPorLluvia(lluviaEvento, amc, umbrales) {
  if (!Number.isFinite(lluviaEvento) || lluviaEvento <= 0) return 0;
  const f = amc === 'III' ? 1.25 : amc === 'I' ? 0.80 : 1;
  const p = lluviaEvento * f;
  const u = (Array.isArray(umbrales) && umbrales.length === 4)
    ? umbrales.map(Number)
    : [25, 50, 80, 120];
  if (p >= u[3]) return 4;
  if (p >= u[2]) return 3;
  if (p >= u[1]) return 2;
  if (p >= u[0]) return 1;
  return 0;
}

export function evaluarAlertaCuenca(c, pron, lat, lon, relieve) {
  if (!pron || !pron.ok) return null;
  const lluviaEvento = Math.max(pron.lluvia6h_mm || 0, (pron.lluvia24h_futura_mm || 0) * 0.6);
  const cb = relieve && Number.isFinite(relieve.H_m) && Number.isFinite(relieve.S)
    ? { ...c, H_m: relieve.H_m, S: relieve.S }
    : c;
  const calc = calcularCuenca(cb, {
    p24: lluviaEvento,
    api5: pron.lluvia5d_mm,
    humedadSuelo: pron.humedad,
    hidrograma: false
  });
  const umbrales = UMBRALES_LLUVIA[c.id] ? UMBRALES_LLUVIA[c.id].umbrales : null;
  const nivel = nivelPorLluvia(lluviaEvento, calc.suelo.amc, umbrales);
  if (nivel < 1) return null;

  /* punto de control más cercano al lugar consultado (o el primero aguas abajo) */
  let punto = null, dist = Infinity;
  for (const p of calc.puntos || []) {
    if (p.km <= 0) continue;
    if (Number.isFinite(lat) && Number.isFinite(lon) && Number.isFinite(p.lat) && Number.isFinite(p.lon)) {
      const d = haversineKm(lat, lon, p.lat, p.lon);
      if (d < dist) { dist = d; punto = p; }
    } else if (!punto) punto = p;
  }
  if (!punto) punto = (calc.puntos || [])[calc.puntos.length - 1] || null;

  const titulos = ['', 'Lluvia intensa en la cuenca', 'Posible crecida',
    'Crecida probable', 'Crecida severa'];
  const etiqueta = c.n;
  return {
    nivel,
    titulo: titulos[nivel],
    cuenca: etiqueta,
    cuenca_id: c.id,
    lluvia_evento_mm: redondear(lluviaEvento, 1),
    lluvia6h_mm: pron.lluvia6h_mm,
    lluvia24h_mm: pron.lluvia24h_futura_mm,
    lluvia5d_mm: pron.lluvia5d_mm,
    humedad: pron.humedad,
    saturacion_pct: pron.saturacion_pct,
    amc: calc.suelo.amc,
    cn_ajustado: calc.suelo.cn_ajustado,
    punto: punto ? { n: punto.name, t: punto.tipo, km: punto.km } : null,
    eta_h: punto ? punto.llegada_pico_h : null,
    distancia_punto_km: Number.isFinite(dist) && dist < 1e6 ? redondear(dist, 1) : null,
    detalle: 'Cuenca ' + etiqueta + ': se esperan ' + redondear(lluviaEvento, 1) +
      ' mm en el evento. Suelo ' + calc.suelo.amc +
      (pron.saturacion_pct != null ? ' (' + pron.saturacion_pct + '% de saturación)' : '') +
      (punto ? '. El pico llegaría a ' + punto.name + ' en ~' + punto.llegada_pico_h + ' h.' : '.')
  };
}
