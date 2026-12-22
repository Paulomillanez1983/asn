# Auditoría funcional (diciembre 2026)

Revisión de los flujos completos de la app, no solo de los módulos nuevos.

## Fallos encontrados y corregidos

| # | Síntoma | Causa raíz | Corrección |
|---|---|---|---|
| 1 | En Ajustes → Tus lugares, "Quitar" no hacía nada | El selector de `closest()` del delegado de clics no incluía `[data-del]`; el handler nunca llegaba a la rama de borrado | Se agregaron **todos** los atributos accionables al selector |
| 2 | No se podía elegir un resultado de búsqueda para agregar un lugar | Faltaba `[data-pick]` en el mismo selector | Corregido |
| 3 | No se podía elegir el tipo de lugar (Casa/Trabajo/…) al agregar | Faltaba `[data-kind]` | Corregido |
| 4 | Varias acciones más quedaban "muertas" (feedback, pedir aviso, toggles de demo, `data-open` del menú) | Faltaban `[data-ans]`, `[data-ask]`, `[data-wind]`, `[data-phen]`, `[data-hydro]`, `[data-open]`, `[data-closemenu]`, `[data-closesupport]` | Todas incluidas en el selector |
| 5 | La app quedaba "tildada" al inicio, skeleton eterno | Ningún `fetch` tenía tiempo límite; una conexión colgada dejaba `Promise.allSettled` sin resolver y `S.busy` trabado para siempre | `fetchT()` con `AbortController` (9 s) en todas las consultas; `refresh()` con `try/catch/finally` que siempre libera `S.busy` |
| 6 | La tarjeta tardaba en aparecer aunque el clima ya estuviera listo | `refresh()` esperaba a las 9 fuentes (incluido sismos/USGS y hidrología) antes de la primera pintura | Carga en dos fases: clima/ensemble pinta primero; sol, río, cuenca, Brasil, dictamen y sismos se aplican cuando llegan |
| 7 | "Sin río ni arroyo cerca" aparecía antes de consultar ríos | Sin estado intermedio | `hydroPending` muestra "Consultando ríos y arroyos cercanos…" |
| 8 | Con red lenta, la app podía quedar en blanco | El Service Worker esperaba `fetch()` sin timeout para navegación y estáticos | `fetchTimeout()` 6 s con respaldo de caché; instalación tolerante a un recurso faltante |
| 9 | Un lugar con datos viejos/inválidos podía romper toda la vista | `load()` aceptaba `lat/lon` no numéricos; `heroHtml` sin aislamiento | Se filtran lugares inválidos; cada tarjeta se renderiza con `try/catch` y error local |
| 10 | "Borrar todo" dejaba estado en memoria | `wipe` no limpiaba `rivers/track/aseen` | Limpieza completa |
| 11 | Al quitar un lugar quedaban estados de alerta | No se borraban `aseen/rivers/track` | Limpieza al borrar |

## Red de seguridad agregada

- `tests/clickables.unit.mjs`: verifica que **todo** atributo `data-*` manejado por el delegado esté en el selector, que no haya `fetch()` sin timeout y que existan los aislamientos de error.
- `tests/regressions.spec.js`: borrar lugar desde el menú real, agregar lugar por búsqueda eligiendo tipo, y consulta colgada que no traba la app.
- `scripts/perf-check.mjs`: mide arranque real (tiempo a primera tarjeta y a dato completo).
- `npm run test:unit`: 38 pruebas.
- `npm run perf`: chequeo de arranque contra producción.

## Medición de arranque (producción)

Con un lugar guardado en Córdoba y datos reales:

- Primera tarjeta visible: **~0,8–1,5 s**
- Datos auxiliares completos (río, cuenca, sismos): **~6 s**
- Errores de página: **0**

## Cómo se probó

- Suite E2E completa (43 pruebas) contra el build local y contra producción.
- Pruebas unitarias de cálculo hidrológico, sismos, cuencas, ETA de tormenta y estáticos.
- Revisión estática con `oxlint` (0 errores; solo variables sin usar).
