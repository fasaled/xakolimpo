import { describe, expect, it } from 'vitest';
import { describeMove } from '../../src/lib/app/announce';
import { explain } from '../../src/lib/app/explain';
import { GameState } from '../../src/lib/core/game';
import { translate, type MessageKey } from '../../src/lib/core/i18n';

const en = (key: MessageKey, params?: Record<string, string | number>) => translate('en', key, params);
const es = (key: MessageKey, params?: Record<string, string | number>) => translate('es', key, params);

describe('move announcements', () => {
  it('describes moves, captures, castling, promotion and check in words', () => {
    const game = new GameState();
    expect(describeMove(game.moveUci('g1f3')!, en)).toBe('White: knight from g1 to f3');
    expect(describeMove(game.moveUci('d7d5')!, es)).toBe('Negras: peón de d7 a d5');

    const castle = new GameState('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    expect(describeMove(castle.moveUci('e1g1')!, en)).toBe('White: castles kingside');
    expect(describeMove(castle.moveUci('e8c8')!, en)).toBe('Black: castles queenside');

    const promo = new GameState('1r5k/P7/8/8/8/8/8/K7 w - - 0 1');
    expect(describeMove(promo.moveUci('a7b8q')!, en)).toBe(
      'White: pawn from a7 takes rook on b8, promotes to queen, check',
    );
  });
});

describe('review explanations', () => {
  it('reads naturally in both languages', () => {
    const hangs = { kind: 'hangs', piece: 'n', square: 'f3', reply: 'exf3', undefended: true } as const;
    expect(explain(hangs, es)).toBe('Deja el caballo sin defender y exf3 lo aprovecha.');
    expect(explain(hangs, en)).toBe('Leaves the knight undefended, and exf3 takes it.');
    expect(explain({ kind: 'allowsMate', n: 1 }, es)).toBe('Permite mate en una.');
    expect(explain({ kind: 'fork', piece: 'n', reply: 'Nd4+' }, en)).toBe(
      'Allows a knight fork: Nd4+ attacks two pieces at once.',
    );
    expect(explain({ kind: 'missedCapture', piece: 'q', square: 'd5', best: 'Rxd5' }, es)).toBe(
      'Rxd5 ganaba la dama.',
    );
  });
});
