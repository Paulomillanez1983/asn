import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cnS, escorrentiaSCS, ajustarCN, grupoSuelo, hortonIntensidad, hortonAcumulada,
  intensidadMmH, kirpichHoras, giandottiHoras, tiempoPico, caudalPicoSCS,
  hidrogramaTriangular, seccionTrapecio, manningQ, caudalTrapecio, tiranteNormal,
  velocidadManning, celeridadCinematica, tiempoViajeHoras, muskingum,
  gumbelAjuste, calcularCuenca, calcularCanal
} from '../worker/hidro-calculo.js';
import { cuencaPorId, canalPorId } from '../worker/cuenca-datos.js';

test('SCS-CN: retención y lluvia efectiva', () => {
  const S = cnS(78);
  assert.ok(Math.abs(S - 71.64) < 0.1, 'S esperada 71,64 mm, dio ' + S);
  const q = escorrentiaSCS(100, 78);
  assert.ok(Math.abs(q - 46.66) < 0.2, 'Q esperada 46,66 mm, dio ' + q);
  assert.equal(escorrentiaSCS(10, 78), 0, 'debajo de Ia no escurre');
  assert.equal(escorrentiaSCS(0, 78), 0);
});

test('corrección por humedad antecedente (AMC)', () => {
  const seco = ajustarCN(78, 10);
  const normal = ajustarCN(78, 35);
  const humedo = ajustarCN(78, 80);
  assert.equal(seco.amc, 'I');
  assert.equal(normal.amc, 'II');
  assert.equal(humedo.amc, 'III');
  assert.ok(seco.cn < 78 && humedo.cn > 78);
  assert.ok(Math.abs(humedo.cn - 89.08) < 0.2, 'CN III ~89,08, dio ' + humedo.cn);
  assert.equal(grupoSuelo(82), 'C');
  assert.equal(grupoSuelo(90), 'D');
});

test('infiltración de Horton', () => {
  assert.equal(hortonIntensidad(20, 5, 0.2, 0), 20);
  const lejos = hortonIntensidad(20, 5, 0.2, 100);
  assert.ok(Math.abs(lejos - 5) < 1e-6);
  const acum = hortonAcumulada(20, 5, 0.2, 1);
  assert.ok(acum > 5 && acum < 20, 'infiltración acumulada en rango: ' + acum);
});

test('IDF simplificada: más intensidad en menos tiempo', () => {
  const i1 = intensidadMmH(100, 1);
  const i6 = intensidadMmH(100, 6);
  assert.ok(i1 > i6);
  assert.ok(Math.abs(intensidadMmH(100, 24) - 100 / 24) < 1e-9);
});

test('tiempos de concentración', () => {
  const k = kirpichHoras(200, 0.0028);
  assert.ok(k > 10 && k < 20, 'Kirpich ~15 h, dio ' + k);
  const g = giandottiHoras(1750, 200, 560);
  assert.ok(g > 15 && g < 35, 'Giandotti ~25 h, dio ' + g);
  assert.ok(tiempoPico(10, 4) > 6);
});

test('hidrograma triangular: pico y volumen', () => {
  const qp = caudalPicoSCS(1000, 30, 8);
  assert.ok(Math.abs(qp - 780) < 1, 'qp esperado 780 m³/s, dio ' + qp);
  const h = hidrogramaTriangular(100, 4, 0.25);
  assert.equal(Math.max(...h.q), 100);
  const area = h.q.reduce((a, b) => a + b, 0) * h.dtH * 3600; // m³
  const esperado = 0.5 * 100 * (2.67 * 4) * 3600;
  assert.ok(Math.abs(area - esperado) / esperado < 0.03, 'volumen del triángulo');
});

