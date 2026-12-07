export type Quality = 'low' | 'medium' | 'high';
export type AnimSpeed = 'slow' | 'normal' | 'fast';
export type LanguagePref = 'auto' | 'es' | 'en';

export interface Settings {
  sound: boolean;
  haptics: boolean;
  quality: Quality;
  animSpeed: AnimSpeed;
  showLegal: boolean;
  language: LanguagePref;
  /** Hot-seat: rotate the camera to the side to move. */
  hotseatRotate: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  haptics: true,
  quality: 'medium',
  animSpeed: 'normal',
  showLegal: true,
  language: 'auto',
  hotseatRotate: true,
};

const oneOf = <T extends string>(value: unknown, options: readonly T[], fallback: T): T =>
  options.includes(value as T) ? (value as T) : fallback;

const bool = (value: unknown, fallback: boolean): boolean => (typeof value === 'boolean' ? value : fallback);

/** Accepts any stored value and returns valid settings, keeping what it can. */
export function sanitizeSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  return {
    sound: bool(r.sound, d.sound),
    haptics: bool(r.haptics, d.haptics),
    quality: oneOf(r.quality, ['low', 'medium', 'high'], d.quality),
    animSpeed: oneOf(r.animSpeed, ['slow', 'normal', 'fast'], d.animSpeed),
    showLegal: bool(r.showLegal, d.showLegal),
    language: oneOf(r.language, ['auto', 'es', 'en'], d.language),
    hotseatRotate: bool(r.hotseatRotate, d.hotseatRotate),
  };
}

/** Multiplier applied to animation durations. */
export function animFactor(speed: AnimSpeed, reducedMotion: boolean): number {
  if (reducedMotion) return 0;
  return speed === 'slow' ? 1.5 : speed === 'fast' ? 0.6 : 1;
}
