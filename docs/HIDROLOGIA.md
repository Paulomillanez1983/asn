# Hidrología: cómo se calcula la llegada de una crecida

Este documento describe el motor `worker/hidro-calculo.js`, los datos de
`worker/cuenca-datos.js` / `worker/nivel-datos.js` y las suposiciones.
El objetivo es estimar **cuándo llega el pico** de una crecida a un punto de
control, no emitir una orden de evacuación.

## 1. Cadena de cálculo

```
lluvia P24 + humedad antecedente API5
        │
        ▼
   CN ajustado (AMC I/II/III) ──► lluvia efectiva Q (SCS-CN)
        │                               │
        ▼                               ▼
   Tc (Kirpich + Giandotti) ──► Tp = D/2 + 0,6·Tc ──► Qp = 0,208·A·Q/Tp
        │                                                    │
        ▼                                                    ▼
   hidrograma triangular                          Manning: tirante normal y
   (sube en Tp, baja en 2,67·Tp)                  velocidad media en la sección
        │                                                    │
        └────────────► Muskingum (K = L/c, X = 0,2) ◄────────┘
                                     │
                                     ▼
                     llegada a cada punto de control
                     (tiempo al pico × km/L)
```

## 2. Fórmulas

### 2.1 Suelo y lluvia efectiva (SCS-CN)

- Retención potencial: `S = 25400 / CN − 254` [mm]
- Abstracción inicial: `Ia = 0,2·S`
- Escorrentía directa: `Q = (P − Ia)² / (P − Ia + S)` si `P > Ia`, si no `Q = 0`
- Volumen: `V = Q[mm] · A[km²] · 1000` [m³]  (1 mm sobre 1 km² = 1000 m³)

**Humedad antecedente (API5):**

| API5 (5 días) | AMC | Ajuste del CN |
|---|---|---|
| < 25 mm | I (seco) | `CN1 = 4,2·CN2 / (10 − 0,058·CN2)` |
| 25–50 mm | II (normal) | `CN2` |
| > 50 mm | III (húmedo) | `CN3 = 23·CN2 / (10 + 0,13·CN2)` |

**Infiltración de Horton:** `f(t) = fc + (f0 − fc)·e^(−k·t)` [mm/h] y
`F(T) = fc·T + (f0 − fc)/k · (1 − e^(−k·T))` [mm].

### 2.2 Tiempos

- **Kirpich (1940):** `Tc[min] = 0,0078 · L[m]^0,77 · S^−0,385`
- **Giandotti (1934):** `Tc[h] = (4·√A + 1,5·L) / (0,8·√H)` (A km², L km, H m)
- `Tc` de trabajo = promedio de ambos.
- Retardo SCS: `0,6·Tc`; tiempo al pico: `Tp = D/2 + 0,6·Tc`.

### 2.3 Caudal pico e hidrograma

- `Qp = 0,208 · A[km²] · Q[mm] / Tp[h]` [m³/s]  (hidrograma triangular del SCS)
- Base: `Tb = 2,67·Tp`; sube linealmente de 0 a `Qp` en `Tp` y baja a 0 en `Tb`.

### 2.4 Hidráulica (Manning)

Sección trapezoidal: base `b`, talud `z` (H:V), tirante `y`.

- Área: `A = b·y + z·y²`
- Perímetro: `P = b + 2·y·√(1+z²)`
- Radio: `R = A/P`
- Caudal: `Q = (1/n)·A·R^(2/3)·S^(1/2)`
- Velocidad media: `v = Q/A`
- **Tirante normal** para un `Q` dado: búsqueda por bisección (80 iteraciones,
  entre 0,001 m y 40 m). Si no alcanza, se marca `desborda`.

### 2.5 Onda de crecida