test('Manning y tirante normal por bisección', () => {
  const canal = { b: 18, z: 2, n: 0.032, S: 0.0028 };
  const g = seccionTrapecio(18, 2, 2);
  assert.ok(g.area > 0 && g.radio > 0);
  const q = manningQ(0.032, g.area, g.radio, 0.0028);
  assert.ok(q > 50, 'caudal con tirante 2 m: ' + q);
  assert.ok(Math.abs(velocidadManning(0.032, g.radio, 0.0028) - q / g.area) < 1e-9);

  const t = tiranteNormal(canal, 100);
  assert.ok(t.y > 1.5 && t.y < 3, 'tirante para 100 m³/s: ' + t.y);
  assert.ok(Math.abs(caudalTrapecio(canal, t.y) - 100) < 0.5, 'la bisección invierte Manning');
  const chico = tiranteNormal(canal, 1e-6);
  assert.equal(chico.y, 0);
});

test('onda cinemática: celeridad y tiempo de viaje', () => {
  assert.ok(Math.abs(celeridadCinematica(3) - 5) < 1e-9);
  assert.ok(Math.abs(tiempoViajeHoras(100, 5) - 5.5556) < 0.01);
  assert.equal(tiempoViajeHoras(0, 5), null);
});

test('Muskingum atenúa y conserva positividad', () => {
  const inflow = [0, 10, 50, 100, 60, 20, 0];
  const out = muskingum(inflow, { K: 1, X: 0.2, dtH: 0.25 });
  assert.equal(out.length, inflow.length);
  assert.ok(Math.max(...out) <= Math.max(...inflow));
  assert.ok(out.every(v => v >= 0));
  assert.ok(out.every(Number.isFinite));
});

test('Gumbel por momentos', () => {
  const g = gumbelAjuste([10, 20, 30, 40, 50]);
  assert.ok(g);
  assert.equal(g.media, 30);
  assert.ok(Math.abs(g.mu + 0.5772 * g.beta - 30) < 1e-3);
  assert.ok(g.cuantil(100) > g.cuantil(2));
  assert.equal(gumbelAjuste([1]), null);
});

test('cuenca Suquía: cálculo completo coherente', () => {
  const c = cuencaPorId('suquia');
  const r = calcularCuenca(c, { p24: 100, api5: 35, hidrograma: true });
  assert.ok(r);
  assert.equal(r.suelo.amc, 'II');
  assert.ok(r.escorrentia.precipitacion_efectiva_mm > 30);
  assert.ok(r.caudal.pico_m3s > 100);
  assert.ok(r.canal.velocidad_ms > 0.5 && r.canal.velocidad_ms < 10);
  assert.ok(r.canal.celeridad_onda_ms > r.canal.velocidad_ms);
  assert.ok(r.puntos.length >= 2);
  assert.ok(r.puntos[0].llegada_pico_h < r.puntos[r.puntos.length - 1].llegada_pico_h);
  assert.ok(r.hidrograma && r.hidrograma.q.length > 10);
  // el punto "Córdoba capital" debe llegar antes que "Mar Chiquita"
  const cordoba = r.puntos.find(p => /Córdoba/.test(p.name));
  const mar = r.puntos.find(p => /Mar Chiquita/.test(p.name));
  assert.ok(cordoba.llegada_pico_h < mar.llegada_pico_h);
});

test('sin lluvia no se anuncia crecida', () => {
  const r = calcularCuenca(cuencaPorId('suquia'), { p24: 0, api5: 0, hidrograma: false });
  assert.equal(r.escorrentia.precipitacion_efectiva_mm, 0);
  assert.equal(r.caudal.pico_m3s, 0);
  assert.equal(r.hidrograma, null);
});

test('canal maestro: tirante, velocidad y llegada a puntos de control', () => {
  const c = canalPorId('cm-norte');
  const r = calcularCanal(c, { Q: c.Q_design });
  assert.ok(r);
  assert.ok(r.tirante_normal_m > 0);
  assert.ok(r.velocidad_ms > 0.2 && r.velocidad_ms < 6);
  assert.ok(r.puntos.length >= 2);
  assert.ok(r.puntos[0].llegada_h < r.puntos[r.puntos.length - 1].llegada_h);
  const inflow = [0, 5, 10, 18, 14, 8, 2, 0];
  const conTransito = calcularCanal(c, { Q: c.Q_design, hidrograma: inflow, dtH: 0.25 });
  assert.ok(conTransito.transito);
  assert.ok(conTransito.transito.pico_salida <= conTransito.transito.pico_entrada);
});
