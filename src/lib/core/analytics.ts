/**
 * Anonymous usage statistics (PLAN.md §7, v1.7): Vercel Web Analytics, loaded only in a build
 * made on Vercel and only while the player allows it. What may leave the device is decided here,
 * with no DOM, so it can be tested.
 */

/** An event as the Vercel script hands it to `beforeSend`. */
export interface AnalyticsEvent {
  type: 'pageview' | 'event';
  url: string;
}

/** Campaign tags are the only part of the query that may leave: they say where a visit came from. */
const CAMPAIGN = /^utm_(source|medium|campaign|term|content)$/;

/**
 * The URL that may be sent: origin and path, plus campaign tags. Never the hash (a pairing
 * invitation travels there) nor any other part of the query.
 */
export function scrubUrl(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return '';
  }
  const clean = new URL(parsed.origin + parsed.pathname);
  for (const [key, value] of parsed.searchParams) {
    if (CAMPAIGN.test(key)) clean.searchParams.append(key, value);
  }
  return clean.toString();
}

/** What the browser says about the person and the session, read from `navigator`. */
export interface BrowserSignals {
  globalPrivacyControl?: unknown;
  doNotTrack?: unknown;
  webdriver?: unknown;
}

/**
 * Whether the browser asks not to be counted: Global Privacy Control, Do Not Track, or a browser
 * driven by automation (tests, crawlers), which is not a person playing.
 */
export function browserOptsOut(nav: BrowserSignals): boolean {
  return (
    nav.globalPrivacyControl === true ||
    nav.doNotTrack === '1' ||
    nav.doNotTrack === 'yes' ||
    nav.webdriver === true
  );
}

/** Statistics are sent only when the build includes them, the player allows them and the browser does not object. */
export function analyticsAllowed(built: boolean, enabled: boolean, nav: BrowserSignals): boolean {
  return built && enabled && !browserOptsOut(nav);
}

/**
 * Decides what leaves the device, event by event: nothing while statistics are off, and one
 * page view per screen opened (v2.2.3). The screens have their own addresses (v2.0) and the script
 * counts every change of address; an address with the same path as the last one sent (the review
 * moving to another game, campaign tags written out of the address) is the same screen and is not
 * sent again.
 */
export class AnalyticsGate {
  private lastView: string | null = null;

  constructor(public enabled = false) {}

  pass(event: AnalyticsEvent): AnalyticsEvent | null {
    if (!this.enabled) return null;
    const url = scrubUrl(event.url);
    if (event.type === 'pageview') {
      const screen = url.split('?')[0] ?? url;
      if (screen === this.lastView) return null;
      this.lastView = screen;
    }
    return { ...event, url };
  }
}
