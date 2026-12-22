import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = await fs.readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');

test('el delegado de clics incluye todos los atributos accionables', () => {
  const line = APP.split('\n').find(l => l.includes('const t = ev.target.closest'));
  assert.ok(line, 'no se encontró el selector del delegado');
  const handled = new Set();
  for (const m of APP.matchAll(/hasAttribute\('(data-[a-z-]+)'\)/g)) handled.add(m[1]);
  const missing = [...handled].filter(a => !line.includes('[' + a + ']'));
  assert.deepEqual(missing, [], 'atributos fuera del selector (clics muertos): ' + missing.join(', '));
  assert.ok(line.includes('[data-del]'), 'Quitar lugar debe estar en el selector');
});

test('ningún fetch de la app queda sin tiempo límite', () => {
  const raw = APP.match(/(?<![\w.])fetch\(/g) || [];
  assert.equal(raw.length, 1, 'solo el fetch interno de fetchT debería usar fetch directo');
  assert.ok(APP.includes('function fetchT('));
});

test('las claves de lugares inválidos no rompen la carga', () => {
  assert.ok(APP.includes('.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon))'));
});

test('la vista de inicio aísla errores por tarjeta', () => {
  assert.ok(APP.includes("console.error('ASN tarjeta'"));
  assert.ok(APP.includes("console.error('ASN lugar'"));
  assert.ok(APP.includes('S.busy = false;'));
});
