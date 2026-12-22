# Sismos

Módulo nuevo (`worker/sismos.js`). El repositorio no tenía ninguna parte de
sismos; se incorporó junto con el aviso correspondiente.

## Fuente

- **EMSC** — feed público GeoJSON de `seismicportal.eu` (últimos 7 días,
  M≥2,5, caja regional). Se combina con USGS y se deduplica por ventana de
  2 minutos y posición redondeada para no repetir el mismo sismo.
- **USGS** — Feeds públicos GeoJSON, sin clave:
  - `summary/2.5_day.geojson` (sismos recientes, mundo)
  - `summary/4.5_week.geojson` (sismos significativos de la semana)
- Se filtran los eventos de la caja regional de Argentina:
  lat −56,5…−21,0 · lon −75,5…−51,5 (incluye Chile y el Pacífico cercano).

## Cálculos

| Cálculo | Fórmula |
|---|---|
| Distancia epicentral | haversine, R = 6371 km |
| Energía irradiada | `log10(E[J]) = 4,8 + 1,5·M` (Gutenberg–Richter) |
| Equivalente TNT | `E / 4,184·10⁹` toneladas |
| Intensidad estimada (MMI) | `I = 1,5·M − 3,0·log10(R) + 2,2`, con `R = √(d² + h²)` |
| Nivel ASN | I ≥ 8,0 → 4 · I ≥ 6,2 → 3 · I ≥ 4,8 → 2 · I ≥ 3,2 → 1 |

Pisos por magnitud y cercanía (para que un sismo grande cerca no quede
subestimado por la atenuación): M ≥ 7,5 y d ≤ 250 km → 4; M ≥ 7,0 y d ≤ 250 km
→ 3; M ≥ 6,5 y d ≤ 150 km → 3; M ≥ 5,5 y d ≤ 100 km → 2; M ≥ 4,5 y d ≤ 50 km → 1.

### Calibración con eventos reales

El término `+2,2` y los umbrales se ajustaron contra estos casos
(`tests/sismos-calibracion.unit.mjs`). Los niveles son una decisión de
producto; no son un dictamen oficial.

| Evento de referencia | M | Dist. | MMI estimada | Nivel |
|---|---:|---:|---:|---:|
| 1944 San Juan | 7,0 | 20 km | 8,2 | 4 |
| 1977 Caucete (San Juan) | 7,4 | 90 km | 7,4 | 3 |
| 2010 Chile (Mendoza) | 8,8 | 300 km | 8,0 | 4 |
| 2006 Mendoza | 5,8 | 40 km | 6,0 | 2–3 |
| M5,0 lejano (Córdoba) | 5,0 | 657 km | 1,3 | 0 |
| M4,0 cercano | 4,0 | 30 km | 3,7 | 1 |
| M6,0 a 200 km | 6,0 | 200 km | 4,3 | 1–2 |

`percepcionSismo(mmi)` traduce la intensidad a "No sentido / Leve / Sentido /
Fuerte / Muy fuerte" y viaja en la respuesta de la API como `percepcion`.

> La atenuación es una aproximación empírica de trabajo para Sudamérica.
> **No es un dictamen oficial de INPRES ni del SSN.** Los datos de origen sí
> son del USGS. Un sismo es un hecho ya registrado, no una predicción.

## API

`GET /api/sismos?lat=&lon=` → `{ ok, level, evento, eventos[], n, fuente, at }`.

- `ok:false` si los feeds no respondieron: **no hay dato ≠ no hubo sismos**.
- Caché HTTP 10 minutos; rate limit 120/10 min por IP.
- El Worker también evalúa sismos en el cron y envía push con tag
  `quake-<lugar>` (convive con clima y crecida; mismo tag = actualización).

## Interfaz

- `fetchSismos(p)` en `src/app.js` (9.ª consulta del refresco).
- `quakeInfo(q)` genera la alerta; se apila o lidera según jerarquía
  (ver `docs/ALERTAS.md`).
- Texto: magnitud, distancia, profundidad, intensidad MMI y acción de
  autoprotección. No ordena evacuar.

## Tercera fuente: GEOFON (GFZ Potsdam)
- Se agregó el 22/12/2026: FDSN en formato texto, últimos 7 días, magnitud ≥ 2,5, caja de Argentina.
- Aporta eventos regionales chicos (mb 3–4) que USGS y EMSC no publican; en una corrida real sumó 12 eventos nuevos sobre 105.
- Deduplicación: misma ventana de 2 minutos y posición redondeada a 0,1°, igual que EMSC.
- El campo `fuente` de cada evento ahora dice USGS, EMSC o GEOFON y se usa en las notificaciones.
- IRIS/EarthScope devolvió 'This service has been retired' (404) y no se usa.

