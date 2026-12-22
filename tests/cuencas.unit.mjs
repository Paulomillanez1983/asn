import test from 'node:test';
import assert from 'node:assert/strict';
import { CUENCAS, CANALES, cuencaPorId, canalPorId } from '../worker/cuenca-datos.js';
import { NIVEL_CUENCA } from '../worker/nivel-datos.js';
import { calcularCuenca, calcularCanal } from '../worker/hidro-calculo.js';

function enAnillo(lon, lat, anillo) {
  let dentro = false;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const xi = anillo[i][0], yi = anillo[i][1];
    const xj = anillo[j][0], yj = anillo[j][1];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}
function cuencaDe(lat, lon) {
  for (const c of CUENCAS) for (const r of c.r) if (enAnillo(lon, lat, r)) return c;
  return null;
}

test('las cuencas tienen id único, nombre y polígono válido', () => {
  const ids = new Set();
  for (const c of CUENCAS) {
    assert.ok(c.id && !ids.has(c.id), 'id duplicado o vacío: ' + c.id);
    ids.add(c.id);
    assert.ok(c.n && c.n.length > 3, 'nombre: ' + c.id);
    assert.ok(c.area > 0 && c.L_km > 0 && c.S > 0 && c.cn >= 50, 'parámetros: ' + c.id);
    assert.ok(Array.isArray(c.r) && c.r.length >= 1 && c.r[0].length >= 3, 'anillo: ' + c.id);
    for (const [lon, lat] of c.r[0]) {
      assert.ok(lon > -76 && lon < -51 && lat > -56 && lat < -21, `coordenada fuera de Argentina en ${c.id}: ${lon},${lat}`);
    }
  }
  assert.ok(CUENCAS.length >= 15);
});

test('ciudades de Córdoba caen en su cuenca', () => {
  const casos = [
    ['Córdoba capital', -31.42, -64.19, 'suquia'],
    ['Carlos Paz', -31.42, -64.50, 'suquia'],
    ['Villa María', -32.41, -63.24, 'ctalamochita'],
    ['Río Cuarto', -33.13, -64.35, 'chocancharava'],
    ['Cruz del Eje', -30.73, -64.80, 'cruzdel_eje'],
    ['Villa Dolores', -31.95, -65.20, 'sauces'],
    ['Deán Funes', -30.42, -64.35, 'dulce']
  ];
  for (const [nombre, lat, lon, esperado] of casos) {
    const c = cuencaDe(lat, lon);
    assert.ok(c, 'sin cuenca para ' + nombre);
    assert.equal(c.id, esperado, `${nombre} cayó en ${c.id}`);
  }
});

test('todas las cuencas de Córdoba tienen parámetros de nivel', () => {
  for (const c of CUENCAS.filter(x => x.prov.includes('Córdoba'))) {
    const n = NIVEL_CUENCA[c.id];
    assert.ok(n, 'sin NIVEL_CUENCA para ' + c.id);
    assert.ok(n.normal_m >= 0 && n.rise_min_m > 0 && n.rise_max_m >= n.rise_min_m);
    assert.ok(n.c_bajo > 0 && n.c_alto >= n.c_bajo && n.area_km2 > 0);
  }
});

test('todos los canales maestros tienen geometría hidráulica', () => {
  assert.ok(CANALES.length >= 8);
  for (const c of CANALES) {
    assert.ok(c.id && c.nombre && c.b > 0 && c.z > 0 && c.n && c.S > 0);
    assert.equal(typeof c.n, 'number', 'n de Manning numérico en ' + c.id);
    assert.ok(c.L_km > 0 && c.Q_design > 0);
    assert.ok(Array.isArray(c.checkpoints) && c.checkpoints.length >= 2);
    assert.ok(cuencaPorId(c.cuenca), 'cuenca inexistente para canal ' + c.id);
  }
  assert.equal(canalPorId('cm-norte').id, 'cm-norte');
  assert.equal(canalPorId('no-existe'), null);
});

test('cálculo de todas las cuencas no produce NaN', () => {
  for (const c of CUENCAS) {
    const r = calcularCuenca(c, { p24: 60, api5: 35, hidrograma: false });
    assert.ok(r, 'sin resultado para ' + c.id);
    assert.ok(Number.isFinite(r.caudal.pico_m3s), 'pico NaN en ' + c.id);
    assert.ok(Number.isFinite(r.canal.velocidad_ms), 'velocidad NaN en ' + c.id);
    assert.ok(r.tiempos.concentracion_h > 0, 'tc en ' + c.id);
    assert.ok(r.puntos.every(p => Number.isFinite(p.llegada_pico_h)), 'puntos en ' + c.id);
  }
});

test('cálculo de todos los canales no produce NaN', () => {
  for (const c of CANALES) {
    const r = calcularCanal(c, { Q: c.Q_design });
    assert.ok(Number.isFinite(r.velocidad_ms), 'velocidad NaN en ' + c.id);
    assert.ok(Number.isFinite(r.tiempo_total_h), 'tiempo NaN en ' + c.id);
    assert.ok(r.puntos.every(p => Number.isFinite(p.llegada_h)));
  }
});
