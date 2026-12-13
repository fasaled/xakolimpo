import { AnalyticsGate, analyticsAllowed, type AnalyticsEvent } from '../core/analytics';

type Va = (...params: unknown[]) => void;

declare global {
  interface Window {
    va?: Va;
    vaq?: unknown[][];
  }
}

/** Served by Vercel on every deployment's own domain: same origin, so the CSP stays `'self'`. */
const SCRIPT = '/_vercel/insights/script.js';

const gate = new AnalyticsGate();
let loaded = false;

/**
 * Follows the player's setting. The script is added once, the first time statistics are allowed;
 * switching them off afterwards drops every event before it is sent.
 */
export function setAnalytics(on: boolean): void {
  gate.enabled = on;
  if (loaded || !analyticsAllowed(__VERCEL_ANALYTICS__, on, navigator)) return;
  loaded = true;
  // The queue the script reads when it starts, as Vercel's own package sets it up.
  window.va ??= (...params: unknown[]) => void (window.vaq ??= []).push(params);
  window.va('beforeSend', (event: AnalyticsEvent) => gate.pass(event));
  const script = document.createElement('script');
  script.src = SCRIPT;
  script.defer = true;
  // Offline or blocked: nothing is counted, and nothing else depends on it.
  script.onerror = () => script.remove();
  document.head.appendChild(script);
}
