import { describe, expect, it } from 'vitest';
import { GameState, parseUci, START_FEN } from '../../src/lib/core/game';
import type { Square } from '../../src/lib/core/types';

/** Perft through the wrapper's own API (move/undo), not chess.js internals. */
function wrapperPerft(game: GameState, depth: number): number {
  if (depth === 0) return 1;
  let nodes = 0;
  for (const uci of game.legalUci()) {
    game.moveUci(uci);
    nodes += depth === 1 ? 1 : wrapperPerft(game, depth - 1);
    game.undo();
  }
  return nodes;
}

// Reference values: https://www.chessprogramming.org/Perft_Results
const PERFT: { name: string; fen: string; counts: number[] }[] = [
  { name: 'start position', fen: START_FEN, counts: [20, 400, 8902, 197281] },
  {
    name: 'kiwipete',
    fen: 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
    counts: [48, 2039, 97862],
  },
  { name: 'position 3', fen: '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', counts: [14, 191, 2812, 43238] },
  {
    name: 'position 4',
    fen: 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1',
    counts: [6, 264, 9467],
  },
  {
    name: 'position 5',
    fen: 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8',
    counts: [44, 1486, 62379],
  },
];

describe('move generation (perft)', () => {
  for (const { name, fen, counts } of PERFT) {
    it(`${name} matches reference counts`, () => {
      const game = new GameState(fen);
      counts.forEach((expected, i) => expect(game.perft(i + 1)).toBe(expected));
    });
    it(`${name}: wrapper move/undo agrees at depth 2`, () => {
      const game = new GameState(fen);
      expect(wrapperPerft(game, 2)).toBe(counts[1]);
      expect(game.fen).toBe(new GameState(fen).fen);
      expect(game.history).toHaveLength(0);
    });
  }
});

function play(game: GameState, ...ucis: string[]) {
  for (const u of ucis) {
    const r = game.moveUci(u);
    if (!r) throw new Error(`illegal in test: ${u}`);
  }
}

