import { describe, expect, it } from 'vitest';
import { SCREEN_ROUTE, type Screen } from '../../src/lib/app/navigation';
import { LEVELS } from '../../src/lib/core/levels';
import { llmsTxt, robotsTxt, sitemapXml } from '../../src/lib/seo/files';
import { escapeHtml, homeStructuredData, renderHead, renderIntro, scriptJson } from '../../src/lib/seo/head';
import { indexedPages, PAGES, pageAt, pageTitle, type Site } from '../../src/lib/seo/site';

const site: Site = { origin: 'https://example.org', base: '', version: '9.9.9' };
const sub: Site = { ...site, base: '/xakolimpo' };

describe('pages', () => {
  it('has one page per screen, at its address, and only the menu is listed', () => {
    expect(PAGES.map((p) => p.screen).sort()).toEqual(Object.keys(SCREEN_ROUTE).sort());
    expect(pageAt('/')?.screen).toBe('menu');
    expect(pageAt('/games/review/')?.screen).toBe('review');
    expect(pageAt('/nowhere/')).toBeNull();
    expect(indexedPages().map((p) => p.path)).toEqual(['/']);
  });

  it('titles every screen in both languages, the menu with what the app is', () => {
    expect(pageTitle('menu', 'es')).toBe('Ajedrez sin internet con rivales del Olimpo · Xakolimpo');
    expect(pageTitle('menu', 'en')).toBe('Offline chess with rivals from Mount Olympus · Xakolimpo');
    expect(pageTitle('setup', 'es')).toBe('Elige rival · Xakolimpo');
    expect(pageTitle('game', 'en')).toBe('Game · Xakolimpo');
    expect(pageTitle(null, 'es')).toBe('Xakolimpo');
    for (const screen of Object.keys(SCREEN_ROUTE) as Screen[]) {
      expect(pageTitle(screen, 'es')).not.toBe(pageTitle(screen, 'en'));
    }
  });
});

describe('head', () => {
  it('gives the home page a canonical address, link previews and structured data', () => {
    const head = renderHead(pageAt('/'), site, 'es');
    expect(head).toContain('<link rel="canonical" href="https://example.org/" />');
    expect(head).toContain('<meta property="og:image" content="https://example.org/og-image.jpg" />');
    expect(head).toContain('<meta property="og:locale" content="es_ES" />');
    expect(head).toContain('application/ld+json');
    expect(head).not.toContain('noindex');
  });

  it('asks search engines not to list the other screens, nor an unknown address', () => {
    for (const head of [renderHead(pageAt('/play/'), site, 'es'), renderHead(null, site, 'es')]) {
      expect(head).toContain('<meta name="robots" content="noindex" />');
      expect(head).not.toContain('canonical');
      expect(head).not.toContain('ld+json');
    }
  });

  it('keeps the base path in every address', () => {
    const head = renderHead(pageAt('/'), sub, 'es');
    expect(head).toContain('href="https://example.org/xakolimpo/"');
    expect(head).toContain('content="https://example.org/xakolimpo/og-image.jpg"');
  });

  it('escapes text for HTML and keeps JSON from closing its script element', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
    const json = scriptJson({ text: '</script><script>alert(1)</script>\u2028' });
    expect(json).not.toMatch(/<|>|\u2028/);
    expect(JSON.parse(json)).toEqual({ text: '</script><script>alert(1)</script>\u2028' });
  });

  it('describes the app with facts it can stand behind', () => {
    const data = homeStructuredData(site, 'en') as { '@graph': Record<string, unknown>[] };
    const app = data['@graph'].find((node) => [node['@type']].flat().includes('WebApplication'))!;
    expect(app).toMatchObject({
      url: 'https://example.org/',
      softwareVersion: '9.9.9',
      isAccessibleForFree: true,
      offers: { price: '0' },
    });
    expect(app).not.toHaveProperty('aggregateRating');
    expect(app.featureList).toHaveLength(4);
  });

  it('introduces only the home page', () => {
    expect(renderIntro(pageAt('/'), 'en')).toContain('<h1>Xakolimpo<span>Offline chess');
    expect(renderIntro(pageAt('/setup/'), 'en')).toBe('');
    expect(renderIntro(null, 'en')).toBe('');
  });
});

describe('crawler files', () => {
  it('robots.txt lets every crawler in and names the sitemap', () => {
    const robots = robotsTxt(sub);
    expect(robots).toContain('User-agent: *\nAllow: /xakolimpo/');
    expect(robots).toContain('User-agent: GPTBot');
    expect(robots).not.toContain('Disallow');
    expect(robots).toContain('Sitemap: https://example.org/xakolimpo/sitemap.xml');
  });

  it('the sitemap lists the pages worth landing on', () => {
    expect(sitemapXml(site)).toContain('<url><loc>https://example.org/</loc></url>');
    expect(sitemapXml(site).match(/<url>/g)).toHaveLength(1);
  });

  it('llms.txt names every opponent as the app does', () => {
    const text = llmsTxt(site);
    for (const { id } of LEVELS) expect(text).toMatch(new RegExp(`^  ${id}\\. \\S`, 'm'));
    expect(text).toContain('Play: https://example.org/');
    expect(text).toContain('## En español');
  });
});
