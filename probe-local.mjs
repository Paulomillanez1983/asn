import { chromium } from 'playwright';
const b = await chromium.launch();
const pg = await b.newPage();
const logs = [];
pg.on('console', m => logs.push(m.text()));
await pg.goto('http://localhost:8805/');
await pg.waitForTimeout(1200);
const r = await pg.evaluate(async () => {
  const out = {};
  out.meta = await fetch('/api/radar').then(r => r.status).catch(e => 'ERR ' + e.message);
  out.check = await radarCheck({ lat: -31.42, lon: -64.19 });
  return out;
});
console.log(JSON.stringify(r), logs.slice(0,5));
await b.close();
