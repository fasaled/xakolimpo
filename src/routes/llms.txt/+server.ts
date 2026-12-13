import { currentSite } from '#lib/app/site.ts';
import { llmsTxt } from '#lib/seo/files.ts';
import type { RequestHandler } from './$types';

export const prerender = true;
// A file, not a directory: written as llms.txt, never llms.txt/index.html.
export const trailingSlash = 'never';

export const GET: RequestHandler = ({ url }) =>
  new Response(llmsTxt(currentSite(url.origin)), {
    headers: { 'content-type': 'text/markdown; charset=utf-8' },
  });
