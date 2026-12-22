# Pronóstico de crecidas por cuenca (Fase 1)

Se aplica a **todas las cuencas y subcuencas** cargadas en `worker/cuenca-datos.js`:
el pipeline no es específico de un río. Cada vez que se agrega una cuenca con su
polígono, checkpoints y parámetros, entra automáticamente al pronóstico y a las
alertas.

## Qué hace

1. **Muestreo**: toma hasta 4 puntos representativos de la cuenca alta y media
   (`puntosMuestra`), no del lugar donde vive la persona.
2. **Open-Meteo** (por punto, cada 30 min en caché):
   - `precipitation` horaria: lluvia de los últimos 5 días (API5), 24 h previas,
     próximas 6 h y próximas 24 h.
   - `soil_moisture_0_to_7cm` y `soil_moisture_7_to_28cm`: humedad radicular
     ponderada (7·0–7 + 21·7–28)/28, en m³/m³.
3. **Suelo**: la humedad se convierte a clase AMC (seco < 40 % de porosidad,
   húmedo > 78 %) y se combina con API5 tomando la condición más húmeda.
   Ajusta el CN de la cuenca (SCS) antes de calcular escorrentía.
4. **Lluvia del evento** = máx(lluvia 6 h, 0,6 × lluvia 24 h).
   Se combina con la **red de pluviómetros de la cuenca** (INA/SGA/APRHI):
   se toma el máximo entre pronóstico y observado (6 h, 24 h×0,6 y 5 días),
   porque el modelo puede no ver lluvias locales. La respuesta incluye
   `pronostico.observado` con mm1/mm3/mm6/mm24/mm7, cobertura y estaciones.
5. **Motor** (`hidro-calculo.js`): CN → lluvia efectiva → caudal pico →
   tirante/velocidad → celeridad → hora de llegada a cada checkpoint.
6. **Nivel de aviso** (`nivelPorLluvia`, corregido por AMC):

| Lluvia efectiva del evento | Nivel |
|---|---:|
| ≥ 25 mm | 1 |
| ≥ 50 mm | 2 |
| ≥ 80 mm | 3 |
| ≥ 120 mm | 4 |

   AMC III multiplica por 1,25; AMC I por 0,80.

7. **Destino del aviso**: checkpoint más cercano al lugar consultado, con
   `eta_h` (horas desde el inicio de la lluvia) y `distancia_punto_km`.
8. **Push automático** (`runAlerts`): si el nivel es ≥ 2, envía aviso con tag
   `cuenca-<lugar>` (convive con clima, sismo y crecida medida; mismo tipo
   actualiza), y avisa cuando baja.

## Relieve real por DEM (Fase 2)

`worker/relieve.js` consulta la API pública de elevación de Open-Meteo
(Copernicus DEM ~90 m) para la naciente y la salida de cada cuenca, y calcula:

- `H_m` = caída de altura entre naciente y salida.
- `S` = pendiente media = H / (L·1000), acotada a 0,0005–0,08.

El resultado se cachea 7 días por cuenca y reemplaza la altura/pendiente de
trabajo en `calcularCuenca`, `evaluarAlertaCuenca`, `/api/crecida` y
`/api/cuenca`. Sirve para cualquier cuenca o subcuenca futura.

## Dónde se ve

- `GET /api/riesgo-cuencas` — estado de **todas** las cuencas y subcuencas:
  pronóstico de lluvia, humedad, relieve y alerta prevista.
- `GET /api/crecida?lat=&lon=` — si no se pasa `p24`, usa la lluvia pronosticada;
  devuelve `pronostico`, `relieve` y `alerta`.
- `GET /api/cuenca?lat=&lon=` — devuelve `pronostico` y `alerta_prevista`.
- Tarjeta: “Crecida probable” con el detalle y la hora de llegada.
- `npm run backtest` — barrido de todas las cuencas de Córdoba y casos reales.

## Subcuencas serranas agregadas

- `anisacate` — río Anisacate (Paravachasca), L 43 km, area 240 km²,
  checkpoints La Paisanita, Anisacate, Costa Azul, desembocadura en Xanaes.
- `san_antonio` — río San Antonio (Punilla), L 26 km, area 150 km²,
  checkpoints Tala Huasi, Cuesta Blanca, Icho Cruz, desembocadura en San Roque.

Los polígonos y parámetros son de trabajo (esquemáticos); se calibrarán con
DEM y datos locales en la Fase 2.

## Límites conocidos

- La humedad de Open-Meteo es de reanálisis, no de sensores in-situ.
- El reanálisis histórico subestima lluvias locales severas (ver backtest:
  Anisacate 23,8 mm en 6 h vs alerta de 70–120 mm). La fuente principal de
  lluvia deben ser pluviómetros provinciales/INA y radar.
- Los umbrales de nivel son una primera regla explícita; deben calibrarse con
  los eventos de diciembre 2026 y con Defensa Civil.
- El tiempo de concentración en cuencas < 500 km² usa Kirpich (más corto) para
  no sobreestimar el aviso.
