/**
 * ASN 4.0 — Motor de cálculo hidrológico
 *
 * Reúne las fórmulas clásicas de hidrología y hidráulica para estimar la
 * llegada de una crecida a lo largo de un río o canal maestro:
 *
 *   1. Suelo y lluvia efectiva: SCS-CN, con corrección por humedad
 *      antecedente (AMC I / II / III) y balance de infiltración de Horton.
 *   2. Tiempo de concentración: Kirpich (1940) y Giandotti (1934).
 *   3. Hidrograma sintético del SCS (triangular) → caudal pico y volumen.
 *   4. Hidráulica de la sección: Manning, tirante normal (bisección),
 *      velocidad media y celeridad de la onda cinemática (5/3·v).
 *   5. Tránsito de la crecida: Muskingum (K, X) y recorrido por tramos.
 *   6. Estadística: Gumbel por momentos para períodos de retorno.
 *   7. Curva adimensional de intensidad (IDF simplificada).
 *
 * Convenciones:
 *   - lluvia en mm, áreas en km², longitudes en km, tiempos en horas,
 *     caudales en m³/s.
 *   - "E" = error relativo de los parámetros, no de la fórmula.
 *
 * Todo es determinista y sin dependencias: se puede probar con node --test.
 */

export const G = 9.81;
export const AGUA_KG_M3 = 1000;

export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const redondear = (x, d = 2) => {
  if (!Number.isFinite(x)) return null;
  const f = Math.pow(10, d);
  return Math.round(x * f) / f;
};

/* ------------------------------------------------------------------ */
/* 1. Suelo: SCS-CN, humedad antecedente e infiltración                */
/* ------------------------------------------------------------------ */

/** Retención potencial máxima S (mm) a partir del Número de Curva. */
export function cnS(cn) {
  const c = clamp(cn, 30, 100);
  return 25400 / c - 254;
}

/**
 * Lluvia efectiva (escorrentía directa) por SCS-CN.
 * Q = (P − 0,2·S)² / (P − 0,2·S + S), con Q = 0 si P ≤ 0,2·S.
 */
export function escorrentiaSCS(Pmm, cn) {
  const P = Math.max(0, Number(Pmm) || 0);
  const S = cnS(cn);
  const Ia = 0.2 * S;
  if (P <= Ia) return 0;
  return Math.pow(P - Ia, 2) / (P - Ia + S);
}

/**
 * Corrección del CN por humedad antecedente de 5 días (API5).
 * AMC I (seco): API5 < 25 mm · AMC II (normal): 25–50 mm · AMC III (húmedo): > 50 mm.
 * Las ecuaciones son las del SCS (Neitsch et al., 2011; USDA-NRCS).
 */
export function ajustarCN(cn2, api5) {
  const cn = clamp(cn2, 30, 100);
  if (api5 == null || !Number.isFinite(api5)) return { cn, amc: 'II', factor: 1 };
  if (api5 < 25) {
    const c1 = (4.2 * cn) / (10 - 0.058 * cn);
    return { cn: clamp(c1, 30, 100), amc: 'I', factor: 1 };
  }
  if (api5 > 50) {
    const c3 = (23 * cn) / (10 + 0.13 * cn);
    return { cn: clamp(c3, 30, 100), amc: 'III', factor: 1 };
  }
  return { cn, amc: 'II', factor: 1 };
}

/**
 * Clase AMC a partir de la humedad volumétrica radicular (m³/m³).
 * Referencia: porosidad 0,45; seco < 40 % de porosidad, húmedo > 78 %.
 * Es una aproximación; se combina con API5 usando la condición más húmeda.
 */
export function amcPorHumedad(humedad, porosidad = 0.45) {
  if (humedad == null || !Number.isFinite(Number(humedad))) return null;
  const rel = Number(humedad) / (Number(porosidad) || 0.45);
  if (rel >= 0.78) return 'III';
  if (rel <= 0.40) return 'I';
  return 'II';
}

/** Grupo hidrológico de suelo aproximado a partir del CN de referencia. */
export function grupoSuelo(cn) {
  if (cn <= 65) return 'A';
  if (cn <= 75) return 'B';
  if (cn <= 82) return 'C';
  return 'D';
}

/** Infiltración instantánea de Horton (mm/h) a los t horas. */
export function hortonIntensidad(f0, fc, k, tH) {
  const t = Math.max(0, tH);
  return fc + (f0 - fc) * Math.exp(-k * t);
}

