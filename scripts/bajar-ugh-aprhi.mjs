/**
 * Baja la cartografía oficial de Unidades de Gestión Hídrica (UGH) de Córdoba
 * publicada por APRHI / IDECOR en su portal de datos abiertos y genera
 * `worker/ugh-datos.js`.
 *
 * Fuente (pública, sin clave):
 *   https://portal-aprhi.opendata.arcgis.com  ->  PIHC
 *   Servicio: services1.arcgis.com/atxllciEI8CHWvwW/arcgis/rest/services/UGHvista_pulica
 *
 * Uso: node scripts/bajar-ugh-aprhi.mjs
 *
 * Notas:
 * - Los polígonos se piden en WGS84 (outSR=4326) con simplificación de
 *   0,003° (≈300 m) y 3 decimales, suficiente para asignar un punto a una UGH
 *   y acotar pluviómetros. El original vive en la fuente oficial.
 * - El archivo generado es dato, no código: se versiona para que el Worker
 *   no dependa de una descarga en producción.
 */
import { writeFile } from 'node:fs/promises';

const BASE = 'https://services1.arcgis.com/atxllciEI8CHWvwW/arcgis/rest/services';
const CAPA = 'UGHvista_pulica';

const params = new URLSearchParams({
  where: '1=1',
  outFields: 'COD_SIST,SISTEMA,CUENCA,COD_CUENCA,Sup_Subcue',
  returnGeometry: 'true',
  outSR: '4326',
  maxAllowableOffset: '0.003',
  geometryPrecision: '3',
  f: 'geojson'
});

const r = await fetch(`${BASE}/${encodeURIComponent(CAPA)}/FeatureServer/0/query?${params}`);
if (!r.ok) throw new Error('HTTP ' + r.status);
const gj = await r.json();
if (!gj.features || !gj.features.length) {
  throw new Error('La capa no devolvió polígonos: ' + JSON.stringify(gj).slice(0, 300));
}

const out = [];
for (const f of gj.features || []) {
  const p = f.properties || {};
  const g = f.geometry;
  if (!g) continue;
  /* GeoJSON: Polygon -> [anillo]; MultiPolygon -> [[anillo], ...]. Se toma el
     anillo exterior más extenso y se descartan los agujeros: para asignar un
     punto y filtrar estaciones alcanza con el contorno principal. */
  const polis = g.type === 'Polygon' ? [g.coordinates]
    : g.type === 'MultiPolygon' ? g.coordinates : [];
  const anillos = polis.map(poly => poly && poly[0]).filter(ring => ring && ring.length >= 4);
  if (!anillos.length) continue;
  const anillo = anillos.sort((x, y) => y.length - x.length)[0];
  out.push({
    c: p.COD_SIST || null,
    n: p.SISTEMA || null,
    cu: p.CUENCA || null,
    cc: p.COD_CUENCA || null,
    a: p.Sup_Subcue != null ? Math.round(p.Sup_Subcue) : null,
    r: anillo
  });
}

out.sort((a, b) => String(a.c || '').localeCompare(String(b.c || '')));

const cabecera = `/**
 * Unidades de Gestión Hídrica (UGH) oficiales de Córdoba.
 * GENERADO por scripts/bajar-ugh-aprhi.mjs — no editar a mano.
 * Fuente: APRHI / IDECOR — portal-aprhi.opendata.arcgis.com (capa ${CAPA}).
 * Geometría simplificada a 0,003° (~300 m) en WGS84; el original está en la fuente.
 * Campos: c=código oficial, n=nombre, cu=cuenca, cc=código de cuenca, a=área km², r=anillo [lon,lat].
 */
`;

const cuerpo = `export const UGH_FUENTE = ${JSON.stringify({
  servicio: `${BASE}/${CAPA}/FeatureServer`,
  portal: 'https://portal-aprhi.opendata.arcgis.com',
  capa: CAPA,
  generado: new Date().toISOString().slice(0, 10),
  unidades: out.length
})};\n\nexport const UGH = ${JSON.stringify(out)};\n`;

await writeFile('worker/ugh-datos.js', cabecera + cuerpo, 'utf8');
console.log('UGH:', out.length, 'unidades ·', (cabecera + cuerpo).length, 'bytes');
