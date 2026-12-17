import { describe, expect, it } from 'vitest';
import { AnalyticsGate, analyticsAllowed, browserOptsOut, scrubUrl } from '../../src/lib/core/analytics';
import { DEFAULT_SETTINGS, sanitizeSettings } from '../../src/lib/core/settings';

describe('analytics', () => {
  it('sends only the origin, the path and campaign tags', () => {
    expect(scrubUrl('https://xakolimpo.fasl.dev/')).toBe('https://xakolimpo.fasl.dev/');
    expect(scrubUrl('https://xakolimpo.fasl.dev/?e2e&level=3#x=invite')).toBe('https://xakolimpo.fasl.dev/');
    expect(scrubUrl('https://xakolimpo.fasl.dev/?utm_source=reddit&ref=me&utm_campaign=launch')).toBe(
      'https://xakolimpo.fasl.dev/?utm_source=reddit&utm_campaign=launch',
    );
    expect(scrubUrl('not a url')).toBe('');
  });

  it('sends one page view per screen opened, cleaned, and nothing while off', () => {
    const gate = new AnalyticsGate(true);
    const view = (url: string) => gate.pass({ type: 'pageview', url })?.url ?? null;
    expect(view('https://xakolimpo.fasl.dev/play/?e2e')).toBe('https://xakolimpo.fasl.dev/play/');
    expect(view('https://xakolimpo.fasl.dev/games/')).toBe('https://xakolimpo.fasl.dev/games/');
    // Another game in the review is the same screen: its id never leaves, and it is not counted twice.
    expect(view('https://xakolimpo.fasl.dev/games/review/?game=abc')).toBe(
      'https://xakolimpo.fasl.dev/games/review/',
    );
    expect(view('https://xakolimpo.fasl.dev/games/review/?game=def')).toBeNull();
    // Campaign tags written out of the address: still the same screen.
    expect(view('https://xakolimpo.fasl.dev/?utm_source=reddit')).toBe(
      'https://xakolimpo.fasl.dev/?utm_source=reddit',
    );
    expect(view('https://xakolimpo.fasl.dev/')).toBeNull();
    // Back to a screen seen before is a new view.
    expect(view('https://xakolimpo.fasl.dev/games/')).toBe('https://xakolimpo.fasl.dev/games/');
    gate.enabled = false;
    expect(view('https://xakolimpo.fasl.dev/')).toBeNull();
    expect(gate.pass({ type: 'event', url: 'https://xakolimpo.fasl.dev/' })).toBeNull();
  });

  it('never sends a pairing invitation', () => {
    const invite = 'https://xakolimpo.fasl.dev/#x=QUJDREVGR0hJSktMTU5PUA';
    expect(scrubUrl(invite)).not.toContain('#');
  });

  it('respects the browser asking not to be counted', () => {
    expect(browserOptsOut({})).toBe(false);
    expect(browserOptsOut({ globalPrivacyControl: true })).toBe(true);
    expect(browserOptsOut({ doNotTrack: '1' })).toBe(true);
    expect(browserOptsOut({ doNotTrack: '0' })).toBe(false);
    expect(browserOptsOut({ webdriver: true })).toBe(true);
  });

  it('needs the build, the setting and no objection from the browser', () => {
    expect(analyticsAllowed(true, true, {})).toBe(true);
    expect(analyticsAllowed(false, true, {})).toBe(false);
    expect(analyticsAllowed(true, false, {})).toBe(false);
    expect(analyticsAllowed(true, true, { globalPrivacyControl: true })).toBe(false);
  });

  it('is on by default, and a stored choice is kept', () => {
    expect(DEFAULT_SETTINGS.analytics).toBe(true);
    expect(sanitizeSettings({}).analytics).toBe(true);
    expect(sanitizeSettings({ analytics: false }).analytics).toBe(false);
    expect(sanitizeSettings({ analytics: 'no' }).analytics).toBe(true);
  });
});