/** Infiltración acumulada de Horton (mm) hasta T horas. */
export function hortonAcumulada(f0, fc, k, TH) {
  const T = Math.max(0, TH);
  if (k <= 0) return f0 * T;
  return fc * T + ((f0 - fc) / k) * (1 - Math.exp(-k * T));
}

/**
 * Curva adimensional de intensidad (IDF simplificada):
 *   i(t) = (P24 / 24) · (24 / t)^0,72   [mm/h]
 * El exponente 0,72 es representativo de precipitaciones convectivas de
 * Córdoba; sirve para comparar duraciones, no reemplaza al IDF oficial.
 */
export function intensidadMmH(P24, duracionH) {
  const t = Math.max(0.1, duracionH);
  return (Math.max(0, P24) / 24) * Math.pow(24 / t, 0.72);
}

/* ------------------------------------------------------------------ */
/* 2. Tiempo de concentración                                           */
/* ------------------------------------------------------------------ */

/** Kirpich (1940): tc en minutos → horas. L en km, S en m/m. */
export function kirpichHoras(Lkm, S) {
  const Lm = Math.max(1, Lkm * 1000);
  const s = Math.max(0.00005, S);
  const min = 0.0078 * Math.pow(Lm, 0.77) * Math.pow(s, -0.385);
  return min / 60;
}

/** Giandotti (1934): tc en horas. A km², L km, H desnivel (m). */
export function giandottiHoras(Akm2, Lkm, Hm) {
  const A = Math.max(1, Akm2);
  const L = Math.max(1, Lkm);
  const H = Math.max(10, Hm);
  return (4 * Math.sqrt(A) + 1.5 * L) / (0.8 * Math.sqrt(H));
}

/** Tiempo de retardo del SCS: 0,6·tc. */
export function tiempoRetardo(tcH) {
  return 0.6 * tcH;
}

/** Tiempo al pico del hidrograma triangular: D/2 + 0,6·tc (h). */
export function tiempoPico(tcH, duracionH) {
  return duracionH / 2 + 0.6 * tcH;
}

/* ------------------------------------------------------------------ */
/* 3. Hidrograma sintético                                              */
/* ------------------------------------------------------------------ */

/**
 * Caudal pico del hidrograma triangular del SCS:
 *   qp = 0,208 · A · Q / Tp   [m³/s]
 * A en km², Q (lluvia efectiva) en mm, Tp en horas.
 */
export function caudalPicoSCS(Akm2, Qmm, TpH) {
  if (!(Akm2 > 0) || !(Qmm > 0) || !(TpH > 0)) return 0;
  return (0.208 * Akm2 * Qmm) / TpH;
}

/**
 * Hidrograma triangular: sube de 0 a qp en Tp y baja a 0 en Tb = 2,67·Tp.
 * Devuelve series [t, q] con paso dtH, hasta Tb.
 */
export function hidrogramaTriangular(qp, TpH, dtH = 0.25) {
  if (!(qp > 0) || !(TpH > 0)) return { t: [], q: [], dtH, tbH: 0 };
  const tb = 2.67 * TpH;
  const n = Math.max(2, Math.ceil(tb / dtH) + 1);
  const t = [], q = [];
  for (let i = 0; i < n; i++) {
    const tt = i * dtH;
    let v;
    if (tt <= TpH) v = qp * (tt / TpH);
    else if (tt < tb) v = qp * ((tb - tt) / (tb - TpH));
    else v = 0;
    t.push(redondear(tt, 2));
    q.push(redondear(Math.max(0, v), 2));
  }
  return { t, q, dtH, tbH: redondear(tb, 2) };
}

/* ------------------------------------------------------------------ */
/* 4. Hidráulica: Manning, sección trapezoidal, onda cinemática        */
/* ------------------------------------------------------------------ */

/** Radio hidráulico de una sección trapezoidal. b = base, z = talud H:V. */
export function seccionTrapecio(b, z, y) {
  const prof = Math.max(0, y);
  const area = b * prof + z * prof * prof;
  const perim = b + 2 * prof * Math.sqrt(1 + z * z);
  return {
    area,
    perimetro: perim,
    radio: perim > 0 ? area / perim : 0,
    espejo: b + 2 * z * prof,
    profundidad: prof
  };
}

/** Caudal por Manning: Q = (1/n)·A·R^(2/3)·S^(1/2). */
export function manningQ(n, area, radio, S) {
  if (!(area > 0) || !(radio > 0) || !(S > 0) || !(n > 0)) return 0;
  return (1 / n) * area * Math.pow(radio, 2 / 3) * Math.sqrt(S);
}

