import test from 'node:test';
import assert from 'node:assert/strict';
import { crearCodigo, verificarCodigo } from '../worker/licencias.js';

const SECRET = 'secreto-de-prueba';

test('crear y verificar un código de 60 días', async () => {
  const ahora = Date.UTC(2026, 11, 22, 12, 0, 0);
  const c = await crearCodigo(SECRET, 60, ahora);
  assert.match(c.code, /^ASN-[0-9A-Z]+-[0-9A-F]{10}$/);
  const v = await verificarCodigo(SECRET, c.code, ahora + 1000);
  assert.equal(v.ok, true);
  assert.equal(v.hasta, c.hasta);
  assert.ok(Math.abs(v.hasta - (ahora / 1000 + 60 * 86400)) < 2);
});

test('un código vencido no sirve', async () => {
  const ahora = Date.UTC(2026, 11, 22, 12, 0, 0);
  const c = await crearCodigo(SECRET, 1, ahora);
  const v = await verificarCodigo(SECRET, c.code, ahora + 2 * 86400 * 1000);
  assert.equal(v.ok, false);
  assert.match(v.error, /venció/i);
});

test('código alterado o firma de otro secreto se rechaza', async () => {
  const ahora = Date.now();
  const c = await crearCodigo(SECRET, 60, ahora);
  const partes = c.code.split('-');
  const firmaAlterada = (partes[2][0] === '0' ? '1' : '0') + partes[2].slice(1);
  const cambiado = partes[0] + '-' + partes[1] + '-' + firmaAlterada;
  const cargaAlterada = 'ASN-' + partes[1] + '1-' + partes[2];
  assert.equal((await verificarCodigo(SECRET, cargaAlterada, ahora)).ok, false);
  assert.equal((await verificarCodigo('otro-secreto', c.code, ahora)).ok, false);
  assert.equal((await verificarCodigo(SECRET, 'ASN-MAL-0000000000', ahora)).ok, false);
  assert.equal((await verificarCodigo(SECRET, '', ahora)).ok, false);
  assert.equal((await verificarCodigo(SECRET, cambiado, ahora)).ok, false);
});
