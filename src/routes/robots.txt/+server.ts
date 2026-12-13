import { currentSite } from '#lib/app/site.ts';
import { robotsTxt } from '#lib/seo/files.ts';
import type { RequestHandler } from './$types';

export const prerender = true;
// A file, not a directory: written as robots.txt, never robots.txt/index.html.
export const trailingSlash = 'never';

export const GET: RequestHandler = ({ url }) =>
  new Response(robotsTxt(currentSite(url.origin)), {
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
