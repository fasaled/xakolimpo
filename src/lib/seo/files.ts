/**
 * The site's files for crawlers (PLAN.md §7 quater): robots.txt, sitemap.xml and llms.txt, each
 * prerendered by its route under src/routes.
 */
import { LEVELS } from '../core/levels';
import { translate } from '../core/i18n';
import { SOURCE_URL } from '../ui/links';
import { escapeHtml, LICENSE_URL } from './head';
import { absolute, indexedPages, SITE_NAME, type Site } from './site';

/**
 * Crawlers of search engines and AI agents, named to make the welcome explicit (the `*` group
 * already lets every crawler in). Training crawlers too: the app is free software and wants to be
 * known (decision of 2026-12-13).
 */
export const AI_CRAWLERS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
] as const;

export function robotsTxt(site: Site): string {
  const allow = `Allow: ${site.base}/`;
  return [
    `# ${SITE_NAME} welcomes search engines and AI agents.`,
    'User-agent: *',
    allow,
    '',
    ...AI_CRAWLERS.map((bot) => `User-agent: ${bot}`),
    allow,
    '',
    `Sitemap: ${absolute(site, '/sitemap.xml')}`,
    '',
  ].join('\n');
}

export function sitemapXml(site: Site): string {
  const urls = indexedPages()
    .map((page) => `  <url><loc>${escapeHtml(absolute(site, page.path))}</loc></url>`)
    .join('\n');
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urls,
    '</urlset>',
    '',
  ].join('\n');
}

/**
 * A plain summary for AI agents (llmstxt.org). In English, which agents read best, with a short
 * Spanish summary: long-form text, kept here rather than in the UI dictionaries (CLAUDE.md). The
 * opponents come from the app's own dictionary, so they never drift from what the app says.
 */
export function llmsTxt(site: Site): string {
  const home = absolute(site, '/');
  const opponents = LEVELS.map(
    ({ id }) => `  ${id}. ${translate('en', `level.${id}.name`)}: ${translate('en', `level.${id}.desc`)}`,
  );
  return [
    `# ${SITE_NAME}`,
    '',
    '> Free, open-source chess web app themed on Greek mythology. It runs in the browser, works',
    '> offline, needs no account and shows no ads. Play ten bots, from Mortal to Zeus, or a friend',
    '> on one phone or on two phones over local wifi, without internet. In Spanish and English.',
    '',
    '## Facts',
    '',
    `- Play: ${home}`,
    '- Price: free. No ads, no account, no in-app purchases.',
    '- Platforms: any modern browser on Android, iPhone and computers. It installs as an app',
    '  (progressive web app) and works offline after the first visit.',
    '- Opponents: ten levels, each a little stronger than the one before, with more steps for',
    '  beginners. The strongest is the full Stockfish engine, running on the device.',
    ...opponents,
    '- Two players: on one phone, face to face (the far side is turned for the player opposite),',
    '  or each on their own device on the same local network, paired with a QR code and connected',
    '  directly (WebRTC), with no server and no internet.',
    '- Also: chess clock (bullet, blitz, rapid, classical), game history with an automatic review',
    '  that explains mistakes, and a free board to set up positions from a book.',
    '- Privacy: games stay on the device. The only data sent is an anonymous count of visits,',
    '  which can be turned off in Settings.',
    '- Languages: Spanish and English.',
    `- Licence: GPL-3.0-or-later for the code (${LICENSE_URL}), CC BY-SA 4.0 for the art.`,
    `- Source code: ${SOURCE_URL}`,
    '',
    '## En español',
    '',
    `${SITE_NAME} es un ajedrez gratuito y de código abierto ambientado en la mitología griega.`,
    'Funciona en el navegador y sin conexión, sin cuenta y sin anuncios. Se juega contra diez',
    'rivales, del Mortal a Zeus, o contra un amigo en el mismo móvil o en dos móviles por la wifi,',
    `sin internet. Juega en ${home}`,
    '',
  ].join('\n');
}
