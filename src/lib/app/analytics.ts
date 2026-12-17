import { dev } from '$app/env';
import { AnalyticsGate, analyticsAllowed } from '../core/analytics';

const gate = new AnalyticsGate();
let loaded = false;
/** Sends a page view for the address on view; null until the package has loaded. */
let sendView: (() => void) | null = null;

/**
 * Follows the player's setting. Vercel's package is loaded once, the first time statistics are
 * allowed; switching them off afterwards drops every event before it is sent.
 */
export function setAnalytics(on: boolean): void {
  gate.enabled = on;
  // A constant: a build made anywhere but Vercel, or in development (where the package would load
  // a debug script from Vercel's own domain), leaves the package out entirely.
  if (!__VERCEL_ANALYTICS__ || dev) return;
  if (loaded || !analyticsAllowed(true, on, navigator)) return;
  loaded = true;
  void import('@vercel/analytics')
    .then(({ inject, pageview }) => {
      // Its generic entry, not `/sveltekit`: version 2.0 still reads `$app/stores`, which SvelteKit
      // 3 removed. The script, `/_vercel/insights/script.js`, is same-origin: the CSP stays `'self'`.
      // Its own tracking counts `pushState` and the back button but not `replaceState`, which the
      // router uses for most ways into a game: the app sends every view itself (`screenViewed`).
      inject({ mode: 'production', disableAutoTrack: true, beforeSend: (event) => gate.pass(event) });
      // No path given: the script then sends the whole address, which `beforeSend` cleans.
      sendView = () => pageview({});
      // The screen on view now, which may not be the one the app opened on.
      sendView();
    })
    // Offline before the chunk was cached: nothing is counted, and nothing else depends on it.
    .catch(() => {});
}

/**
 * A screen has been opened (any navigation after the first load, which `setAnalytics` counts).
 * `AnalyticsGate` drops a view of the same path as the last one sent.
 */
export function screenViewed(): void {
  sendView?.();
}
