import { describe, expect, it } from 'vitest';
import { iosInstallFlow, isIosSafari } from '../../src/lib/core/platform';

const ua = (safari: string, os = '18_6') =>
  `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${safari} Mobile/15E148 Safari/604.1`;

describe('iOS install steps', () => {
  it('follow Safari’s version, not the frozen iOS one', () => {
    expect(iosInstallFlow(ua('26.0'))).toBe('moreMenu');
    expect(iosInstallFlow(ua('27.1'))).toBe('pageMenu');
    expect(iosInstallFlow(ua('28.0'))).toBe('pageMenu');
    expect(iosInstallFlow(ua('18.5', '18_5'))).toBe('toolbar');
    expect(iosInstallFlow(ua('17.4', '17_4'))).toBe('toolbar');
  });

  it('default to the current steps when Safari’s version is unknown', () => {
    expect(iosInstallFlow('Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) CriOS/140.0')).toBe(
      'pageMenu',
    );
  });
});

describe('Safari on iOS', () => {
  it('is told apart from other browsers and in-app web views', () => {
    expect(isIosSafari(ua('27.0'))).toBe(true);
    expect(isIosSafari(ua('27.0').replace('Version/27.0', 'CriOS/140.0'))).toBe(false);
    expect(isIosSafari(ua('27.0').replace('Version/27.0', 'FxiOS/140.0'))).toBe(false);
    expect(isIosSafari(`${ua('27.0')} Instagram 400.0`)).toBe(false);
    // A web view inside an app, without Safari's token.
    expect(
      isIosSafari(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
      ),
    ).toBe(false);
  });
});
