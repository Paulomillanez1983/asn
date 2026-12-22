import { test, expect } from '@playwright/test';

test('cadena de llegada de una crecida en la cuenca Suquía', async ({ request }) => {
  const r = await request.get('/api/crecida?lat=-31.42&lon=-64.19&p24=100&api5=60');
  expect(r.ok()).toBeTruthy();
  const j = await r.json();
  expect(j.ok).toBe(true);
  expect(j.cuenca.id).toBe('suquia');

  const pts = j.puntos;
  expect(Array.isArray(pts)).toBe(true);
  expect(pts.length).toBeGreaterThanOrEqual(10);

  const tipos = new Set(pts.map(p => p.tipo));
  for (const t of ['localidad', 'barrio', 'arroyo', 'canal', 'ciudad', 'dique']) {
    expect(tipos.has(t), 'falta tipo ' + t).toBe(true);
  }

  const capital = pts.find(p => p.name === 'Córdoba capital');
  const mar = pts.find(p => p.name === 'Mar Chiquita');
  expect(capital).toBeTruthy();
  expect(mar).toBeTruthy();
  expect(capital.llegada_pico_h).toBeGreaterThan(0);
  expect(mar.llegada_pico_h).toBeGreaterThan(capital.llegada_pico_h);
  /* aviso con antelación: el pico no llega en el mismo instante */
  expect(capital.llegada_pico_h).toBeGreaterThan(1);
  expect(j.canal.celeridad_onda_ms).toBeGreaterThan(0);
  expect(j.caudal.pico_m3s).toBeGreaterThan(0);
});

test('cada cuenca de Córdoba tiene su cadena de receptores', async ({ request }) => {
  const r = await request.get('/api/cuencas?p24=60');
  expect(r.ok()).toBeTruthy();
  const j = await r.json();
  expect(j.ok).toBe(true);
  const porId = Object.fromEntries(j.cuencas.map(c => [c.cuenca.id, c]));

  for (const id of ['suquia', 'xanaes', 'ctalamochita', 'chocancharava', 'dulce', 'cruzdel_eje', 'pichanas', 'sauces', 'popopis']) {
    const c = porId[id];
    expect(c, 'cuenca ' + id).toBeTruthy();
    expect(c.puntos.length, id + ' sin receptores').toBeGreaterThanOrEqual(3);
    const tipos = new Set(c.puntos.map(p => p.tipo));
    expect(tipos.size, id + ' sin diversidad de receptores').toBeGreaterThanOrEqual(2);
    const llegadas = c.puntos.map(p => p.llegada_pico_h);
    expect(Math.max(...llegadas), id + ' sin tiempo de llegada').toBeGreaterThan(0);
  }

  const suq = porId.suquia;
  const t = new Set(suq.puntos.map(p => p.tipo));
  for (const x of ['barrio', 'arroyo', 'canal']) expect(t.has(x), 'Suquía sin ' + x).toBe(true);
});

test('los canales maestros informan tirante, velocidad y tiempo de viaje', async ({ request }) => {
  const r = await request.get('/api/cuencas?p24=60');
  const j = await r.json();
  expect(j.canales.length).toBeGreaterThanOrEqual(5);
  for (const c of j.canales) {
    expect(c.canal.id).toBeTruthy();
    expect(typeof c.canal.n).toBe('string');
    expect(c.canal.n).toContain('Canal');
    expect(c.velocidad_ms).toBeGreaterThan(0);
    expect(c.tirante_normal_m).toBeGreaterThan(0);
    expect(c.tiempo_total_h).toBeGreaterThan(0);
    expect(c.puntos.length).toBeGreaterThan(0);
  }
});

