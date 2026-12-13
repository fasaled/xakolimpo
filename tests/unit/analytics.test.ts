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

  it('sends one page view per visit, not one per screen, and nothing while off', () => {
    const gate = new AnalyticsGate(true);
    expect(gate.pass({ type: 'pageview', url: 'https://xakolimpo.fasl.dev/play/?e2e' })).toEqual({
      type: 'pageview',
      url: 'https://xakolimpo.fasl.dev/play/',
    });
    expect(gate.pass({ type: 'pageview', url: 'https://xakolimpo.fasl.dev/games/' })).toBeNull();
    gate.enabled = false;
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
