import { dev } from '$app/env';
import { resolve } from '$app/paths';
import type { AppController } from '../app/controller.svelte';

/**
 * Registers the service worker (src/service-worker). A new version never activates on its own:
 * the player is told and chooses when to update (the game in progress is saved after every move,
 * so reloading is safe).
 */
export function registerServiceWorker(controller: AppController): void {
  if (dev || !('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  // The worker that retires version 1.x's (static/sw.js) runs no app: the player already chose to
  // update to get here, so replacing it is the first install, not another update to offer.
  const retiring = (worker: ServiceWorker | null) => worker?.scriptURL.endsWith('/sw.js') ?? false;
  // Whether a version was already running here: then a new one is an update, not the first install.
  const updating = sw.controller !== null && !retiring(sw.controller);

  void sw
    .register(`${resolve('/(app)')}service-worker.js`, { type: 'module' })
    .then((registration) => {
      const offer = (waiting: ServiceWorker) =>
        controller.setUpdateHandler(() => {
          // Reload once the new version has taken over, never before.
          sw.addEventListener('controllerchange', () => location.reload(), { once: true });
          waiting.postMessage('skip-waiting');
        });
      const install = (worker: ServiceWorker) => {
        if (retiring(registration.active)) worker.postMessage('skip-waiting');
        controller.offlineReady = true;
      };
      if (registration.waiting) {
        if (updating) offer(registration.waiting);
        else if (retiring(registration.active)) install(registration.waiting);
      }
      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        installing?.addEventListener('statechange', () => {
          if (installing.state !== 'installed') return;
          if (sw.controller && !retiring(sw.controller)) offer(installing);
          else install(installing);
        });
      });
    })
    .catch((error: unknown) => console.warn('Could not register the service worker', error));
}
