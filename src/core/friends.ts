import type { SavedGame } from './game';
import type { Color } from './types';

/**
 * People this device has played with on another device (PLAN.md §7 bis, "Amigos"): their public
 * key, which recognises them when pairing again, the name they gave themselves, an optional name
 * given here, and the game left unfinished with them, if any. They can be deleted like games.
 */
export interface Friend {
  /** Their public key (base64url): who they are. */
  key: string;
  /** The name they chose for themselves (sent when pairing). */
  name: string;
  /** A name given on this device, shown instead. */
  alias?: string;
  addedAt: number;
  lastSeen: number;
  /** The unfinished game with them. */
  game?: PendingGame;
}

/** An unfinished game with a friend, kept to carry on when you next pair. */
export interface PendingGame {
  id: string;
  myColor: Color;
  /** Time control id, or null. */
  control: string | null;
  game: SavedGame;
  /** Each side's time left when it was saved. */
  remaining?: Record<Color, number>;
}

/** Names are short: they label a friend in a list. */
export const MAX_NAME = 24;

/** Tidies a name: no control characters, single spaces, `MAX_NAME` characters at most. */
export function cleanName(name: string): string {
  return Array.from(
    name
      .replace(/[\p{C}]/gu, '')
      .replace(/\s+/g, ' ')
      .trim(),
  )
    .slice(0, MAX_NAME)
    .join('')
    .trim();
}

/** What a friend is called here: the name given on this device, else their own. */
export function friendName(friend: Friend): string {
  return friend.alias || friend.name;
}

const KEY = /^[A-Za-z0-9_-]{80,100}$/;
const ID = /^[0-9a-f]{16}$/;

function isPending(raw: unknown): raw is PendingGame {
  if (!raw || typeof raw !== 'object') return false;
  const g = raw as Partial<PendingGame>;
  const time = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  return (
    typeof g.id === 'string' &&
    ID.test(g.id) &&
    (g.myColor === 'w' || g.myColor === 'b') &&
    (g.control === null || typeof g.control === 'string') &&
    !!g.game &&
    typeof g.game.initialFen === 'string' &&
    Array.isArray(g.game.moves) &&
    g.game.moves.every((m) => typeof m === 'string') &&
    (g.remaining === undefined || (time(g.remaining.w) && time(g.remaining.b)))
  );
}

/** Accepts whatever was stored and keeps the friends that make sense, the most recent first. */
export function sanitizeFriends(raw: unknown): Friend[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: Friend[] = [];
  for (const item of raw as unknown[]) {
    if (!item || typeof item !== 'object') continue;
    const f = item as Partial<Friend>;
    if (typeof f.key !== 'string' || !KEY.test(f.key) || seen.has(f.key)) continue;
    if (typeof f.addedAt !== 'number' || typeof f.lastSeen !== 'number') continue;
    seen.add(f.key);
    const friend: Friend = {
      key: f.key,
      name: cleanName(typeof f.name === 'string' ? f.name : ''),
      addedAt: f.addedAt,
      lastSeen: f.lastSeen,
    };
    const alias = cleanName(typeof f.alias === 'string' ? f.alias : '');
    if (alias) friend.alias = alias;
    if (isPending(f.game)) friend.game = structuredClone(f.game);
    out.push(friend);
  }
  return out.sort((a, b) => b.lastSeen - a.lastSeen);
}

/** Adds a friend just paired with, or brings them up to date (their own name may have changed). */
export function meetFriend(friends: readonly Friend[], key: string, name: string, now: number): Friend[] {
  const known = friends.find((f) => f.key === key);
  const met: Friend = known
    ? { ...known, name: cleanName(name) || known.name, lastSeen: now }
    : { key, name: cleanName(name), addedAt: now, lastSeen: now };
  return [met, ...friends.filter((f) => f.key !== key)];
}

/** Names a friend on this device; an empty name goes back to their own. */
export function renameFriend(friends: readonly Friend[], key: string, alias: string): Friend[] {
  const clean = cleanName(alias);
  return friends.map((f) => {
    if (f.key !== key) return f;
    const { alias: _old, ...rest } = f;
    return clean && clean !== f.name ? { ...rest, alias: clean } : rest;
  });
}

/** Keeps (or with null, forgets) the unfinished game with a friend. */
export function setPendingGame(friends: readonly Friend[], key: string, game: PendingGame | null): Friend[] {
  return friends.map((f) => {
    if (f.key !== key) return f;
    const { game: _old, ...rest } = f;
    return game ? { ...rest, game } : rest;
  });
}

/** Deletes friends, and with them their unfinished games. */
export function removeFriends(friends: readonly Friend[], keys: readonly string[]): Friend[] {
  return friends.filter((f) => !keys.includes(f.key));
}