test('la tarjeta muestra a dónde llega el agua y en cuántas horas', async ({ page }) => {
  await page.route('**/*', route => {
    const u = route.request().url();
    if (u.includes('open-meteo.com') || u.includes('api.met.no') || /\/api\//.test(new URL(u).pathname)) return route.abort();
    return route.continue();
  });
  await page.addInitScript(() => { try { localStorage.setItem('asn.intro', '1'); } catch (e) { } });
  await page.goto('/');
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    refresh = async () => { };
    const times = Array.from({ length: 12 }, (_, i) => `2026-10-19T${String(12 + i).padStart(2, '0')}:00`);
    const hours = times.map(() => ({ p: 0, prob: 5, gust: 30, cl: 40 }));
    const models = ['ecmwf_ifs025', 'gfs_seamless', 'icon_seamless', 'gem_seamless'].map(m => ({
      m, l: 0, rain: false, wind: false, hail: false, acc: 0, rate: 0, hours
    }));
    S.places = [{ id: 't1', label: 'Casa', addr: 'Córdoba', kind: 'casa', lat: -31.42, lon: -64.19 }];
    S.data = {
      t1: {
        level: 0, votes: { rain: 0, wind: 0 }, ens: { n: 50, rain15: 0, gust60: 0 }, models, times,
        current: { temperature_2m: 18, wind_gusts_10m: 20, weather_code: 1, precipitation: 0 },
        snowHours: times.map(() => 0), snow3: 0, hailPossible: false, storm: false,
        rainRate: 0, gustMax: 20, sunrise: ['2026-10-19T06:33'], sunset: ['2026-10-19T19:31'],
        wx: { current: { temperature_2m: 18, precipitation: 0, weather_code: 1, wind_gusts_10m: 20 }, hourly: { precipitation: [0], weather_code: [1] } },
        cuenca: {
          red: { pluviometros: 10, informando: 8 }, lluvia: { mm24h: 40, mm3h: 12 },
          cuenca: { nombre: 'Río Suquía (Primero)', areaKm2: 1750 },
          altura: { bajo_m: 0.2, alto_m: 0.5, normal_m: 0.85, dias_registro: 365, nota: 'Dato de prueba.' },
          detalle: {
            volumen_hm3: [2.1, 5.4], caudal_ls: [24000, 62000], tiempo_cuenca_h: [12, 20], tiempo_abajo_h: [20, 30],
            pasos: [
              { n: 'Córdoba capital', t: 'ciudad', km: 55, h: 4.5 },
              { n: 'Barrio Centro (Córdoba)', t: 'barrio', km: 56, h: 4.6 },
              { n: 'Canal Maestro Norte', t: 'canal', km: 57.2, h: 4.7 }
            ],
            hidrologia: { cn_ajustado: 88.7, precipitacion_efectiva_mm: 40.4, caudal_pico_m3s: 1715.9, tirante_m: 3.63, velocidad_ms: 5.22, celeridad_ms: 8.7 }
          }
        }
      }
    };
    S.track = {}; S.aseen = {}; S.busy = false; S.view = 'home'; S.rivers = { t1: [] };
    paint();
  });
  const hero = page.locator('.hero').first();
  await hero.locator('summary', { hasText: /^Ver detalle$/ }).click();
  await expect(hero).toContainText('Dónde llega el agua');
  await expect(hero).toContainText('Córdoba capital (ciudad) 4,5 h');
  await expect(hero).toContainText('Barrio Centro (Córdoba) (barrio) 4,6 h');
  await expect(hero).toContainText('Canal Maestro Norte (canal) 4,7 h');

  /* aviso previo por cuenca: lluvia pronosticada + suelo → hora de llegada */
  await page.evaluate(() => {
    S.data.t1.cuenca.alerta_prevista = {
      nivel: 3, titulo: 'Crecida probable', cuenca: 'Río Anisacate (Paravachasca)',
      detalle: 'Cuenca Río Anisacate: se esperan 70 mm en el evento. El pico llegaría a Costa Azul en ~1,8 h.',
      punto: { n: 'Costa Azul' }, eta_h: 1.8
    };
    paint();
  });
  await expect(page.locator('.hero .title')).toHaveText('Crecida probable');
  await expect(page.locator('.hero')).toContainText('Costa Azul');
});

test('subcuenca Anisacate: cadena hasta Costa Azul', async ({ request }) => {
  const r = await request.get('/api/crecida?lat=-31.72&lon=-64.39&p24=70&api5=40');
  expect(r.ok()).toBeTruthy();
  const j = await r.json();
  expect(j.ok).toBe(true);
  expect(j.cuenca.id).toBe('anisacate');
  const pts = j.puntos.map(p => p.name);
  expect(pts).toContain('Costa Azul');
  expect(pts).toContain('Anisacate');
  const costa = j.puntos.find(p => p.name === 'Costa Azul');
  expect(costa.llegada_pico_h).toBeGreaterThan(0);
  expect(costa.llegada_pico_h).toBeLessThan(6);
});

