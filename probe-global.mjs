import { chromium } from 'playwright';
const b = await chromium.launch();
const pg = await b.newPage();
await pg.goto('https://asn.asn-clima.workers.dev/?x=' + Date.now());
await pg.waitForTimeout(2000);
const res = await pg.evaluate(async () => {
  const meta = await fetch('/api/radar').then(r => r.json());
  const frame = meta.radar.past[meta.radar.past.length - 1];
  const load = src => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const out = [];
  for (let x = 0; x < 8; x++) {
    for (let y = 0; y < 8; y++) {
      let hits = 0;
      try {
        const img = await load(`${meta.host}${frame.path}/256/3/${x}/${y}/2/1_1.png`);
        const c = document.createElement('canvas'); c.width = c.height = 256;
        const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
        const d = ctx.getImageData(0, 0, 256, 256).data;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] > 40 && Math.max(d[i], d[i+1], d[i+2]) - Math.min(d[i], d[i+1], d[i+2]) > 25) hits++;
        }
      } catch (e) { }
      if (hits > 20) out.push([x, y, hits]);
    }
  }
  return out;
});
console.log('tiles z3 con eco:', JSON.stringify(res.slice(0, 12)));
await b.close();
