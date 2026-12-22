import test from 'node:test';
import assert from 'node:assert/strict';
import { etaForPlace, distanciaKm, rumboEntre, diferenciaAngular } from '../worker/storm-eta.js';

const PLACE = { lat: -31.29, lon: -64.30, name: 'Casa' };
const STORM = { lat: -31.29, lon: -64.65, confianza: 'alta', movimiento: { kmh: 60, rumbo: 90 } };

test('distancia y rumbo base', () => {
  const d = distanciaKm(STORM.lat, STORM.lon, PLACE.lat, PLACE.lon);
  assert.ok(d > 30 && d < 36, 'distancia esperada ~33 km, dio ' + d);
  const r = rumboEntre(STORM.lat, STORM.lon, PLACE.lat, PLACE.lon);
  assert.ok(Math.abs(r - 90) < 2, 'rumbo esperado ~90°, dio ' + r);
  assert.equal(diferenciaAngular(10, 350), 20);
});

test('tormenta con vector coherente calcula ETA', () => {
  const r = etaForPlace(PLACE, STORM);
  assert.ok(r);
  assert.equal(r.overhead, false);
  assert.ok(r.etaMin >= 30 && r.etaMin <= 36, 'ETA ~33 min, dio ' + r.etaMin);
  assert.ok(r.km >= 30 && r.km <= 36);
});

test('tormenta que se aleja no genera ETA', () => {
  const r = etaForPlace(PLACE, { ...STORM, movimiento: { kmh: 60, rumbo: 270 } });
  assert.equal(r, null);
});

test('tormenta encima: overhead, sin hora inventada', () => {
  const r = etaForPlace(PLACE, { ...STORM, lat: -31.30, lon: -64.32 });
  assert.ok(r);
  assert.equal(r.overhead, true);
  assert.equal(r.etaMin, null);
});

test('sin confianza alta no se inventa ETA', () => {
  const r = etaForPlace(PLACE, { ...STORM, confianza: 'baja' });
  assert.equal(r, null);
  const enc = etaForPlace(PLACE, { ...STORM, confianza: 'baja', lat: -31.30, lon: -64.32 });
  assert.equal(enc.overhead, true);
});

test('demasiado lejos o datos inválidos devuelven null', () => {
  assert.equal(etaForPlace(PLACE, { ...STORM, lat: -25.0, lon: -64.0 }), null);
  assert.equal(etaForPlace(null, STORM), null);
  assert.equal(etaForPlace(PLACE, { lat: 'x', lon: 'y' }), null);
});
