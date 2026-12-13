/**
 * The HTML that src/hooks.server.ts writes into each prerendered page (PLAN.md §7 quater): the
 * head that search engines and link previews read, the structured data, and a short introduction
 * that crawlers without JavaScript can read and everyone sees while the app starts.
 */
import { translate, type Locale, type MessageKey } from '../core/i18n';
import { AUTHOR_URL, SOURCE_URL } from '../ui/links';
import { absolute, pageTitle, SHARE_IMAGE, SITE_NAME, type Page, type Site } from './site';

export const LICENSE_URL = 'https://www.gnu.org/licenses/gpl-3.0.html';

/** What the app offers, in the order the introduction and the structured data list it. */
export const FEATURES: readonly MessageKey[] = [
  'seo.feature.bots',
  'seo.feature.friends',
  'seo.feature.offline',
  'seo.feature.free',
];

const OG_LOCALE: Record<Locale, string> = { es: 'es_ES', en: 'en_US' };

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** JSON inside a <script> element: nothing in it may close the element. */
export function scriptJson(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * The structured data of the home page (schema.org, as JSON-LD): the site, the app as a web game
 * and its source code. Only facts the app can stand behind: no ratings, no download counts.
 */
export function homeStructuredData(site: Site, locale: Locale): object {
  const t = (key: MessageKey) => translate(locale, key);
  const home = absolute(site, '/');
  const image = absolute(site, SHARE_IMAGE.path);
  const languages = ['es', 'en'];
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${home}#website`,
        url: home,
        name: SITE_NAME,
        description: t('seo.home.description'),
        inLanguage: languages,
      },
      {
        '@type': ['WebApplication', 'VideoGame'],
        '@id': `${home}#app`,
        name: SITE_NAME,
        url: home,
        description: t('seo.home.description'),
        isPartOf: { '@id': `${home}#website` },
        applicationCategory: 'GameApplication',
        genre: ['Chess', 'Board game'],
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript. Works offline once opened.',
        gamePlatform: ['Web browser', 'Android', 'iOS'],
        playMode: ['https://schema.org/SinglePlayer', 'https://schema.org/MultiPlayer'],
        numberOfPlayers: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 2 },
        inLanguage: languages,
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
        featureList: FEATURES.map(t),
        keywords: t('seo.keywords'),
        image,
        screenshot: image,
        softwareVersion: site.version,
        license: LICENSE_URL,
        author: { '@type': 'Person', url: AUTHOR_URL },
      },
      {
        '@type': 'SoftwareSourceCode',
        '@id': `${SOURCE_URL}#code`,
        name: SITE_NAME,
        codeRepository: SOURCE_URL,
        programmingLanguage: ['TypeScript', 'Svelte'],
        license: LICENSE_URL,
        targetProduct: { '@id': `${home}#app` },
      },
    ],
  };
}

/** The head of a prerendered page: title, description, indexing, link previews, structured data. */
export function renderHead(page: Page | null, site: Site, locale: Locale): string {
  const t = (key: MessageKey) => translate(locale, key);
  const title = pageTitle(page?.screen ?? null, locale);
  const description = t('seo.home.description');
  const url = absolute(site, page?.path ?? '/');
  const image = absolute(site, SHARE_IMAGE.path);
  const tags = [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    page?.indexed
      ? `<link rel="canonical" href="${escapeHtml(url)}" />`
      : '<meta name="robots" content="noindex" />',
    '<meta property="og:type" content="website" />',
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:locale" content="${OG_LOCALE[locale]}" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${escapeHtml(url)}" />`,
    `<meta property="og:image" content="${escapeHtml(image)}" />`,
    `<meta property="og:image:type" content="${SHARE_IMAGE.type}" />`,
    `<meta property="og:image:width" content="${SHARE_IMAGE.width}" />`,
    `<meta property="og:image:height" content="${SHARE_IMAGE.height}" />`,
    `<meta property="og:image:alt" content="${escapeHtml(t('seo.imageAlt'))}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
  ];
  if (page?.screen === 'menu') {
    tags.push(`<script type="application/ld+json">${scriptJson(homeStructuredData(site, locale))}</script>`);
  }
  return tags.join('\n    ');
}

/**
 * The introduction on the home page: what the app is, in plain HTML. Crawlers that do not run
 * JavaScript read it; people see it for the moment the app takes to start, and the app removes it.
 */
export function renderIntro(page: Page | null, locale: Locale): string {
  if (page?.screen !== 'menu') return '';
  const t = (key: MessageKey) => escapeHtml(translate(locale, key));
  const items = FEATURES.map((key) => `<li>${t(key)}</li>`).join('');
  return (
    `<main id="intro" class="intro">` +
    `<h1>${SITE_NAME}<span>${t('seo.home.headline')}</span></h1>` +
    `<ul>${items}</ul>` +
    `</main>`
  );
}
