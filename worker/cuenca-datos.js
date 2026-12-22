/**
 * ASN 4.0 — Cuencas y canales de trabajo
 *
 * Este módulo faltaba en el repositorio: el Worker lo importa para responder
 * /api/cuenca, /api/dictamen y /api/crecida. Sin él, el Worker no arranca.
 *
 * IMPORTANTE (trazabilidad):
 * - Los perímetros `r` son polígonos ESQUEMÁTICOS de trabajo (anillos
 *   [lon, lat]) construidos para cubrir las cuencas principales de Córdoba y
 *   las grandes regiones hídricas de Argentina. No reemplazan al shapefile
 *   oficial de la Autoridad del Agua / INA; se usan para asignar un punto a
 *   una cuenca y para acotar la consulta a los pluviómetros.
 * - Los parámetros hidrológicos (L_km, S, H_m, cn, section) son valores de
 *   trabajo para los cálculos de tránsito de crecida. Están documentados en
 *   docs/HIDROLOGIA.md y pueden calibrarse por cuenca sin tocar el motor.
 * - `area` en km² es el área de referencia de la cuenca; `area_km2` en
 *   NIVEL_CUENCA es el área monitoreada por la red de pluviómetros.
 *
 * Fuentes de nombres y longitudes: INA, Autoridad del Agua de Córdoba,
 * Wikipedia (Río Suquía 200 km; Río Xanaes 340 km) y bibliografía hídrica
 * provincial. Las cifras de Caudal/altura son parámetros de modelo.
 */

