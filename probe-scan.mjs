import { chromium } from 'playwright';
const b = await chromium.launch();
const pg = await b.newPage();
await pg.goto('https://asn.asn-clima.workers.dev/?x=' + Date.now());
await pg.waitForTimeout(2500);
const res = await pg.evaluate(async () => {
  const out = [];
  for (let lat = -22; lat >= -42; lat -= 3) {
    for (let lon = -70; lon <= -56; lon += 2.5) {
      const r = await radarCheck({ lat, lon });
      if (r === 'rain') out.push([lat, lon]);
    }
  }
  return out;
});
console.log('puntos con lluvia detectada:', res.length, JSON.stringify(res.slice(0, 10)));
await b.close();
