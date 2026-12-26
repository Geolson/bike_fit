// RollFit Studio — Same-origin offline cache service worker.
// Caches app assets, MediaPipe WASM binaries, and the local pose model
// inside the user's browser so repeated sessions run fully offline with
// zero outbound network traffic.

const CACHE_NAME = 'rollfit-studio-offline-v1';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME && key !== 'rollfit-local-ai-cache-v1')
          .map((key) => caches.delete(key)),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Strictly ignore any cross-origin request; this app is 100% same-origin.
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(req);
      if (cached) return cached;

      const response = await fetch(req);
      if (response.ok) {
        cache.put(req, response.clone());
      }
      return response;
    }),
  );
});
