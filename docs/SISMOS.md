# Sismos

Módulo nuevo (`worker/sismos.js`). El repositorio no tenía ninguna parte de
sismos; se incorporó junto con el aviso correspondiente.

## Fuente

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
| Intensidad estimada (MMI) | `I = 1,5·M − 3,0·log10(R) + 3,0`, con `R = √(d² + h²)` |
| Nivel ASN | I ≥ 8 → 4 · I ≥ 6,5 → 3 · I ≥ 5,2 → 2 · I ≥ 3,8 → 1 |

Pisos por magnitud y cercanía (para que un sismo grande cerca no quede
subestimado por la atenuación): M ≥ 7,5 y d ≤ 250 km → 4; M ≥ 6,5 y d ≤ 150 km
→ 3; M ≥ 5,5 y d ≤ 100 km → 2; M ≥ 4,5 y d ≤ 50 km → 1.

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
