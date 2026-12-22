/**
 * Chequeo de arranque real: abre la app con un lugar guardado y mide cuánto
 * tarda en aparecer la primera tarjeta. Uso: node scripts/perf-check.mjs [url]
 */
import { chromium } from 'playwright';

const URL = process.argv[2] || 'https://asn.asn-clima.workers.dev/';
const browser = await chromium.launch();
const page = await browser.newPage();

const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.addInitScript(() => {
  const state = {
    places: [{ id: 'perf1', label: 'Casa', addr: 'Córdoba', kind: 'casa', lat: -31.42, lon: -64.19 }],
    feedback: [], last: {}, track: {}, aseen: {}, voice: true, sound: true
  };
  localStorage.setItem('asn.v1', JSON.stringify(state));
  localStorage.setItem('asn.intro', '1');
});

const t0 = Date.now();
await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.hero', { timeout: 20000 });
const tHero = Date.now() - t0;
let msToFull = null;
let stillPending = true;
const deadline = Date.now() + 14000;
while (Date.now() < deadline) {
  stillPending = await page.evaluate(() => !!(S.data.perf1 && S.data.perf1.hydroPending));
  if (!stillPending) break;
  await page.waitForTimeout(250);
}
msToFull = stillPending ? -1 : Date.now() - t0;
const info = await page.evaluate(() => ({
  booted: !!window.__asnBooted,
  busy: S.busy,
  hero: !!document.querySelector('.hero'),
  title: document.querySelector('.hero .title')?.textContent || '',
  pending: !!(S.data.perf1 && S.data.perf1.hydroPending)
}));
console.log(JSON.stringify({ url: URL, msToHero: tHero, msToFull, ...info, errors }, null, 2));
await browser.close();
