import { registerSW } from 'virtual:pwa-register';
import type { AppController } from '../app/controller.svelte';

/**
 * Registers the service worker. A new version never activates on its own: the
 * player is told and chooses when to update (the game in progress is saved
 * after every move, so reloading is safe).
 */
export function registerServiceWorker(controller: AppController): void {
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return;
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      controller.setUpdateHandler(() => void updateSW(true));
    },
    onOfflineReady() {
      controller.offlineReady = true;
    },
  });
}
