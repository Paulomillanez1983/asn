/**
 * Servidor local de desarrollo/pruebas: emula lo mínimo de Cloudflare
 * (assets, KV, R2 y Cache API) para ejecutar el Worker real en Node.
 * Uso: node scripts/dev-server.mjs  → http://localhost:8787
 * No se usa en producción.
 */
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../worker/index.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
const PORT = Number(process.env.PORT || 8787);

/* ---- Cache API en memoria ---- */
const cacheStore = new Map();
const cacheDefault = {
  async match(req) {
    const key = typeof req === 'string' ? req : req.url;
    const r = cacheStore.get(key);
    return r ? r.clone() : undefined;
  },
  async put(req, res) {
    const key = typeof req === 'string' ? req : req.url;
    cacheStore.set(key, res.clone());
  },
  async delete(req) {
    const key = typeof req === 'string' ? req : req.url;
    return cacheStore.delete(key);
  }
};
globalThis.caches = { default: cacheDefault };

/* ---- KV en memoria ---- */
class KV {
  constructor() { this.m = new Map(); }
  async get(k, type) {
    const v = this.m.get(k);
    if (v == null) return null;
    return type === 'json' ? JSON.parse(v) : v;
  }
  async put(k, v) { this.m.set(k, String(v)); }
  async delete(k) { this.m.delete(k); }
  async list({ prefix = '', cursor = null, limit = 1000 } = {}) {
    const keys = [...this.m.keys()].filter(k => k.startsWith(prefix))
      .sort().map(name => ({ name }));
    return { keys: keys.slice(0, limit), list_complete: true, cursor: null };
  }
  async head(k) { return this.m.has(k) ? { key: k } : null; }
}

/* ---- R2 en memoria ---- */
class R2 {
  constructor() { this.m = new Map(); }
  async get(k) {
    const v = this.m.get(k);
    if (v == null) return null;
    return { body: v, text: async () => v, json: async () => JSON.parse(v) };
  }
  async put(k, v) { this.m.set(k, String(v)); }
  async head(k) { return this.m.has(k) ? { key: k, uploaded: new Date() } : null; }
  async list({ prefix = '', limit = 1000 } = {}) {
    const keys = [...this.m.keys()].filter(k => k.startsWith(prefix)).sort();
    return { objects: keys.slice(0, limit).map(key => ({ key })), truncated: false };
  }
}

/* ---- Assets ---- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8', '.gif': 'image/gif', '.jpg': 'image/jpeg'
};

const ASSETS = {
  async fetch(request) {
    const url = new URL(request.url);
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/') rel = '/index.html';
    const file = path.join(PUBLIC, rel);
    if (!file.startsWith(PUBLIC)) return new Response('forbidden', { status: 403 });
    try {
      const buf = await fs.readFile(file);
      return new Response(buf, {
        status: 200,
        headers: { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' }
      });
    } catch (e) {
      return new Response('not found', { status: 404 });
    }
  }
};

const env = {
  ASSETS,
  SUBS: new KV(),
  NOWCAST: new R2(),
  VAPID_PUBLIC: 'demo-vapid-public-key-demo-vapid-public-key-demo',
  VAPID_PRIVATE: 'demo',
  VAPID_SUBJECT: 'mailto:test@example.com',
  OWNER_KEY: 'test-owner',
  NOWCAST_KEY: 'test-nowcast'
};

const ctx = { waitUntil() { }, passThroughOnException() { } };

const server = http.createServer(async (req, res) => {
  try {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const url = 'http://localhost:' + PORT + req.url;
    const hasBody = !['GET', 'HEAD'].includes(req.method || 'GET');
    const r = await worker.fetch(new Request(url, {
      method: req.method,
      headers: req.headers,
      body: hasBody && chunks.length ? Buffer.concat(chunks) : undefined
    }), env, ctx);
    res.writeHead(r.status, Object.fromEntries(r.headers.entries()));
    const ab = await r.arrayBuffer();
    res.end(Buffer.from(ab));
  } catch (e) {
    res.writeHead(500, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: String(e && e.stack || e) }));
  }
});

server.listen(PORT, () => console.log('ASN local en http://localhost:' + PORT));