test('subcuenca San Antonio: cadena hasta Tala Huasi', async ({ request }) => {
  const r = await request.get('/api/crecida?lat=-31.47&lon=-64.57&p24=70&api5=40');
  const j = await r.json();
  expect(j.ok).toBe(true);
  expect(j.cuenca.id).toBe('san_antonio');
  const tala = j.puntos.find(p => p.name === 'Tala Huasi');
  expect(tala).toBeTruthy();
  expect(tala.llegada_pico_h).toBeGreaterThan(0);
  expect(tala.llegada_pico_h).toBeLessThan(4);
});

test('/api/cuenca en Costa Azul usa la subcuenca y trae pronóstico de suelo', async ({ request }) => {
  const r = await request.get('/api/cuenca?lat=-31.72&lon=-64.39');
  const j = await r.json();
  expect(j.ok).toBe(true);
  expect(j.cuenca.id).toBe('anisacate');
  expect(j.cuenca.nombre).toContain('Anisacate');
  expect(j.pronostico === null || typeof j.pronostico === 'object').toBe(true);
  expect(j.detalle.pasos.some(p => p.n === 'Costa Azul')).toBe(true);
  expect(j.umbrales_lluvia).toEqual([37, 52, 61, 74]);
});

test('estado de riesgo para todas las cuencas y subcuencas', async ({ request }) => {
  const r = await request.get('/api/riesgo-cuencas');
  expect(r.ok()).toBeTruthy();
  const j = await r.json();
  expect(j.ok).toBe(true);
  expect(j.cuencas.length).toBeGreaterThanOrEqual(21);
  const ids = j.cuencas.map(c => c.id);
  for (const id of ['anisacate', 'san_antonio', 'yuspe', 'san_francisco', 'cosquin', 'panaholma', 'mina_clavero', 'suquia', 'xanaes', 'ctalamochita', 'chocancharava', 'dulce', 'cruzdel_eje', 'pichanas', 'sauces', 'popopis']) {
    expect(ids).toContain(id);
  }
  for (const c of j.cuencas) {
    expect(c).toHaveProperty('pronostico');
    expect(c).toHaveProperty('alerta');
    expect(c).toHaveProperty('relieve');
    if (c.pronostico) {
      expect(typeof c.pronostico.humedad === 'number' || c.pronostico.humedad === null).toBe(true);
      expect(typeof c.pronostico.lluvia6h_mm).toBe('number');
    }
  }
});

test('la página pública de cuencas muestra todas las cuencas y sus alertas', async ({ page }) => {
  await page.route('**/api/riesgo-cuencas', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({
      ok: true, generado: Date.now(),
      cuencas: [
        { id: 'anisacate', n: 'Río Anisacate (Paravachasca)', prov: 'Córdoba', tipo: 'cuenca',
          pronostico: { lluvia6h_mm: 70, lluvia24h_mm: 90, humedad: 0.38, saturacion_pct: 84 },
          relieve: { H_m: 359, S: 0.0083 },
          alerta: { nivel: 3, titulo: 'Crecida probable', detalle: 'Cuenca Río Anisacate: se esperan 70 mm.', punto: { n: 'Costa Azul' }, eta_h: 1.8 } },
        { id: 'suquia', n: 'Río Suquía (Primero)', prov: 'Córdoba', tipo: 'cuenca',
          pronostico: { lluvia6h_mm: 2, lluvia24h_mm: 4, humedad: 0.2, saturacion_pct: 44 },
          relieve: { H_m: 556, S: 0.0028 }, alerta: null }
      ]
    })
  }));
  await page.goto('/cuencas.html');
  await expect(page.locator('#meta')).toContainText('2 cuencas y subcuencas');
  await expect(page.locator('#meta')).toContainText('1 con aviso');
  const anis = page.locator('[data-basin="anisacate"]');
  await expect(anis).toContainText('Crecida probable');
  await expect(anis).toContainText('70 mm');
  await expect(anis).toContainText('Costa Azul');
  await expect(page.locator('[data-basin="suquia"]')).toContainText('Sin alerta');
});
