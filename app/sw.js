// Offline support. Network first, so every new deploy shows up right away;
// the cache is only used when there is no connection. API calls are never cached.
const CACHE = 'hersolution-v8';
const FILES = ['./', './index.html', './styles.css', './app.js', './i18n.js', './content.js', './features.js', './extras.js', './insight.js', './fakecall.js', './voicerec.js',
  './manifest.json', './icon.svg', './icon-192.png', './services.json'];

self.addEventListener('install', e => {
  self.skipWaiting(); // replace older versions immediately
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(k => k !== CACHE);
  await Promise.all(old.map(k => caches.delete(k)));
  await self.clients.claim();
  // Upgrading from an older version: refresh open pages so they show the new design right away.
  if (old.length) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
})()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return res; })
      .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});
