import test from 'node:test';
import assert from 'node:assert/strict';
import { CUENCAS } from '../worker/cuenca-datos.js';
import { relieveCuenca } from '../worker/relieve.js';

test('relieve por DEM: caída y pendiente para cualquier cuenca', async () => {
  const c = CUENCAS.find(x => x.id === 'anisacate');
  const fetchMock = async u => {
    assert.match(u, /api\.open-meteo\.com\/v1\/elevation/);
    return { ok: true, json: async () => ({ elevation: [1300, 700] }) };
  };
  const r = await relieveCuenca(c, fetchMock);
  assert.equal(r.H_m, 600);
  assert.ok(Math.abs(r.S - 600 / 43000) < 1e-5);
  assert.equal(r.elevacion_naciente_m, 1300);
  assert.equal(r.elevacion_salida_m, 700);
});

test('relieve: si la caída es menor a 30 m usa piso de seguridad', async () => {
  const c = CUENCAS.find(x => x.id === 'suquia');
  const r = await relieveCuenca(c, async () => ({ ok: true, json: async () => ({ elevation: [600, 590] }) }));
  assert.equal(r.H_m, 30);
  assert.ok(r.S > 0);
});

test('relieve: respuesta inválida devuelve null', async () => {
  const c = CUENCAS.find(x => x.id === 'suquia');
  assert.equal(await relieveCuenca(c, async () => ({ ok: true, json: async () => ({}) })), null);
  await assert.rejects(() => relieveCuenca(c, async () => ({ ok: false, status: 500 })));
});
