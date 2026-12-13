/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { sveltekit } from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-static';
import pkg from './package.json' with { type: 'json' };
import { SOURCE_PUBLIC } from './src/lib/ui/links.ts';
import { DEFAULT_ORIGIN } from './src/lib/seo/origin.ts';

/**
 * Where the app is served from: the root of the domain, or a sub-path given at build time
 * (`BASE_PATH=/xakolimpo npm run build`). Links and the service worker need to know it.
 */
const base = (process.env.BASE_PATH ?? '').replace(/\/$/, '') as '' | `/${string}`;

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    // Vercel sets VERCEL=1 while it builds: a build made anywhere else carries no statistics.
    __VERCEL_ANALYTICS__: JSON.stringify(process.env.VERCEL === '1'),
  },
  build: {
    target: 'es2022',
    // Source maps carry the whole source: shipped only once the repository is public.
    sourcemap: SOURCE_PUBLIC,
    chunkSizeWarningLimit: 900,
  },
  plugins: [
    sveltekit({
      compilerOptions: { runes: true },
      // Every screen is prerendered as a shell (ssr = false in the (app) layout) into dist/,
      // which any static host serves as it is. 404.html boots the app for unknown addresses.
      adapter: adapter({ pages: 'dist', assets: 'dist', fallback: '404.html', strict: true }),
      paths: {
        base,
        // The site's address on the web, for canonical links, the sitemap and link previews
        // (PLAN.md §7 quater); a build for another address sets SITE_URL.
        origin: (process.env.SITE_URL ?? DEFAULT_ORIGIN).replace(/\/$/, ''),
        // Absolute: the service worker answers any address with the same shell, so asset paths
        // must not depend on the page's depth.
        relative: false,
      },
      // The app registers its service worker itself, to ask before an update (src/lib/pwa).
      serviceWorker: { register: false },
      // The service worker keeps the app up to date, on the player's word; no polling.
      version: { pollInterval: 0 },
      // Everything comes from the app's own origin and nothing may be fetched from anywhere else.
      // Prerendered pages carry it as a <meta> tag, with hashes for SvelteKit's inline start-up.
      csp: {
        mode: 'hash',
        directives: {
          'default-src': ['self'],
          'script-src': ['self', 'wasm-unsafe-eval'],
          // Svelte's transitions write <style> elements at run time.
          'style-src': ['self', 'unsafe-inline'],
          'img-src': ['self', 'data:', 'blob:'],
          'font-src': ['self'],
          'connect-src': ['self'],
          'worker-src': ['self'],
          'manifest-src': ['self'],
          'object-src': ['none'],
          'base-uri': ['self'],
          'form-action': ['none'],
        },
      },
    }),
  ],
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
