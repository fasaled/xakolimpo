import { describe, expect, it } from 'vitest';
import {
  cleanName,
  friendName,
  MAX_NAME,
  meetFriend,
  removeFriends,
  renameFriend,
  sanitizeFriends,
  setPendingGame,
  type PendingGame,
} from '../../src/lib/core/friends';
import { Persistence } from '../../src/lib/core/persistence';
import { sanitizeSettings } from '../../src/lib/core/settings';

const KEY_A = 'A'.repeat(87);
const KEY_B = 'B'.repeat(87);
const game: PendingGame = {
  id: '0123456789abcdef',
  myColor: 'b',
  control: '5+3',
  game: { initialFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', moves: ['e2e4'] },
  remaining: { w: 1000, b: 2000 },
};

class MemoryStore {
  private m = new Map<string, string>();
  getItem = (k: string) => this.m.get(k) ?? null;
  setItem = (k: string, v: string) => void this.m.set(k, v);
  removeItem = (k: string) => void this.m.delete(k);
}

describe('names', () => {
  it('are tidied and kept short', () => {
    expect(cleanName('  Ana\n  María\u0007 ')).toBe('Ana María');
    expect(Array.from(cleanName('x'.repeat(40)))).toHaveLength(MAX_NAME);
    expect(cleanName('   ')).toBe('');
  });

  it('the own name is a setting, tidied when read back', () => {
    expect(sanitizeSettings({}).name).toBe('');
    expect(sanitizeSettings({ name: '  Ana  ' }).name).toBe('Ana');
    expect(sanitizeSettings({ name: 42 }).name).toBe('');
  });
});

describe('friends', () => {
  it('are met, recognised again and renamed here', () => {
    let friends = meetFriend([], KEY_A, 'Ana', 1);
    friends = meetFriend(friends, KEY_B, 'Bea', 2);
    expect(friends.map((f) => f.key)).toEqual([KEY_B, KEY_A]);
    friends = meetFriend(friends, KEY_A, 'Ana G.', 3);
    expect(friends).toHaveLength(2);
    expect(friends[0]).toMatchObject({ key: KEY_A, name: 'Ana G.', addedAt: 1, lastSeen: 3 });
    friends = renameFriend(friends, KEY_A, 'Mi hermana');
    expect(friendName(friends[0]!)).toBe('Mi hermana');
    friends = renameFriend(friends, KEY_A, '');
    expect(friendName(friends[0]!)).toBe('Ana G.');
    // A blank name sent when pairing keeps the one known.
    expect(meetFriend(friends, KEY_A, ' ', 4)[0]!.name).toBe('Ana G.');
  });

  it('keep one unfinished game each, and lose it when deleted', () => {
    let friends = meetFriend(meetFriend([], KEY_A, 'Ana', 1), KEY_B, 'Bea', 2);
    friends = setPendingGame(friends, KEY_A, game);
    expect(friends.find((f) => f.key === KEY_A)?.game).toEqual(game);
    friends = setPendingGame(friends, KEY_A, null);
    expect(friends.find((f) => f.key === KEY_A)?.game).toBeUndefined();
    friends = removeFriends(setPendingGame(friends, KEY_B, game), [KEY_B]);
    expect(friends.map((f) => f.key)).toEqual([KEY_A]);
  });

  it('survive storage, and anything damaged is dropped', () => {
    const p = new Persistence(new MemoryStore());
    expect(p.loadFriends()).toEqual([]);
    const friends = setPendingGame(meetFriend([], KEY_A, 'Ana', 5), KEY_A, game);
    p.saveFriends(friends);
    expect(p.loadFriends()).toEqual(friends);
    expect(
      sanitizeFriends([
        { key: 'short', name: 'x', addedAt: 1, lastSeen: 1 },
        { key: KEY_A, name: 'Ana', addedAt: 1, lastSeen: 1, game: { id: 'nope' } },
        { key: KEY_A, name: 'Dup', addedAt: 1, lastSeen: 9 },
        'junk',
      ]),
    ).toEqual([{ key: KEY_A, name: 'Ana', addedAt: 1, lastSeen: 1 }]);
    expect(sanitizeFriends('junk')).toEqual([]);
  });
});
