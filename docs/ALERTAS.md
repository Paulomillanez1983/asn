# Alertas múltiples y jerárquicas

Regla de producto: **una alerta nunca tapa a otra**. En un mismo lugar pueden
convivir clima, crecida, sismo y tormenta en formación. La más grave ocupa la
tarjeta principal (jerarquía) y las demás se muestran debajo como alertas
secundarias. Un aviso del **mismo tipo** en el **mismo lugar** es una
**actualización** del anterior, no una alerta nueva.

## Tipos

| Tipo | Origen | Nivel | Tag de notificación |
|---|---|---|---|
| `clima` | ensemble/pronóstico (lluvia, ráfagas, granizo, nieve, tormenta) | 0–4 | `asn-<placeId>-clima` (app) · `clima-<lugar>` (push) |
| `crecida` | nivel medido INA o modelo GloFAS | 1–4 | `asn-<placeId>-crecida` (app) · `hydro-<lugar>:hydro` (push) |
| `sismo` | USGS (2.5_day + 4.5_week) | 1–4 | `asn-<placeId>-sismo` (app) · `quake-<lugar>` (push) |
| `tormenta` | nowcast (celda con vector) | 1–2 | `asn-<placeId>-tormenta` (app) · `storm-<celda>` (push) |

## Jerarquía

1. Mayor `level` (4 morada → 1 amarilla).
2. A igual nivel: `crecida` > `sismo` > `clima` > `tormenta`.

`placeAlerts(p, d)` (en `src/app.js`) arma la lista ordenada. `levelInfo(d)`
devuelve la primera como tarjeta principal. `alertsStackHtml(...)` renderiza
las restantes en el bloque **"También en este lugar"**. `otherAlertsBanner()`
muestra en la parte superior las alertas que no son la crecida principal.

## Actualización vs. alerta nueva

- La clave de estado es `placeId:tipo` (`S.aseen` en el cliente,
  `rec.hydroLast / rec.quakeLast` en el Worker).
- Si cambia el nivel o el titular del mismo tipo → se envía otra notificación
  con **el mismo tag**. Android/Web Push reemplaza la anterior (`renotify`).
- Si el tipo es distinto → **tag distinto**, las dos conviven en la bandeja.
- Si el nivel vuelve a 0 y la fuente respondió → se envía el aviso de retiro
  con el mismo tag. Si la fuente falló, no se retira nada: no se afirma calma
  sin dato.

## Ejemplo

Casa con lluvia nivel 2 y río en evacuación nivel 3:

- Tarjeta principal: `🌊 Crecida: el agua llegó al nivel de evacuación`
  (clase `hero flood3`).
- Debajo, bloque "También en este lugar":
  - `⛈️ Ojo: lluvia` (clima nivel 2 — no se oculta)
  - `🏚️ Sismo magnitud 6,1` (sismo nivel 2 — si hubiera)
- Notificaciones: `asn-t1-crecida` (nivel 3) y `asn-t1-clima` (nivel 2)
  conviven; si la crecida sube a 4, se actualiza `asn-t1-crecida`.

## Pruebas

- `tests/alerts.spec.js`: convivencia de tres alertas, actualización con el
  mismo tag, sismo como alerta principal y API de cálculo.
- `tests/sismos.unit.mjs`: niveles y energía.
