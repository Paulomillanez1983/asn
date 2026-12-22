/**
 * Umbrales de lluvia por cuenca (mm en 6 h) calibrados automáticamente.
 * Generado por scripts/calibrar-lluvias.mjs a partir de Open-Meteo Archive
 * (ERA5, 2015-2025) con ajuste Gumbel a máximos anuales:
 *   nivel 1 = 2 años · nivel 2 = 5 años · nivel 3 = 10 años · nivel 4 = 25 años.
 * Las cuencas no listadas usan [25, 50, 80, 120] mm.
 */
export const UMBRALES_LLUVIA = {
  "san_antonio": {
    "umbrales": [
      30,
      38,
      43,
      49
    ],
    "anios": 11,
    "max6_hist": 52,
    "fuente": "Open-Meteo Archive ERA5 2015-2025, Gumbel"
  },
  "anisacate": {
    "umbrales": [
      37,
      52,
      61,
      74
    ],
    "anios": 11,
    "max6_hist": 87,
    "fuente": "Open-Meteo Archive ERA5 2015-2025, Gumbel"
  },
  "yuspe": {
    "umbrales": [
      35,
      43,
      48,
      55
    ],
    "anios": 11,
    "max6_hist": 54,
    "fuente": "Open-Meteo Archive ERA5 2015-2025, Gumbel"
  },
  "san_francisco": {
    "umbrales": [
      32,
      38,
      41,
      46
    ],
    "anios": 11,
    "max6_hist": 46,
    "fuente": "Open-Meteo Archive ERA5 2015-2025, Gumbel"
  },
  "cosquin": {
    "umbrales": [
      35,
      48,
      56,
      67
    ],
    "anios": 11,
    "max6_hist": 60,
    "fuente": "Open-Meteo Archive ERA5 2015-2025, Gumbel"
  },
  "suquia": {
    "umbrales": [
      36,
      57,
      71,
      89
    ],
    "anios": 11,
    "max6_hist": 103,
    "fuente": "Open-Meteo Archive ERA5 2015-2025, Gumbel"
  },
  "xanaes": {
    "umbrales": [
      37,
      52,
      61,
      74
    ],
    "anios": 11,
    "max6_hist": 87,
    "fuente": "Open-Meteo Archive ERA5 2015-2025, Gumbel"
  },
  "ctalamochita": {
    "umbrales": [
      34,
      54,
      67,
      85
    ],
    "anios": 11,
    "max6_hist": 103,
    "fuente": "Open-Meteo Archive ERA5 2015-2025, Gumbel"
  },
  "chocancharava": {
    "umbrales": [
      30,
      37,
      41,
      47
    ],
    "anios": 11,
    "max6_hist": 44,
    "fuente": "Open-Meteo Archive ERA5 2015-2025, Gumbel"
  },
  "popopis": {
    "umbrales": [
      32,
      39,
      44,
      49
    ],
    "anios": 11,
    "max6_hist": 45,
    "fuente": "Open-Meteo Archive ERA5 2015-2025, Gumbel"
  },
  "cruzdel_eje": {
    "umbrales": [
      38,
      51,
      60,
      72
    ],
    "anios": 11,
    "max6_hist": 77,
    "fuente": "Open-Meteo Archive ERA5 2015-2025, Gumbel"
  },
  "pichanas": {
    "umbrales": [
      36,
      50,
      59,
      71
    ],
    "anios": 11,
    "max6_hist": 81,
    "fuente": "Open-Meteo Archive ERA5 2015-2025, Gumbel"
  },
  "panaholma": {
    "umbrales": [
      34,
      44,
      51,
      59
    ],
    "anios": 11,
    "max6_hist": 56,
    "fuente": "Open-Meteo Archive ERA5 2015-2025, Gumbel"
  },
  "mina_clavero": {
    "umbrales": [
      37,
      44,
      49,
      54
    ],
    "anios": 11,
    "max6_hist": 48,
    "fuente": "Open-Meteo Archive ERA5 2015-2025, Gumbel"
  },
  "sauces": {
    "umbrales": [
      33,
      46,
      54,
      64
    ],
    "anios": 11,
    "max6_hist": 57,
    "fuente": "Open-Meteo Archive ERA5 2015-2025, Gumbel"
  },
  "dulce": {
    "umbrales": [
      44,
      55,
      63,
      72
    ],
    "anios": 11,
    "max6_hist": 60,
    "fuente": "Open-Meteo Archive ERA5 2015-2025, Gumbel"
  }
};
