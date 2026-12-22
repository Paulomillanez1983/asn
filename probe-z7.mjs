import { chromium } from 'playwright';
const b = await chromium.launch();
const pg = await b.newPage();
await pg.goto('https://asn.asn-clima.workers.dev/?x=' + Date.now());
await pg.waitForTimeout(2000);
const res = await pg.evaluate(async () => {
  const meta = await fetch('/api/radar').then(r => r.json());
  const frame = meta.radar.past[meta.radar.past.length - 1];
  const z = 7, n = 128;
  const t = (lat, lon) => {
    const lr = lat * Math.PI / 180;
    return [Math.floor((lon + 180) / 360 * n), Math.floor((1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2 * n)];
  };
  const load = src => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const vistos = new Set(); const out = [];
  for (let lat = -38; lat <= 2; lat += 4) {
    for (let lon = -74; lon <= -42; lon += 4) {
      const [x, y] = t(lat, lon); const k = x + '/' + y;
      if (vistos.has(k)) continue; vistos.add(k);
      try {
        const img = await load(`${meta.host}${frame.path}/256/${z}/${x}/${y}/2/1_1.png`);
        const c = document.createElement('canvas'); c.width = c.height = 256;
        const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
        const d = ctx.getImageData(0, 0, 256, 256).data;
        let hits = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40 && Math.max(d[i], d[i+1], d[i+2]) - Math.min(d[i], d[i+1], d[i+2]) > 25) hits++;
        if (hits > 50) out.push([lat, lon, x, y, hits]);
      } catch (e) { out.push([lat, lon, 'ERR']); }
    }
  }
  return out;
});
console.log('tiles z7 con eco:', JSON.stringify(res.slice(0, 15)));
await b.close();
