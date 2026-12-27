/* Ethiopian Military Hospital TPU Service Worker – Developed by Dr. Andualem Shewangizaw (MD) © 2026 */
const CACHE_NAME = 'eth-mil-tpu-v2.1.1-flat';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './styles.css',
  './config.js',
  './db.js',
  './scoring.js',
  './sync.js',
  './charts.js',
  './reports.js',
  './app.js',
  './emblem.svg',
  './icon-192.svg',
  './icon-512.svg',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (
    url.pathname.includes('/api/') ||
    url.hostname.includes('firebaseio.com') ||
    url.hostname.includes('supabase.co')
  ) {
    event.respondWith(fetch(req));
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((cached) => cached || caches.match('./index.html'))
      )
  );
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'tpu-background-sync') {
    event.waitUntil(
      self.clients.matchAll().then((clients) => {
        clients.forEach((client) => client.postMessage({ type: 'TRIGGER_SYNC' }));
      })
    );
  }
});
