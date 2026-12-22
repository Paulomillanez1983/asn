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
});

function abortExternal(route) {
  const u = route.request().url();
  const path = new URL(u).pathname;
  if (u.includes('open-meteo.com') || u.includes('api.met.no') || /\/api\//.test(path)) return route.abort();
  return route.continue();
}

async function seed(page, level = 0) {
  await page.waitForTimeout(400);
  await page.evaluate((lvl) => {
    window.__origRefresh = window.__origRefresh || refresh;
    refresh = async () => { };
    const times = Array.from({ length: 12 }, (_, i) => `2026-10-19T${String(12 + i).padStart(2, '0')}:00`);
    const hours = times.map(() => ({ p: 0, prob: 5, gust: 30, cl: 40 }));
    const models = ['ecmwf_ifs025', 'gfs_seamless', 'icon_seamless', 'gem_seamless'].map(m => ({
      m, l: lvl, rain: lvl >= 1, wind: false, hail: false, acc: 0, rate: 0, hours
    }));
    const d = {
      level: lvl, votes: { rain: lvl >= 1 ? 4 : 0, wind: 0 },
      ens: { n: 50, rain15: 0.5, gust60: 0.1 }, models, times,
      current: { temperature_2m: 18, wind_gusts_10m: 30, weather_code: 1, precipitation: 0 },
      snowHours: times.map(() => 0), snow3: 0, hailPossible: false, storm: false,
      rainRate: 0, gustMax: 30,
      sunrise: ['2026-10-19T06:33'], sunset: ['2026-10-19T19:31']
    };
    S.places = [{ id: 't1', label: 'Casa', addr: 'Test 123', kind: 'casa', lat: -31.29, lon: -64.3 }];
    S.data = { t1: d };
    S.track = {}; S.aseen = {}; S.busy = false; S.view = 'home'; S.rivers = { t1: [] };
    paint();
  }, level);
}

test('Ajustes → Quitar lugar borra el lugar y lo persiste', async ({ page }) => {
  await page.route('**/*', abortExternal);
  await page.goto('/');
  await seed(page, 0);
  await page.click('#menu');
  await page.click('[data-open="settings"]');

  await expect(page.locator('[data-del="t1"]')).toBeVisible();
  await expect(page.locator('a[href="cuencas.html"]')).toBeVisible();
  await page.click('[data-del="t1"]');

  const after = await page.evaluate(() => ({
    n: S.places.length,
    saved: JSON.parse(localStorage.getItem('asn.v1') || '{}').places || []
  }));
  expect(after.n).toBe(0);
  expect(after.saved.length).toBe(0);

  await page.reload();
  await page.waitForTimeout(600);
  const reloaded = await page.evaluate(() => JSON.parse(localStorage.getItem('asn.v1') || '{}').places || []);
  expect(reloaded.length).toBe(0);
});

test('agregar lugar por búsqueda: el resultado se puede elegir', async ({ page }) => {
  await page.route('**/*', route => {
    const u = route.request().url();
    const path = new URL(u).pathname;
    if (path === '/api/geo') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          features: [{
            properties: {
              countrycode: 'AR', street: 'Av. Colón', housenumber: '1000',
              district: 'Centro', city: 'Córdoba', state: 'Córdoba', type: 'house', name: 'Av. Colón'
            },
            geometry: { coordinates: [-64.19, -31.42] }
          }]
        })
      });
    }
    return abortExternal(route);
  });
  await page.goto('/');
  await seed(page, 0);
  await page.evaluate(() => { S.places = []; S.data = {}; S.view = 'home'; paint(); });

  await page.click('#startAdd');
  await page.click('[data-kind="trabajo"]');
  await page.fill('#q', 'Colón 1000');
  await expect(page.locator('[data-pick]').first()).toBeVisible({ timeout: 5000 });
  await page.click('[data-pick]');

  await expect(page.locator('.hero')).toHaveCount(1);
  const p = await page.evaluate(() => S.places[0]);
  expect(await page.evaluate(() => S.places.length)).toBe(1);
  expect(p.addr).toContain('Colón');
  expect(p.lat).toBeCloseTo(-31.42, 2);
  expect(p.kind).toBe('trabajo');
});

