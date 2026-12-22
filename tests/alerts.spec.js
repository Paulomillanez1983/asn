import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('asn.intro', '1'); } catch (e) { }
    window.__notifs = [];
    try { Object.defineProperty(Notification, 'permission', { get: () => 'granted' }); } catch (e) { }
    try {
      ServiceWorkerRegistration.prototype.showNotification = function (title, options) {
        window.__notifs.push({ title, body: (options && options.body) || '', tag: (options && options.tag) || '' });
        return Promise.resolve();
      };
    } catch (e) { }
  });

  await page.route('**/*', route => {
    const u = route.request().url();
    const path = new URL(u).pathname;
    if (u.includes('open-meteo.com') || u.includes('api.met.no') || /\/api\//.test(path)) return route.abort();
    return route.continue();
  });
});

async function seed(page, level = 0) {
  await page.waitForTimeout(500);
  await page.evaluate((lvl) => {
    refresh = async () => { };
    const times = Array.from({ length: 12 }, (_, i) => `2026-10-19T${String(12 + i).padStart(2, '0')}:00`);
    const hours = times.map(() => ({ p: 0, prob: 5, gust: 30, cl: 40 }));
    const models = ['ecmwf_ifs025', 'gfs_seamless', 'icon_seamless', 'gem_seamless'].map(m => ({
      m, l: lvl, rain: lvl >= 1, wind: false, hail: false, acc: 0, rate: 0, hours
    }));
    const d = {
      level: lvl,
      votes: { rain: lvl >= 1 ? 4 : 0, wind: 0 },
      ens: { n: 50, rain15: 0.5, gust60: 0.1 },
      models, times,
      current: { temperature_2m: 18, wind_gusts_10m: 30, weather_code: 1, precipitation: 0 },
      snowHours: times.map(() => 0), snow3: 0, hailPossible: false, storm: false,
      rainRate: lvl >= 1 ? 5 : 0, gustMax: 30,
      sunrise: ['2026-10-19T06:33'], sunset: ['2026-10-19T19:31']
    };
    S.places = [{ id: 't1', label: 'Casa', addr: 'Test 123', kind: 'casa', lat: -31.29, lon: -64.3 }];
    S.data = { t1: d };
    S.track = {};
    S.aseen = {};
    S.busy = false;
    S.view = 'home';
    S.rivers = { t1: [] };
    paint();
  }, level);
}

const QUAKE = {
  ok: true, level: 2, evento: {
    id: 'q1', mag: 6.1, distKm: 48, mmi: 6.2, depthKm: 22,
    place: '20 km S of Mendoza, Argentina', time: Date.now()
  }
};

test('varias alertas en el mismo lugar conviven y la más grave manda', async ({ page }) => {
  await page.goto('/');
  await seed(page, 2);
  await page.evaluate((q) => {
    S.data.t1.hydro = {
      level: 3, now: 7.6, al: 6.8, ev: 7.5, headline: 'Crecida: el agua llegó al nivel de evacuación',
      plain: 'El agua llegó al nivel de evacuación: las zonas bajas se inundan.',
      advice: 'Seguí las indicaciones de Defensa Civil.', river: 'Río Test (4 km)',
      hist: [['10-18', 7.0], ['10-19', 7.6]], gauge: { min: 0, max: 8.5, al: 6.8, ev: 7.5, now: 7.6 },
      slope: 0.2, trend: { key: 'sube', word: 'subiendo', arrow: '⬆' }
    };
    S.data.t1.quake = q;
    paint();
  }, QUAKE);

  const card = page.locator('.hero.flood3');
  await expect(card).toHaveCount(1);
  await expect(card.locator('.title')).toHaveText('Crecida: el agua llegó al nivel de evacuación');

  // las dos alertas secundarias (clima y sismo) siguen visibles
  const stack = card.locator('.alerts');
  await expect(stack).toContainText('También en este lugar');
  await expect(stack.locator('.aalert')).toHaveCount(2);
  await expect(stack).toContainText('Se viene lluvia');
  await expect(stack).toContainText('Sismo magnitud 6,1');
  await expect(stack).toContainText('Intensidad estimada 6.2');
});