/* ------------------------------------------------------------------ */
/* Cuencas de Córdoba (se evalúan primero por orden)                   */
/* ------------------------------------------------------------------ */
const CORDOBA = [
  {
    id: 'san_antonio',
    n: 'Río San Antonio (Punilla)',
    area: 150,
    prov: 'Córdoba',
    L_km: 26,
    S: 0.030,
    H_m: 700,
    cn: 76,
    section: { b: 8, z: 1.5, n: 0.045 },
    checkpoints: [
      { name: 'Sierras Chicas (naciente)', tipo: 'sierra', km: 0, lat: -31.52, lon: -64.68 },
      { name: 'Tala Huasi', tipo: 'localidad', km: 12, lat: -31.47, lon: -64.57 },
      { name: 'Cuesta Blanca', tipo: 'localidad', km: 16, lat: -31.48, lon: -64.57 },
      { name: 'Icho Cruz', tipo: 'localidad', km: 20, lat: -31.48, lon: -64.56 },
      { name: 'Desembocadura (San Roque)', tipo: 'dique', km: 26, lat: -31.44, lon: -64.55 }
    ],
    /* Subcuenca serrana de respuesta muy rápida (crecida de diciembre 2026
       en Tala Huasi). Perímetro esquemático de trabajo. */
    r: [[
      [-31.55, -64.68], [-31.40, -64.68], [-31.38, -64.54],
      [-31.48, -64.52], [-31.54, -64.58]
    ]]
  },
  {
    id: 'anisacate',
    n: 'Río Anisacate (Paravachasca)',
    area: 240,
    prov: 'Córdoba',
    L_km: 43,
    S: 0.022,
    H_m: 600,
    cn: 78,
    section: { b: 10, z: 1.5, n: 0.045 },
    checkpoints: [
      { name: 'Sierras Chicas (naciente)', tipo: 'sierra', km: 0, lat: -31.80, lon: -64.52 },
      { name: 'La Paisanita', tipo: 'localidad', km: 12, lat: -31.76, lon: -64.48 },
      { name: 'Anisacate', tipo: 'localidad', km: 30, lat: -31.73, lon: -64.40 },
      { name: 'Costa Azul', tipo: 'localidad', km: 33, lat: -31.72, lon: -64.39 },
      { name: 'Desembocadura en Xanaes', tipo: 'rio', km: 43, lat: -31.79, lon: -64.34 }
    ],
    /* Afluente principal del Xanaes; crecida de diciembre 2026 en Costa Azul. */
    r: [[
      [-31.85, -64.56], [-31.70, -64.56], [-31.66, -64.44],
      [-31.70, -64.34], [-31.80, -64.32], [-31.85, -64.42]
    ]]
  },
  {
    id: 'yuspe',
    n: 'Río Yuspe (Punilla)',
    area: 190,
    prov: 'Córdoba',
    L_km: 38,
    S: 0.035,
    H_m: 900,
    cn: 76,
    section: { b: 8, z: 1.5, n: 0.045 },
    checkpoints: [
      { name: 'Sierras Chicas (naciente)', tipo: 'sierra', km: 0, lat: -31.34, lon: -64.80 },
      { name: 'Valle del Yuspe', tipo: 'localidad', km: 18, lat: -31.26, lon: -64.70 },
      { name: 'La Juntura (nace el Cosquín)', tipo: 'rio', km: 38, lat: -31.24, lon: -64.55 }
    ],
    r: [[[-31.36, -64.82], [-31.20, -64.70], [-31.20, -64.62], [-31.36, -64.62]]]
  },
  {
    id: 'san_francisco',
    n: 'Río San Francisco (Punilla)',
    area: 220,
    prov: 'Córdoba',
    L_km: 42,
    S: 0.030,
    H_m: 800,
    cn: 77,
    section: { b: 9, z: 1.5, n: 0.045 },
    checkpoints: [
      { name: 'Sierras Chicas (naciente)', tipo: 'sierra', km: 0, lat: -31.15, lon: -64.66 },
      { name: 'La Falda', tipo: 'ciudad', km: 10, lat: -31.09, lon: -64.49 },
      { name: 'Valle Hermoso', tipo: 'localidad', km: 24, lat: -31.12, lon: -64.48 },
      { name: 'La Juntura (nace el Cosquín)', tipo: 'rio', km: 42, lat: -31.24, lon: -64.55 }
    ],
    r: [[[-31.18, -64.68], [-31.00, -64.68], [-31.00, -64.44], [-31.18, -64.44]]]
  },
  {
    id: 'cosquin',
    n: 'Río Cosquín (Punilla)',
    area: 130,
    prov: 'Córdoba',
    L_km: 22,
    S: 0.020,
    H_m: 400,
    cn: 78,
    section: { b: 9, z: 1.5, n: 0.042 },
    checkpoints: [
      { name: 'La Juntura (Yuspe + San Francisco)', tipo: 'rio', km: 0, lat: -31.24, lon: -64.55 },
      { name: 'Cosquín', tipo: 'ciudad', km: 8, lat: -31.25, lon: -64.48 },
      { name: 'Bialet Massé', tipo: 'localidad', km: 18, lat: -31.32, lon: -64.47 },
      { name: 'Desembocadura (San Roque)', tipo: 'dique', km: 22, lat: -31.38, lon: -64.47 }
    ],
    r: [[[-31.32, -64.58], [-31.20, -64.58], [-31.20, -64.42], [-31.32, -64.42]]]
  },
  {
    id: 'suquia',
    n: 'Río Suquía (Primero)',
    area: 1750,
    prov: 'Córdoba',
    L_km: 200,
    S: 0.0028,
    H_m: 560,
    cn: 78,
    section: { b: 18, z: 2, n: 0.032 },
    checkpoints: [
      { name: 'Dique San Roque', tipo: 'dique', km: 0, lat: -31.38, lon: -64.47 },
      { name: 'Villa Carlos Paz', tipo: 'ciudad', km: 8, lat: -31.42, lon: -64.50 },
      { name: 'Bialet Massé', tipo: 'localidad', km: 18, lat: -31.32, lon: -64.47 },
      { name: 'Barrio Argüello (Córdoba)', tipo: 'barrio', km: 48, lat: -31.36, lon: -64.26 },
      { name: 'Córdoba capital', tipo: 'ciudad', km: 55, lat: -31.42, lon: -64.19 },
      { name: 'Barrio Centro (Córdoba)', tipo: 'barrio', km: 56, lat: -31.42, lon: -64.19 },
      { name: 'Arroyo La Cañada', tipo: 'arroyo', km: 56.5, lat: -31.42, lon: -64.20 },
      { name: 'Barrio Güemes (Córdoba)', tipo: 'barrio', km: 57, lat: -31.43, lon: -64.20 },
      { name: 'Canal Maestro Norte', tipo: 'canal', km: 57.2, lat: -31.41, lon: -64.17 },
      { name: 'Canal Maestro Sur', tipo: 'canal', km: 58, lat: -31.44, lon: -64.18 },
      { name: 'Barrio Alberdi (Córdoba)', tipo: 'barrio', km: 59, lat: -31.40, lon: -64.21 },
      { name: 'Monte Cristo', tipo: 'localidad', km: 90, lat: -31.34, lon: -63.95 },
      { name: 'Río Primero', tipo: 'ciudad', km: 130, lat: -31.28, lon: -63.62 },
      { name: 'Santa Rosa de Río Primero', tipo: 'localidad', km: 160, lat: -31.15, lon: -63.40 },
      { name: 'Mar Chiquita', tipo: 'humedal', km: 200, lat: -30.92, lon: -62.95 }
    ],
    r: [[
      [-31.05, -64.82], [-30.86, -64.58], [-30.78, -63.90], [-30.92, -62.98],
      [-31.18, -62.82], [-31.42, -63.25], [-31.55, -63.82], [-31.66, -64.14],
      [-31.61, -64.52], [-31.46, -64.76], [-31.26, -64.86]
    ]]
  },
  {
    id: 'xanaes',
    n: 'Río Xanaes (Segundo)',
    area: 5300,
    prov: 'Córdoba',
    L_km: 340,
    S: 0.0022,
    H_m: 950,
    cn: 80,
    section: { b: 22, z: 2, n: 0.035 },
    checkpoints: [
      { name: 'Embalse Los Molinos', tipo: 'dique', km: 0, lat: -31.82, lon: -64.53 },
      { name: 'Despeñaderos', tipo: 'localidad', km: 60, lat: -31.78, lon: -64.30 },
      { name: 'Pilar', tipo: 'localidad', km: 90, lat: -31.68, lon: -63.88 },
      { name: 'Río Segundo', tipo: 'ciudad', km: 120, lat: -31.65, lon: -63.91 },
      { name: 'Barrio Norte (Río Segundo)', tipo: 'barrio', km: 121, lat: -31.64, lon: -63.92 },
      { name: 'Canal Maestro Sur (Río Segundo)', tipo: 'canal', km: 125, lat: -31.66, lon: -63.86 },
      { name: 'Villa del Rosario', tipo: 'localidad', km: 160, lat: -31.56, lon: -63.53 },
      { name: 'Arroyito', tipo: 'ciudad', km: 210, lat: -31.42, lon: -63.05 },
      { name: 'El Tío', tipo: 'localidad', km: 260, lat: -31.30, lon: -62.85 },
      { name: 'Mar Chiquita', tipo: 'humedal', km: 340, lat: -30.95, lon: -62.85 }
    ],
    r: [[
      [-31.55, -64.92], [-31.58, -64.25], [-31.62, -63.45], [-31.52, -62.78],
      [-31.76, -62.74], [-32.02, -62.86], [-32.16, -63.42], [-32.08, -63.98],
      [-32.08, -64.52], [-31.96, -64.92]
    ]]
  },
  {
    id: 'ctalamochita',
    n: 'Río Ctalamochita (Tercero)',
    area: 3400,
    prov: 'Córdoba',
    L_km: 337,
    S: 0.0020,
    H_m: 1100,
    cn: 79,
    section: { b: 24, z: 2, n: 0.034 },
    checkpoints: [
      { name: 'Embalse Río Tercero', tipo: 'dique', km: 0, lat: -32.18, lon: -64.62 },
      { name: 'Río Tercero', tipo: 'ciudad', km: 15, lat: -32.17, lon: -64.11 },
      { name: 'Tancacha', tipo: 'localidad', km: 40, lat: -32.24, lon: -63.98 },
      { name: 'Hernando', tipo: 'localidad', km: 70, lat: -32.29, lon: -63.64 },
      { name: 'Ballesteros', tipo: 'localidad', km: 95, lat: -32.34, lon: -63.40 },
      { name: 'Villa María', tipo: 'ciudad', km: 120, lat: -32.41, lon: -63.24 },
      { name: 'Barrio Centro (Villa María)', tipo: 'barrio', km: 121, lat: -32.41, lon: -63.24 },
      { name: 'Villa Nueva', tipo: 'ciudad', km: 124, lat: -32.43, lon: -63.25 },
      { name: 'Canal Principal (Sistema Río Tercero)', tipo: 'canal', km: 128, lat: -32.40, lon: -63.18 },
      { name: 'Bell Ville', tipo: 'ciudad', km: 190, lat: -32.63, lon: -62.69 },
      { name: 'Marcos Juárez', tipo: 'ciudad', km: 260, lat: -32.70, lon: -62.10 },
      { name: 'Carcarañá (Santa Fe)', tipo: 'ciudad', km: 337, lat: -32.86, lon: -61.99 }
    ],
    r: [[
      [-32.10, -64.98], [-32.05, -64.38], [-32.10, -63.55], [-32.18, -62.68],
      [-32.38, -61.92], [-32.68, -61.95], [-32.78, -62.62], [-32.68, -63.32],
      [-32.60, -64.02], [-32.56, -64.62], [-32.46, -64.98]
    ]]
  },
  {
    id: 'chocancharava',
    n: 'Río Chocancharava (Cuarto)',
    area: 2600,
    prov: 'Córdoba',
    L_km: 280,
    S: 0.0018,
    H_m: 980,
    cn: 81,
    section: { b: 20, z: 2, n: 0.035 },
    checkpoints: [
      { name: 'Altas Cumbres', tipo: 'sierra', km: 0, lat: -32.62, lon: -64.92 },
      { name: 'Las Higueras', tipo: 'localidad', km: 105, lat: -33.09, lon: -64.29 },
      { name: 'Río Cuarto', tipo: 'ciudad', km: 110, lat: -33.13, lon: -64.35 },
      { name: 'Barrio Centro (Río Cuarto)', tipo: 'barrio', km: 111, lat: -33.13, lon: -64.35 },
      { name: 'Arroyo El Pueblo', tipo: 'arroyo', km: 112, lat: -33.12, lon: -64.34 },
      { name: 'Canal Maestro Sur (Río Cuarto)', tipo: 'canal', km: 115, lat: -33.14, lon: -64.30 },
      { name: 'La Carlota', tipo: 'ciudad', km: 190, lat: -33.42, lon: -63.30 },
      { name: 'Canals', tipo: 'localidad', km: 235, lat: -33.56, lon: -62.90 },
      { name: 'Pergamino (Buenos Aires)', tipo: 'ciudad', km: 280, lat: -33.89, lon: -60.57 }
    ],
    r: [[
      [-32.62, -65.02], [-32.60, -64.40], [-32.74, -63.88], [-33.00, -63.18],
      [-33.26, -62.68], [-33.62, -62.70], [-33.68, -63.42], [-33.58, -64.08],
      [-33.50, -64.58], [-33.14, -65.02]
    ]]
  },
  {
    id: 'popopis',
    n: 'Río Popopis (Quinto)',
    area: 4200,
    prov: 'Córdoba / San Luis',
    L_km: 420,
    S: 0.0014,
    H_m: 700,
    cn: 82,
    section: { b: 26, z: 2, n: 0.036 },
    checkpoints: [
      { name: 'Sierra de San Luis', tipo: 'sierra', km: 0, lat: -33.25, lon: -65.45 },
      { name: 'Villa Mercedes', tipo: 'ciudad', km: 80, lat: -33.68, lon: -65.46 },
      { name: 'Justo Daract', tipo: 'localidad', km: 130, lat: -33.86, lon: -65.18 },
      { name: 'Vicuña Mackenna', tipo: 'localidad', km: 190, lat: -33.92, lon: -64.39 },
      { name: 'Santa Rosa (La Pampa)', tipo: 'ciudad', km: 220, lat: -36.62, lon: -64.29 },
      { name: 'Buchardo', tipo: 'localidad', km: 330, lat: -34.72, lon: -63.53 }
    ],
    r: [[
      [-33.62, -65.18], [-33.48, -64.58], [-33.66, -64.02], [-34.00, -63.62],
      [-34.42, -63.28], [-34.62, -63.80], [-34.36, -64.42], [-34.02, -65.00],
      [-33.96, -65.55], [-33.78, -65.60]
    ]]
  },
  {
    id: 'cruzdel_eje',
    n: 'Río Cruz del Eje',
    area: 1600,
    prov: 'Córdoba',
    L_km: 150,
    S: 0.0040,
    H_m: 620,
    cn: 77,
    section: { b: 14, z: 2, n: 0.033 },
    checkpoints: [
      { name: 'Sierras de Córdoba', tipo: 'sierra', km: 0, lat: -30.55, lon: -64.88 },
      { name: 'Villa de Soto', tipo: 'localidad', km: 35, lat: -30.85, lon: -64.99 },
      { name: 'Cruz del Eje', tipo: 'ciudad', km: 70, lat: -30.73, lon: -64.80 },
      { name: 'Barrio Centro (Cruz del Eje)', tipo: 'barrio', km: 71, lat: -30.73, lon: -64.80 },
      { name: 'Canal Cruz del Eje', tipo: 'canal', km: 95, lat: -30.70, lon: -64.72 },
      { name: 'Embalse Cruz del Eje', tipo: 'dique', km: 120, lat: -30.58, lon: -64.65 }
    ],
    r: [[
      [-30.42, -65.22], [-30.34, -64.62], [-30.54, -64.34], [-30.86, -64.34],
      [-31.00, -64.74], [-30.80, -65.18]
    ]]
  },
  {
    id: 'pichanas',
    n: 'Río Pichanas / Pintos',
    area: 1900,
    prov: 'Córdoba',
    L_km: 180,
    S: 0.0035,
    H_m: 700,
    cn: 78,
    section: { b: 16, z: 2, n: 0.034 },
    checkpoints: [
      { name: 'Sierra de Pocho', tipo: 'sierra', km: 0, lat: -30.90, lon: -65.30 },
      { name: 'Salsacate', tipo: 'localidad', km: 40, lat: -31.32, lon: -65.09 },
      { name: 'Taninga', tipo: 'localidad', km: 70, lat: -31.15, lon: -65.05 },
      { name: 'Canal Maestro Pichanas', tipo: 'canal', km: 90, lat: -30.74, lon: -64.96 },
      { name: 'Embalse Pichanas', tipo: 'dique', km: 150, lat: -30.60, lon: -64.72 }
    ],
    r: [[
      [-30.68, -65.58], [-30.54, -65.20], [-30.76, -65.02], [-31.16, -65.04],
      [-31.32, -65.44], [-31.06, -65.72]
    ]]
  },
  {
    id: 'panaholma',
    n: 'Río Panaholma (Traslasierra)',
    area: 320,
    prov: 'Córdoba',
    L_km: 36,
    S: 0.025,
    H_m: 900,
    cn: 77,
    section: { b: 10, z: 1.5, n: 0.045 },
    checkpoints: [
      { name: 'Sierras de Pocho (naciente)', tipo: 'sierra', km: 0, lat: -31.45, lon: -65.18 },
      { name: 'Panaholma', tipo: 'localidad', km: 14, lat: -31.55, lon: -65.05 },
      { name: 'Villa Cura Brochero', tipo: 'localidad', km: 30, lat: -31.67, lon: -65.02 },
      { name: 'Juntura (nace Los Sauces)', tipo: 'rio', km: 36, lat: -31.72, lon: -65.00 }
    ],
    r: [[[-31.62, -65.22], [-31.40, -65.22], [-31.38, -65.05], [-31.62, -64.98]]]
  },
  {
    id: 'mina_clavero',
    n: 'Río Mina Clavero (Traslasierra)',
    area: 260,
    prov: 'Córdoba',
    L_km: 32,
    S: 0.028,
    H_m: 850,
    cn: 78,
    section: { b: 10, z: 1.5, n: 0.045 },
    checkpoints: [
      { name: 'Sierras (naciente)', tipo: 'sierra', km: 0, lat: -31.86, lon: -65.10 },
      { name: 'Mina Clavero', tipo: 'ciudad', km: 26, lat: -31.72, lon: -65.00 },
      { name: 'Juntura (nace Los Sauces)', tipo: 'rio', km: 32, lat: -31.72, lon: -65.00 }
    ],
    r: [[[-31.86, -65.14], [-31.66, -65.12], [-31.64, -64.96], [-31.86, -64.96]]]
  },
  {
    id: 'sauces',
    n: 'Río de los Sauces',
    area: 1200,
    prov: 'Córdoba',
    L_km: 120,
    S: 0.0050,
    H_m: 650,
    cn: 76,
    section: { b: 12, z: 2, n: 0.034 },
    checkpoints: [
      { name: 'Villa Dolores', tipo: 'ciudad', km: 0, lat: -31.95, lon: -65.20 },
      { name: 'Barrio Centro (Villa Dolores)', tipo: 'barrio', km: 1, lat: -31.95, lon: -65.20 },
      { name: 'San Pedro', tipo: 'localidad', km: 15, lat: -31.78, lon: -65.10 },
      { name: 'San Javier', tipo: 'localidad', km: 45, lat: -31.78, lon: -65.05 },
      { name: 'Canal de los Sauces', tipo: 'canal', km: 70, lat: -31.70, lon: -65.02 },
      { name: 'Yacanto', tipo: 'localidad', km: 100, lat: -31.75, lon: -64.98 }
    ],
    r: [[
      [-31.28, -65.78], [-31.18, -65.34], [-31.36, -65.08], [-31.82, -65.04],
      [-32.38, -65.06], [-32.52, -65.66], [-32.10, -66.00], [-31.58, -66.00]
    ]]
  },
  {
    id: 'dulce',
    n: 'Río Dulce (Petri)',
    area: 8900,
    prov: 'Córdoba / Santiago del Estero',
    L_km: 450,
    S: 0.0010,
    H_m: 480,
    cn: 82,
    section: { b: 30, z: 2, n: 0.038 },
    checkpoints: [
      { name: 'Sinsacate (Córdoba)', tipo: 'localidad', km: 0, lat: -30.55, lon: -64.28 },
      { name: 'Jesús María', tipo: 'ciudad', km: 30, lat: -30.98, lon: -64.09 },
      { name: 'Deán Funes', tipo: 'ciudad', km: 60, lat: -30.42, lon: -64.35 },
      { name: 'Santiago del Estero', tipo: 'ciudad', km: 220, lat: -27.78, lon: -64.26 },
      { name: 'Barrio Centro (Santiago)', tipo: 'barrio', km: 222, lat: -27.78, lon: -64.26 },
      { name: 'Canal de Dios', tipo: 'canal', km: 240, lat: -27.60, lon: -64.20 },
      { name: 'Termas de Río Hondo', tipo: 'ciudad', km: 300, lat: -27.49, lon: -64.86 },
      { name: 'Mar Chiquita', tipo: 'humedal', km: 450, lat: -30.85, lon: -63.10 }
    ],
    r: [[
      [-29.60, -64.90], [-29.42, -64.02], [-29.26, -63.20], [-29.58, -62.72],
      [-30.24, -62.66], [-30.64, -63.02], [-30.78, -63.72], [-30.92, -64.30],
      [-30.88, -64.92], [-30.34, -65.16]
    ]]
  }
];

