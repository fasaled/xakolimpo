import { cleanName } from './friends';
export type AnimSpeed = 'slow' | 'normal' | 'fast';
export type LanguagePref = 'auto' | 'es' | 'en';
/**
 * Light or dark interface: 'time' follows the sun where the player is (light from sunrise to
 * sunset, PLAN.md §7, v1.6), 'auto' the system preference.
 */
export type ThemePref = 'time' | 'auto' | 'light' | 'dark';
export type Theme = 'light' | 'dark';
/** The three piece and board styles (PLAN.md §4 quater). */
export type PieceStyle = 'marble' | 'pottery' | 'lapis' | 'kids';

export const PIECE_STYLES: readonly PieceStyle[] = ['marble', 'pottery', 'lapis', 'kids'];
/** The board seen from the player's chair, or from above (PLAN.md §7 bis, v0.8). */
export type BoardView = 'perspective' | 'flat';
/** Behind the board: the plain page, or an Olympus scene drawn for the chosen piece style. */
export type Backdrop = 'plain' | 'olympus';

export interface Settings {
  sound: boolean;
  haptics: boolean;
  animSpeed: AnimSpeed;
  showLegal: boolean;
  language: LanguagePref;
  theme: ThemePref;
  pieceStyle: PieceStyle;
  /** Athena's owl: guides the first game and comments on results. */
  owl: boolean;
  /** How the board is seen against the bot; two players at one table always see it flat. */
  view: BoardView;
  backdrop: Backdrop;
  /**
   * Slow, subtle movement in the scenery: drifting clouds, twinkling stars (PLAN.md, v2.0). Still
   * anyway when the system asks for reduced motion.
   */
  liveScenery: boolean;
  /** The player's own name, shown to friends on other devices (empty until first asked). */
  name: string;
  /** Anonymous usage statistics (PLAN.md §7, v1.7): on unless the player switches them off. */
  analytics: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  haptics: true,
  animSpeed: 'normal',
  showLegal: true,
  language: 'auto',
  theme: 'time',
  pieceStyle: 'marble',
  owl: true,
  view: 'perspective',
  backdrop: 'olympus',
  liveScenery: true,
  name: '',
  analytics: true,
};

const oneOf = <T extends string>(value: unknown, options: readonly T[], fallback: T): T =>
  options.includes(value as T) ? (value as T) : fallback;

const bool = (value: unknown, fallback: boolean): boolean => (typeof value === 'boolean' ? value : fallback);

/** Values stored by v0.2 (day/night sky) mapped onto the current ones. */
const LEGACY_THEME: Record<string, ThemePref> = { day: 'light', night: 'dark' };

/** Accepts any stored value and returns valid settings, keeping what it can. */
export function sanitizeSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  const theme = typeof r.theme === 'string' ? (LEGACY_THEME[r.theme] ?? r.theme) : r.theme;
  return {
    sound: bool(r.sound, d.sound),
    haptics: bool(r.haptics, d.haptics),
    animSpeed: oneOf(r.animSpeed, ['slow', 'normal', 'fast'], d.animSpeed),
    showLegal: bool(r.showLegal, d.showLegal),
    language: oneOf(r.language, ['auto', 'es', 'en'], d.language),
    theme: oneOf(theme, ['time', 'auto', 'light', 'dark'], d.theme),
    pieceStyle: oneOf(r.pieceStyle, PIECE_STYLES, d.pieceStyle),
    owl: bool(r.owl, d.owl),
    view: oneOf(r.view, ['perspective', 'flat'], d.view),
    backdrop: oneOf(r.backdrop, ['plain', 'olympus'], d.backdrop),
    liveScenery: bool(r.liveScenery, d.liveScenery),
    name: typeof r.name === 'string' ? cleanName(r.name) : d.name,
    analytics: bool(r.analytics, d.analytics),
  };
}

/** `daytime`: whether the sun is up where the player is, for the 'time' preference. */
export function resolveTheme(pref: ThemePref, systemPrefersDark: boolean, daytime: boolean): Theme {
  if (pref === 'time') return daytime ? 'light' : 'dark';
  if (pref === 'auto') return systemPrefersDark ? 'dark' : 'light';
  return pref;
}

/** Multiplier applied to animation durations. */
export function animFactor(speed: AnimSpeed, reducedMotion: boolean): number {
  if (reducedMotion) return 0;
  return speed === 'slow' ? 1.5 : speed === 'fast' ? 0.6 : 1;
}
