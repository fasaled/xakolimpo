import { describe, expect, it } from 'vitest';
import {
  moveCount,
  piecesFromFen,
  positionsOf,
  resultFor,
  sanitizeArchived,
  type ArchivedGame,
} from '../../src/lib/core/archive';
import { START_FEN, type SavedGame } from '../../src/lib/core/game';
import { buildReview, classify, MATE_SCORE, mateIn, winPercent } from '../../src/lib/core/review';
import { mateToCp } from '../../src/lib/engine/uci';

const ev = (cp: number, best: string | null) => ({ cp, best });

describe('winning chances', () => {
  it('is even at 0, symmetric and saturates with mate scores', () => {
    expect(winPercent(0)).toBe(50);
    expect(winPercent(300) + winPercent(-300)).toBeCloseTo(100);
    expect(winPercent(MATE_SCORE - 3)).toBeGreaterThan(99.9);
  });

  it('reads mate distances back from scores', () => {
    expect(mateIn(mateToCp(2))).toBe(2);
    expect(mateIn(mateToCp(-4))).toBe(-4);
    expect(mateIn(-MATE_SCORE)).toBe(-0);
    expect(mateIn(250)).toBeNull();
  });

  it('classifies by the chances lost', () => {
    expect(classify(30, true)).toBe('best');
    expect(classify(2, false)).toBe('good');
    expect(classify(6, false)).toBe('inaccuracy');
    expect(classify(12, false)).toBe('mistake');
    expect(classify(40, false)).toBe('blunder');
  });
});