/* ------------------------------------------------------------------ */
/* Grandes cuencas nacionales (perímetros esquemáticos de trabajo)     */
/* ------------------------------------------------------------------ */
const NACIONALES = [
  {
    id: 'uruguay',
    n: 'Río Uruguay',
    area: 365000,
    prov: 'Misiones / Corrientes / Entre Ríos',
    L_km: 1100,
    S: 0.00025,
    H_m: 260,
    cn: 84,
    section: { b: 120, z: 2, n: 0.035 },
    checkpoints: [
      { name: 'El Soberbio (Misiones)', km: 0, lat: -27.30, lon: -54.20 },
      { name: 'Paso de los Libres', km: 420, lat: -29.71, lon: -57.09 },
      { name: 'Concordia', km: 700, lat: -31.39, lon: -58.02 }
    ],
    r: [[
      [-27.40, -54.35], [-28.20, -54.45], [-29.55, -56.15], [-31.00, -57.85],
      [-33.05, -58.40], [-34.05, -58.30], [-33.80, -57.00], [-32.00, -55.50],
      [-30.00, -54.80], [-28.50, -53.95]
    ]]
  },
  {
    id: 'parana',
    n: 'Río Paraná',
    area: 2600000,
    prov: 'Misiones / Corrientes / Chaco / Santa Fe / Entre Ríos / Buenos Aires',
    L_km: 1700,
    S: 0.00008,
    H_m: 140,
    cn: 85,
    section: { b: 600, z: 2, n: 0.028 },
    checkpoints: [
      { name: 'Posadas', km: 0, lat: -27.36, lon: -55.90 },
      { name: 'Corrientes', km: 440, lat: -27.47, lon: -58.83 },
      { name: 'Itatí', km: 520, lat: -27.27, lon: -58.24 },
      { name: 'Santa Fe', km: 900, lat: -31.63, lon: -60.70 },
      { name: 'Rosario', km: 1100, lat: -32.95, lon: -60.65 },
      { name: 'Buenos Aires', km: 1600, lat: -34.60, lon: -58.38 }
    ],
    r: [[
      [-25.60, -54.90], [-26.00, -53.70], [-27.40, -54.20], [-28.80, -55.80],
      [-30.20, -57.60], [-32.00, -58.80], [-33.40, -58.60], [-34.30, -58.20],
      [-34.60, -59.50], [-33.60, -60.80], [-31.80, -61.20], [-30.50, -61.00],
      [-29.20, -60.20], [-28.40, -59.00], [-27.50, -58.20], [-26.40, -57.00],
      [-25.60, -56.00]
    ]]
  },
  {
    id: 'chaco',
    n: 'Ríos Bermejo y Pilcomayo (Gran Chaco)',
    area: 420000,
    prov: 'Salta / Formosa / Chaco',
    L_km: 1300,
    S: 0.00012,
    H_m: 300,
    cn: 86,
    section: { b: 150, z: 2, n: 0.040 },
    checkpoints: [
      { name: 'Alto Bermejo (Salta)', km: 0, lat: -22.60, lon: -64.20 },
      { name: 'Pilcomayo (Formosa)', km: 600, lat: -25.20, lon: -58.10 }
    ],
    r: [[
      [-21.80, -62.60], [-21.90, -60.00], [-22.50, -57.60], [-24.50, -57.80],
      [-25.50, -58.60], [-25.80, -60.50], [-25.00, -62.50], [-24.00, -63.50],
      [-23.00, -64.00]
    ]]
  },
  {
    id: 'salado_norte',
    n: 'Río Salado del Norte',
    area: 220000,
    prov: 'Salta / Tucumán / Santiago del Estero / Santa Fe',
    L_km: 1100,
    S: 0.00018,
    H_m: 380,
    cn: 84,
    section: { b: 90, z: 2, n: 0.040 },
    checkpoints: [
      { name: 'Salta capital', km: 0, lat: -24.78, lon: -65.41 },
      { name: 'Santiago del Estero', km: 500, lat: -27.78, lon: -64.26 },
      { name: 'Santa Fe', km: 1050, lat: -31.63, lon: -60.70 }
    ],
    r: [[
      [-26.00, -64.50], [-26.20, -62.60], [-27.50, -61.80], [-29.00, -61.50],
      [-30.20, -61.80], [-30.40, -63.00], [-29.40, -64.20], [-28.20, -64.80],
      [-27.00, -65.00]
    ]]
  },
  {
    id: 'cuyo',
    n: 'Sistema del Desaguadero (Mendoza, San Juan, San Luis)',
    area: 280000,
    prov: 'Mendoza / San Juan / San Luis',
    L_km: 900,
    S: 0.00060,
    H_m: 1200,
    cn: 80,
    section: { b: 55, z: 2, n: 0.038 },
    checkpoints: [
      { name: 'San Juan', km: 0, lat: -31.54, lon: -68.54 },
      { name: 'Mendoza', km: 250, lat: -32.89, lon: -68.85 },
      { name: 'San Luis', km: 520, lat: -33.30, lon: -66.34 }
    ],
    r: [[
      [-28.50, -70.50], [-28.00, -68.50], [-29.50, -67.50], [-31.00, -67.00],
      [-32.50, -67.00], [-34.00, -67.50], [-35.50, -68.50], [-36.50, -70.00],
      [-35.00, -70.60], [-32.00, -70.50], [-30.00, -70.40]
    ]]
  },
  {
    id: 'negro',
    n: 'Río Negro (Limay · Neuquén · Negro)',
    area: 140000,
    prov: 'Neuquén / Río Negro / Buenos Aires',
    L_km: 700,
    S: 0.00040,
    H_m: 500,
    cn: 82,
    section: { b: 160, z: 2, n: 0.033 },
    checkpoints: [
      { name: 'Neuquén', km: 0, lat: -38.95, lon: -68.06 },
      { name: 'General Roca', km: 120, lat: -39.03, lon: -67.58 },
      { name: 'Viedma', km: 620, lat: -40.81, lon: -62.99 }
    ],
    r: [[
      [-36.00, -71.00], [-36.00, -68.00], [-36.50, -65.00], [-38.50, -64.50],
      [-40.50, -65.00], [-41.50, -68.00], [-41.00, -71.00], [-38.50, -71.20]
    ]]
  },
  {
    id: 'colorado',
    n: 'Río Colorado',
    area: 90000,
    prov: 'Mendoza / La Pampa / Río Negro',
    L_km: 920,
    S: 0.00035,
    H_m: 600,
    cn: 80,
    section: { b: 110, z: 2, n: 0.036 },
    checkpoints: [
      { name: 'Buta Ranquil', km: 0, lat: -37.05, lon: -69.75 },
      { name: 'Río Colorado', km: 650, lat: -38.99, lon: -64.10 }
    ],
    r: [[
      [-36.10, -70.20], [-35.80, -68.00], [-36.20, -65.50], [-37.20, -64.20],
      [-38.80, -64.20], [-39.20, -66.00], [-38.20, -69.20], [-37.00, -70.40]
    ]]
  },
  {
    id: 'chubut',
    n: 'Río Chubut',
    area: 55000,
    prov: 'Chubut',
    L_km: 810,
    S: 0.00060,
    H_m: 700,
    cn: 78,
    section: { b: 60, z: 2, n: 0.036 },
    checkpoints: [
      { name: 'Esquel', km: 0, lat: -42.91, lon: -71.32 },
      { name: 'Paso de Indios', km: 380, lat: -43.87, lon: -69.05 },
      { name: 'Rawson', km: 800, lat: -43.30, lon: -65.10 }
    ],
    r: [[
      [-41.50, -72.00], [-41.50, -68.00], [-42.50, -65.00], [-45.50, -65.50],
      [-46.00, -68.00], [-45.80, -71.00], [-43.50, -72.00]
    ]]
  },
  {
    id: 'santa_cruz',
    n: 'Ríos de Santa Cruz (Deseado · Santa Cruz · Gallegos)',
    area: 80000,
    prov: 'Santa Cruz',
    L_km: 700,
    S: 0.00070,
    H_m: 800,
    cn: 76,
    section: { b: 70, z: 2, n: 0.035 },
    checkpoints: [
      { name: 'El Calafate (Santa Cruz)', km: 0, lat: -50.34, lon: -72.26 },
      { name: 'Comandante Luis Piedrabuena', km: 420, lat: -49.98, lon: -68.95 },
      { name: 'Puerto Santa Cruz', km: 560, lat: -50.02, lon: -68.52 }
    ],
    r: [[
      [-46.00, -66.50], [-46.00, -70.50], [-48.00, -73.00], [-51.00, -72.50],
      [-52.00, -70.00], [-51.50, -68.50], [-48.50, -65.80]
    ]]
  },
  {
    id: 'tierra_del_fuego',
    n: 'Río Grande (Tierra del Fuego)',
    area: 5000,
    prov: 'Tierra del Fuego',
    L_km: 240,
    S: 0.0010,
    H_m: 300,
    cn: 78,
    section: { b: 40, z: 2, n: 0.035 },
    checkpoints: [
      { name: 'Río Grande', km: 100, lat: -53.79, lon: -67.70 }
    ],
    r: [[
      [-52.60, -70.00], [-52.60, -65.00], [-54.90, -65.00], [-55.00, -68.00],
      [-54.40, -71.00], [-53.40, -71.00]
    ]]
  }
];

