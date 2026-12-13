import { sanitizeFriends, type Friend } from './friends';
import { GameState, type SavedGame } from './game';
import { timeControl } from './clock';
import { isLevelId, type LevelId } from './levels';
import { DEFAULT_SETTINGS, sanitizeSettings, type Settings } from './settings';
import type { Color } from './types';

/** The subset of the Web Storage API we use; injectable for tests. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const PREFIX = 'xakolimpo:';
const KEYS = {
  settings: `${PREFIX}settings`,
  session: `${PREFIX}session`,
  progress: `${PREFIX}progress`,
  friends: `${PREFIX}friends`,
  editor: `${PREFIX}editor`,
  engineSpeed: `${PREFIX}engine-speed`,
} as const;

/** Every stored value is wrapped with a schema version so future releases can migrate it. */
interface Envelope<T> {
  v: number;
  data: T;
}

const SCHEMA_VERSION = 1;

/**
 * Against the bot, two players on one device (table mode), two devices (PLAN.md §7 bis), or one
 * person moving both sides from a position set up on the free board (§7 ter).
 */
export type GameMode = 'bot' | 'local' | 'remote' | 'practice';

export const GAME_MODES: readonly GameMode[] = ['bot', 'local', 'remote', 'practice'];

export interface Session {
  mode: GameMode;
  /** Side the human plays against the bot; in practice, the side at the bottom (ignored in local mode). */
  humanColor: Color;
  level: LevelId;
  game: SavedGame;
  clock?: SavedClock;
  /** Play between two devices: what identifies the game and the rival, to resume it. */
  remote?: SavedRemote;
}

/** A game with another device: its id, the rival's public key and the agreed clock. */
export interface SavedRemote {
  gameId: string;
  rivalKey: string;
  clock: string | null;
}

function isSavedRemote(raw: unknown): raw is SavedRemote {
  if (!raw || typeof raw !== 'object') return false;
  const r = raw as Partial<SavedRemote>;
  return (
    typeof r.gameId === 'string' &&
    /^[0-9a-f]{16}$/.test(r.gameId) &&
    typeof r.rivalKey === 'string' &&
    /^[A-Za-z0-9_-]{80,100}$/.test(r.rivalKey) &&
    (r.clock === null || timeControl(r.clock) !== null)
  );
}

/** A game's clock between visits: its control and the time each side had left (stopped). */
export interface SavedClock {
  control: string;
  remaining: Record<Color, number>;
}

export function isSavedClock(raw: unknown): raw is SavedClock {
  if (!raw || typeof raw !== 'object') return false;
  const c = raw as Partial<SavedClock>;
  const ok = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  return timeControl(c.control) !== null && ok(c.remaining?.w) && ok(c.remaining?.b);
}

export interface LevelRecord {
  wins: number;
  losses: number;
  draws: number;
  /** Positive: consecutive wins. Negative: consecutive losses. */
  streak: number;
}

export type ColorChoice = Color | 'random';

export interface Progress {
  onboardingDone: boolean;
  /** The one-time suggestion to install the app has been shown (PLAN.md §9, v1.5.2). */
  installOffered: boolean;
  lastLevel: LevelId;
  lastColor: ColorChoice;
  /** The last time control chosen (an id such as "5+3"), or null for no clock. */
  lastClock: string | null;
  levels: Partial<Record<LevelId, LevelRecord>>;
}

export const EMPTY_PROGRESS: Progress = {
  onboardingDone: false,
  installOffered: false,
  lastLevel: 2,
  lastColor: 'w',
  lastClock: null,
  levels: {},
};

function read<T>(store: KeyValueStore, key: string): T | null {
  try {
    const raw = store.getItem(key);
    if (!raw) return null;
    const env = JSON.parse(raw) as Envelope<T>;
    if (!env || typeof env !== 'object' || env.v !== SCHEMA_VERSION) return null;
    return env.data;
  } catch {
    return null;
  }
}

function write<T>(store: KeyValueStore, key: string, data: T): void {
  try {
    store.setItem(key, JSON.stringify({ v: SCHEMA_VERSION, data } satisfies Envelope<T>));
  } catch {
    // Storage full or unavailable (private mode): the game still works, it just won't persist.
  }
}

export class Persistence {
  constructor(private readonly store: KeyValueStore) {}

