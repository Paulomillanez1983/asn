import { chromium } from 'playwright';
const b = await chromium.launch();
const pg = await b.newPage();
await pg.goto('https://asn.asn-clima.workers.dev/?x=' + Date.now());
await pg.waitForTimeout(2500);
const res = await pg.evaluate(async () => {
  const out = [];
  for (let lat = 5; lat >= -40; lat -= 5) {
    for (let lon = -78; lon <= -40; lon += 5) {
      const r = await radarCheck({ lat, lon });
      if (r === 'rain') out.push([lat, lon]);
    }
  }
  return out;
});
console.log('con lluvia:', res.length, JSON.stringify(res.slice(0, 12)));
await b.close();