/** Caudal de una sección trapezoidal con tirante y. */
export function caudalTrapecio(canal, y) {
  const g = seccionTrapecio(canal.b, canal.z, y);
  return manningQ(canal.n, g.area, g.radio, canal.S);
}

/**
 * Tirante normal por bisección para un caudal dado.
 * Si Q supera la capacidad buscada hasta 40 m de tirante, devuelve el tope
 * marcado con `desborda: true`.
 */
export function tiranteNormal(canal, Qm3s) {
  const b = canal.b, z = canal.z, n = canal.n, S = canal.S;
  if (!(Qm3s > 0) || !(b > 0) || !(S > 0)) {
    return { y: 0, area: 0, radio: 0, velocidad: 0, desborda: false };
  }
  const cap = y => {
    const g = seccionTrapecio(b, z, y);
    return manningQ(n, g.area, g.radio, S);
  };
  let lo = 0.001, hi = 40;
  if (cap(lo) > Qm3s) return { y: 0, area: 0, radio: 0, velocidad: 0, desborda: false };
  let desborda = false;
  if (cap(hi) < Qm3s) {
    desborda = true;
    lo = hi;
  } else {
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (cap(mid) < Qm3s) lo = mid; else hi = mid;
    }
  }
  const y = (lo + hi) / 2;
  const g = seccionTrapecio(b, z, y);
  return {
    y,
    area: g.area,
    radio: g.radio,
    espejo: g.espejo,
    velocidad: g.area > 0 ? Qm3s / g.area : 0,
    desborda
  };
}

/** Velocidad media por Manning (m/s) para un radio y pendiente dados. */
export function velocidadManning(n, radio, S) {
  if (!(radio > 0) || !(S > 0) || !(n > 0)) return 0;
  return (1 / n) * Math.pow(radio, 2 / 3) * Math.sqrt(S);
}

/**
 * Celeridad de la onda cinemática para un canal ancho (Manning):
 *   c ≈ (5/3)·v
 * Es la velocidad a la que viaja la perturbación de caudal, mayor que la
 * velocidad media del agua.
 */
export function celeridadCinematica(v) {
  return (5 / 3) * Math.max(0, v);
}

/** Tiempo de viaje (h) de una onda con celeridad c (m/s) en L km. */
export function tiempoViajeHoras(Lkm, cMs) {
  if (!(Lkm > 0) || !(cMs > 0)) return null;
  return (Lkm * 1000) / (cMs * 3600);
}

/* ------------------------------------------------------------------ */
/* 5. Tránsito de crecida (Muskingum)                                   */
/* ------------------------------------------------------------------ */

/**
 * Tránsito de Muskingum.
 *   O[n] = C1·I[n] + C2·I[n−1] + C3·O[n−1]
 * K = tiempo de viaje del tramo (h), X = factor de ponderación (0,2 típico).
 * Para estabilidad se exige K ≥ dt/2.
 */
