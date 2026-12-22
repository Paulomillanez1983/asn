# Cálculos hidrológicos — todas las cuencas y canales maestros

Generado por `npm run hidrologia` el 2026-12-22.

**Escenario de entrada:** lluvia de **60 mm en 24 h**, humedad antecedente de 5 días **35 mm** (AMC II), duración de tormenta = Tc acotado a 1–6 h.

> Los perímetros y parámetros son **valores de trabajo** documentados en `worker/cuenca-datos.js`. Las fórmulas están en `docs/HIDROLOGIA.md` y el motor en `worker/hidro-calculo.js`. No reemplazan un estudio hidrológico oficial ni un pronóstico de inundación.

## 1. Cuencas (19)

| Cuenca | Área km² | L km | S ‰ | CN | Tc h | Q pico m³/s | Tirante m | v m/s | c m/s | Tramo h | Llegada al último punto |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Río Suquía (Primero) | 1750 | 200 | 2,80 | 78,0 (II) | 19,9 | 434 | 4,5 | 3,6 | 6,0 | 9,3 | Mar Chiquita · 14,9 h |
| Río Xanaes (Segundo) | 5300 | 340 | 2,20 | 80,0 (II) | 28,7 | 1101 | 7,5 | 3,9 | 6,5 | 14,4 | Mar Chiquita · 20,2 h |
| Río Ctalamochita (Tercero) | 3400 | 337 | 2,00 | 79,0 (II) | 26,8 | 704 | 5,8 | 3,4 | 5,7 | 16,6 | Carcarañá (Santa Fe) · 19,1 h |
| Río Chocancharava (Cuarto) | 2600 | 280 | 1,80 | 81,0 (II) | 24,0 | 666 | 6,4 | 3,2 | 5,3 | 14,6 | Pergamino (Buenos Aires) · 17,4 h |
| Río Popopis (Quinto) | 4200 | 420 | 1,40 | 82,0 (II) | 38,5 | 765 | 6,7 | 2,9 | 4,9 | 24,0 | Buchardo · 20,5 h |
| Río Cruz del Eje | 1600 | 150 | 4,00 | 77,0 (II) | 14,9 | 463 | 4,8 | 4,1 | 6,9 | 6,0 | Embalse Cruz del Eje · 9,6 h |
| Río Pichanas / Pintos | 1900 | 180 | 3,50 | 78,0 (II) | 16,9 | 535 | 5,1 | 4,0 | 6,6 | 7,5 | Mina Clavero · 10,9 h |
| Río de los Sauces | 1200 | 120 | 5,00 | 76,0 (II) | 11,9 | 384 | 4,4 | 4,2 | 7,0 | 4,8 | San Javier · 3,8 h |
| Río Dulce (Petri) | 8900 | 450 | 1,00 | 82,0 (II) | 51,0 | 1258 | 9,2 | 2,8 | 4,7 | 26,5 | Mar Chiquita · 33,6 h |
| Río Uruguay | 365000 | 1100 | 0,25 | 84,0 (II) | 228,7 | 13893 | 25,6 | 3,2 | 5,3 | 57,7 | Concordia · 89,2 h |
| Río Paraná | 2600000 | 1700 | 0,08 | 85,0 (II) | 629,4 | 38601 | 23,9 | 2,5 | 4,2 | 113,4 | Buenos Aires · 358,3 h |
| Ríos Bermejo y Pilcomayo (Gran Chaco) | 420000 | 1300 | 0,12 | 86,0 (II) | 271,1 | 15161 | 31,8 | 2,2 | 3,7 | 97,1 | Pilcomayo (Formosa) · 76,5 h |
| Río Salado del Norte | 220000 | 1100 | 0,18 | 84,0 (II) | 193,7 | 9849 | 28,1 | 2,4 | 4,0 | 76,6 | Santa Fe · 113,8 h |
| Sistema del Desaguadero (Mendoza, San Juan, San Luis) | 280000 | 900 | 0,60 | 80,0 (II) | 106,0 | 17657 | 32,0 | 4,6 | 7,7 | 32,4 | San Luis · 38,5 h |
| Río Negro (Limay · Neuquén · Negro) | 140000 | 700 | 0,40 | 82,0 (II) | 113,0 | 9379 | 15,1 | 3,3 | 5,5 | 35,6 | Viedma · 62,7 h |
| Río Colorado | 90000 | 920 | 0,35 | 80,0 (II) | 120,2 | 5031 | 14,0 | 2,6 | 4,3 | 58,9 | Río Colorado · 53,1 h |
| Río Chubut | 55000 | 810 | 0,60 | 78,0 (II) | 90,9 | 3534 | 13,3 | 3,1 | 5,1 | 43,9 | Rawson · 56,9 h |
| Ríos de Santa Cruz (Deseado · Santa Cruz · Gallegos) | 80000 | 700 | 0,70 | 76,0 (II) | 82,0 | 4964 | 14,1 | 3,6 | 6,0 | 32,4 | Puerto Santa Cruz · 41,7 h |
| Río Grande (Tierra del Fuego) | 5000 | 240 | 1,00 | 78,0 (II) | 36,1 | 750 | 5,8 | 2,5 | 4,1 | 16,1 | Río Grande · 10,3 h |

