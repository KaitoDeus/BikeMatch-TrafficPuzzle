// Bike Match – Traffic Puzzle Service Worker (v1)
// Security boundary: NEVER cache /dashboard.html, Supabase API/Auth/Functions, or GitHub API.
const SHELL_CACHE = 'bike-match-shell-v1';
const ASSET_CACHE = 'bike-match-assets-v1';
const PRECACHE_URLS = ['./', './index.html', './manifest.webmanifest', './favicon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== SHELL_CACHE && k !== ASSET_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Strict bypass: cross-origin APIs and RBAC Ops Console (/dashboard.html)
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/dashboard.html') || url.pathname.includes('/dashboard-metrics.json')) {
    return;
  }

  // Network-first for HTML navigations & level JSONs (updates cleanly when online, works offline)
  const isNavOrLevel =
    req.mode === 'navigate' ||
    url.pathname.endsWith('.html') ||
    url.pathname.includes('/levels/');
  if (isNavOrLevel) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            void caches.open(SHELL_CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html'))),
    );
    return;
  }

  // Cache-first for immutable hashed Vite assets, spritesheets, WebP backdrops & MP3 audio
  if (url.pathname.includes('/assets/') || url.pathname.endsWith('.svg') || url.pathname.endsWith('.webmanifest')) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              void caches.open(ASSET_CACHE).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});
