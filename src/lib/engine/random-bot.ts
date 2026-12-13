import type { GameState } from '../core/game';
import type { PieceType, Square } from '../core/types';
import type { Rng } from './rng';

const VALUE: Record<PieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/**
 * The weakest rung, without the engine: mostly random legal moves. With probability `greed` it
 * takes a mate in one, or else grabs the most valuable piece it can capture. It never looks at
 * what it leaves hanging.
 */
export function pickRandomish(game: GameState, greed: number, rng: Rng): string | null {
  const moves = game.legalUci();
  if (moves.length === 0) return null;
  const pick = (pool: readonly string[]) => pool[Math.floor(rng() * pool.length)] ?? null;
  if (rng() >= greed) return pick(moves);

  const mates = moves.filter((uci) => {
    game.moveUci(uci);
    const mate = game.outcome?.reason === 'checkmate';
    game.undo();
    return mate;
  });
  if (mates.length > 0) return pick(mates);

  const victim = (uci: string) => {
    const piece = game.pieceAt(uci.slice(2, 4) as Square);
    return piece ? VALUE[piece.type] : 0;
  };
  const best = Math.max(...moves.map(victim));
  return best > 0 ? pick(moves.filter((uci) => victim(uci) === best)) : pick(moves);
}
