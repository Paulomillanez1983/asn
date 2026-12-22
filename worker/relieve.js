/**
 * ASN 4.0 — Relieve por DEM para cada cuenca
 *
 * Usa la API pública de elevación de Open-Meteo (Copernicus DEM ~90 m) para
 * calcular la caída de altura entre la naciente y la salida de la cuenca y,
 * con la longitud del cauce, la pendiente media. Sirve para cualquier cuenca
 * o subcuenca registrada en CUENCAS.
 */

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

/**
 * @param {object} c cuenca con L_km y checkpoints
 * @param {Function} fetchFn fetch inyectable para pruebas
 */
export async function relieveCuenca(c, fetchFn = fetch) {
  const cps = (c.checkpoints || [])
    .filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon))
    .slice()
    .sort((a, b) => (a.km || 0) - (b.km || 0));
  if (cps.length < 2) return null;
  const nace = cps[0], sale = cps[cps.length - 1];
  const lats = [nace.lat, sale.lat].map(x => Number(x).toFixed(4)).join(',');
  const lons = [nace.lon, sale.lon].map(x => Number(x).toFixed(4)).join(',');
  const u = 'https://api.open-meteo.com/v1/elevation?latitude=' + lats + '&longitude=' + lons;
  const r = await fetchFn(u, { cf: { cacheTtl: 7 * 86400, cacheEverything: true } });
  if (!r.ok) throw new Error('Elevation HTTP ' + r.status);
  const j = await r.json();
  const e = Array.isArray(j && j.elevation) ? j.elevation : [];
  if (e.length < 2 || !Number.isFinite(Number(e[0])) || !Number.isFinite(Number(e[1]))) {
    return null;
  }
  const L = Math.max(1, Number(c.L_km) || 1);
  const H = Math.max(30, Number(e[0]) - Number(e[1]));
  const S = clamp(H / (L * 1000), 0.0005, 0.08);
  return {
    H_m: Math.round(H),
    S: Math.round(S * 1e6) / 1e6,
    elevacion_naciente_m: Math.round(Number(e[0])),
    elevacion_salida_m: Math.round(Number(e[1])),
    fuente: 'Open-Meteo Elevation (Copernicus DEM)'
  };
}

/**
 * Relieve de varias cuencas en UNA sola llamada (evita el límite de
 * subrequests del Worker cuando se consultan todas las cuencas juntas).
 * @returns {Promise<Object>} mapa id -> relieve | null
 */
export async function relieveBatch(cuencas, fetchFn = fetch) {
  const pares = [];
  const meta = [];
  for (const c of cuencas) {
    const cps = (c.checkpoints || [])
      .filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon))
      .slice().sort((a, b) => (a.km || 0) - (b.km || 0));
    if (cps.length < 2) { meta.push({ c, idx: -1 }); continue; }
    const i0 = pares.length;
    pares.push([cps[0].lat, cps[0].lon], [cps[cps.length - 1].lat, cps[cps.length - 1].lon]);
    meta.push({ c, idx: i0 });
  }
  const out = {};
  if (!pares.length) return out;
  const lats = pares.map(p => Number(p[0]).toFixed(4)).join(',');
  const lons = pares.map(p => Number(p[1]).toFixed(4)).join(',');
  const u = 'https://api.open-meteo.com/v1/elevation?latitude=' + lats + '&longitude=' + lons;
  const r = await fetchFn(u, { cf: { cacheTtl: 7 * 86400, cacheEverything: true } });
  if (!r.ok) throw new Error('Elevation HTTP ' + r.status);
  const j = await r.json();
  const e = Array.isArray(j && j.elevation) ? j.elevation : [];
  for (const m of meta) {
    const c = m.c;
    if (m.idx < 0 || !Number.isFinite(Number(e[m.idx])) || !Number.isFinite(Number(e[m.idx + 1]))) {
      out[c.id] = null;
      continue;
    }
    const L = Math.max(1, Number(c.L_km) || 1);
    const H = Math.max(30, Number(e[m.idx]) - Number(e[m.idx + 1]));
    const S = clamp(H / (L * 1000), 0.0005, 0.08);
    out[c.id] = {
      H_m: Math.round(H),
      S: Math.round(S * 1e6) / 1e6,
      elevacion_naciente_m: Math.round(Number(e[m.idx])),
      elevacion_salida_m: Math.round(Number(e[m.idx + 1])),
      fuente: 'Open-Meteo Elevation (Copernicus DEM)'
    };
  }
  return out;
}
