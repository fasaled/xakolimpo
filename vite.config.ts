/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };
import { SOURCE_PUBLIC } from './src/ui/links';

/**
 * Content Security Policy for the production build: everything comes from the
 * app's own origin, and nothing may be fetched from anywhere else.
 * (Not applied in dev, where Vite needs inline scripts and websockets.)
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

function contentSecurityPolicy(): Plugin {
  return {
    name: 'xakolimpo-csp',
    apply: 'build',
    transformIndexHtml: (html) =>
      html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
  };
}

// Relative base: the build works from any static host and any sub-path.
export default defineConfig({
  base: './',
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
    svelte(),
    contentSecurityPolicy(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon-180x180.png', 'engine/COPYING.txt'],
      manifest: {
        id: './',
        name: 'Xakolimpo',
        short_name: 'Xakolimpo',
        description: 'Chess on Mount Olympus. Play offline against the gods or a friend.',
        lang: 'es',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        // The launch screen is the app's own background, so opening flows into the first screen.
        background_color: '#f4f0e8',
        theme_color: '#f4f0e8',
        categories: ['games', 'entertainment'],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,wasm,txt,webmanifest}'],
        // iOS reads launch screens at install time; no need to precache them.
        globIgnores: ['**/apple-splash-*.png'],
        // The engine WASM (~1.8 MB) must be precached for offline play.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        sourcemap: SOURCE_PUBLIC,
        navigateFallback: 'index.html',
      },
      devOptions: { enabled: false },
    }),
  ],
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
