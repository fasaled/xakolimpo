import { currentSite } from '#lib/app/site.ts';
import { sitemapXml } from '#lib/seo/files.ts';
import type { RequestHandler } from './$types';

export const prerender = true;
// A file, not a directory: written as sitemap.xml, never sitemap.xml/index.html.
export const trailingSlash = 'never';

export const GET: RequestHandler = ({ url }) =>
  new Response(sitemapXml(currentSite(url.origin)), {
    headers: { 'content-type': 'application/xml; charset=utf-8' },
  });
