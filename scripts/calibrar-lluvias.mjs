/**
 * Calibración de umbrales de lluvia por cuenca.
 *
 * Descarga 11 años (2015-2025) de precipitación horaria de Open-Meteo
 * Archive (ERA5) en la naciente de cada cuenca de Córdoba, calcula el máximo
 * anual de lluvia en 6 h y ajusta Gumbel. Umbrales:
 *   nivel 1 = 2 años · nivel 2 = 5 años · nivel 3 = 10 años · nivel 4 = 25 años.
 *
 * Escribe worker/umbrales-datos.js. Uso: node scripts/calibrar-lluvias.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CUENCAS } from '../worker/cuenca-datos.js';
import { gumbelAjuste } from '../worker/hidro-calculo.js';
import { puntosMuestra } from '../worker/pronostico-cuenca.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pausa = ms => new Promise(r => setTimeout(r, ms));

async function serieAnual(lat, lon) {
  const u = 'https://archive-api.open-meteo.com/v1/archive?latitude=' + lat + '&longitude=' + lon +
    '&start_date=2015-01-01&end_date=2025-12-31&hourly=precipitation&timezone=UTC';
  for (let intento = 1; intento <= 3; intento++) {
    const r = await fetch(u);
    if (r.ok) {
      const j = await r.json();
      const p = j.hourly && j.hourly.precipitation || [];
      const t = j.hourly && j.hourly.time || [];
      if (!p.length) throw new Error('sin serie');
      const byYear = {};
      for (let i = 0; i < p.length; i++) {
        const y = t[i].slice(0, 4);
        let s6 = 0;
        for (let k = 0; k < 6; k++) s6 += (p[i + k] || 0);
        if (!byYear[y]) byYear[y] = 0;
        if (s6 > byYear[y]) byYear[y] = s6;
      }
      return Object.values(byYear);
    }
    await pausa(1400 * intento);
  }
  throw new Error('HTTP archive');
}

const cba = CUENCAS.filter(c => String(c.prov).includes('Córdoba'));
const salida = {};
console.log('Cuencas de Córdoba:', cba.length);

for (const c of cba) {
  const pts = puntosMuestra(c);
  const p = pts[0] || (c.checkpoints && c.checkpoints[0]);
  if (!p) { console.log(c.id, 'sin punto'); continue; }
  try {
    const anual = await serieAnual(p.lat, p.lon);
    const g = gumbelAjuste(anual);
    if (!g) throw new Error('serie corta');
    const red = v => Math.max(5, Math.round(v));
    const umbrales = [2, 5, 10, 25].map(tr => red(g.cuantil(tr)));
    salida[c.id] = { umbrales, anios: anual.length, max6_hist: Math.round(Math.max(...anual)), fuente: 'Open-Meteo Archive ERA5 2015-2025, Gumbel' };
    console.log(c.id.padEnd(15), umbrales.join('/'), 'mm · máx histórico 6h', Math.round(Math.max(...anual)));
    await pausa(700);
  } catch (e) {
    console.log(c.id.padEnd(15), 'ERROR', e.message);
  }
}

const destino = path.join(ROOT, 'worker', 'umbrales-datos.js');
const texto = `/**
 * Umbrales de lluvia por cuenca (mm en 6 h) calibrados automáticamente.
 * Generado por scripts/calibrar-lluvias.mjs a partir de Open-Meteo Archive
 * (ERA5, 2015-2025) con ajuste Gumbel a máximos anuales:
 *   nivel 1 = 2 años · nivel 2 = 5 años · nivel 3 = 10 años · nivel 4 = 25 años.
 * Las cuencas no listadas usan [25, 50, 80, 120] mm.
 */
export const UMBRALES_LLUVIA = ${JSON.stringify(salida, null, 2)};
`;
await fs.writeFile(destino, texto, 'utf8');
console.log('Escrito', destino, 'con', Object.keys(salida).length, 'cuencas');
