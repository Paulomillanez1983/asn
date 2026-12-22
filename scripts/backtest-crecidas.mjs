/**
 * Backtest de crecidas por cuenca (Fase 1).
 *
 * - Corre el modelo para TODAS las cuencas de Córdoba con un escenario de
 *   lluvia intensa y muestra nivel de aviso, punto y tiempo de llegada.
 * - Contrasta los dos eventos de diciembre de 2026 (Anisacate/Costa Azul y
 *   San Antonio/Tala Huasi) con la lluvia reportada por prensa y con la
 *   serie histórica de Open-Meteo (que subestima lluvias locales).
 *
 * Uso: node scripts/backtest-crecidas.mjs
 */
import { CUENCAS } from '../worker/cuenca-datos.js';
import { calcularCuenca } from '../worker/hidro-calculo.js';
import { evaluarAlertaCuenca } from '../worker/pronostico-cuenca.js';

const escenario = (mm6) => ({
  ok: true,
  lluvia6h_mm: mm6,
  lluvia24h_futura_mm: Math.round(mm6 * 1.3),
  lluvia5d_mm: 40,
  humedad: 0.36,
  saturacion_pct: 80
});

function fmtH(h) {
  const min = Math.round(h * 60);
  const hh = Math.floor(min / 60), mm = min % 60;
  return hh + ' h ' + String(mm).padStart(2, '0') + ' min';
}

function sumarHoras(hora, h) {
  const [H, M] = hora.split(':').map(Number);
  const total = H * 60 + M + Math.round(h * 60);
  return String(Math.floor(total / 60) % 24).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
}

console.log('=== BARRIDO: todas las cuencas de Córdoba con 70 mm en 6 h ===\n');
const cba = CUENCAS.filter(c => String(c.prov).includes('Córdoba'));
for (const c of cba) {
  const a = evaluarAlertaCuenca(c, escenario(70), c.checkpoints[c.checkpoints.length - 1].lat, c.checkpoints[c.checkpoints.length - 1].lon);
  const calc = calcularCuenca(c, { p24: 70, api5: 40, humedadSuelo: 0.36, hidrograma: false });
  console.log(
    c.id.padEnd(14), c.n.padEnd(34),
    'nivel ' + (a ? a.nivel : 0),
    '| Tc ' + fmtH(calc.tiempos.concentracion_h),
    '| Qp ' + calc.caudal.pico_m3s + ' m3/s',
    a ? '| ' + a.punto.n + ' en ' + fmtH(a.eta_h) : ''
  );
}

const casos = [
  {
    id: 'anisacate', nombre: 'Costa Azul / río Anisacate', fecha: '2026-12-09',
    hora: '15:00', lluviaPrensa: 'alerta naranja 70–120 mm',
    punto: 'Costa Azul', lat: -31.72, lon: -64.39
  },
  {
    id: 'san_antonio', nombre: 'Tala Huasi / río San Antonio', fecha: '2026-12-08',
    hora: '16:00', lluviaPrensa: 'crecida súbita, suba cercana a 1 m',
    punto: 'Tala Huasi', lat: -31.47, lon: -64.57
  }
];

console.log('\n=== EVENTOS REALES DE DICIEMBRE 2026 (escenario 70 mm en 6 h) ===\n');
for (const ev of casos) {
  const c = CUENCAS.find(x => x.id === ev.id);
  if (!c) continue;
  const a = evaluarAlertaCuenca(c, escenario(70), ev.lat, ev.lon);
  console.log(ev.nombre);
  console.log('  fecha de prensa:', ev.fecha, '—', ev.lluviaPrensa);
  if (a) {
    console.log('  aviso nivel', a.nivel, '·', a.titulo, '· AMC', a.amc, '· CN', a.cn_ajustado);
    console.log('  lluvia evento', a.lluvia_evento_mm, 'mm · saturación', a.saturacion_pct + '%');
    console.log('  llegada a', a.punto.n, 'en', fmtH(a.eta_h), '→', sumarHoras(ev.hora, a.eta_h), 'aprox. si la lluvia empieza', ev.hora);
    console.log('  detalle:', a.detalle);
  }
  /* Serie histórica pública: se informa tal cual, para mostrar su límite. */
  try {
    const lats = c.checkpoints.slice(0, 3).map(p => p.lat.toFixed(3)).join(',');
    const lons = c.checkpoints.slice(0, 3).map(p => p.lon.toFixed(3)).join(',');
    const u = 'https://archive-api.open-meteo.com/v1/archive?latitude=' + lats + '&longitude=' + lons +
      '&start_date=' + ev.fecha + '&end_date=' + ev.fecha + '&hourly=precipitation&timezone=America%2FArgentina%2FCordoba';
    const j = await (await fetch(u)).json();
    const list = Array.isArray(j) ? j : [j];
    let max6 = 0;
    for (const x of list) {
      const p = (x.hourly && x.hourly.precipitation) || [];
      for (let i = 0; i + 5 < p.length; i++) {
        const s6 = p.slice(i, i + 6).reduce((s2, v) => s2 + (v || 0), 0);
        if (s6 > max6) max6 = s6;
      }
    }
    console.log('  serie histórica Open-Meteo (reanálisis): máximo 6 h =', max6.toFixed(1), 'mm');
    console.log('  → el reanálisis subestima la lluvia local; por eso la fuente principal deben ser pluviómetros/radar de la cuenca.\n');
  } catch (e) {
    console.log('  (sin serie histórica: ' + e.message + ')\n');
  }
}
