import { chromium } from 'playwright';
const b = await chromium.launch();
const pg = await b.newPage();
await pg.goto('https://asn.asn-clima.workers.dev/?x=' + Date.now());
await pg.waitForTimeout(4000);
const r = await pg.evaluate(async () => {
  const out = {};
  out.radarCordoba = await radarCheck({ lat: -31.42, lon: -64.19 });
  out.radarAnisacate = await radarCheck({ lat: -31.73, lon: -64.35 });
  const meta = await fetch('/api/radar', { cache: 'no-store' }).then(r => r.json());
  const past = meta.radar.past;
  const frame = past[past.length - 1];
  const z = 8, n = Math.pow(2, z), lat = -31.42, lon = -64.19;
  const latRad = lat * Math.PI / 180;
  const fx = (lon + 180) / 360 * n;
  const fy = (1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * n;
  const x = Math.floor(fx), y = Math.floor(fy);
  const url = meta.host + frame.path + '/256/' + z + '/' + x + '/' + y + '/2/1_1.png';
  const img = new Image(); img.crossOrigin = 'anonymous';
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const px = Math.round((fx - x) * 256), py = Math.round((fy - y) * 256);
  const x0 = Math.max(0, px - 5), y0 = Math.max(0, py - 5);
  const w = Math.min(11, 256 - x0), h = Math.min(11, 256 - y0);
  const d = ctx.getImageData(x0, y0, w, h).data;
  let hits = 0, maxA = 0, colors = {};
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a > maxA) maxA = a;
    if (a > 0) { const k = d[i] + ',' + d[i + 1] + ',' + d[i + 2] + ',' + a; colors[k] = (colors[k] || 0) + 1; }
    if (a > 40) hits++;
  }
  out.px = { px, py, hits, maxA, sample: Object.entries(colors).slice(0, 6) };
  out.frameEdadMin = Math.round((Date.now() / 1000 - frame.time) / 60);
  return out;
});
console.log(JSON.stringify(r, null, 1));
await b.close();
