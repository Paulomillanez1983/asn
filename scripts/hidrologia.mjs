/**
 * Calcula la cadena hidrológica completa de todas las cuencas y canales
 * maestros cargados en worker/cuenca-datos.js y, opcionalmente, escribe
 * un informe Markdown.
 *
 * Uso:
 *   node scripts/hidrologia.mjs
 *   node scripts/hidrologia.mjs --p24 60 --api5 35 --md docs/CALCULOS-HIDROLOGICOS.md
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { CUENCAS, CANALES } from '../worker/cuenca-datos.js';
import { calcularCuenca, calcularCanal } from '../worker/hidro-calculo.js';

const arg = (name, def) => {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
};
const p24 = Number(arg('p24', 60));
const api5 = Number(arg('api5', 35));
const mdPath = arg('md', '');

const n = (v, d = 1) => (v == null || !Number.isFinite(v) ? '—' : Number(v).toFixed(d).replace('.', ','));
const cuencas = CUENCAS.map(c => calcularCuenca(c, { p24, api5, hidrograma: false }));
const canales = CANALES.map(c => calcularCanal(c, { Q: c.Q_design }));

function tablaCuencas() {
  const rows = cuencas.map(r => {
    const p = r.puntos[r.puntos.length - 1] || {};
    return `| ${r.cuenca.n} | ${n(r.cuenca.area_km2, 0)} | ${n(r.cuenca.L_km, 0)} | ${n(r.cuenca.S * 1000, 2)} | ` +
      `${n(r.suelo.cn_ajustado, 1)} (${r.suelo.amc}) | ${n(r.tiempos.concentracion_h)} | ${n(r.caudal.pico_m3s, 0)} | ` +
      `${n(r.canal.tirante_normal_m)} | ${n(r.canal.velocidad_ms)} | ${n(r.canal.celeridad_onda_ms)} | ` +
      `${n(r.canal.tiempo_tramo_h)} | ${p.name ? p.name + ' · ' + n(p.llegada_pico_h) + ' h' : '—'} |`;
  });
  return [
    '| Cuenca | Área km² | L km | S ‰ | CN | Tc h | Q pico m³/s | Tirante m | v m/s | c m/s | Tramo h | Llegada al último punto |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|',
    ...rows
  ].join('\n');
}

function tablaCanales() {
  const rows = canales.map(r => {
    const p = r.puntos[r.puntos.length - 1] || {};
    return `| ${r.canal.n} | ${n(r.canal.L_km, 0)} | ${n(r.caudal_m3s, 0)} | ${n(r.tirante_normal_m)} | ` +
      `${n(r.area_m2)} | ${n(r.radio_hidraulico_m)} | ${n(r.velocidad_ms)} | ${n(r.celeridad_onda_ms)} | ` +
      `${n(r.tiempo_total_h)} | ${p.name ? p.name + ' · ' + n(p.llegada_h) + ' h' : '—'} |`;
  });
  return [
    '| Canal | L km | Q m³/s | Tirante m | Área m² | R m | v m/s | c m/s | Tiempo total h | Llegada al final |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---|',
    ...rows
  ].join('\n');
}

const md = `# Cálculos hidrológicos — todas las cuencas y canales maestros

Generado por \`npm run hidrologia\` el ${new Date().toISOString().slice(0, 10)}.

**Escenario de entrada:** lluvia de **${n(p24, 0)} mm en 24 h**, humedad antecedente de 5 días **${n(api5, 0)} mm** (AMC ${cuencas[0].suelo.amc}), duración de tormenta = Tc acotado a 1–6 h.

> Los perímetros y parámetros son **valores de trabajo** documentados en \`worker/cuenca-datos.js\`. Las fórmulas están en \`docs/HIDROLOGIA.md\` y el motor en \`worker/hidro-calculo.js\`. No reemplazan un estudio hidrológico oficial ni un pronóstico de inundación.

## 1. Cuencas (${cuencas.length})

${tablaCuencas()}

## 2. Canales maestros y tramos (${canales.length})

${tablaCanales()}

## 3. Cómo leer

- **Tc**: tiempo de concentración, promedio de Kirpich y Giandotti.
- **Q pico**: hidrograma triangular del SCS con lluvia efectiva (SCS-CN).
- **v**: velocidad media del agua por Manning en la sección declarada.
- **c**: celeridad de la onda cinemática, \`c = (5/3)·v\`.
- **Tramo h**: tiempo de viaje de la onda en toda la longitud del cauce.
- **Llegada**: hora estimada del pico en el último punto de control (desde el inicio de la lluvia).
- Si la sección no alcanza para el caudal, la columna de tirante lo marca con \`desborda\` en el JSON de la API.

## 4. API

- \`GET /api/crecida?lat=&lon=&p24=&api5=&hidrograma=1\`: cálculo para la cuenca del punto.
- \`GET /api/cuencas?p24=&api5=\`: todos los cálculos de cuencas y canales.
`;

if (mdPath) {
  await fs.writeFile(path.resolve(mdPath), md, 'utf8');
  console.log('Informe escrito en ' + mdPath);
} else {
  console.log(`\nEscenario: P24=${p24} mm · API5=${api5} mm · AMC=${cuencas[0].suelo.amc}\n`);
  console.log(tablaCuencas());
  console.log('\n' + tablaCanales());
}
