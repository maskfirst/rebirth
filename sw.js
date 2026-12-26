// Preprost offline cache za Rebirth.
// OB VSAKI OBJAVI: povečaj VERSION tukaj in ?v=… v index.html (ista številka).
const VERSION = 19;
const CACHE = 'rebirth-v' + VERSION;
const FILES = ['./', './index.html', './manifest.json', './icon.svg', './apple-touch-icon.png', './icon-192.png',
  ...['styles.css', 'destinations.js', 'world.js', 'images.js', 'discover.js', 'group.js', 'profile.js', 'chat.js', 'live.js', 'push.js', 'app.js'].map(f => `./${f}?v=${VERSION}`)];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Podatki skupine (Supabase) gredo vedno naravnost na strežnik
  if (e.request.method !== 'GET' || url.hostname.endsWith('supabase.co')) return;
  // Lastne datoteke vedno preveri pri strežniku (no-cache), da ni mešanja starih in novih
  // (navigacijske zahteve ne moremo kopirati z novimi nastavitvami, zato jih pošljemo po URL-ju)
  const own = url.origin === location.origin;
  const go = own ? fetch(e.request.mode === 'navigate' ? e.request.url : new Request(e.request, { cache: 'no-cache' }),
    e.request.mode === 'navigate' ? { cache: 'no-cache', credentials: 'same-origin' } : undefined) : fetch(e.request);
  e.respondWith(go.then(r => {
    const copy = r.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
    return r;
  }).catch(() => caches.match(e.request)));
});

/* ---------- Potisna obvestila ---------- */
self.addEventListener('push', e => {
  let n = {};
  try { n = e.data.json(); } catch (x) { /* prazno */ }
  e.waitUntil((async () => {
    // Če aplikacijo ravno gledaš, obvestilo ni potrebno. iPhone zahteva, da se prikaže vedno.
    const wins = await self.clients.matchAll({ type: 'window' });
    if (!/iPhone|iPad|Macintosh/.test(self.navigator.userAgent) && wins.some(w => w.focused)) return;
    await self.registration.showNotification(n.title || 'Rebirth', {
      body: n.body || 'Novo v skupini', icon: './icon-192.png', tag: n.tag || 'rebirth', renotify: true, data: { go: n.go || 'chat', g: n.g || '', m: n.m ?? '' },
    });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const { go: where = 'chat', g = '', m = '' } = e.notification.data || {};
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window' });
    if (wins.length) { await wins[0].focus(); wins[0].postMessage({ go: where, g, m }); }
    else await self.clients.openWindow('./index.html#go=' + where + '&g=' + g + '&m=' + m);
  })());
});
