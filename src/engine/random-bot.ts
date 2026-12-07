import type { GameState } from '../core/game';
import type { Square } from '../core/types';
import type { Rng } from './rng';

/** The weakest rung: random legal moves, with a taste for grabbing material. */
export function pickRandomish(game: GameState, captureBias: number, rng: Rng): string | null {
  const moves = game.legalUci();
  if (moves.length === 0) return null;
  const captures = moves.filter((uci) => game.pieceAt(uci.slice(2, 4) as Square) !== null);
  const pool = captures.length > 0 && rng() < captureBias ? captures : moves;
  return pool[Math.floor(rng() * pool.length)] ?? null;
}
