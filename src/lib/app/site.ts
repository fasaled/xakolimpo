import { resolve } from '$app/paths';
import type { Site } from '../seo/site';

/** Where this build of the app is served (PLAN.md §7 quater), for the pages written at build time. */
export function currentSite(origin: string): Site {
  return { origin, base: resolve('/(app)').replace(/\/$/, ''), version: __APP_VERSION__ };
}
