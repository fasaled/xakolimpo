import { positionsOf, type PositionEval } from '../core/archive';
import type { SavedGame } from '../core/game';
import { MATE_SCORE } from '../core/review';
import type { Outcome } from '../core/types';

/** Thinking time per position: a 40-move game takes about 12 s, on a phone as on a desktop. */
export const REVIEW_MOVETIME_MS = 150;

export type Evaluate = (fen: string) => Promise<PositionEval | null>;

/**
 * Evaluates every position of a game (finished, or set aside unfinished), in order, reporting each as it comes so the
 * review fills in while the player browses. Positions where the game ended are scored by the
 * rules, not searched. Returns the evaluations, or null if it was cancelled or the engine failed.
 */
export async function analyzeGame(
  saved: SavedGame,
  outcome: Outcome | null,
  evaluate: Evaluate,
  onEval: (index: number, value: PositionEval) => void,
  cancelled: () => boolean,
): Promise<PositionEval[] | null> {
  const positions = positionsOf(saved);
  const out: PositionEval[] = [];
  for (let i = 0; i < positions.length; i++) {
    if (cancelled()) return null;
    const pos = positions[i];
    if (!pos) return null;
    const last = i === positions.length - 1;
    let value: PositionEval | null;
    if (pos.legalMoveCount === 0) {
      value = { cp: pos.inCheck ? -MATE_SCORE : 0, best: null };
    } else if (last && outcome && !['resignation', 'timeout', 'timeout-draw'].includes(outcome.reason)) {
      // Drawn by repetition, the fifty-move rule or material: nothing left to play for. A game lost
      // by resignation or on time, or one left unfinished, still has a position worth scoring.
      value = { cp: 0, best: null };
    } else {
      value = await evaluate(pos.fen);
      if (cancelled()) return null;
      if (!value) return null;
    }
    out.push(value);
    onEval(i, value);
  }
  return out;
}
