import { describe, expect, it } from 'vitest';
import { START_FEN } from '../../src/core/game';
import {
  carryStart,
  emptySetup,
  enPassantSquares,
  isStandardStart,
  oddsFen,
  oddsOf,
  playableFen,
  possibleCastling,
  setupFromFen,
  setupProblems,
  setupToFen,
  startSetup,
  type Setup,
} from '../../src/core/position';

const codes = (fen: string) => setupProblems(setupFromFen(fen) as Setup).map((p) => p.code);

describe('setup and FEN', () => {
  it('round-trips the starting position', () => {
    expect(setupToFen(startSetup())).toBe(START_FEN);
  });

  it('reads a bare placement as white to move, without castling', () => {
    const s = setupFromFen('4k3/8/8/8/8/8/8/4K3');
    expect(s && setupToFen(s)).toBe('4k3/8/8/8/8/8/8/4K3 w - - 0 1');
  });

  it('rejects text that is not a FEN', () => {
    for (const bad of [
      '',
      'hello',
      '8/8/8 w',
      '9/8/8/8/8/8/8/8 w - - 0 1',
      '4k3/8/8/8/8/8/8/4K3 x',
      'pppppppppp/8/8/8/8/8/8/8',
    ])
      expect(setupFromFen(bad)).toBeNull();
  });

  it('starts empty, with white to move', () => {
    expect(setupToFen(emptySetup())).toBe('8/8/8/8/8/8/8/8 w - - 0 1');
  });
});

describe('castling', () => {
  it('is only possible with the king and the rook on their starting squares', () => {
    const s = setupFromFen('r3k3/8/8/8/8/8/8/4K2R w KQkq - 0 1') as Setup;
    expect(possibleCastling(s.board)).toEqual({ K: true, Q: false, k: false, q: true });
    // Rights the placement does not allow are dropped.
    expect(setupToFen(s)).toBe('r3k3/8/8/8/8/8/8/4K2R w Kq - 0 1');
  });
});

describe('en passant', () => {
  it('needs a pawn that has just moved two squares and one that can take it', () => {
    const s = setupFromFen('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1') as Setup;
    expect(enPassantSquares(s)).toEqual(['d6']);
    expect(setupToFen(s)).toBe('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
  });

  it('is dropped when nothing can take', () => {
    const s = setupFromFen('4k3/8/8/3p4/8/8/8/4K3 w - d6 0 1') as Setup;
    expect(enPassantSquares(s)).toEqual([]);
    expect(setupToFen(s)).toBe('4k3/8/8/3p4/8/8/8/4K3 w - - 0 1');
  });

  it('works for black too', () => {
    const s = setupFromFen('4k3/8/8/8/4pP2/8/8/4K3 b - f3 0 1') as Setup;
    expect(enPassantSquares(s)).toEqual(['f3']);
  });
});

describe('what keeps a position from being played', () => {
  it('accepts a sound position', () => {
    expect(codes(START_FEN)).toEqual([]);
    expect(codes('4k3/8/8/8/8/8/8/4K2R b K - 0 1')).toEqual([]);
  });

  it('needs exactly one king a side', () => {
    expect(codes('8/8/8/8/8/8/8/4K3 w - - 0 1')).toEqual(['noKing']);
    expect(codes('4k3/8/8/8/8/8/8/3KK3 w - - 0 1')).toEqual(['manyKings']);
  });

  it('allows no pawns on the first or last rank', () => {
    expect(codes('4k2P/8/8/8/8/8/8/4K3 w - - 0 1')).toEqual(['pawnOnEdge']);
  });

  it('allows at most 8 pawns and 16 pieces a side', () => {
    expect(codes('4k3/8/8/8/1P6/PPPPPPPP/8/4K3 w - - 0 1')).toEqual(['manyPawns']);
    expect(codes('4k3/8/8/8/QQQQQQQQ/QQQQQQQQ/8/4K3 w - - 0 1')).toEqual(['manyPieces']);
  });

  it('refuses a position where the side not to move is in check', () => {
    expect(setupProblems(setupFromFen('k7/R7/8/8/8/8/8/K7 w - - 0 1') as Setup)).toEqual([
      { code: 'idleInCheck', color: 'b' },
    ]);
  });

  it('refuses a position that is already over', () => {
    expect(codes('k7/1Q6/1K6/8/8/8/8/8 b - - 0 1')).toEqual(['checkmate']);
    expect(codes('k7/2Q5/1K6/8/8/8/8/8 b - - 0 1')).toEqual(['stalemate']);
  });

  it('gives the playable FEN, or null', () => {
    expect(playableFen('4k3/8/8/8/8/8/8/4K3')).toBe('4k3/8/8/8/8/8/8/4K3 w - - 0 1');
    expect(playableFen('8/8/8/8/8/8/8/4K3')).toBeNull();
    expect(playableFen('nonsense')).toBeNull();
  });
});

describe('odds', () => {
  it('removes the piece the giver gives away', () => {
    expect(oddsFen('w', 'pawn')).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPP1PP/RNBQKBNR w KQkq - 0 1');
    expect(oddsFen('b', 'knight')).toBe('r1bqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    expect(oddsFen('w', 'queen')).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 1');
  });

  it('takes long castling away with the rook', () => {
    expect(oddsFen('b', 'rook')).toBe('1nbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQk - 0 1');
  });

  it('every odds start can be played', () => {
    for (const giver of ['w', 'b'] as const)
      for (const odds of ['pawn', 'knight', 'rook', 'queen'] as const)
        expect(playableFen(oddsFen(giver, odds))).not.toBeNull();
  });

  it('recognizes an odds start, and nothing else', () => {
    expect(oddsOf(oddsFen('b', 'rook'))).toEqual({ giver: 'b', odds: 'rook' });
    expect(oddsOf(START_FEN)).toBeNull();
    expect(oddsOf('4k3/8/8/8/8/8/8/4K3 w - - 0 1')).toBeNull();
  });

  it('tells the standard start apart', () => {
    expect(isStandardStart(START_FEN)).toBe(true);
    expect(isStandardStart(oddsFen('w', 'pawn'))).toBe(false);
    expect(isStandardStart(START_FEN.replace(' w ', ' b '))).toBe(false);
  });

  it('moves the advantage with the player when colours swap', () => {
    // Set up for White receiving a rook (Black gives it); the player now plays Black.
    const start = oddsFen('b', 'rook');
    expect(carryStart(start, 'w', 'w')).toBe(start);
    expect(carryStart(start, 'w', 'b')).toBe(oddsFen('w', 'rook'));
  });

  it('keeps any other position as it is, whoever plays which side', () => {
    const custom = '4k3/8/8/3pP3/8/8/8/4K2R w K d6 0 1';
    expect(carryStart(custom, 'w', 'b')).toBe(custom);
    expect(carryStart(START_FEN, 'b', 'w')).toBe(START_FEN);
  });
});
