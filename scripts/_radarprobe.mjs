import { chromium } from 'playwright';
const b = await chromium.launch();
const pg = await b.newPage();
await pg.goto('https://asn.asn-clima.workers.dev/?x=' + Date.now());
await pg.waitForTimeout(6000);
const r = await pg.evaluate(async () => {
  const out = {};
  out.radar = await radarCheck({ lat: -31.42, lon: -64.19 }).catch(e => 'ERR ' + e.message);
  out.meta = await fetch('/api/radar').then(r => r.json()).then(j => ({ ok: !!j.radar, n: j.radar && j.radar.past ? j.radar.past.length : 0, host: j.host })).catch(e => 'ERR ' + e.message);
  out.places = (S.places || []).map(p => ({ l: p.label, radar: S.data[p.id] && S.data[p.id].radar, pend: S.data[p.id] && S.data[p.id].radarPending, title: S.data[p.id] && S.data[p.id].radarPending }));
  return out;
});
console.log(JSON.stringify(r, null, 1));
await b.close();
