/** Outbound links: plain navigation started by the player, never fetched by the app. */
export const SOURCE_URL = 'https://github.com/fasaled/xakolimpo';
/**
 * The repository is private for now: hide the source link (it would 404) and the app's own
 * licence (GPL-3.0-or-later) until it is public; the build ships no source maps either
 * (vite.config.ts). Also read by scripts/sync-notices.mjs.
 */
export const SOURCE_PUBLIC = false;
export const AUTHOR_URL = 'https://fasl.dev';
export const AUTHOR_SITE = 'fasl.dev';
