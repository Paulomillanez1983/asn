import { chromium } from 'playwright';
const b = await chromium.launch();
const pg = await b.newPage();
await pg.goto('https://asn.asn-clima.workers.dev/?x=' + Date.now());
await pg.waitForTimeout(2000);
const res = await pg.evaluate(async () => {
  const pts = [[-26, -50], [-22, -46], [-26, -52], [-31.42, -64.19]];
  const out = [];
  for (const [lat, lon] of pts) out.push([lat, lon, await radarCheck({ lat, lon })]);
  return out;
});
console.log(JSON.stringify(res));
await b.close();
