const CACHE = 'asn-v128';
const SHELL = ['./', 'index.html', 'app.js?v=128', 'cuencas.html', 'cuencas.js', 'manifest.json', 'icon-192.png?v=4', 'icon-512.png?v=4',
  'notif-96.png', 'notif-192.png', 'logo-mark.svg?v=5'];

self.addEventListener('install', e => {
  /* add() individual: si un ícono falta, el service worker igual se instala */
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.allSettled(SHELL.map(u => c.add(u))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    let habiaViejo = false;
    try {
      const keys = await caches.keys();
      habiaViejo = keys.some(k => k !== CACHE);
      await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    } catch (err) { }
    await self.clients.claim();
    /* Al actualizar una versión anterior, recargar las pestañas abiertas
       para que la app nueva aparezca sin que el usuario tenga que hacerlo. */
    if (habiaViejo && self.clients && self.clients.matchAll) {
      try {
        const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        for (const c of cs) { try { await c.navigate(c.url); } catch (e) { } }
      } catch (err) { }
    }
  })());
});

function fetchTimeout(req, ms) {
  const ctl = new AbortController();
  const timer = setTimeout(() => { try { ctl.abort(); } catch (err) { } }, ms || 6000);
  return fetch(req, { signal: ctl.signal }).finally(() => clearTimeout(timer));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === location.origin;
  const isApi = url.pathname.startsWith('/api/') ||
    url.hostname.endsWith('open-meteo.com') || url.hostname === 'ntfy.sh';

  if (isApi) return; // datos siempre frescos

  if (req.mode === 'navigate') {
    e.respondWith(
      fetchTimeout(req, 6000).then(r => {
        caches.open(CACHE).then(c => c.put('index.html', r.clone()));
        return r;
      }).catch(() => caches.match('index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  if (sameOrigin) {
    // red primero (c?digo siempre al d?a), cach? como respaldo sin conexi?n
    e.respondWith(
      fetchTimeout(req, 6000).then(r => {
        if (r.ok) caches.open(CACHE).then(c => c.put(req, r.clone()));
        return r;
      }).catch(() => caches.match(req).then(r => r || new Response('', { status: 504 })))
    );
  }
});

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = {}; }
  const title = d.title || 'ASN 4.0';
  const body = d.body || 'Hay una alerta nueva en tus lugares.';

  const MAP = {
    lluvia: 'rain', llovizna: 'rain', torrencial: 'rain', rain: 'rain',
    viento: 'wind', wind: 'wind',
    granizo: 'hail', hail: 'hail',
    nieve: 'snow', snow: 'snow',
    tormenta: 'storm', storm: 'storm',
    flood: 'flood', hydro: 'flood',
    quake: 'quake', sismo: 'quake'
  };
  const kind = MAP[d.kind] || 'alert';
  const level = Number(d.level || 0);

  /* la vibraci?n es lo ?nico que el sistema deja elegir en una notificaci?n:
     un patr?n largo y repetido para que se distinga del resto de las apps */
  const vib = level >= 4 ? [700, 180, 700, 180, 700, 180, 1100]
    : level >= 3 ? [600, 150, 600, 150, 900]
      : kind === 'quake' ? [520, 160, 520, 160, 760]
        : kind === 'flood' ? [420, 140, 420, 140, 420]
          : kind === 'storm' ? [220, 90, 220, 90, 380]
          : [300, 100, 300];

  e.waitUntil(Promise.all([
    self.registration.showNotification(title, {
      body,
      /* el ícono grande va en color; el chico (badge) va monocromo porque
         Android lo pinta de blanco y un blanco sobre blanco se ve como
         un cuadrado vacío */
      icon: (d.icon || 'icon-192.png'),
      badge: (d.badge || 'notif-96.png'),
      vibrate: vib,
      requireInteraction: level >= 2,
      renotify: true,
      tag: d.tag || ('asn-' + kind),
      data: { url: d.url || './', speech: d.speech || d.title || '', kind }
    }),
    /* si la app est? abierta, el tono propio lo pone la p?gina */
    self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then(list => list.forEach(c => c.postMessage({ type: 'alert-sound', level, kind })))
  ]));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const data = e.notification.data || {};
  const speech = data.speech || '';
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const c of list) {
        if ('focus' in c) {
          return c.focus().then(() => {
            if (speech) c.postMessage({ type: 'speak', text: speech });
          });
        }
      }
      const url = './' + (speech ? '?speak=' + encodeURIComponent(speech.slice(0, 140)) : '');
      return self.clients.openWindow(url);
    })
  );
});
























