- Celeridad cinemática de Manning en canal ancho: `c ≈ (5/3)·v` [m/s]
- Tiempo de viaje: `t = L[m] / (c·3600)` [h]
- **Muskingum:** `O[n] = C1·I[n] + C2·I[n−1] + C3·O[n−1]`
  - `K = L/v` (h), `X = 0,2`
  - `C1 = (Δt/2 − K·X) / (K(1−X) + Δt/2)`
  - `C2 = (Δt/2 + K·X) / (… )`, `C3 = (K(1−X) − Δt/2) / (… )`
  - Se fuerza `K ≥ Δt/2` para estabilidad numérica.

### 2.6 Estadística y lluvia de diseño

- **Gumbel por momentos:** `β = s·√6/π`, `μ = x̄ − 0,5772·β`,
  `Q(T) = μ − β·ln(−ln(1 − 1/T))`.
- **IDF adimensional (simplificada):** `i(t) = (P24/24)·(24/t)^0,72` [mm/h].
  Es una aproximación; no sustituye la curva IDF oficial de Córdoba.

### 2.7 Distancias y llegada

- Distancias geodésicas: haversine (R = 6371 km).
- Llegada del pico a un punto de control: `t_punto = Tp · (km / L)`.
- En canales: `t_punto = (km / L) · (L / c)`.
- La API devuelve también `llegada_onda_h` (solo viaje de la perturbación).

## 3. Datos de entrada

### Cuencas

`CUENCAS` incluye **9 cuencas de Córdoba** (Suquía, Xanaes, Ctalamochita,
Chocancharava, Popopis, Cruz del Eje, Pichanas/Pintos, Sauces, Dulce) y
**10 grandes regiones de Argentina** (Uruguay, Paraná, Gran Chaco, Salado del
Norte, Cuyo/Desaguadero, Negro, Colorado, Chubut, Santa Cruz, Tierra del Fuego).

Cada cuenca declara: `area` km², `L_km`, `S` (m/m), `H_m` (desnivel), `cn`,
`section` (b, z, n) y `checkpoints` (nombre, km, lat, lon).

> **Trazabilidad:** los perímetros `r` son polígonos esquemáticos de trabajo
> (no el shapefile oficial de la Autoridad del Agua/INA) y los parámetros
> hidrológicos son valores de referencia calibrables. Sirven para asignar un
> punto a una cuenca y calcular órdenes de magnitud consistentes. No se
> presentan como cartografía oficial.

### Canales maestros

`CANALES` modela 8 tramos de Córdoba con sección trapezoidal y caudal de diseño:

- Canal Maestro Norte (Sistema Río Primero)
- Canal Maestro Sur (Sistema Río Primero)
- Canal Maestro Pichanas (Margen Izquierda)
- Canal Maestro Cruz del Eje
- Canal Maestro Tala (Sistema Río Tercero)
- Canal Maestro Carnerillo (Sistema Río Cuarto)
- Canal Maestro Xanaes (Sistema Río Segundo)
- Canal La Cañada (Córdoba capital)

La geometría y traza son de trabajo; los nombres corresponden a sistemas de
riego documentados de la provincia.

## 4. API

| Endpoint | Descripción |
|---|---|
| `GET /api/crecida?lat=&lon=&p24=&api5=&hidrograma=1` | Cálculo completo para la cuenca que contiene el punto |
| `GET /api/cuencas?p24=&api5=` | Cálculo de todas las cuencas y todos los canales |
| `GET /api/cuenca?lat=&lon=` | Tarjeta de cuenca (lluvia medida, nivel, y bloque `hidrologia`) |

## 5. Límites

- El modelo es determinista y no asimila pronósticos de lluvia futura: se le
  pasa la lluvia observada/estimada (`p24`, `api5`).
- La relación `Qp–Tp` del SCS es una aproximación; en cuencas urbanas o con
  represas (San Roque, Los Molinos, Río Tercero) el tránsito real depende de la
  operación de las presas, que no se modela.
- Las alertas de la app siguen privilegiando la **medición real** del INA
  cuando existe; este motor es una estimación complementaria.
- Las cifras de sismos son aproximaciones de intensidad, no dictámenes de
  INPRES/SSN (ver `docs/SISMOS.md`).