/* Los anillos se escriben [lat, lon] por comodidad de lectura y se exportan
   como [lon, lat], que es lo que espera puntoEnAnillo() del Worker. */
const normalizarAnillos = c => ({
  ...c,
  r: c.r.map(anillo => anillo.map(([lat, lon]) => [lon, lat]))
});

export const CUENCAS = [...CORDOBA, ...NACIONALES].map(normalizarAnillos);

/* ------------------------------------------------------------------ */
/* Canales maestros y principales cursos navegables de Córdoba         */
/* ------------------------------------------------------------------ */
/**
 * Cada canal se modela como un tramo trapezoidal:
 *   plantilla b0 (m), talud z (H:V), Manning n, pendiente S (m/m).
 * `Q_design` es el caudal de diseño de referencia en m³/s.
 * La geometría de los canales maestros es de trabajo; la traza se usa para
 * ubicar los puntos de control y calcular el tránsito de la onda de crecida.
 */
export const CANALES = [
  {
    id: 'cm-norte',
    nombre: 'Canal Maestro Norte (Sistema Río Primero)',
    tipo: 'canal',
    cuenca: 'suquia',
    L_km: 38,
    S: 0.00035,
    b: 12, z: 1.5, n: 0.025,
    Q_design: 18,
    checkpoints: [
      { name: 'Toma Dique Mal Paso', km: 0, lat: -31.42, lon: -64.23 },
      { name: 'Juárez Celman', km: 22, lat: -31.25, lon: -64.10 },
      { name: 'Estación Juárez Celman', km: 36, lat: -31.22, lon: -64.05 }
    ]
  },
  {
    id: 'cm-sur',
    nombre: 'Canal Maestro Sur (Sistema Río Primero)',
    tipo: 'canal',
    cuenca: 'suquia',
    L_km: 33,
    S: 0.00040,
    b: 10, z: 1.5, n: 0.025,
    Q_design: 14,
    checkpoints: [
      { name: 'Toma Dique Mal Paso', km: 0, lat: -31.44, lon: -64.23 },
      { name: 'Río Primero', km: 25, lat: -31.33, lon: -63.72 }
    ]
  },
  {
    id: 'cm-pichanas',
    nombre: 'Canal Maestro Pichanas (Margen Izquierda)',
    tipo: 'canal',
    cuenca: 'pichanas',
    L_km: 46,
    S: 0.00060,
    b: 7, z: 1.5, n: 0.024,
    Q_design: 8,
    checkpoints: [
      { name: 'Dique Pichanas', km: 0, lat: -30.76, lon: -65.05 },
      { name: 'Chañar (Sistema de Riego)', km: 30, lat: -30.66, lon: -64.95 },
      { name: 'Cruz del Eje', km: 46, lat: -30.73, lon: -64.80 }
    ]
  },
  {
    id: 'cm-cruz-del-eje',
    nombre: 'Canal Maestro Cruz del Eje',
    tipo: 'canal',
    cuenca: 'cruzdel_eje',
    L_km: 28,
    S: 0.00080,
    b: 6, z: 1.5, n: 0.024,
    Q_design: 6,
    checkpoints: [
      { name: 'Dique Cruz del Eje', km: 0, lat: -30.58, lon: -64.65 },
      { name: 'Cruz del Eje', km: 18, lat: -30.73, lon: -64.80 }
    ]
  },
  {
    id: 'cm-tala',
    nombre: 'Canal Maestro Tala (Sistema Río Tercero)',
    tipo: 'canal',
    cuenca: 'ctalamochita',
    L_km: 40,
    S: 0.00050,
    b: 8, z: 1.5, n: 0.025,
    Q_design: 10,
    checkpoints: [
      { name: 'Dique Piedras Moras', km: 0, lat: -32.38, lon: -64.55 },
      { name: 'Tancacha', km: 25, lat: -32.38, lon: -64.05 },
      { name: 'Villa María', km: 40, lat: -32.41, lon: -63.24 }
    ]
  },
  {
    id: 'cm-carnerillo',
    nombre: 'Canal Maestro Carnerillo (Sistema Río Cuarto)',
    tipo: 'canal',
    cuenca: 'chocancharava',
    L_km: 32,
    S: 0.00055,
    b: 7, z: 1.5, n: 0.025,
    Q_design: 7,
    checkpoints: [
      { name: 'Toma Río Cuarto', km: 0, lat: -33.13, lon: -64.35 },
      { name: 'Carnerillo', km: 32, lat: -32.95, lon: -64.05 }
    ]
  },
  {
    id: 'cm-xanaes',
    nombre: 'Canal Maestro Xanaes (Sistema Río Segundo)',
    tipo: 'canal',
    cuenca: 'xanaes',
    L_km: 52,
    S: 0.00040,
    b: 9, z: 1.5, n: 0.025,
    Q_design: 12,
    checkpoints: [
      { name: 'Dique Los Molinos', km: 0, lat: -31.82, lon: -64.53 },
      { name: 'Despeñaderos', km: 26, lat: -31.65, lon: -64.28 },
      { name: 'Río Segundo', km: 52, lat: -31.65, lon: -63.91 }
    ]
  },
  {
    id: 'canal-la-canada',
    nombre: 'Canal La Cañada (Córdoba capital)',
    tipo: 'canal',
    cuenca: 'suquia',
    L_km: 14,
    S: 0.00120,
    b: 5, z: 1.2, n: 0.026,
    Q_design: 4,
    checkpoints: [
      { name: 'Naciente', km: 0, lat: -31.46, lon: -64.26 },
      { name: 'Desembocadura Suquía', km: 14, lat: -31.42, lon: -64.19 }
    ]
  }
];

/** Busca una cuenca por id (útil para tests y para el Worker). */
export function cuencaPorId(id) {
  return CUENCAS.find(c => c.id === id) || null;
}

/** Busca un canal por id. */
export function canalPorId(id) {
  return CANALES.find(c => c.id === id) || null;
}