test('una consulta colgada no deja la app trabada en "actualizando"', async ({ page }) => {
  await page.route('**/*', route => {
    const u = route.request().url();
    const path = new URL(u).pathname;
    if (path === '/api/wx') return; // nunca responde: simula conexión colgada
    return abortExternal(route);
  });
  await page.goto('/');
  await seed(page, 0);

  await page.evaluate(() => {
    S.updated = 0;
    S.busy = false;
    window.__origRefresh();
  });
  await page.waitForTimeout(10500);
  const st = await page.evaluate(() => ({ busy: S.busy, updated: S.updated }));
  expect(st.busy).toBe(false);
  expect(st.updated).toBeGreaterThan(0);
});

test('si el radar ve lluvia, la tarjeta dice que está lloviendo', async ({ page }) => {
  await page.route('**/*', abortExternal);
  await page.goto('/');
  await seed(page, 0);
  await page.evaluate(() => {
    S.data.t1.wx = { current: { precipitation: 0, weather_code: 1, wind_gusts_10m: 12, temperature_2m: 20 }, hourly: { precipitation: [0] } };
    S.data.t1.radar = 'rain';
    paint();
  });
  await expect(page.locator('.hero .title')).toContainText('Está lloviendo');
  await expect(page.locator('.hero')).toHaveClass(/lv1/);
  await expect(page.locator('.chip3h')).toContainText('Lluvia ahora');
  await expect(page.locator('.hero')).not.toContainText('Todo tranquilo');
});

test('si el modelo informa precipitación actual, la tarjeta lo muestra', async ({ page }) => {
  await page.route('**/*', abortExternal);
  await page.goto('/');
  await seed(page, 0);
  await page.evaluate(() => {
    S.data.t1.wx = { current: { precipitation: 0.6, weather_code: 1, wind_gusts_10m: 12, temperature_2m: 20 }, hourly: { precipitation: [0.4] } };
    S.data.t1.radar = 'unknown';
    paint();
  });
  await expect(page.locator('.hero .title')).toContainText('Está lloviendo');
  await expect(page.locator('.hero .line')).toContainText('0.6 mm/h');
});

test('plan gratuito: máximo 2 lugares; con código Colaborador se habilitan 5', async ({ page }) => {
  let activo = false;
  await page.route('**/*', route => {
    const u = route.request().url();
    const path = new URL(u).pathname;
    if (path === '/api/licencia') {
      activo = true;
      return route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ ok: true, hasta: new Date(Date.now() + 60 * 86400000).toISOString(), diasRestantes: 60 })
      });
    }
    return abortExternal(route);
  });
  await page.goto('/');
  await seed(page, 0);

  await page.evaluate(() => {
    S.places.push({ id: 't2', label: 'Trabajo', addr: 'Córdoba', kind: 'trabajo', lat: -31.4, lon: -64.2 });
    S.view = 'settings'; save(); paint();
  });
  await expect(page.locator('.sec').first()).toContainText('2/2');

  await page.click('#addPlace');
  await expect(page.locator('#planCode')).toBeVisible();
  expect(await page.evaluate(() => S.places.length)).toBe(2);

  await page.fill('#planCode', 'ASN-TEST-CODE');
  await page.click('#activatePlan');
  await expect.poll(() => page.evaluate(() => S.plan.hasta)).toBeGreaterThan(Date.now());
  expect(await page.evaluate(() => maxPlaces())).toBe(5);

  await page.click('#addPlace');
  expect(await page.evaluate(() => S.view)).toBe('add');
});

