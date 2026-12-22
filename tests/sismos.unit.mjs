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

import { parseEmsc, leerSismos, emscUrl } from '../worker/sismos.js';

test('parseEmsc normaliza eventos de EMSC', () => {
  const json = { features: [{ properties: { unid: 'e1', mag: 4.5, flynn_region: 'CÓRDOBA, ARGENTINA', time: '2026-12-10T15:00:00Z', lat: -31.4, lon: -64.2, depth: 12 }, geometry: { coordinates: [-64.2, -31.4, 12] } }] };
  const ev = parseEmsc(json)[0];
  assert.equal(ev.id, 'e1');
  assert.equal(ev.mag, 4.5);
  assert.equal(ev.place, 'CÓRDOBA, ARGENTINA');
  assert.equal(ev.depthKm, 12);
  assert.equal(ev.fuente, 'EMSC');
  assert.ok(ev.time > 0);
});

test('leerSismos combina USGS + EMSC y deduplica el mismo sismo', async () => {
  const t = Date.UTC(2026, 11, 22, 6, 0, 0);
  const usgs = { features: [{ id: 'u1', properties: { mag: 4.5, place: 'Córdoba, Argentina', time: t, url: 'https://example.org/u1' }, geometry: { coordinates: [-64.2, -31.4, 10] } }] };
  const emsc = { features: [{ properties: { unid: 'e1', mag: 4.6, flynn_region: 'CÓRDOBA, ARGENTINA', time: new Date(t + 1000).toISOString(), lat: -31.41, lon: -64.19, depth: 10 } }] };
  const fetchImpl = async u => ({ ok: true, json: async () => (u.includes('seismicportal') ? emsc : usgs) });
  const r = await leerSismos({ fetchImpl });
  assert.equal(r.ok, true);
  assert.equal(r.eventos.length, 1, 'el mismo sismo no debe duplicarse');
  assert.equal(r.eventos[0].id, 'u1');
  assert.match(emscUrl(t), /seismicportal\.eu/);
});

import { parseGeofon, geofonUrl } from '../worker/sismos.js';

test('parseGeofon normaliza el texto FDSN con hora UTC', () => {
  const txt = '#EventID|Time|Latitude|Longitude|Depth/km|Author|Catalog|Contributor|ContributorID|MagType|Magnitude|MagAuthor|EventLocationName|EventType\n' +
    'gfz2026zgeo|2026-12-22T06:24:06.37|-23.84|-66.86|206.0|||GFZ|gfz2026zgeo|mb|4.14||Jujuy Province, Argentina|earthquake\n' +
    'linea rota sin campos\n';
  const ev = parseGeofon(txt);
  assert.equal(ev.length, 1);
  assert.equal(ev[0].id, 'gfz2026zgeo');
  assert.equal(ev[0].mag, 4.14);
  assert.equal(ev[0].lat, -23.84);
  assert.equal(ev[0].depthKm, 206);
  assert.equal(ev[0].place, 'Jujuy Province, Argentina');
  assert.equal(ev[0].fuente, 'GEOFON');
  assert.equal(ev[0].time, Date.parse('2026-12-22T06:24:06.37Z'), 'la hora se interpreta como UTC');
  assert.match(geofonUrl(Date.UTC(2026, 11, 22)), /geofon\.gfz-potsdam\.de.*format=text/);
});

test('GEOFON agrega eventos que USGS y EMSC no traen', async () => {
  const t = Date.UTC(2026, 11, 22, 6, 0, 0);
  const usgs = { features: [] };
  const emsc = { features: [] };
  const geofon = 'gfz1|2026-12-22T05:00:00.00|-31.40|-64.20|12.0|||GFZ|gfz1|mb|3.2||Córdoba, Argentina|earthquake';
  const fetchImpl = async u => ({
    ok: true,
    json: async () => (u.includes('seismicportal') ? emsc : usgs),
    text: async () => geofon
  });
  const r = await leerSismos({ fetchImpl });
  assert.equal(r.ok, true);
  assert.equal(r.eventos.length, 1);
  assert.equal(r.eventos[0].fuente, 'GEOFON');
});
