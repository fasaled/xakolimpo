/**
 * The service worker (PLAN.md §3, v2.0): the whole app is cached when it is first opened, so it
 * works offline from then on. A new version waits until the player chooses to update
 * (src/lib/pwa/register.ts), so a game in progress is never interrupted.
 */
import { self } from '$app/service-worker';
import { assets, immutable, prerendered } from '$app/manifest';
import { version } from '$app/env';

const PREFIX = 'xakolimpo-';
const CACHE = `${PREFIX}${version}`;

/** Paths are relative to the app's base: the service worker's scope says where that is. */
const scope = new URL(self.registration.scope);
const url = (path: string) => new URL(path.replace(/^\//, ''), scope).pathname;

/** The app shell: the home page, which boots the app at any address it is given. */
const SHELL = url('/');

const PRECACHE = [
  ...immutable.map((f) => f.path),
  // iOS reads launch screens at install time, the worker that retires 1.x's (static/sw.js) only
  // runs on phones still on 1.x, and the picture for shared links is for other sites to fetch:
  // no need to keep them.
  ...assets
    .map((f) => f.path)
    .filter((path) => !path.includes('apple-splash-') && !/(^|\/)(sw\.js|og-image\.jpg)$/.test(path)),
  ...prerendered.map((f) => f.path),
  // SvelteKit asks for it when the app comes back into view. Kept with the version it belongs to,
  // it answers offline and never prompts a reload behind the player's back.
  '/_app/version.json',
].map(url);

const PRECACHED = new Set(PRECACHE);

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
      }
      // The first install takes the open page at once, so it is ready offline without a reload.
      // An update only activates when the player asks for it, and the page then reloads.
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') void self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const target = new URL(request.url);
  if (target.origin !== scope.origin) return;
  // A screen's address (with its query, like a review's game) is answered by its shell, and any
  // other address in the app by the app's shell, which sends it to the menu.
  const path = request.mode === 'navigate' && !PRECACHED.has(target.pathname) ? SHELL : target.pathname;
  if (!PRECACHED.has(path)) return; // not the app's own (statistics): left to the network
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(path)) ?? fetch(request);
    })(),
  );
});
