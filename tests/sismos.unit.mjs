import test from 'node:test';
import assert from 'node:assert/strict';
import {
  energiaJoules, energiaTNT, intensidadMMI, nivelSismo, parseUsgs,
  dentroDeArgentina, filtrarRegion, evaluarEvento, resumenSismos
} from '../worker/sismos.js';

const FEED = {
  type: 'FeatureCollection',
  features: [
    {
      id: 'us1',
      properties: { mag: 6.2, place: '30 km E of Mendoza, Argentina', time: 1797900000000, url: 'https://example.org/us1' },
      geometry: { type: 'Point', coordinates: [-68.4, -32.9, 12] }
    },
    {
      id: 'us2',
      properties: { mag: 7.4, place: 'Near coast of central Chile', time: 1797800000000, url: 'https://example.org/us2' },
      geometry: { type: 'Point', coordinates: [-71.6, -30.2, 25] }
    },
    {
      id: 'us3',
      properties: { mag: 4.1, place: 'Japan', time: 1797850000000, url: 'https://example.org/us3' },
      geometry: { type: 'Point', coordinates: [140.2, 36.1, 30] }
    }
  ]
};

test('energía sísmica: Gutenberg-Richter', () => {
  const e6 = energiaJoules(6);
  assert.ok(Math.abs(Math.log10(e6) - 13.8) < 1e-9);
  assert.ok(energiaTNT(e6) > 10000, 'M6 equivale a más de 10 kt de TNT');
  // 1 grado más = 10^1.5 ≈ 31,6 veces más energía
  assert.ok(Math.abs(energiaJoules(7) / energiaJoules(6) - 31.6228) < 0.01);
  assert.equal(energiaJoules(NaN), 0);
});

test('intensidad decrece con la distancia', () => {
  const cerca = intensidadMMI(6, 20, 10);
  const lejos = intensidadMMI(6, 200, 10);
  assert.ok(cerca > lejos);
  assert.ok(cerca >= 1 && cerca <= 12);
});

test('nivel de sismo: magnitud y cercanía', () => {
  assert.equal(nivelSismo({ mag: 3.0, distKm: 100 }), 0);
  assert.ok(nivelSismo({ mag: 5.0, distKm: 30 }) >= 2);
  assert.ok(nivelSismo({ mag: 7.6, distKm: 200 }) >= 4, 'M7.6 a 200 km avisa morada');
  assert.ok(nivelSismo({ mag: 6.6, distKm: 120 }) >= 3);
});

test('USGS parse: normaliza y filtra Argentina', () => {
  const evs = parseUsgs(FEED);
  assert.equal(evs.length, 3);
  assert.equal(evs[0].mag, 6.2);
  assert.equal(evs[0].depthKm, 12);
  const arg = filtrarRegion(evs);
  assert.equal(arg.length, 2, 'Chile central entra en la caja regional; Japón no');
  assert.ok(dentroDeArgentina(evs[0]));
  assert.ok(!dentroDeArgentina(evs[2]));
});

test('evaluación por lugar y resumen', () => {
  const evs = parseUsgs(FEED);
  const mendoza = { lat: -32.89, lon: -68.85 };
  const e = evaluarEvento(evs[0], mendoza);
  assert.ok(e.distKm > 0 && e.distKm < 100);
  assert.ok(e.mmi > 0);
  assert.ok(e.energiaJ > 0);
  const r = resumenSismos(evs, mendoza);
  assert.ok(r.ok);
  assert.ok(r.level >= 1);
  assert.ok(r.evento);
  assert.ok(r.eventos.length >= 1);
});

test('un sismo lejano no genera alerta', () => {
  const evs = parseUsgs({ features: [FEED.features[2]] });
  const r = resumenSismos(evs, { lat: -31.42, lon: -64.19 });
  assert.equal(r.level, 0);
  assert.equal(r.evento, null);
});
