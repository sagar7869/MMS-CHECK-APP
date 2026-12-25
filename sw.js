const CACHE_NAME = 'rafter-portal-v14';
const CACHE_MAX_AGE = 5 * 24 * 60 * 60 * 1000;
const CACHE_TIME_KEY = './__portal_cache_created_at__';
const APP_FILES = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

async function refreshExpiredCache() {
  const cache = await caches.open(CACHE_NAME);
  const marker = await cache.match(CACHE_TIME_KEY);
  let createdAt = 0;
  if (marker) {
    const value = await marker.text();
    createdAt = Number(value) || 0;
  }
  if (!createdAt || Date.now() - createdAt >= CACHE_MAX_AGE) {
    await caches.delete(CACHE_NAME);
    const freshCache = await caches.open(CACHE_NAME);
    await freshCache.addAll(APP_FILES);
    await freshCache.put(CACHE_TIME_KEY, new Response(String(Date.now())));
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_FILES);
    await cache.put(CACHE_TIME_KEY, new Response(String(Date.now())));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name !== CACHE_NAME).map(name => caches.delete(name)));
    await refreshExpiredCache();
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || event.request.url.includes('supabase.co')) return;
  event.respondWith((async () => {
    try {
      await refreshExpiredCache();
      const response = await fetch(event.request);
      if (response && response.ok && new URL(event.request.url).origin === self.location.origin) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(event.request, response.clone());
      }
      return response;
    } catch (error) {
      const cached = await caches.match(event.request);
      if (cached) return cached;
      return new Response('You are offline and this page is not available in cache.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
  })());
});
