import type { AppController } from '../app/controller.svelte';

/** Chromium's install prompt event (not in the DOM typings). */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** iPhone, iPod or iPad (iPadOS presents itself as a Mac with a touch screen). */
export function isIos(userAgent: string, maxTouchPoints: number): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

/**
 * Offers installing the app where it is not installed yet: iOS has no install prompt, so the
 * player gets the "Add to Home Screen" steps; Chromium browsers get their own prompt.
 */
export function watchInstall(controller: AppController): void {
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return;
  if (isIos(navigator.userAgent, navigator.maxTouchPoints)) {
    controller.setInstallHandler('ios', null);
    return;
  }
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    const prompt = event as BeforeInstallPromptEvent;
    controller.setInstallHandler('prompt', async () => {
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      return outcome === 'accepted';
    });
  });
  window.addEventListener('appinstalled', () => controller.setInstallHandler(null, null));
}
