import '@fontsource/nunito/latin-400.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import '@fontsource/cinzel/latin-700.css';
import './ui/styles.css';
import { mount } from 'svelte';
import { setAnalytics } from './app/analytics';
import { AppController } from './app/controller.svelte';
import type { KeyValueStore } from './core/persistence';
import { watchInstall } from './pwa/install';
import { registerServiceWorker } from './pwa/register';
import App from './ui/App.svelte';

/** localStorage can be missing or throw (private mode, disabled storage): fall back to memory. */
function storage(): KeyValueStore {
  try {
    const probe = '__xakolimpo_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    const memory = new Map<string, string>();
    return {
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => void memory.set(k, v),
      removeItem: (k) => void memory.delete(k),
    };
  }
}

const controller = new AppController(storage());
document.documentElement.lang = controller.locale;

// iOS Safari only shows :active (the press feedback on buttons) once a touch listener exists.
document.addEventListener('touchstart', () => {}, { passive: true });

// The app is one fixed, full-screen box: the document itself never scrolls. A rotation can still
// leave it scrolled on iOS, and then taps land away from what is drawn; put it back. (Rewriting the
// viewport tag after a rotation, tried in 1.0 against stale safe-area insets, is gone: on an
// installed iPhone app it left everything drawn lower than where it took the taps, until closed.)
function unscroll(): void {
  if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
}
screen.orientation?.addEventListener('change', () => {
  unscroll();
  // iOS fires this as the rotation starts; check again once it has settled.
  setTimeout(unscroll, 500);
});

mount(App, { target: document.getElementById('app')!, props: { controller } });
registerServiceWorker(controller);
watchInstall(controller);
// Last, once the app is on screen: statistics never hold up the first paint.
setAnalytics(controller.settings.analytics);

// Hook for end-to-end tests only; harmless in a single-player offline game.
if (new URLSearchParams(location.search).has('e2e')) {
  (window as unknown as { __xakolimpo: AppController }).__xakolimpo = controller;
}
