/* Chrono v2.0 Offline-First Service Worker (Web / iOS PWA only; skipped inside native Android APK) */
const CACHE_NAME = 'chrono-pwa-v2.0.0-beta.16-3d1';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './pwa-web.js',
  './app.js',
  './features-v14.js',
  './features-v16.js',
  './features-v17.js',
  './features-v18.js',
  './lab-campus.js',
  './lab-themes.js',
  './features-v20.js',
  './glass-exp.js',
  './focus-3d.js',
  './styles.css',
  './styles-v17.css',
  './styles-v18.css',
  './styles-v20.css',
  './glass-exp.css',
  './focus-3d.css',
  './vendor/tailwind.css',
  './vendor/lucide.min.js',
  './vendor/qrcode.js',
  './vendor/focus3d-engine.js',
  './vendor/fonts/fonts.css',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(CORE_ASSETS).catch(() =>
        Promise.allSettled(CORE_ASSETS.map((url) => cache.add(url)))
      )
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Bypass external APIs, AI proxy, R2 audio streams, and Google OAuth
  if (url.origin !== self.location.origin) return;

  // Network-first for HTML navigations so PWA updates land quickly when online
  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match(req)))
    );
    return;
  }

  // Cache-first with background refresh for same-origin static assets & fonts
  event.respondWith(
    caches.match(req).then((cached) => {
      const net = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || net;
    })
  );
});