## 2. Canales maestros y tramos (8)

| Canal | L km | Q m³/s | Tirante m | Área m² | R m | v m/s | c m/s | Tiempo total h | Llegada al final |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Canal Maestro Norte (Sistema Río Primero) | 38 | 18 | 1,5 | 21,1 | 1,2 | 0,8 | 1,4 | 7,4 | Estación Juárez Celman · 7,0 h |
| Canal Maestro Sur (Sistema Río Primero) | 33 | 14 | 1,4 | 16,4 | 1,1 | 0,8 | 1,4 | 6,5 | Río Primero · 4,9 h |
| Canal Maestro Pichanas (Margen Izquierda) | 46 | 8 | 1,0 | 8,9 | 0,8 | 0,9 | 1,5 | 8,5 | Cruz del Eje · 8,5 h |
| Canal Maestro Cruz del Eje | 28 | 6 | 0,9 | 6,4 | 0,7 | 0,9 | 1,6 | 5,0 | Cruz del Eje · 3,2 h |
| Canal Maestro Tala (Sistema Río Tercero) | 40 | 10 | 1,2 | 11,6 | 0,9 | 0,9 | 1,4 | 7,7 | Villa María · 7,7 h |
| Canal Maestro Carnerillo (Sistema Río Cuarto) | 32 | 7 | 1,0 | 8,6 | 0,8 | 0,8 | 1,4 | 6,5 | Carnerillo · 6,5 h |
| Canal Maestro Xanaes (Sistema Río Segundo) | 52 | 12 | 1,3 | 14,5 | 1,1 | 0,8 | 1,4 | 10,5 | Río Segundo · 10,5 h |
| Canal La Cañada (Córdoba capital) | 14 | 4 | 0,7 | 4,3 | 0,6 | 0,9 | 1,6 | 2,5 | Desembocadura Suquía · 2,5 h |

## 3. Cómo leer

- **Tc**: tiempo de concentración, promedio de Kirpich y Giandotti.
- **Q pico**: hidrograma triangular del SCS con lluvia efectiva (SCS-CN).
- **v**: velocidad media del agua por Manning en la sección declarada.
- **c**: celeridad de la onda cinemática, `c = (5/3)·v`.
- **Tramo h**: tiempo de viaje de la onda en toda la longitud del cauce.
- **Llegada**: hora estimada del pico en el último punto de control (desde el inicio de la lluvia).
- Si la sección no alcanza para el caudal, la columna de tirante lo marca con `desborda` en el JSON de la API.

## 4. API

- `GET /api/crecida?lat=&lon=&p24=&api5=&hidrograma=1`: cálculo para la cuenca del punto.
- `GET /api/cuencas?p24=&api5=`: todos los cálculos de cuencas y canales.
