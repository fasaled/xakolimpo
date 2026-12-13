// Retires the service worker of Xakolimpo 1.x (vite-plugin-pwa), which lived at this address.
// Version 2.0 registers `service-worker.js` instead, so a phone that installed 1.x kept checking
// `sw.js`, got a 404 and stayed on the cached 1.x for good. Finding this file, 1.x shows its own
// «new version» notice; when the player taps it (never on its own: a game in progress is never
// interrupted), this worker clears 1.x's caches and unregisters itself, and the reload that 1.x
// does then loads 2.x from the network, which registers its own worker.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('workbox-')) await caches.delete(key);
      }
      await self.registration.unregister();
    })(),
  );
});
