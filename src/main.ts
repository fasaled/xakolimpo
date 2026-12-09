import '@fontsource/nunito/latin-400.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import '@fontsource/cinzel/latin-700.css';
import './ui/styles.css';
import { mount } from 'svelte';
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

// After a rotation WebKit can keep the old safe-area insets (bugs.webkit.org/show_bug.cgi?id=191363):
// back in portrait it may report no status bar, which puts the top buttons under it, where iOS
// takes the taps. Rewriting the viewport tag once the rotation settles makes it measure them again.
screen.orientation?.addEventListener('change', () => {
  const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (!viewport) return;
  const content = viewport.content;
  viewport.content = content.replace('viewport-fit=cover', 'viewport-fit=auto');
  requestAnimationFrame(() => requestAnimationFrame(() => (viewport.content = content)));
});

mount(App, { target: document.getElementById('app')!, props: { controller } });
registerServiceWorker(controller);
watchInstall(controller);

// Hook for end-to-end tests only; harmless in a single-player offline game.
if (new URLSearchParams(location.search).has('e2e')) {
  (window as unknown as { __xakolimpo: AppController }).__xakolimpo = controller;
}
