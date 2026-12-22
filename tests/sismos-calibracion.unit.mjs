import test from 'node:test';
import assert from 'node:assert/strict';
import { intensidadMMI, nivelSismo, percepcionSismo } from '../worker/sismos.js';

/**
 * Tabla de calibración con eventos reales de Argentina y Chile.
 * Los niveles esperados son una referencia de producto (cuándo avisar),
 * no una intensidad oficial de INPRES/SSN.
 * Distancias aproximadas al epicentro desde la ciudad de referencia.
 */
const CASOS = [
  { nombre: '1944 San Juan M7,0 · 20 km', mag: 7.0, dist: 20, prof: 25, min: 4, max: 4 },
  { nombre: '1977 Caucete M7,4 · 90 km (San Juan)', mag: 7.4, dist: 90, prof: 30, min: 3, max: 4 },
  { nombre: '2010 Chile M8,8 · 300 km (Mendoza)', mag: 8.8, dist: 300, prof: 30, min: 3, max: 4 },
  { nombre: '2006 Mendoza M5,8 · 40 km', mag: 5.8, dist: 40, prof: 15, min: 2, max: 3 },
  { nombre: 'M5,0 lejano · 657 km (Córdoba)', mag: 5.0, dist: 657, prof: 10, min: 0, max: 0 },
  { nombre: 'M4,0 cercano · 30 km', mag: 4.0, dist: 30, prof: 10, min: 1, max: 2 },
  { nombre: 'M6,0 a 200 km', mag: 6.0, dist: 200, prof: 10, min: 1, max: 2 }
];

test('calibración sísmica con eventos reales', () => {
  for (const c of CASOS) {
    const I = intensidadMMI(c.mag, c.dist, c.prof);
    const lv = nivelSismo({ mag: c.mag, distKm: c.dist, mmi: I });
    assert.ok(lv >= c.min && lv <= c.max,
      `${c.nombre}: I=${I.toFixed(2)} nivel=${lv} esperado ${c.min}–${c.max}`);
  }
});

test('un M5 a 657 km no se convierte en alerta (no se siente)', () => {
  const I = intensidadMMI(5.0, 657, 10);
  assert.ok(I < 3.2, 'MMI esperada baja: ' + I);
  assert.equal(nivelSismo({ mag: 5.0, distKm: 657, mmi: I }), 0);
  assert.equal(percepcionSismo(I), 'No sentido');
});

test('percepción en palabras', () => {
  assert.equal(percepcionSismo(2), 'No sentido');
  assert.equal(percepcionSismo(4), 'Leve');
  assert.equal(percepcionSismo(5.5), 'Sentido');
  assert.equal(percepcionSismo(6.5), 'Fuerte');
  assert.equal(percepcionSismo(8.5), 'Muy fuerte');
});
