/**
 * Genera un código del Plan Colaborador (por defecto 60 días) desde la
 * terminal del dueño. Usa la clave de dueño guardada en .owner-key.txt y el
 * endpoint /api/licencia/generar del Worker en producción.
 *
 * Uso: node scripts/licencia.mjs [dias] [url]
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dias = Number(process.argv[2]) || 60;
const base = (process.argv[3] || 'https://asn.asn-clima.workers.dev').replace(/\/$/, '');
const key = (await fs.readFile(path.join(ROOT, '.owner-key.txt'), 'utf8')).trim();

const r = await fetch(base + '/api/licencia/generar', {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-owner-key': key },
  body: JSON.stringify({ dias })
});
const j = await r.json();
if (!j.ok) {
  console.error('No se pudo generar:', j.error || r.status);
  process.exit(1);
}
console.log('Código:', j.code);
console.log('Vence:', j.hasta, '(' + j.dias + ' días)');