describe('game review', () => {
  it('flags allowing a mate in one, and the mate itself as best', () => {
    const game: SavedGame = {
      initialFen: START_FEN,
      moves: ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7'],
    };
    const evals = [
      ev(30, 'e2e4'),
      ev(-30, 'e7e5'),
      ev(30, 'g1f3'),
      ev(-30, 'g8f6'),
      ev(30, 'd1h5'),
      ev(-40, 'g7g6'),
      ev(mateToCp(1), 'h5f7'),
      ev(-MATE_SCORE, null),
    ];
    const review = buildReview(game, evals);
    const nf6 = review.moves[5];
    expect(nf6?.cls).toBe('blunder');
    expect(nf6?.reason).toEqual({ kind: 'allowsMate', n: 1 });
    expect(nf6?.best?.san).toBe('g6');
    expect(review.moves[6]?.cls).toBe('best');
    expect(review.keyMoments).toEqual([5]);
    expect(review.whiteWin).toHaveLength(8);
    expect(review.whiteWin.at(-1)).toBeGreaterThan(99);
    expect(review.counts.b.blunder).toBe(1);
    expect(review.accuracy.w).toBeGreaterThan(review.accuracy.b ?? 100);
  });

  it('explains a piece left undefended', () => {
    const game: SavedGame = { initialFen: START_FEN, moves: ['e2e4', 'e7e5', 'f1a6'] };
    const review = buildReview(game, [ev(30, 'e2e4'), ev(-30, 'e7e5'), ev(30, 'g1f3'), ev(300, 'b7a6')]);
    expect(review.moves[2]?.cls).toBe('blunder');
    expect(review.moves[2]?.reason).toEqual({
      kind: 'hangs',
      piece: 'b',
      square: 'a6',
      reply: 'bxa6',
      undefended: true,
    });
  });

  it('explains walking into a fork', () => {
    const game: SavedGame = { initialFen: '4k3/8/2n5/8/8/1Q6/8/4K3 w - - 0 1', moves: ['e1e2'] };
    const review = buildReview(game, [ev(800, 'b3b5'), ev(600, 'c6d4')]);
    expect(review.moves[0]?.reason).toEqual({ kind: 'fork', piece: 'n', reply: 'Nd4+' });
  });

  it('explains a capture that was left on the board', () => {
    const game: SavedGame = { initialFen: '4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1', moves: ['e1e2'] };
    const review = buildReview(game, [ev(500, 'd1d5'), ev(300, 'd5a5')]);
    expect(review.moves[0]?.reason).toEqual({
      kind: 'missedCapture',
      piece: 'q',
      square: 'd5',
      best: 'Rxd5',
    });
  });

  it('points out a missed mate', () => {
    const game: SavedGame = { initialFen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', moves: ['a1a2'] };
    const review = buildReview(game, [ev(mateToCp(1), 'a1a8'), ev(-500, 'g8f8')]);
    expect(review.moves[0]?.cls).not.toBe('good');
    expect(review.moves[0]?.reason).toEqual({ kind: 'missedMate', n: 1, best: 'Ra8#' });
  });

  it('skips moves whose positions are not analysed yet', () => {
    const game: SavedGame = { initialFen: START_FEN, moves: ['e2e4', 'e7e5'] };
    const review = buildReview(game, [ev(30, 'e2e4'), ev(-30, 'e7e5')]);
    expect(review.moves.map((m) => m.ply)).toEqual([0]);
    expect(review.accuracy.b).toBeNull();
  });
});

describe('archive', () => {
  const entry: ArchivedGame = {
    id: 'a1',
    endedAt: 1_765_000_000_000,
    mode: 'bot',
    humanColor: 'b',
    level: 3,
    game: { initialFen: START_FEN, moves: ['f2f3', 'e7e5', 'g2g4', 'd8h4'] },
    outcome: { winner: 'b', reason: 'checkmate' },
    finalFen: 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3',
  };

  it('keeps a valid record and reports the result for the human', () => {
    expect(sanitizeArchived(structuredClone(entry))).toEqual(entry);
    expect(resultFor(entry)).toBe('win');
    expect(moveCount(entry)).toBe(2);
    expect(positionsOf(entry.game)).toHaveLength(5);
  });

  it('rebuilds the outcome from the moves and rejects broken records', () => {
    const tampered = { ...structuredClone(entry), outcome: { winner: 'w', reason: 'resignation' } };
    expect(sanitizeArchived(tampered)?.outcome).toEqual(entry.outcome);
    expect(sanitizeArchived({ ...entry, game: { initialFen: START_FEN, moves: ['e2e5'] } })).toBeNull();
    expect(sanitizeArchived({ ...entry, level: 11 })).toBeNull();
    expect(sanitizeArchived(null)).toBeNull();
  });

  it('keeps an unfinished game set aside for another one, without a result', () => {
    const unfinished: ArchivedGame = {
      ...entry,
      game: { initialFen: START_FEN, moves: ['e2e4', 'e7e5'] },
      outcome: null,
      finalFen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
    };
    expect(sanitizeArchived(structuredClone(unfinished))).toEqual(unfinished);
    expect(resultFor(unfinished)).toBe('unfinished');
    // A stored result never overrides the moves: a game that is not over is unfinished.
    expect(
      sanitizeArchived({ ...unfinished, outcome: { winner: 'w', reason: 'checkmate' } })?.outcome,
    ).toBeNull();
  });

  it('keeps a review only if it matches the game', () => {
    const positions = Array.from({ length: 5 }, () => ({ cp: 0, best: null }));
    const good = { ...entry, review: { version: 1, positions } };
    expect(sanitizeArchived(good)?.review?.positions).toHaveLength(5);
    const short = { ...entry, review: { version: 1, positions: positions.slice(1) } };
    expect(sanitizeArchived(short)?.review).toBeUndefined();
  });
});

describe('pieces from FEN', () => {
  it('reads the start position', () => {
    const pieces = piecesFromFen(START_FEN);
    expect(pieces).toHaveLength(32);
    expect(pieces).toContainEqual({ square: 'e1', type: 'k', color: 'w' });
    expect(pieces).toContainEqual({ square: 'd8', type: 'q', color: 'b' });
  });
});