export function muskingum(inflow, { K, X = 0.2, dtH = 0.25 }) {
  if (!Array.isArray(inflow) || !inflow.length) return [];
  const Kuse = Math.max(K, dtH / 2);
  const den = Kuse * (1 - X) + dtH / 2;
  const C1 = (dtH / 2 - Kuse * X) / den;
  const C2 = (dtH / 2 + Kuse * X) / den;
  const C3 = (Kuse * (1 - X) - dtH / 2) / den;
  const out = new Array(inflow.length);
  out[0] = inflow[0];
  for (let i = 1; i < inflow.length; i++) {
    out[i] = C1 * inflow[i] + C2 * inflow[i - 1] + C3 * out[i - 1];
    if (!Number.isFinite(out[i])) out[i] = 0;
    if (out[i] < 0) out[i] = 0;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 6. Estadística: Gumbel por momentos                                  */
/* ------------------------------------------------------------------ */

/**
 * Ajuste de Gumbel a una serie de máximos anuales.
 *   β = s·√6/π ; μ = media − 0,5772·β
 *   Q(T) = μ − β·ln(−ln(1 − 1/T))
 */
export function gumbelAjuste(valores) {
  const x = (valores || []).map(Number).filter(Number.isFinite);
  const n = x.length;
  if (n < 2) return null;
  const media = x.reduce((a, b) => a + b, 0) / n;
  const varianza = x.reduce((a, b) => a + (b - media) ** 2, 0) / (n - 1);
  const sd = Math.sqrt(varianza);
  const beta = (sd * Math.sqrt(6)) / Math.PI;
  const mu = media - 0.5772156649 * beta;
  return {
    n, media, sd, mu, beta,
    cuantil(TR) {
      const T = Math.min(10000, Math.max(1.001, TR));
      return mu - beta * Math.log(-Math.log(1 - 1 / T));
    }
  };
}

/* ------------------------------------------------------------------ */
/* 7. Cálculos integrados por cuenca y por canal                        */
/* ------------------------------------------------------------------ */

/**
 * Calcula todos los pasos hidrológicos de una cuenca.
 *
 * @param {object} cuenca  entrada de CUENCAS (A, L_km, S, H_m, cn, section)
 * @param {object} opts    { p24, api5, duracionH, hidrograma, dtH }
 */
export function calcularCuenca(cuenca, opts = {}) {
  if (!cuenca) return null;
  const A = Number(cuenca.area) || 1;
  const L = Number(cuenca.L_km) || 1;
  const S = Number(cuenca.S) || 0.001;
  const H = Number(cuenca.H_m) || 100;
  const p24 = Number.isFinite(opts.p24) ? opts.p24 : 50;
  const api5 = opts.api5;

  const cnBase = Number(cuenca.cn) || 78;
  let cnAj = ajustarCN(cnBase, api5);
  /* la humedad del suelo medida/modelada puede subir o bajar la clase AMC.
     Se toma la condición más húmeda entre humedad y lluvia previa. */
  const amcSuelo = amcPorHumedad(opts.humedadSuelo);
  if (amcSuelo === 'III' && cnAj.amc !== 'III') cnAj = { ...ajustarCN(cnBase, 60), amc: 'III' };
  else if (amcSuelo === 'I' && cnAj.amc === 'II') cnAj = { ...ajustarCN(cnBase, 10), amc: 'I' };
  const Sret = cnS(cnAj.cn);
  const Ia = 0.2 * Sret;
  const Qmm = escorrentiaSCS(p24, cnAj.cn);
  const volumenM3 = Qmm * A * 1000; // 1 mm sobre 1 km² = 1000 m³

  const tcKirpich = kirpichHoras(L, S);
  const tcGiandotti = giandottiHoras(A, L, H);
  /* En cuencas serranas pequeñas Giandotti sobreestima el tiempo de
     respuesta; para crecidas repentinas manda Kirpich (más corto = aviso
     más temprano, que es el lado seguro). En cuencas grandes se promedia. */
  const tc = A < 500 ? Math.min(tcKirpich, tcGiandotti) : (tcKirpich + tcGiandotti) / 2;
  const lag = tiempoRetardo(tc);
  const duracionH = Number.isFinite(opts.duracionH)
    ? opts.duracionH
    : clamp(tc, 1, 6);
  const tp = tiempoPico(tc, duracionH);
  const qp = caudalPicoSCS(A, Qmm, tp);

  /* hidráulica del tramo principal con la sección declarada */
  const sec = cuenca.section || { b: 20, z: 2, n: 0.035 };
  const canal = { b: sec.b, z: sec.z, n: sec.n, S };
  const hidr = tiranteNormal(canal, qp);
  const celeridad = celeridadCinematica(hidr.velocidad);
  const tiempoTramo = tiempoViajeHoras(L, celeridad);

  const dtH = Number.isFinite(opts.dtH) ? opts.dtH : Math.max(0.1, Math.round((tp / 24) * 100) / 100);
  const hidrograma = opts.hidrograma === false
    ? null
    : hidrogramaTriangular(qp, tp, dtH);

  /* puntos de control: tiempo de llegada del pico aguas abajo */
  const puntos = (cuenca.checkpoints || []).map(pt => {
    const frac = clamp((pt.km || 0) / L, 0, 1);
    const llegadaH = tp * frac;
    const celer = celeridad > 0 ? (frac * L * 1000) / (celeridad * 3600) : null;
    return {
      name: pt.name,
      tipo: pt.tipo || 'localidad',
      km: pt.km,
      lat: pt.lat,
      lon: pt.lon,
      distancia_km: redondear(frac * L, 1),
      llegada_pico_h: redondear(llegadaH, 2),
      llegada_onda_h: redondear(celer, 2)
    };
  });

  return {
    cuenca: { id: cuenca.id, n: cuenca.n, area_km2: A, L_km: L, S: S, H_m: H },
    entrada: {
      p24_mm: p24,
      api5_mm: api5 ?? null,
      humedad_suelo: opts.humedadSuelo ?? null
    },
    suelo: {
      cn_referencia: cnBase,
      cn_ajustado: redondear(cnAj.cn, 1),
      amc: cnAj.amc,
      amc_suelo: amcSuelo || null,
      grupo_hidrologico: grupoSuelo(cnBase),
      retencion_potencial_mm: redondear(Sret, 1),
      abstraccion_inicial_mm: redondear(Ia, 1)
    },
    escorrentia: {
      precipitacion_efectiva_mm: redondear(Qmm, 2),
      coeficiente_efectivo: p24 > 0 ? redondear(Qmm / p24, 3) : 0,
      volumen_m3: Math.round(volumenM3),
      volumen_hm3: redondear(volumenM3 / 1e6, 2)
    },
    tiempos: {
      kirpich_h: redondear(tcKirpich, 2),
      giandotti_h: redondear(tcGiandotti, 2),
      concentracion_h: redondear(tc, 2),
      retardo_h: redondear(lag, 2),
      duracion_lluvia_h: redondear(duracionH, 2),
      pico_h: redondear(tp, 2)
    },
    caudal: {
      pico_m3s: redondear(qp, 1),
      pico_ls: Math.round(qp * 1000),
      lamina_pico_mm_h: duracionH > 0 ? redondear(Qmm / duracionH, 2) : null
    },
    canal: {
      seccion: { b: sec.b, z: sec.z, n: sec.n },
      tirante_normal_m: redondear(hidr.y, 2),
      area_m2: redondear(hidr.area, 1),
      radio_hidraulico_m: redondear(hidr.radio, 2),
      velocidad_ms: redondear(hidr.velocidad, 2),
      celeridad_onda_ms: redondear(celeridad, 2),
      tiempo_tramo_h: redondear(tiempoTramo, 2),
      desborda: !!hidr.desborda
    },
    puntos,
    hidrograma
  };
}

/**
 * Calcula el tránsito en un canal maestro o tramo de río.
 *
 * @param {object} canal  { b, z, n, S, L_km, Q_design, checkpoints }
 * @param {object} opts   { Q, hidrograma, dtH }
 */
export function calcularCanal(canal, opts = {}) {
  if (!canal) return null;
  const Q = Number.isFinite(opts.Q) ? opts.Q : (Number(canal.Q_design) || 5);
  const L = Number(canal.L_km) || 1;
  const S = Number(canal.S) || 0.0005;
  const hidr = tiranteNormal(canal, Q);
  const celeridad = celeridadCinematica(hidr.velocidad);
  const tiempoTotalH = tiempoViajeHoras(L, celeridad);
  const K = tiempoTotalH || 0.1;

  const puntos = (canal.checkpoints || []).map(pt => {
    const frac = clamp((pt.km || 0) / L, 0, 1);
    return {
      name: pt.name,
      tipo: pt.tipo || 'localidad',
      km: pt.km,
      lat: pt.lat,
      lon: pt.lon,
      distancia_km: redondear(frac * L, 1),
      llegada_h: redondear(frac * (tiempoTotalH || 0), 2)
    };
  });

  let transito = null;
  if (Array.isArray(opts.hidrograma) && opts.hidrograma.length) {
    const dtH = opts.dtH || 0.25;
    const I = opts.hidrograma;
    const O = muskingum(I, { K, X: 0.2, dtH });
    const picoEnt = Math.max(...I);
    const picoSal = Math.max(...O);
    const tPicoEnt = I.indexOf(picoEnt) * dtH;
    const tPicoSal = O.indexOf(picoSal) * dtH;
    transito = {
      K_h: redondear(K, 2),
      atenuacion_pct: picoEnt > 0 ? redondear((1 - picoSal / picoEnt) * 100, 1) : 0,
      retardo_h: redondear(tPicoSal - tPicoEnt, 2),
      pico_entrada: redondear(picoEnt, 1),
      pico_salida: redondear(picoSal, 1)
    };
  }

  return {
    canal: { id: canal.id, n: canal.nombre || canal.n, tipo: canal.tipo || 'canal', L_km: L, S },
    seccion: { b: canal.b, z: canal.z, n: canal.n },
    caudal_m3s: Q,
    tirante_normal_m: redondear(hidr.y, 2),
    area_m2: redondear(hidr.area, 1),
    radio_hidraulico_m: redondear(hidr.radio, 2),
    velocidad_ms: redondear(hidr.velocidad, 2),
    celeridad_onda_ms: redondear(celeridad, 2),
    tiempo_total_h: redondear(tiempoTotalH, 2),
    desborda: !!hidr.desborda,
    puntos,
    transito
  };
}
