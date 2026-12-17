<script lang="ts">
  import '@fontsource/nunito/latin-400.css';
  import '@fontsource/nunito/latin-700.css';
  import '@fontsource/nunito/latin-800.css';
  import '@fontsource/cinzel/latin-700.css';
  import '#lib/ui/styles.css';
  import type { Snippet } from 'svelte';
  import { onMount } from 'svelte';
  import { afterNavigate, onNavigate } from '$app/navigation';
  import { screenViewed, setAnalytics } from '#lib/app/analytics.ts';
  import { setController } from '#lib/app/context.ts';
  import { AppController } from '#lib/app/controller.svelte.ts';
  import { screenOfRoute, slideDirection } from '#lib/app/navigation.ts';
  import { Router } from '#lib/app/router.svelte.ts';
  import { browserStorage } from '#lib/app/storage.ts';
  import { watchInstall } from '#lib/pwa/install.ts';
  import { registerServiceWorker } from '#lib/pwa/register.ts';
  import AppShell from '#lib/ui/AppShell.svelte';
  import { pageTitle } from '#lib/seo/site.ts';

  let { children }: { children: Snippet } = $props();

  const router = new Router();
  const controller = setController(new AppController(browserStorage(), router));
  document.documentElement.lang = controller.locale;
  // The home page's introduction, for crawlers and the moment before the app starts
  // (src/lib/seo/head.ts), gives way to the app.
  document.getElementById('intro')?.remove();
  // The tab's title follows the screen, in the player's language.
  $effect(() => {
    document.title = pageTitle(controller.screen, controller.locale);
  });

  /** The first screen waits until the app has settled where it opened (it may redirect). */
  let arrived = $state(false);

  afterNavigate(async (navigation) => {
    const screen = router.record(navigation);
    if (!navigation.to) return;
    await controller.arrive(screen, navigation.to.url, navigation.type === 'enter');
    arrived = true;
    // Statistics load after the first screen and count it then.
    if (navigation.type !== 'enter') screenViewed();
  });

  // Screens slide forwards or back (CSS in styles.css), where the browser has view transitions.
  // SvelteKit draws a navigation once its onNavigate promise settles, even if another navigation
  // has overtaken it meanwhile (back at once, mid-slide). So while a slide is under way, the next
  // navigation does not start another one: it waits until the first has drawn its screen, and its
  // own screen comes after, as the address says.
  let sliding: Promise<void> | null = null;
  onNavigate((navigation) => {
    if (sliding) return sliding;
    const from = screenOfRoute(navigation.from?.route.id);
    const to = screenOfRoute(navigation.to?.route.id);
    if (!from || !to || from === to || !document.startViewTransition) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const root = document.documentElement;
    root.dataset.nav = slideDirection(from, to);
    // A tilted board hides while the screens slide (Board.svelte explains why).
    root.dataset.sliding = '';
    const drawn = new Promise<void>((resolve) => {
      const transition = document.startViewTransition(async () => {
        resolve();
        // Overtaken navigations are aborted: nothing more to wait for.
        await navigation.complete.catch(() => {});
      });
      const done = () => {
        delete root.dataset.sliding;
        sliding = null;
      };
      void transition.finished.then(done, done);
      // A slide the browser skips (a hidden page, another transition) is not an error.
      transition.ready.catch(() => {});
    });
    sliding = drawn;
    return drawn;
  });

  onMount(() => {
    // iOS Safari only shows :active (the press feedback on buttons) once a touch listener exists.
    document.addEventListener('touchstart', () => {}, { passive: true });

    // The app is one fixed, full-screen box: the document itself never scrolls. A rotation can
    // still leave it scrolled on iOS, and then taps land away from what is drawn; put it back.
    // (Rewriting the viewport tag after a rotation, tried in 1.0 against stale safe-area insets, is
    // gone: on an installed iPhone app it left everything drawn lower than where it took the taps.)
    const unscroll = () => {
      if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
    };
    screen.orientation?.addEventListener('change', () => {
      unscroll();
      // iOS fires this as the rotation starts; check again once it has settled.
      setTimeout(unscroll, 500);
    });

    registerServiceWorker(controller);
    watchInstall(controller);
    // Last, once the app is on screen: statistics never hold up the first paint.
    setAnalytics(controller.settings.analytics);

    // Hook for end-to-end tests only; harmless in a single-player offline game. Opened once with
    // ?e2e, it stays for the session (the address changes as the screens do).
    if (new URLSearchParams(location.search).has('e2e')) sessionStorage.setItem('xakolimpo:e2e', '1');
    if (sessionStorage.getItem('xakolimpo:e2e')) {
      (window as unknown as { __xakolimpo: AppController }).__xakolimpo = controller;
    }
  });
</script>

<AppShell {controller}>
  {#if arrived}{@render children()}{/if}
</AppShell>
