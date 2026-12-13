import { describe, expect, it } from 'vitest';
import { BoardModel } from '../../src/lib/app/board-model';
import { GameState } from '../../src/lib/core/game';

function setup(fen?: string) {
  const game = fen ? GameState.deserialize({ initialFen: fen, moves: [] }) : new GameState();
  const model = new BoardModel();
  model.reset(game.pieces());
  return { game, model };
}

const idAt = (model: BoardModel, square: string) => model.pieces.find((p) => p.square === square)?.id;

describe('BoardModel', () => {
  it('keeps the id of a moving piece', () => {
    const { game, model } = setup();
    const id = idAt(model, 'e2');
    model.apply(game.moveUci('e2e4')!);
    expect(idAt(model, 'e4')).toBe(id);
    expect(idAt(model, 'e2')).toBeUndefined();
  });

  it('removes and returns the captured piece', () => {
    const { game, model } = setup();
    for (const m of ['e2e4', 'd7d5']) model.apply(game.moveUci(m)!);
    const victim = idAt(model, 'd5');
    const { captured } = model.apply(game.moveUci('e4d5')!);
    expect(captured?.id).toBe(victim);
    expect(model.pieces).toHaveLength(31);
    expect(model.pieces.filter((p) => p.square === 'd5')).toHaveLength(1);
  });

  it('captures en passant on the right square', () => {
    const { game, model } = setup('4k3/8/8/8/3p4/8/4P3/4K3 w - - 0 1');
    model.apply(game.moveUci('e2e4')!);
    const { captured } = model.apply(game.moveUci('d4e3')!);
    expect(captured?.square).toBe('e4');
    expect(model.pieces.map((p) => p.square).sort()).toEqual(['e1', 'e3', 'e8']);
  });

  it('moves the rook when castling', () => {
    const { game, model } = setup('4k3/8/8/8/8/8/8/4K2R w K - 0 1');
    const rook = idAt(model, 'h1');
    model.apply(game.moveUci('e1g1')!);
    expect(idAt(model, 'f1')).toBe(rook);
  });

  it('changes the type on promotion and keeps the id', () => {
    const { game, model } = setup('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
    const pawn = idAt(model, 'a7');
    model.apply(game.moveUci('a7a8q')!);
    expect(model.pieces.find((p) => p.square === 'a8')).toMatchObject({ id: pawn, type: 'q' });
  });

  it('gives fresh ids on reset', () => {
    const { game, model } = setup();
    const before = new Set(model.pieces.map((p) => p.id));
    model.reset(game.pieces());
    expect(model.pieces.some((p) => before.has(p.id))).toBe(false);
  });
});
