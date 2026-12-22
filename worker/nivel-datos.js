/**
 * ASN 4.0 — Parámetros de respuesta de nivel por cuenca
 *
 * `NIVEL_CUENCA` alimenta la tarjeta de cuenca (/api/cuenca):
 *   - normal_m     nivel de referencia de la estación (m)
 *   - rise_min_m   suba mínima esperable con lluvia moderada (m)
 *   - rise_max_m   suba máxima esperable con lluvia fuerte (m)
 *   - dias         días de registro que sostienen el rango
 *   - c_bajo/c_alto  coeficientes de escorrentía (adimensionales)
 *   - area_km2     área monitoreada por la red de pluviómetros (km²)
 *
 * Los valores de Córdoba son parámetros de trabajo calibrados con la
 * respuesta observada de cada sistema; los nacionales usan coeficientes
 * conservadores porque la red provincial no cubre toda la cuenca.
 * El motor de cálculo (worker/hidro-calculo.js) NO depende de estos valores:
 * los usa solo la tarjeta de cuenca. Así, cambiar un parámetro no rompe la
 * física del tránsito de crecida.
 */

export const NIVEL_CUENCA = {
  /* ---------------- Córdoba ---------------- */
  san_antonio: {
    normal_m: 0.40, rise_min_m: 0.90, rise_max_m: 2.40, dias: 60,
    c_bajo: 0.260, c_alto: 0.600, area_km2: 150,
    nota: 'Subcuenca serrana de respuesta rápida (Tala Huasi / Icho Cruz).'
  },
  anisacate: {
    normal_m: 0.00, rise_min_m: 0.50, rise_max_m: 1.10, dias: 830,
    c_bajo: 0.280, c_alto: 0.620, area_km2: 240,
    nota: 'Subcuenca serrana rápida. Subas calibradas con la serie Hm4h de Anisacate-Santa Ana (2024-2026): p95 0,11 m, p99 0,38 m, máximo 1,02 m; evento dic-2026 0,94 m en 4 h.'
  },
  yuspe: {
    normal_m: 0.45, rise_min_m: 0.50, rise_max_m: 1.40, dias: 60,
    c_bajo: 0.270, c_alto: 0.580, area_km2: 190,
    nota: 'Subcuenca serrana del Yuspe; alimenta el Cosquín y San Roque.'
  },
  san_francisco: {
    normal_m: 0.50, rise_min_m: 0.50, rise_max_m: 1.40, dias: 60,
    c_bajo: 0.270, c_alto: 0.580, area_km2: 220,
    nota: 'Subcuenca serrana del San Francisco (La Falda / Valle Hermoso).'
  },
  cosquin: {
    normal_m: 0.60, rise_min_m: 0.40, rise_max_m: 1.20, dias: 60,
    c_bajo: 0.260, c_alto: 0.570, area_km2: 130,
    nota: 'Río Cosquín, formado por Yuspe y San Francisco; desemboca en San Roque.'
  },
  panaholma: {
    normal_m: 0.55, rise_min_m: 0.45, rise_max_m: 1.30, dias: 60,
    c_bajo: 0.270, c_alto: 0.590, area_km2: 320,
    nota: 'Río Panaholma; junto al Mina Clavero forman el río de los Sauces.'
  },
  mina_clavero: {
    normal_m: 0.55, rise_min_m: 0.45, rise_max_m: 1.30, dias: 60,
    c_bajo: 0.270, c_alto: 0.590, area_km2: 260,
    nota: 'Río Mina Clavero; junto al Panaholma forman el río de los Sauces.'
  },
  suquia: {
    normal_m: 0.85, rise_min_m: 0.10, rise_max_m: 0.30, dias: 365,
    c_bajo: 0.169, c_alto: 0.510, area_km2: 531.7,
    nota: 'Datos calibrados de la cuenca media y alta del Río Suquía.'
  },
  xanaes: {
    normal_m: 0.95, rise_min_m: 0.15, rise_max_m: 0.45, dias: 365,
    c_bajo: 0.180, c_alto: 0.480, area_km2: 1800,
    nota: 'Respuesta de la cuenca media del Xanaes (Los Molinos–Río Segundo).'
  },
  ctalamochita: {
    normal_m: 1.10, rise_min_m: 0.20, rise_max_m: 0.60, dias: 365,
    c_bajo: 0.175, c_alto: 0.470, area_km2: 1400,
    nota: 'Respuesta de la cuenca alta y media del Ctalamochita.'
  },
  chocancharava: {
    normal_m: 1.20, rise_min_m: 0.18, rise_max_m: 0.55, dias: 365,
    c_bajo: 0.190, c_alto: 0.500, area_km2: 900,
    nota: 'Respuesta de la cuenca alta del Chocancharava (Río Cuarto).'
  },
  popopis: {
    normal_m: 0.70, rise_min_m: 0.10, rise_max_m: 0.35, dias: 340,
    c_bajo: 0.160, c_alto: 0.430, area_km2: 1500,
    nota: 'Cuenca del Popopis (Quinto), llanura del sur cordobés.'
  },
  cruzdel_eje: {
    normal_m: 0.65, rise_min_m: 0.12, rise_max_m: 0.38, dias: 340,
    c_bajo: 0.170, c_alto: 0.460, area_km2: 600,
    nota: 'Cuenca del Cruz del Eje, régimen serrano.'
  },
  pichanas: {
    normal_m: 0.60, rise_min_m: 0.10, rise_max_m: 0.32, dias: 340,
    c_bajo: 0.165, c_alto: 0.450, area_km2: 700,
    nota: 'Cuenca del Pichanas/Pintos, cabecera del noroeste provincial.'
  },
  sauces: {
    normal_m: 0.55, rise_min_m: 0.10, rise_max_m: 0.30, dias: 330,
    c_bajo: 0.160, c_alto: 0.440, area_km2: 450,
    nota: 'Río de los Sauces (Traslasierra).'
  },
  dulce: {
    normal_m: 1.05, rise_min_m: 0.20, rise_max_m: 0.65, dias: 365,
    c_bajo: 0.175, c_alto: 0.480, area_km2: 2500,
    nota: 'Río Dulce, cuenca de Sinsacate / Deán Funes.'
  },

  /* ---------------- Nacionales ---------------- */
  uruguay: {
    normal_m: 2.00, rise_min_m: 0.50, rise_max_m: 1.60, dias: 365,
    c_bajo: 0.30, c_alto: 0.55, area_km2: 40000,
    nota: 'Río Uruguay, cuenca compartida con Brasil.'
  },
  parana: {
    normal_m: 2.50, rise_min_m: 0.60, rise_max_m: 2.00, dias: 365,
    c_bajo: 0.30, c_alto: 0.55, area_km2: 80000,
    nota: 'Río Paraná: el nivel responde a lluvia de la cuenca alta (Brasil).'
  },
  chaco: {
    normal_m: 2.20, rise_min_m: 0.50, rise_max_m: 1.80, dias: 365,
    c_bajo: 0.28, c_alto: 0.52, area_km2: 30000,
    nota: 'Bermejo y Pilcomayo: régimen de llanura chaqueña.'
  },
  salado_norte: {
    normal_m: 1.80, rise_min_m: 0.40, rise_max_m: 1.50, dias: 365,
    c_bajo: 0.28, c_alto: 0.50, area_km2: 40000,
    nota: 'Salado del Norte, cuenca de Santiago del Estero y Santa Fe.'
  },
  cuyo: {
    normal_m: 1.40, rise_min_m: 0.25, rise_max_m: 0.90, dias: 350,
    c_bajo: 0.20, c_alto: 0.45, area_km2: 20000,
    nota: 'Sistema del Desaguadero: escorrentía nival y de tormenta.'
  },
  negro: {
    normal_m: 1.60, rise_min_m: 0.35, rise_max_m: 1.20, dias: 350,
    c_bajo: 0.25, c_alto: 0.48, area_km2: 25000,
    nota: 'Río Negro: erogación regulada por presas.'
  },
  colorado: {
    normal_m: 1.20, rise_min_m: 0.30, rise_max_m: 1.00, dias: 350,
    c_bajo: 0.22, c_alto: 0.45, area_km2: 20000,
    nota: 'Río Colorado: régimen regulado.'
  },
  chubut: {
    normal_m: 0.90, rise_min_m: 0.20, rise_max_m: 0.70, dias: 340,
    c_bajo: 0.20, c_alto: 0.42, area_km2: 12000,
    nota: 'Río Chubut: régimen de meseta.'
  },
  santa_cruz: {
    normal_m: 3.00, rise_min_m: 0.60, rise_max_m: 1.80, dias: 340,
    c_bajo: 0.25, c_alto: 0.48, area_km2: 15000,
    nota: 'Ríos de Santa Cruz: deshielo y lluvia.'
  },
  tierra_del_fuego: {
    normal_m: 1.10, rise_min_m: 0.20, rise_max_m: 0.70, dias: 330,
    c_bajo: 0.25, c_alto: 0.50, area_km2: 3000,
    nota: 'Río Grande: régimen insular.'
  }
};
