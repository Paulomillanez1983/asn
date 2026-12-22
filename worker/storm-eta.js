/**
 * ASN 4.0 — Tiempo de llegada de una tormenta (nowcast) a un lugar
 *
 * El nowcast publica celdas de tormenta con un vector de movimiento
 * (km/h y rumbo en grados). Acá se proyecta ese vector sobre la dirección
 * tormenta → lugar.
 *
 * Reglas (las mismas que usa la interfaz en src/app.js → stormNow):
 *  - Solo se usa el vector si el nowcast lo marcó como confiable
 *    (`confianza === 'alta'`). Sin vector: no se inventa una hora.
 *  - Si el desvío angular es mayor a 45° la tormenta no viene hacia el lugar.
 *  - Si el lugar está a 25 km o menos y la tormenta no se aleja, se informa
 *    "encima" (overhead) en lugar de una ETA.
 *  - La distancia es geodésica (haversine); la proyección usa el coseno del
 *    ángulo entre el rumbo y la dirección al lugar.
 */

const R_TIERRA_KM = 6371;
const rad = x => x * Math.PI / 180;

export function distanciaKm(aLat, aLon, bLat, bLon) {
  const dLat = rad(bLat - aLat);
  const dLon = rad(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R_TIERRA_KM * Math.asin(Math.sqrt(h));
}

export function rumboEntre(aLat, aLon, bLat, bLon) {
  const y = Math.sin(rad(bLon - aLon)) * Math.cos(rad(bLat));
  const x = Math.cos(rad(aLat)) * Math.sin(rad(bLat)) -
    Math.sin(rad(aLat)) * Math.cos(rad(bLat)) * Math.cos(rad(bLon - aLon));
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

export function diferenciaAngular(a, b) {
  return Math.abs((b - a + 540) % 360 - 180);
}

/**
 * @param {{lat:number, lon:number}} place
 * @param {{lat:number, lon:number, confianza?:string, movimiento?:object}} storm
 * @returns {null | {km:number, etaMin:number|null, overhead:boolean, off:number|null, alta:boolean}}
 */
export function etaForPlace(place, storm) {
  if (!place || !storm) return null;
  const pLat = Number(place.lat), pLon = Number(place.lon);
  const sLat = Number(storm.lat), sLon = Number(storm.lon);
  if (![pLat, pLon, sLat, sLon].every(Number.isFinite)) return null;

  const km = distanciaKm(sLat, sLon, pLat, pLon);
  if (km > 150) return null;

  const m = storm.movimiento || {};
  const kmh = Number(m.kmh);
  const rumbo = m.rumbo == null ? null : Number(m.rumbo);
  const alta = storm.confianza === 'alta' && Number.isFinite(kmh) && kmh > 0 && Number.isFinite(rumbo);

  let off = null;
  if (alta) off = diferenciaAngular(rumboEntre(sLat, sLon, pLat, pLon), rumbo);

  const encima = km <= 25 && (!alta || off <= 90);
  if (encima) {
    return { km: Math.round(km), etaMin: null, overhead: true, off, alta };
  }

  if (!alta || off > 45 || km <= 25) return null;

  const proyeccion = km * Math.cos(off * Math.PI / 180);
  if (!(proyeccion > 0)) return null;

  const etaMin = Math.round(proyeccion / kmh * 60);
  return { km: Math.round(km), etaMin, overhead: false, off, alta };
}

/** Distancia proyectada sobre el rumbo (km), útil para mostrar "viene a X km/h". */
export function distanciaProyectadaKm(place, storm) {
  const r = etaForPlace(place, storm);
  if (!r || r.overhead) return 0;
  const m = storm.movimiento || {};
  return Math.max(0, r.km * Math.cos((r.off || 0) * Math.PI / 180));
}