  loadSettings(): Settings {
    const raw = read<unknown>(this.store, KEYS.settings);
    return raw ? sanitizeSettings(raw) : { ...DEFAULT_SETTINGS };
  }

  saveSettings(settings: Settings): void {
    write(this.store, KEYS.settings, settings);
  }

  /** Returns the saved session only if it can be fully restored. */
  loadSession(): Session | null {
    const raw = read<Session>(this.store, KEYS.session);
    if (!raw) return null;
    try {
      if (!GAME_MODES.includes(raw.mode)) return null;
      if (raw.mode === 'remote' && !isSavedRemote(raw.remote)) return null;
      if (raw.mode !== 'remote') delete raw.remote;
      if (raw.humanColor !== 'w' && raw.humanColor !== 'b') return null;
      if (!isLevelId(raw.level)) return null;
      if (!Array.isArray(raw.game?.moves) || typeof raw.game.initialFen !== 'string') return null;
      GameState.deserialize(raw.game); // validates every move
      if (raw.clock !== undefined && !isSavedClock(raw.clock)) delete raw.clock;
      return raw;
    } catch {
      return null;
    }
  }

  saveSession(session: Session): void {
    write(this.store, KEYS.session, session);
  }

  clearSession(): void {
    this.store.removeItem(KEYS.session);
  }

  loadProgress(): Progress {
    const raw = read<Progress>(this.store, KEYS.progress);
    if (!raw) return structuredClone(EMPTY_PROGRESS);
    return {
      onboardingDone: raw.onboardingDone === true,
      installOffered: raw.installOffered === true,
      lastLevel: isLevelId(raw.lastLevel) ? raw.lastLevel : EMPTY_PROGRESS.lastLevel,
      lastColor: ['w', 'b', 'random'].includes(raw.lastColor) ? raw.lastColor : 'w',
      lastClock: timeControl(raw.lastClock) ? raw.lastClock : null,
      levels: raw.levels && typeof raw.levels === 'object' ? raw.levels : {},
    };
  }

  saveProgress(progress: Progress): void {
    write(this.store, KEYS.progress, progress);
  }

  /** The position last left on the free board, as a FEN (whatever it was, even unplayable). */
  loadEditor(): string | null {
    const raw = read<unknown>(this.store, KEYS.editor);
    return typeof raw === 'string' && raw.length < 100 ? raw : null;
  }

  saveEditor(fen: string): void {
    write(this.store, KEYS.editor, fen);
  }

  /** How fast the engine ran on this device last time, in nodes per second (null if unknown). */
  loadEngineSpeed(): number | null {
    const raw = read<unknown>(this.store, KEYS.engineSpeed);
    return typeof raw === 'number' && Number.isFinite(raw) && raw > 0 ? raw : null;
  }

  saveEngineSpeed(nps: number): void {
    write(this.store, KEYS.engineSpeed, Math.round(nps));
  }

  loadFriends(): Friend[] {
    return sanitizeFriends(read<unknown>(this.store, KEYS.friends));
  }

  saveFriends(friends: readonly Friend[]): void {
    write(this.store, KEYS.friends, friends);
  }
}

export type GameResult = 'win' | 'loss' | 'draw';

/** Returns a new Progress with the result of a game against `level` recorded. */
export function recordResult(progress: Progress, level: LevelId, result: GameResult): Progress {
  const prev = progress.levels[level] ?? { wins: 0, losses: 0, draws: 0, streak: 0 };
  const next: LevelRecord = { ...prev };
  if (result === 'win') {
    next.wins += 1;
    next.streak = prev.streak > 0 ? prev.streak + 1 : 1;
  } else if (result === 'loss') {
    next.losses += 1;
    next.streak = prev.streak < 0 ? prev.streak - 1 : -1;
  } else {
    next.draws += 1;
    next.streak = 0;
  }
  return { ...progress, levels: { ...progress.levels, [level]: next } };
}

/** After 2 wins in a row suggest moving up; after 3 losses in a row suggest moving down. */
export function suggestLevel(progress: Progress, level: LevelId): LevelId | null {
  const streak = progress.levels[level]?.streak ?? 0;
  if (streak >= 2 && level < 10) return (level + 1) as LevelId;
  if (streak <= -3 && level > 1) return (level - 1) as LevelId;
  return null;
}
