/**
 * What the app tells search engines, link previews and AI agents about each of its addresses
 * (PLAN.md §7 quater). Pure: no DOM, no SvelteKit; src/hooks.server.ts writes it into each
 * prerendered page, and the app keeps the tab's title in step as the screens change.
 */
import { routePath, SCREEN_ROUTE, type Screen } from '../app/navigation';
import { translate, type Locale, type MessageKey } from '../core/i18n';

export const SITE_NAME = 'Xakolimpo';

export { DEFAULT_ORIGIN } from './origin';

/**
 * The language of what the prerendered pages say (the `x-default` version). The app itself then
 * speaks the device's language.
 */
export const PRERENDER_LOCALE: Locale = 'es';

/** The picture shown when a link is shared (static/, made by `npm run og`). */
export const SHARE_IMAGE = { path: '/og-image.jpg', width: 1200, height: 630, type: 'image/jpeg' } as const;

/** Where the app is served: its origin and base path (`''` at the root of the domain). */
export interface Site {
  origin: string;
  base: string;
  version: string;
}

/** An address of the app, from its base path, ending in a slash (as the app writes them). */
export interface Page {
  path: string;
  /** The app screen it shows. */
  screen: Screen;
  /** Whether search engines should list it: only addresses that make sense to land on. */
  indexed: boolean;
}

/**
 * Only the menu is worth landing on. The other screens show the player's own state (a game, the
 * history, a pairing), so they ask not to be listed.
 */
const INDEXED: ReadonlySet<Screen> = new Set(['menu']);

export const PAGES: readonly Page[] = (Object.entries(SCREEN_ROUTE) as [Screen, string][]).map(
  ([screen, route]) => ({ path: routePath(route), screen, indexed: INDEXED.has(screen) }),
);

/** The page at a path from the base path, or null for an address the app does not have. */
export function pageAt(path: string): Page | null {
  return PAGES.find((page) => page.path === path) ?? null;
}

/** The pages search engines should list, for the sitemap. */
export function indexedPages(): Page[] {
  return PAGES.filter((page) => page.indexed);
}

/** The heading each screen already shows, which its title repeats. */
const SCREEN_TITLE: Record<Exclude<Screen, 'menu'>, MessageKey> = {
  setup: 'setup.title',
  game: 'seo.title.game',
  games: 'games.title',
  review: 'review.title',
  pair: 'pair.title',
  friends: 'friends.title',
  editor: 'editor.title',
};

/** The document title of a screen (null: an address the app does not have). */
export function pageTitle(screen: Screen | null, locale: Locale): string {
  if (screen === 'menu') return translate(locale, 'seo.home.title');
  if (!screen) return SITE_NAME;
  return `${translate(locale, SCREEN_TITLE[screen])} · ${SITE_NAME}`;
}

/** An absolute address on the site, from a path from its base. */
export function absolute(site: Site, path: string): string {
  return `${site.origin}${site.base}${path}`;
}
