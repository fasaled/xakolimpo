/**
 * Runs while the site is prerendered (there is no server at run time). The app's screens are not
 * rendered on the server (ssr = false), so what search engines, link previews and AI agents read of
 * each page is written into its shell here (PLAN.md §7 quater).
 */
import type { Handle } from '@sveltejs/kit/hooks';
import { currentSite } from '#lib/app/site.ts';
import { renderHead, renderIntro } from '#lib/seo/head.ts';
import { pageAt, PRERENDER_LOCALE } from '#lib/seo/site.ts';

export const handle: Handle = ({ event, resolve }) => {
  const site = currentSite(event.url.origin);
  const path = event.url.pathname.slice(site.base.length) || '/';
  const page = pageAt(path);
  return resolve(event, {
    transformPageChunk: ({ html }) =>
      html
        .replace('%xakolimpo.head%', renderHead(page, site, PRERENDER_LOCALE))
        .replace('%xakolimpo.intro%', renderIntro(page, PRERENDER_LOCALE)),
  });
};
