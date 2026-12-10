// Offline cache for the app shell. Bump CACHE when shipping new files.
const CACHE = 'habit-worlds-v16';
const SHELL = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest',
  'src/app.js', 'src/rules.js', 'src/storage.js', 'src/garden.js', 'src/sky.js', 'src/scene.js', 'src/ambient.js', 'src/garden-art.js', 'src/sky-art.js', 'src/creature.js', 'src/creature-art.js', 'src/worlds.js', 'src/chart.js', 'src/stats.js', 'src/late.js', 'src/avoid.js', 'src/reminder.js', 'src/frequency.js', 'src/habits.js', 'src/store.js', 'src/variant.js', 'src/art.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Network first so updates show up, cache as the offline fallback.
// `no-cache` makes the browser revalidate instead of reusing its HTTP cache (the host allows 10 minutes),
// so the page and its scripts always come from the same deploy.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request).then((hit) => hit || caches.match('index.html'))),
  );
});