describe('special moves', () => {
  it('records kingside and queenside castling with rook squares', () => {
    const game = new GameState('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    const white = game.moveUci('e1g1');
    expect(white?.castle).toEqual({ rookFrom: 'h1', rookTo: 'f1' });
    expect(white?.san).toBe('O-O');
    const black = game.moveUci('e8c8');
    expect(black?.castle).toEqual({ rookFrom: 'a8', rookTo: 'd8' });
    expect(game.pieceAt('d8')).toMatchObject({ type: 'r', color: 'b' });
  });

  it('forbids castling through an attacked square', () => {
    const game = new GameState('4k3/8/8/8/8/8/5r2/4K2R w K - 0 1');
    expect(game.legalTargets('e1')).not.toContain('g1');
  });

  it('forbids castling out of check', () => {
    const game = new GameState('4k3/8/8/8/8/8/4r3/R3K2R w KQ - 0 1');
    const targets = game.legalTargets('e1');
    expect(targets).not.toContain('g1');
    expect(targets).not.toContain('c1');
  });

  it('handles en passant and reports the captured square', () => {
    const game = new GameState();
    play(game, 'e2e4', 'a7a6', 'e4e5', 'd7d5');
    expect(game.legalTargets('e5')).toContain('d6');
    const ep = game.moveUci('e5d6');
    expect(ep?.captured).toBe('p');
    expect(ep?.captureSquare).toBe('d5');
    expect(game.pieceAt('d5')).toBeNull();
  });

  it('en passant is only available immediately', () => {
    const game = new GameState();
    play(game, 'e2e4', 'a7a6', 'e4e5', 'd7d5', 'h2h3', 'h7h6');
    expect(game.legalTargets('e5')).not.toContain('d6');
  });

  it('requires a promotion piece and promotes to the chosen one', () => {
    const game = new GameState('8/P6k/8/8/8/8/8/K7 w - - 0 1');
    expect(game.isPromotion('a7', 'a8')).toBe(true);
    expect(game.move({ from: 'a7', to: 'a8' })).toBeNull();
    const r = game.move({ from: 'a7', to: 'a8', promotion: 'n' });
    expect(r?.promotion).toBe('n');
    expect(game.pieceAt('a8')).toMatchObject({ type: 'n', color: 'w' });
  });

  it('rejects illegal moves without changing state', () => {
    const game = new GameState();
    const fen = game.fen;
    expect(game.move({ from: 'e2', to: 'e5' })).toBeNull();
    expect(game.moveUci('zz')).toBeNull();
    expect(game.fen).toBe(fen);
  });

  it('a pinned piece cannot move', () => {
    const game = new GameState('4k3/4r3/8/8/8/8/4N3/4K3 w - - 0 1');
    expect(game.legalTargets('e2')).toEqual([]);
  });
});

describe('game end', () => {
  it('detects checkmate (fool’s mate)', () => {
    const game = new GameState();
    play(game, 'f2f3', 'e7e5', 'g2g4', 'd8h4');
    expect(game.inCheck).toBe(true);
    expect(game.lastMove?.givesCheck).toBe(true);
    expect(game.outcome).toEqual({ winner: 'b', reason: 'checkmate' });
    expect(game.legalUci()).toEqual([]);
    expect(game.moveUci('a2a3')).toBeNull();
  });

  it('detects stalemate', () => {
    const game = new GameState('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
    expect(game.outcome).toEqual({ winner: null, reason: 'stalemate' });
  });

  it('detects threefold repetition', () => {
    const game = new GameState();
    play(game, 'g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1');
    expect(game.outcome).toBeNull();
    play(game, 'f6g8');
    expect(game.outcome).toEqual({ winner: null, reason: 'threefold' });
  });

  it('detects the fifty-move rule', () => {
    const game = new GameState('4k3/8/8/8/8/8/R7/4K3 w - - 99 80');
    expect(game.outcome).toBeNull();
    play(game, 'a2a3');
    expect(game.outcome).toEqual({ winner: null, reason: 'fifty-move' });
  });

  it('a capture or pawn move resets the fifty-move counter', () => {
    const game = new GameState('4k3/8/8/8/8/8/P7/4K3 w - - 99 80');
    play(game, 'a2a3');
    expect(game.outcome).toBeNull();
  });

  it('detects insufficient material', () => {
    expect(new GameState('8/8/8/4k3/8/8/8/4KB2 w - - 0 1').outcome?.reason).toBe('insufficient-material');
    expect(new GameState('8/8/8/4k3/8/8/8/4K3 w - - 0 1').outcome?.reason).toBe('insufficient-material');
    expect(new GameState('8/8/8/4k3/8/8/8/3QK3 w - - 0 1').outcome).toBeNull();
  });

  it('resignation ends the game and can be undone', () => {
    const game = new GameState();
    play(game, 'e2e4');
    game.resign('b');
    expect(game.outcome).toEqual({ winner: 'w', reason: 'resignation' });
    expect(game.legalTargets('e7')).toEqual([]);
    game.undo();
    expect(game.outcome).toBeNull();
    expect(game.history).toHaveLength(1);
  });

  it('an agreed draw ends the game, survives a restore and can be undone', () => {
    const game = new GameState();
    play(game, 'e2e4', 'e7e5');
    game.agreeDraw();
    expect(game.outcome).toEqual({ winner: null, reason: 'agreement' });
    expect(game.legalUci()).toEqual([]);
    const restored = GameState.deserialize(JSON.parse(JSON.stringify(game.serialize())));
    expect(restored.outcome).toEqual({ winner: null, reason: 'agreement' });
    game.undo();
    expect(game.outcome).toBeNull();
    expect(game.history).toHaveLength(2);
    game.resign('w');
    game.agreeDraw(); // too late: the game is already over
    expect(game.outcome?.reason).toBe('resignation');
  });
});

describe('history, undo and serialization', () => {
  it('undo restores the exact previous position', () => {
    const game = new GameState();
    const before = game.fen;
    play(game, 'e2e4');
    expect(game.undo()?.uci).toBe('e2e4');
    expect(game.fen).toBe(before);
    expect(game.undo()).toBeNull();
  });

  it('round-trips through serialize/deserialize', () => {
    const game = new GameState();
    play(game, 'e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5');
    game.resign('b');
    const restored = GameState.deserialize(JSON.parse(JSON.stringify(game.serialize())));
    expect(restored.fen).toBe(game.fen);
    expect(restored.history.map((m) => m.san)).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5']);
    expect(restored.outcome).toEqual(game.outcome);
  });

  it('repetition counting survives a restore', () => {
    const game = new GameState();
    play(game, 'g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1');
    const restored = GameState.deserialize(game.serialize());
    play(restored, 'f6g8');
    expect(restored.outcome?.reason).toBe('threefold');
  });

  it('rejects corrupted saves', () => {
    expect(() => GameState.deserialize({ initialFen: START_FEN, moves: ['e2e5'] })).toThrow();
  });

  it('names a UCI move in standard notation without playing it', () => {
    const game = new GameState();
    expect(game.sanOf('g1f3')).toBe('Nf3');
    expect(game.sanOf('e2e5')).toBeNull();
    expect(game.history).toHaveLength(0);
    expect(new GameState('8/1P5k/8/8/8/8/8/K7 w - - 0 1').sanOf('b7b8n')).toBe('b8=N');
  });

  it('parses UCI strings', () => {
    expect(parseUci('e7e8q')).toEqual({ from: 'e7', to: 'e8', promotion: 'q' });
    expect(parseUci('e2e4')).toEqual({ from: 'e2', to: 'e4' });
    expect(parseUci('e9e4')).toBeNull();
  });

  it('lists pieces and kings', () => {
    const game = new GameState();
    expect(game.pieces()).toHaveLength(32);
    expect(game.kingSquare('w')).toBe('e1' satisfies Square);
    expect(game.kingSquare('b')).toBe('e8');
  });
});
