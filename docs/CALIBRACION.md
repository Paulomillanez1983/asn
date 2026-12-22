# Calibración de umbrales y subcuencas (continuación Fase 2)

## Series históricas usadas

Se consultó la red pública del **INA A5** (`alerta.ina.gob.ar/a5/obs/puntual`).
Las series de **nivel hidrométrico** están disponibles y se usaron para
calibrar las subas de las cuencas serranas.

| Estación | Serie | Registros | p95 | p99 | Máximo | Mayores subas en ≤4 h |
|---|---:|---:|---:|---:|---:|---|
| Anizacate – Santa Ana | Hm4h 38747 | 4.962 | 0,11 m | 0,38 m | 1,02 m | 1,09 / 0,97 / 0,94 / 0,91 / 0,87 m |
| Segundo – Despeñaderos | Hm4h 38815 | 4.962 | 1,59 m | 2,19 m | 4,13 m | 7,11 / 4,40 / 4,39 m (posibles saltos de datum) |
| Tercero – Piedras Moras | Hm4h 38715 | 4.962 | 0,88 m | 1,42 m | 1,47 m | 0,62 / 0,47 / 0,31 m |

Período: 2020-01-01 a 2026-12-22.

### Evento del 9 de diciembre de 2026 (Anisacate – Santa Ana)

```
2026-12-09 11:00  -0,06 m
2026-12-09 15:00  -0,08 m
2026-12-09 19:00  +0,86 m   ← suba de 0,94 m en 4 h
2026-12-09 23:00  +0,60 m
```

Esto confirma el mecanismo del caso Costa Azul: el río estaba calmo a las
15:00 y cuatro horas después había subido casi un metro. La serie valida la
suba máxima usada para la subcuenca Anisacate.

### Límite encontrado

Las series de **precipitación** existen en el catálogo A5 para varias
estaciones INTA de Córdoba (Manfredi, Deán Funes, Villa Dolores, Capilla del
Monte, Hernando, etc.), pero el endpoint público de observaciones devolvió
vacío para esas series (`P`, `Ph`, `P3h`). Por eso la calibración de umbrales
de lluvia con pluviómetros históricos queda pendiente de acceso a la red
provincial/INTA; hasta entonces se usan los umbrales explícitos 25/50/80/120 mm
y la lluvia observada en tiempo real de la red ArcGIS provincial.

## Valores calibrados aplicados

- **Anisacate**: `normal_m` 0,00 · `rise_min_m` 0,50 · `rise_max_m` 1,10 ·
  830 días de registro. Suba del evento (0,94 m) cae dentro del rango.
- **Nuevas subcuencas serranas** con parámetros de nivel y checkpoints:
  - `yuspe` (190 km², 38 km) → La Juntura → Cosquín.
  - `san_francisco` (220 km², 42 km) → La Falda / Valle Hermoso → La Juntura.
  - `cosquin` (130 km², 22 km) → Cosquín → Bialet Massé → San Roque.
  - `panaholma` (320 km², 36 km) → Panaholma → Cura Brochero → juntura Los Sauces.
  - `mina_clavero` (260 km², 32 km) → Mina Clavero → juntura Los Sauces.
- Total del registro: **26 cuencas y subcuencas** (16 de Córdoba + 10 nacionales),
  todas con pronóstico, humedad de suelo, relieve DEM y alerta prevista.

## Próximo paso de calibración

1. Conectar las series históricas de precipitación de INTA/SGA (o la red
   provincial) y recalcular `p95/p99` de lluvia de 3 h y 6 h por cuenca.
2. Ajustar `nivelPorLluvia` por cuenca con esos percentiles.
3. Validar con más eventos de la serie Hm4h de Anizacate, Despeñaderos y
   Piedras Moras.

## Umbrales de lluvia calibrados (6 h)

Método: Open-Meteo Archive (ERA5), 2015-2025, precipitación horaria en la
naciente de cada cuenca de Córdoba; máximo anual de lluvia en 6 h y ajuste
Gumbel. Umbrales = períodos de retorno 2 / 5 / 10 / 25 años:

| Cuenca | Nivel 1 | Nivel 2 | Nivel 3 | Nivel 4 |
|---|---:|---:|---:|---:|
| san_antonio | 30 | 38 | 43 | 49 |
| anisacate | 37 | 52 | 61 | 74 |
| yuspe | 35 | 43 | 48 | 55 |
| san_francisco | 32 | 38 | 41 | 46 |
| cosquin | 35 | 48 | 56 | 67 |
| suquia | 36 | 57 | 71 | 89 |
| xanaes | 37 | 52 | 61 | 74 |
| ctalamochita | 34 | 54 | 67 | 85 |
| chocancharava | 30 | 37 | 41 | 47 |
| popopis | 32 | 39 | 44 | 49 |
| cruzdel_eje | 38 | 51 | 60 | 72 |
| pichanas | 36 | 50 | 59 | 71 |
| panaholma | 34 | 44 | 51 | 59 |
| mina_clavero | 37 | 44 | 49 | 54 |
| sauces | 33 | 46 | 54 | 64 |
| dulce | 44 | 55 | 63 | 72 |

Las cuencas nacionales sin serie local siguen usando 25/50/80/120 mm.
`nivelPorLluvia` aplica el factor AMC (III 1,25; I 0,80) antes de comparar.
