export type Color = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type PromotionPiece = 'q' | 'r' | 'b' | 'n';

/** Algebraic square name, e.g. "e4". */
export type Square = `${'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h'}${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`;

export interface PieceOnSquare {
  square: Square;
  type: PieceType;
  color: Color;
}

export interface MoveInput {
  from: Square;
  to: Square;
  promotion?: PromotionPiece;
}

/** Everything the UI and renderer need to know about a played move. */
export interface MoveRecord {
  from: Square;
  to: Square;
  promotion?: PromotionPiece;
  san: string;
  uci: string;
  color: Color;
  piece: PieceType;
  captured?: PieceType;
  /** Square of the captured piece (differs from `to` for en passant). */
  captureSquare?: Square;
  castle?: { rookFrom: Square; rookTo: Square };
  givesCheck: boolean;
}

export type OutcomeReason =
  | 'checkmate'
  | 'stalemate'
  | 'threefold'
  | 'fifty-move'
  | 'insufficient-material'
  | 'resignation'
  /** Out of time. */
  | 'timeout'
  /** Out of time, but the opponent could not have mated: a draw. */
  | 'timeout-draw'
  /** Both players agreed to a draw (play between two devices). */
  | 'agreement';

export interface Outcome {
  /** Winner, or null for a draw. */
  winner: Color | null;
  reason: OutcomeReason;
}

export const opposite = (c: Color): Color => (c === 'w' ? 'b' : 'w');

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

export function squareToCoords(sq: Square): { file: number; rank: number } {
  return { file: sq.charCodeAt(0) - 97, rank: Number(sq[1]) - 1 };
}

export function coordsToSquare(file: number, rank: number): Square | null {
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return `${FILES[file]}${rank + 1}` as Square;
}
