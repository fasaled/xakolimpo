import { describe, expect, it } from 'vitest';
import { describeMove } from '../../src/app/announce';
import { GameState } from '../../src/core/game';
import { translate, type MessageKey } from '../../src/core/i18n';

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
