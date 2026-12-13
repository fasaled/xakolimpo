import { describe, expect, it } from 'vitest';
import { MemoryArchiveStore } from '../../src/lib/app/archive-store';
import { START_FEN, type SavedGame } from '../../src/lib/core/game';
import { MATE_SCORE } from '../../src/lib/core/review';
import { analyzeGame } from '../../src/lib/engine/analyzer';

const foolsMate: SavedGame = { initialFen: START_FEN, moves: ['f2f3', 'e7e5', 'g2g4', 'd8h4'] };
const mate = { winner: 'b', reason: 'checkmate' } as const;

describe('game analysis', () => {
  it('searches every position but the final mate, which the rules score', async () => {
    const searched: string[] = [];
    const seen: number[] = [];
    const result = await analyzeGame(
      foolsMate,
      mate,
      (fen) => {
        searched.push(fen);
        return Promise.resolve({ cp: 10, best: 'e2e4' });
      },
      (i) => seen.push(i),
      () => false,
    );
    expect(searched).toHaveLength(4);
    expect(seen).toEqual([0, 1, 2, 3, 4]);
    expect(result?.at(-1)).toEqual({ cp: -MATE_SCORE, best: null });
  });

  it('scores a final drawn position as level without searching it', async () => {
    const drawn = { winner: null, reason: 'threefold' } as const;
    const game: SavedGame = { initialFen: START_FEN, moves: ['g1f3', 'g8f6'] };
    let searches = 0;
    const result = await analyzeGame(
      game,
      drawn,
      () => {
        searches++;
        return Promise.resolve({ cp: 25, best: 'e2e4' });
      },
      () => undefined,
      () => false,
    );
    expect(searches).toBe(2);
    expect(result?.at(-1)).toEqual({ cp: 0, best: null });
  });

  it('searches the final position of a game left unfinished', async () => {
    const game: SavedGame = { initialFen: START_FEN, moves: ['g1f3', 'g8f6'] };
    let searches = 0;
    const result = await analyzeGame(
      game,
      null,
      () => {
        searches++;
        return Promise.resolve({ cp: 25, best: 'e2e4' });
      },
      () => undefined,
      () => false,
    );
    expect(searches).toBe(3);
    expect(result?.at(-1)).toEqual({ cp: 25, best: 'e2e4' });
  });

  it('stops when cancelled or when the engine fails', async () => {
    let calls = 0;
    const cancelled = await analyzeGame(
      foolsMate,
      mate,
      () => Promise.resolve({ cp: 0, best: null }),
      () => calls++,
      () => calls >= 2,
    );
    expect(cancelled).toBeNull();
    expect(calls).toBe(2);
    const failed = await analyzeGame(
      foolsMate,
      mate,
      () => Promise.resolve(null),
      () => undefined,
      () => false,
    );
    expect(failed).toBeNull();
  });
});

describe('memory archive', () => {
  it('lists the most recent first and deletes by id', async () => {
    const store = new MemoryArchiveStore();
    const base = {
      mode: 'local',
      humanColor: 'w',
      level: 2,
      game: foolsMate,
      outcome: mate,
      finalFen: START_FEN,
    } as const;
    await store.put({ ...base, id: 'old', endedAt: 1 });
    await store.put({ ...base, id: 'new', endedAt: 2 });
    expect((await store.list()).map((g) => g.id)).toEqual(['new', 'old']);
    await store.remove(['new']);
    expect((await store.list()).map((g) => g.id)).toEqual(['old']);
    await store.clear();
    expect(await store.list()).toEqual([]);
  });
});
