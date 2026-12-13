import { dev } from '$app/env';
import { AnalyticsGate, analyticsAllowed } from '../core/analytics';

const gate = new AnalyticsGate();
let loaded = false;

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
    .then(({ inject }) =>
      // Its generic entry, not `/sveltekit`: version 2.0 still reads `$app/stores`, which SvelteKit
      // 3 removed. The script, `/_vercel/insights/script.js`, is same-origin: the CSP stays `'self'`.
      inject({ mode: 'production', beforeSend: (event) => gate.pass(event) }),
    )
    // Offline before the chunk was cached: nothing is counted, and nothing else depends on it.
    .catch(() => {});
}
