/**
 * Which "Add to Home Screen" steps an iPhone or iPad needs. Safari 27 opens Share from the page
 * menu, a button of lines inside the address bar; Safari 26 from a ··· button beside it; older
 * versions have Share in the toolbar. From Safari 26 adding asks whether to open as a web app.
 * Safari 26 freezes the iOS version in its user agent, so Safari's own version decides.
 */
export type IosInstallFlow = 'pageMenu' | 'moreMenu' | 'toolbar';

export function iosInstallFlow(userAgent: string): IosInstallFlow {
  const version = /Version\/(\d+)/.exec(userAgent);
  // Unknown (another browser on iOS, or a future format): the current steps.
  if (!version) return 'pageMenu';
  const major = Number(version[1]);
  return major >= 27 ? 'pageMenu' : major === 26 ? 'moreMenu' : 'toolbar';
}

/**
 * Whether the page is open in Safari itself. Other browsers on iOS (Chrome, Firefox, Edge…) and
 * the browsers inside apps (Instagram, Facebook, Google…) cannot follow Safari's steps, and the
 * in-app ones cannot install at all: they are asked to open the page in Safari.
 */
export function isIosSafari(userAgent: string): boolean {
  if (/CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|FBAN|FBAV|Instagram|Line\/|Twitter|Snapchat|Pinterest/.test(userAgent))
    return false;
  // Web views inside apps leave out Safari's own token.
  return /Safari\//.test(userAgent);
}
