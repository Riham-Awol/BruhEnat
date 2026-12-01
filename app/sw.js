// Offline cache so the app (and emergency numbers) work without internet.
const CACHE = 'hersolution-v4';
const FILES = ['./', './index.html', './styles.css', './app.js', './i18n.js', './content.js', './manifest.json', './icon.svg', './services.json', './features.js', './extras.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
));
self.addEventListener('fetch', e => e.respondWith(caches.match(e.request).then(r => r || fetch(e.request))));
