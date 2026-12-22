# Fuentes oficiales y cómo se actualizan

Estado al 22/12/2026. Todo lo que sigue es público, sin clave, y se consulta desde el Worker o desde scripts del repo.

## 1. Cartografía oficial de cuencas — APRHI / IDECOR

- Portal: https://portal-aprhi.opendata.arcgis.com (PIHC)
- Servicio: `https://services1.arcgis.com/atxllciEI8CHWvwW/arcgis/rest/services/UGHvista_pulica/FeatureServer`
- Capa: **Unidades de Gestión Hídrica (UGH)** — 81 polígonos oficiales con código, sistema, cuenca y superficie.
- Otras capas públicas de la misma organización:
  - `Cuencas_HidrográficasPUBLICA` (cuencas interprovinciales, 6)
  - `Subcuencas_Embalses_Vista_Radar` (71)
  - `Cursos_2021_Vista_Publica` (4.302 cursos de agua)
  - `Embalses_1` (27)
  - `Estaciones_meteorologicas_CBA_SH_PUB` (235 estaciones, con subcuenca y UGH declaradas)
  - `Punto_de_medición_de_niveles_(vista)` (79 limnimétricas)
- En el repo: `scripts/bajar-ugh-aprhi.mjs` baja la capa, simplifica a 0,003° (~300 m) y genera `worker/ugh-datos.js` (80 unidades con anillo; una viene sin geometría en la fuente).
- Uso:
  - `worker/ugh.js` → `ughDePunto(lon, lat)` devuelve `{ codigo, sistema, cuenca, codigo_cuenca, area_km2 }`.
  - `GET /api/ugh?lat=&lon=` → unidad del punto; `GET /api/ugh` → catálogo completo.
  - `GET /api/cuenca` incluye `ugh_oficial` y el detalle de la app muestra la UGH oficial bajo "Ver detalles".
- **Límite conocido:** los polígonos de trabajo de `worker/cuenca-datos.js` siguen usándose para el cálculo de tránsito y para filtrar pluviómetros de cuencas serranas pequeñas (Anisacate, Yuspe, Cosquín…), porque la UGH oficial agrupa sistemas enteros y es más gruesa. La UGH es la referencia administrativa; no reemplaza el polígono de cálculo.

## 2. Pluviómetros e hidrometría

- Lectura viva: `Estaciones_ultimamedicion_Publico` (misma organización), con `Precipitacion`, `Nivel`, `HorasSinRegistro`, `UltimaActualizacion` y `UnidadGestionHidrico`. Es la que alimenta `/api/cuenca` (`red`, `lluvia`, `nivel`) y el acumulador horario.
- Catálogo oficial de respaldo: `Estaciones_meteorologicas_CBA_SH_PUB` (235 estaciones, marca `SI/NO` por variable). Sirve para saber cuántas estaciones existen por UGH aunque no estén informando.
- INA A5: estaciones y series históricas de nivel (`alerta.ina.gob.ar`). Las series históricas de precipitación consultadas devolvieron vacío en varias variables; por eso la calibración de lluvia usa ERA5 y no pluviómetros locales.

## 3. Sismicidad

- USGS GeoJSON (dos feeds: 2.5+ diario y 4.5+ semanal).
- EMSC / seismicportal.eu (FDSN, últimos 7 días, magnitud ≥ 2,5).
- **GEOFON (GFZ Potsdam)** — agregado el 22/12/2026: `https://geofon.gfz-potsdam.de/fdsnws/event/1/query?format=text&...`. Aporta eventos regionales chicos (mb 3–4) que USGS y EMSC no publican. Se deduplica por ventana de 2 minutos y posición redondeada a 0,1°.
- IRIS/EarthScope: su servicio de eventos respondió «This service has been retired» (HTTP 404); no se usa.
- SSN / INPRES no ofrecen un feed público estable documentado; sigue siendo una brecha.

## 4. Cómo refrescar los datos oficiales

```powershell
node scripts/bajar-ugh-aprhi.mjs   # regenera worker/ugh-datos.js desde APRHI
npm run test:unit
npm run build
npx wrangler deploy
```

## 5. Qué NO resuelve esto todavía

- Series históricas locales de precipitación por cuenca (para validar umbrales con eventos reales).
- Modelación de compuertas, reservorios y derivaciones: la capa `Embalses_1` tiene volumen y superficie, pero no el régimen de operación.
- Feed sísmico oficial argentino (SSN/INPRES).
- Validación contra varios eventos: requiere series oficiales de nivel y lluvia, no solo ERA5.