test('la app informa y no da consejos de conducta', async ({ page }) => {
  await page.route('**/*', abortExternal);
  await page.goto('/');
  await seed(page, 0);
  await page.evaluate(() => {
    S.data.t1.wx = { current: { precipitation: 0.8, weather_code: 61, wind_gusts_10m: 15, temperature_2m: 19 }, hourly: { precipitation: [0.8] } };
    S.data.t1.radar = 'rain';
    paint();
  });
  const hero = page.locator('.hero').first();
  await expect(hero.locator('.title')).toContainText('Está lloviendo');
  await expect(hero.locator('.action')).toHaveCount(0);
  const txt = (await hero.innerText()).toLowerCase();
  for (const bad of ['paraguas', 'tender', 'bici', 'buen momento', 'guardá', 'llevá', 'evitá salir', 'no salgas', 'defensa civil']) {
    expect(txt, 'no debe decir ' + bad).not.toContain(bad);
  }
  // el resto de la tarjeta (indicadores) sigue existiendo: solo se fue el consejo
  await expect(hero).toContainText('mm/h');
});

test('histéresis: una lectura baja no borra la alerta; dos sí, y recuerda el pico', async ({ page }) => {
  await page.route('**/*', abortExternal);
  await page.goto('/');
  await seed(page, 0);
  const out = await page.evaluate(async () => {
    const wait = () => new Promise(r => setTimeout(r, 300));
    const p = S.places[0], d = S.data.t1;
    d.wx = { current: { precipitation: 0, weather_code: 1, wind_gusts_10m: 10 }, hourly: { precipitation: [0] } };
    d.level = 1; d.sinDato = false; d.hydro = null;
    checkAlert(p, d);                 // alerta 1
    d.level = 3; checkAlert(p, d);    // sube a 3
    d.level = 1; checkAlert(p, d);    // baja a 1
    const peak = S.last.t1.peak;
    await wait();
    window.__notifs.length = 0;
    d.level = 0;
    checkAlert(p, d);                 // primera baja: no avisa
    await wait();
    const n1 = window.__notifs.filter(n => n.title.includes('Sin alerta')).length;
    checkAlert(p, d);                 // segunda baja: avisa
    await wait();
    const clear = window.__notifs.filter(n => n.title.includes('Sin alerta'));
    const n2 = clear.length;
    return { peak, n1, n2, body: clear[0] && clear[0].body, estado: S.last.t1.level };
  });
  expect(out.peak).toBe(3);
  expect(out.n1).toBe(0);
  expect(out.n2).toBe(1);
  expect(out.body).toContain('El pico de este episodio fue nivel 3');
  expect(out.estado).toBe(0);
});

test('el radar con lluvia sostiene el nivel 1 aunque el modelo diga seco', async ({ page }) => {
  await page.route('**/*', abortExternal);
  await page.goto('/');
  await seed(page, 0);
  const out = await page.evaluate(async () => {
    const wait = () => new Promise(r => setTimeout(r, 300));
    const p = S.places[0], d = S.data.t1;
    d.level = 0; d.wx = { current: { precipitation: 0, weather_code: 1 }, hourly: { precipitation: [0] } };
    d.radar = 'rain';
    const lvl = effectiveLevel(d);
    checkAlert(p, d);
    await wait();
    return { lvl, estado: S.last.t1.level, title: window.__notifs.map(n => n.title).join(' | ') };
  });
  expect(out.lvl).toBe(1);
  expect(out.estado).toBe(1);
  expect(out.title).toContain('Alerta amarilla');
});

test('mientras carga muestra "Estamos monitoreando el radar…" y no espera a todo', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('asn.v1', JSON.stringify({
      places: [{ id: 'p1', label: 'Casa', addr: 'Córdoba', kind: 'casa', lat: -31.4, lon: -64.2 }],
      feedback: [], last: {}, learn: {}, track: {}, aseen: {}, plan: {}, voice: true, sound: true
    }));
  });
  await page.route('**/*', async route => {
    const u = route.request().url();
    const path = new URL(u).pathname;
    if (path === '/api/wx') {
      await new Promise(r => setTimeout(r, 1500));
      return route.abort();
    }
    return abortExternal(route);
  });
  await page.goto('/');
  await expect(page.locator('.hero .title').first()).toContainText('Estamos monitoreando el radar', { timeout: 900 });
  await expect(page.locator('.hero .line').first()).toContainText('El contenido aparece a medida que llega');
});

