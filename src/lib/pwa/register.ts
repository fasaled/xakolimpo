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
  // Whether a version was already running here: then a new one is an update, not the first install.
  const updating = sw.controller !== null;

  void sw
    .register(`${resolve('/')}service-worker.js`, { type: 'module' })
    .then((registration) => {
      const offer = (waiting: ServiceWorker) =>
        controller.setUpdateHandler(() => {
          // Reload once the new version has taken over, never before.
          sw.addEventListener('controllerchange', () => location.reload(), { once: true });
          waiting.postMessage('skip-waiting');
        });
      if (registration.waiting && updating) offer(registration.waiting);
      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        installing?.addEventListener('statechange', () => {
          if (installing.state !== 'installed') return;
          if (sw.controller) offer(installing);
          else controller.offlineReady = true;
        });
      });
    })
    .catch((error: unknown) => console.warn('Could not register the service worker', error));
}
