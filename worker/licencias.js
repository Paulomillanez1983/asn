/**
 * ASN 4.0 — Códigos del Plan Colaborador
 *
 * El aporte es manual (transferencia de $20.000 por 60 días). El dueño
 * verifica el comprobante, genera un código y se lo envía a la persona.
 * El código lleva el vencimiento firmado con HMAC-SHA256 usando el secreto
 * LICENSE_SECRET del Worker. El cliente lo canjea en /api/licencia y guarda
 * la fecha de vencimiento. No se guardan datos personales.
 *
 * Formato: ASN-<vencimiento en base36>-<10 hex de la firma>
 */

const enc = new TextEncoder();

function hex(buf) {
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

async function firmar(secret, msg) {
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(String(secret)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(msg));
  return hex(sig).slice(0, 10).toUpperCase();
}

function igualSeguro(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function crearCodigo(secret, dias, ahoraMs) {
  if (!secret) throw new Error('falta LICENSE_SECRET');
  const ahora = Math.floor((Number.isFinite(ahoraMs) ? ahoraMs : Date.now()) / 1000);
  const hasta = ahora + Math.round(Math.max(1, Math.min(365, Number(dias) || 60)) * 86400);
  const payload = hasta.toString(36).toUpperCase();
  const sig = await firmar(secret, 'asn-plan:' + payload);
  return { code: 'ASN-' + payload + '-' + sig, hasta };
}

export async function verificarCodigo(secret, code, ahoraMs) {
  if (!secret) return { ok: false, error: 'El servicio de licencias no está configurado.' };
  const m = /^ASN-([0-9A-Z]{1,12})-([0-9A-F]{10})$/i.exec(String(code || '').trim());
  if (!m) return { ok: false, error: 'El código no tiene el formato correcto.' };
  const payload = m[1].toUpperCase();
  const sig = m[2].toUpperCase();
  const esperado = await firmar(secret, 'asn-plan:' + payload);
  if (!igualSeguro(sig, esperado)) return { ok: false, error: 'Código inválido.' };
  const hasta = parseInt(payload, 36);
  if (!Number.isFinite(hasta)) return { ok: false, error: 'Código inválido.' };
  const ahora = Math.floor((Number.isFinite(ahoraMs) ? ahoraMs : Date.now()) / 1000);
  if (hasta <= ahora) return { ok: false, error: 'El código ya venció.' };
  return { ok: true, hasta };
}