test('el pico de un episodio cerrado no se arrastra al episodio siguiente', async ({ page }) => {
  await page.route('**/*', abortExternal);
  await page.goto('/');
  await seed(page, 0);
  const out = await page.evaluate(async () => {
    const wait = () => new Promise(r => setTimeout(r, 200));
    const p = S.places[0], d = S.data.t1;
    d.wx = { current: { precipitation: 0, weather_code: 1, wind_gusts_10m: 10 }, hourly: { precipitation: [0] } };
    d.sinDato = false; d.hydro = null;
    d.level = 3; checkAlert(p, d);
    d.level = 0; checkAlert(p, d); checkAlert(p, d);
    await wait();
    const trasCierre = S.last.t1.peak;
    window.__notifs.length = 0;
    d.level = 1; checkAlert(p, d);
    await wait();
    d.level = 0; checkAlert(p, d); checkAlert(p, d);
    await wait();
    const clear = window.__notifs.filter(n => n.title.includes('Sin alerta'));
    return { trasCierre, body: clear[0] && clear[0].body };
  });
  expect(out.trasCierre).toBe(0);
  expect(out.body).toContain('El pico de este episodio fue nivel 1');
});

test('si el radar no responde, la tarjeta no afirma calma', async ({ page }) => {
  await page.route('**/*', abortExternal);
  await page.goto('/');
  await seed(page, 0);
  await page.evaluate(() => {
    const d = S.data.t1;
    d.level = 0; d.sinDato = false; d.hydro = null;
    d.radar = 'unknown'; d.radarPending = false;
    d.wx = { current: { precipitation: 0, weather_code: 1, wind_gusts_10m: 8 }, hourly: { precipitation: [0] } };
    paint();
  });
  await expect(page.locator('.hero .title')).toContainText('Sin radar en este momento');
  await expect(page.locator('.hero')).not.toContainText('Todo tranquilo');
});


test('radar: pide zoom soportado (7) y no cuenta píxeles grises como lluvia', async ({ page }) => {
  let tileUrl = null;
  await page.route('**/*', abortExternal);
  await page.goto('/');
  await seed(page, 0);

  /* imagen gris opaca, como el cartel "Zoom Level Not Supported" */
  const grisB64 = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = 'rgb(128,128,128)'; x.fillRect(0, 0, 256, 256);
    return c.toDataURL('image/png').split(',')[1];
  });
  await page.route('**/api/radar*', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({
      host: 'https://tilecache.rainviewer.com',
      radar: { past: [{ time: Math.floor(Date.now() / 1000), path: '/v2/radar/prueba' }] }
    })
  }));
  await page.route('**/tilecache.rainviewer.com/**', route => {
    tileUrl = route.request().url();
    return route.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from(grisB64, 'base64') });
  });
  const conGris = await page.evaluate(() => radarCheck({ lat: -31.42, lon: -64.19 }));
  expect(conGris).toBe('clear');
  expect(tileUrl).not.toBeNull();
  expect(tileUrl).toContain('/256/7/');
  expect(tileUrl).not.toContain('/256/8/');

  /* el mismo mosaico, ahora con eco azul de lluvia */
  const azulB64 = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = 'rgb(30,120,220)'; x.fillRect(0, 0, 256, 256);
    return c.toDataURL('image/png').split(',')[1];
  });
  await page.unroute('**/tilecache.rainviewer.com/**');
  await page.route('**/tilecache.rainviewer.com/**', route =>
    route.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from(azulB64, 'base64') }));
  const conAzul = await page.evaluate(() => radarCheck({ lat: -31.42, lon: -64.19 }));
  expect(conAzul).toBe('rain');
});