test('el mismo tipo actualiza su aviso; otro tipo usa otro tag', async ({ page }) => {
  await page.goto('/');
  await seed(page, 0);
  const out = await page.evaluate(async (q) => {
    const wait = () => new Promise(r => setTimeout(r, 120));
    const d = S.data.t1;
    const base = {
      headline: 'Alerta por crecida', plain: 'El agua llegó al nivel de alerta.',
      advice: 'Evitá la costa.', river: 'Río Test', level: 2, now: 7.0
    };
    d.hydro = base;
    checkExtraAlerts(S.places[0], d);
    await wait();
    const primero = window.__notifs.slice();

    // sube de nivel: mismo tipo, se actualiza
    d.hydro = { ...base, level: 3, headline: 'Crecida: evacuación' };
    checkExtraAlerts(S.places[0], d);
    await wait();
    const segundo = window.__notifs.slice(1);

    // y un sismo en el mismo lugar convive con la crecida
    d.quake = q;
    checkExtraAlerts(S.places[0], d);
    await wait();
    const tercero = window.__notifs.slice(2);

    return { primero, segundo, tercero, aseen: S.aseen };
  }, QUAKE);

  expect(out.primero.length).toBe(1);
  expect(out.primero[0].tag).toBe('asn-t1-crecida');
  expect(out.segundo.length).toBe(1);
  expect(out.segundo[0].tag).toBe('asn-t1-crecida');
  expect(out.segundo[0].title).toContain('Crecida: evacuación');
  expect(out.tercero.length).toBe(1);
  expect(out.tercero[0].tag).toBe('asn-t1-sismo');
  expect(out.aseen['t1:crecida'].level).toBe(3);
  expect(out.aseen['t1:sismo'].level).toBe(2);
});

test('un sismo grave se muestra como alerta principal sin tapar el clima', async ({ page }) => {
  await page.goto('/');
  await seed(page, 1);
  await page.evaluate((q) => {
    S.data.t1.quake = { ...q, level: 3, evento: { ...q.evento, mag: 6.4, mmi: 7.4 } };
    paint();
  }, QUAKE);

  const card = page.locator('.hero.lv3');
  await expect(card).toHaveCount(1);
  await expect(card.locator('.title')).toHaveText('Sismo magnitud 6,4');
  await expect(card).toContainText('Intensidad estimada 7.4');
  await expect(card).toContainText('Reportado por USGS');
  await expect(card.locator('.aalert')).toHaveCount(1);
  await expect(card.locator('.aalert')).toContainText('Ojo: lluvia');
});

test('un segundo sismo en el mismo lugar actualiza la alerta y no tapa el clima', async ({ page }) => {
  await page.goto('/');
  await seed(page, 1);
  await page.evaluate((q) => {
    S.data.t1.quake = q;
    paint();
  }, QUAKE);
  let card = page.locator('.hero');
  await expect(card.locator('.aalert')).toHaveCount(1);
  await expect(card.locator('.aalert')).toContainText('Ojo: lluvia');

  // nueva información del mismo sismo (sube de nivel): reemplaza al sismo, no se duplica
  await page.evaluate((q) => {
    S.data.t1.quake = { ...q, level: 3, evento: { ...q.evento, id: 'q2', mag: 6.9, mmi: 8.1 } };
    paint();
  }, QUAKE);
  card = page.locator('.hero');
  await expect(card.locator('.title')).toHaveText('Sismo magnitud 6,9');
  await expect(card.locator('.aalert')).toHaveCount(1);
  await expect(card.locator('.aalert')).toContainText('Ojo: lluvia');
  const n = await page.evaluate(() => placeAlerts(S.places[0], S.data.t1).length);
  expect(n).toBe(2);
});

test('la API de cálculo devuelve la cadena hidrológica completa', async ({ request }, testInfo) => {
  test.skip(!/localhost|127\.0\.0\.1/.test(testInfo.project.use.baseURL || ''), 'solo contra servidor local');
  const r = await request.get('/api/crecida?lat=-31.42&lon=-64.19&p24=100&api5=60');
  expect(r.ok()).toBeTruthy();
  const j = await r.json();
  expect(j.ok).toBe(true);
  expect(j.cuenca.id).toBe('suquia');
  expect(j.suelo.amc).toBe('III');
  expect(j.escorrentia.precipitacion_efectiva_mm).toBeGreaterThan(20);
  expect(j.caudal.pico_m3s).toBeGreaterThan(100);
  expect(j.canal.velocidad_ms).toBeGreaterThan(0.5);
  expect(j.puntos.length).toBeGreaterThan(2);
  expect(j.puntos[0].llegada_pico_h).toBeLessThan(j.puntos[j.puntos.length - 1].llegada_pico_h);
});
