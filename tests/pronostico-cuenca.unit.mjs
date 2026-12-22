import test from 'node:test';
import assert from 'node:assert/strict';
import { CUENCAS } from '../worker/cuenca-datos.js';
import {
  parseSerie, resumenPronostico, pronosticoCuenca, nivelPorLluvia, evaluarAlertaCuenca
} from '../worker/pronostico-cuenca.js';
import { amcPorHumedad } from '../worker/hidro-calculo.js';

const AHORA = Date.UTC(2026, 11, 10, 15, 0, 0);

function serie({ lluvia = 0, lluvia3h = 0, humedad = 0.25 } = {}) {
  const time = [], precipitation = [], sm0 = [], sm1 = [];
  for (let k = -168; k < 48; k++) {
    const d = new Date(AHORA + k * 3600000);
    time.push(d.toISOString().slice(0, 16));
    let p = 0;
    if (k >= -12 && k < 0) p += lluvia / 12;
    if (k >= 0 && k < 3) p += lluvia3h / 3;
    precipitation.push(p);
    sm0.push(humedad);
    sm1.push(humedad);
  }
  return { hourly: { time, precipitation, soil_moisture_0_to_7cm: sm0, soil_moisture_7_to_28cm: sm1 } };
}

test('parseSerie resume lluvia previa, pronosticada y humedad', () => {
  const s = parseSerie(serie({ lluvia: 36, lluvia3h: 60, humedad: 0.34 }), AHORA);
  assert.equal(s.lluvia5d_mm, 36);
  assert.equal(s.lluvia6h_mm, 60);
  assert.equal(s.lluvia24h_futura_mm, 60);
  assert.equal(s.humedad, 0.34);
});

test('AMC por humedad y umbrales de lluvia', () => {
  assert.equal(amcPorHumedad(0.15), 'I');
  assert.equal(amcPorHumedad(0.27), 'II');
  assert.equal(amcPorHumedad(0.38), 'III');
  assert.equal(nivelPorLluvia(10, 'II'), 0);
  assert.equal(nivelPorLluvia(30, 'II'), 1);
  assert.equal(nivelPorLluvia(55, 'II'), 2);
  assert.equal(nivelPorLluvia(85, 'II'), 3);
  assert.equal(nivelPorLluvia(120, 'II'), 4);
  // suelo saturado baja el umbral efectivo
  assert.equal(nivelPorLluvia(45, 'III'), 2);
  assert.equal(nivelPorLluvia(45, 'I'), 1);
});

test('pronosticoCuenca consulta Open-Meteo para cualquier cuenca', async () => {
  let url = null;
  const fetchMock = async u => {
    url = u;
    return { ok: true, json: async () => [serie({ lluvia: 20, lluvia3h: 30, humedad: 0.3 }), serie({ lluvia: 30, lluvia3h: 45, humedad: 0.32 })] };
  };
  const c = CUENCAS.find(x => x.id === 'anisacate');
  const p = await pronosticoCuenca(c, fetchMock, AHORA);
  assert.match(url, /api\.open-meteo\.com/);
  assert.match(url, /soil_moisture_0_to_7cm/);
  assert.equal(p.ok, true);
  assert.equal(p.lluvia6h_mm, 45);
  assert.equal(p.lluvia5d_mm, 30);
  assert.ok(p.humedad > 0.3);
});

test('evaluarAlertaCuenca funciona para TODAS las cuencas de Córdoba', () => {
  const pron = { ok: true, lluvia6h_mm: 95, lluvia24h_futura_mm: 120, lluvia5d_mm: 60, humedad: 0.40, saturacion_pct: 89 };
  const cba = CUENCAS.filter(c => String(c.prov).includes('Córdoba'));
  assert.ok(cba.length >= 11, 'cuencas de Córdoba en el registro: ' + cba.length);
  for (const c of cba) {
    const a = evaluarAlertaCuenca(c, pron, -31.72, -64.39);
    assert.ok(a, c.id + ' sin alerta');
    assert.equal(a.cuenca_id, c.id);
    assert.ok(a.nivel >= 2, c.id + ' nivel ' + a.nivel);
    assert.ok(a.eta_h > 0, c.id + ' sin tiempo de llegada');
    assert.ok(a.punto && a.punto.n, c.id + ' sin punto de llegada');
    assert.match(a.detalle, /mm/);
  }
});

test('Anisacate: el aviso llega a Costa Azul con tiempo', () => {
  const c = CUENCAS.find(x => x.id === 'anisacate');
  const pron = { ok: true, lluvia6h_mm: 95, lluvia24h_futura_mm: 120, lluvia5d_mm: 60, humedad: 0.40, saturacion_pct: 89 };
  const a = evaluarAlertaCuenca(c, pron, -31.72, -64.39);
  assert.ok(a);
  assert.ok(a.punto.n === 'Costa Azul' || a.punto.n === 'Anisacate', 'punto: ' + (a.punto && a.punto.n));
  assert.ok(a.eta_h > 0.5, 'eta ' + a.eta_h);
  assert.equal(a.amc, 'III');
});

test('San Antonio: el aviso llega a Tala Huasi', () => {
  const c = CUENCAS.find(x => x.id === 'san_antonio');
  const pron = { ok: true, lluvia6h_mm: 80, lluvia24h_futura_mm: 100, lluvia5d_mm: 45, humedad: 0.36, saturacion_pct: 80 };
  const a = evaluarAlertaCuenca(c, pron, -31.47, -64.57);
  assert.ok(a);
  assert.ok(a.punto && a.punto.n === 'Tala Huasi', 'punto: ' + (a.punto && a.punto.n));
  assert.ok(a.nivel >= 3);
  assert.ok(a.eta_h > 0);
});

test('umbrales calibrados por cuenca (Gumbel 2/5/10/25 años)', async () => {
  const { UMBRALES_LLUVIA } = await import('../worker/umbrales-datos.js');
  const cba = CUENCAS.filter(c => String(c.prov).includes('Córdoba'));
  for (const c of cba) {
    const u = UMBRALES_LLUVIA[c.id];
    assert.ok(u, c.id + ' sin umbrales calibrados');
    assert.equal(u.umbrales.length, 4);
    for (let i = 1; i < 4; i++) assert.ok(u.umbrales[i] > u.umbrales[i - 1], c.id + ' umbrales no crecientes');
  }
  const an = UMBRALES_LLUVIA.anisacate.umbrales;
  assert.equal(nivelPorLluvia(an[0] + 1, 'II', an), 1);
  assert.equal(nivelPorLluvia(an[1] + 1, 'II', an), 2);
  assert.equal(nivelPorLluvia(an[2] + 1, 'II', an), 3);
  assert.equal(nivelPorLluvia(an[3] + 1, 'II', an), 4);
});