test('actualizar a una versión nueva recarga sin desregistrar el service worker', async ({ page }) => {
  let primera = true;
  await page.route('**/api/version*', async route => {
    const res = await route.fetch();
    const j = await res.json();
    if (primera) { primera = false; j.version = '0-prueba'; }
    await route.fulfill({ response: res, json: j });
  });
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('asn.loads', String(Number(sessionStorage.getItem('asn.loads') || 0) + 1));
      if (!sessionStorage.getItem('asn.wrapped')) {
        sessionStorage.setItem('asn.wrapped', '1');
        const orig = ServiceWorkerRegistration.prototype.unregister;
        ServiceWorkerRegistration.prototype.unregister = function () {
          sessionStorage.setItem('asn.unreg', '1');
          return orig.apply(this, arguments);
        };
      }
    } catch (e) { }
  });
  await page.goto('/');
  await page.waitForTimeout(3000);
  const unreg = await page.evaluate(() => sessionStorage.getItem('asn.unreg'));
  const loads = await page.evaluate(() => Number(sessionStorage.getItem('asn.loads') || 0));
  const regs = await page.evaluate(() => navigator.serviceWorker.getRegistrations().then(r => r.length));
  expect(loads).toBeGreaterThanOrEqual(2); /* recargó por la versión nueva */
  expect(unreg).toBeNull();               /* sin desregistrar: el push sigue vivo */
  expect(regs).toBeGreaterThan(0);
});

test('código 51 con 0,01 mm y radar en calma no anuncia lluvia', async ({ page }) => {
  await page.route('**/*', abortExternal);
  await page.goto('/');
  await seed(page, 0);
  const out = await page.evaluate(() => {
    const d = S.data.t1;
    d.level = 0; d.sinDato = false; d.hydro = null;
    d.radar = 'clear'; d.radarPending = false;
    d.wx = {
      current: { precipitation: 0.01, weather_code: 51, wind_gusts_10m: 10, temperature_2m: 33 },
      hourly: { precipitation: [0] }
    };
    paint();
    const h = document.querySelector('.hero');
    return {
      title: h.querySelector('.title').innerText,
      line: h.querySelector('.line') ? h.querySelector('.line').innerText : '',
      lvl: effectiveLevel(d),
      pill: h.querySelector('.pill') ? h.querySelector('.pill').innerText : ''
    };
  });
  expect(out.lvl).toBe(0);
  expect(out.title).not.toContain('Llovizna');
  expect(out.title).not.toContain('Está lloviendo');
  expect(out.pill).not.toContain('Lluvia ahora');
});

test('sin alerta la tarjeta muestra el cielo y no anuncia ausencia de alertas', async ({ page }) => {
  await page.route('**/*', abortExternal);
  await page.goto('/');
  await seed(page, 0);
  const out = await page.evaluate(() => {
    const d = S.data.t1;
    d.level = 0; d.sinDato = false; d.hydro = null; d.quake = null;
    d.radar = 'clear'; d.radarPending = false;
    d.wx = { current: { precipitation: 0, weather_code: 1, wind_gusts_10m: 12, temperature_2m: 33 }, hourly: { precipitation: [0] } };
    d.cuenca = { ok: true, cuenca: { nombre: 'Suquía' }, red: { pluviometros: 5, informando: 5 }, lluvia: { mm3h: 0, mm24h: 0 }, estado: 'seco' };
    d.dict = { estado: 'parcial', titulo: 'Sin agua en camino', texto: 'Hay señal parcial en 1 de 4 fuentes.' };
    paint();
    const h = document.querySelector('.hero');
    return {
      title: h.querySelector('.title').innerText,
      chip: !!h.querySelector('.chip3h'),
      texto: h.innerText
    };
  });
  expect(out.title).toBe('Cielo casi despejado');
  expect(out.chip).toBe(false);
  expect(out.texto).not.toContain('Todo tranquilo');
  expect(out.texto).not.toContain('Sin agua en camino');
  expect(out.texto).not.toContain('Sin alerta');
});
