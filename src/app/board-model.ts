import type { Color, MoveRecord, PieceOnSquare, PieceType, Square } from '../core/types';

/** A piece as the board draws it: the id stays the same while the piece moves, so it can animate. */
export interface BoardPiece {
  id: number;
  square: Square;
  type: PieceType;
  color: Color;
}

/**
 * Keeps stable ids for the pieces on the board. No DOM: the board view renders `pieces`
 * keyed by id, so a moved piece slides instead of being replaced.
 */
export class BoardModel {
  pieces: BoardPiece[] = [];
  private nextId = 1;

  /** Replaces everything (new game, undo, restore): fresh ids, nothing to animate. */
  reset(pieces: readonly PieceOnSquare[]): BoardPiece[] {
    this.pieces = pieces.map((p) => ({ id: this.nextId++, square: p.square, type: p.type, color: p.color }));
    return this.pieces;
  }

  /**
   * Applies a move. Returns the captured piece (already removed from `pieces`), if any, so the
   * view can play its destruction where it stood.
   */
  apply(move: MoveRecord): { pieces: BoardPiece[]; captured: BoardPiece | null } {
    const captureSquare = move.captured ? (move.captureSquare ?? move.to) : null;
    const captured = captureSquare ? (this.pieces.find((p) => p.square === captureSquare) ?? null) : null;
    this.pieces = this.pieces
      .filter((p) => p !== captured)
      .map((p) => {
        if (p.square === move.from) return { ...p, square: move.to, type: move.promotion ?? p.type };
        if (move.castle && p.square === move.castle.rookFrom) return { ...p, square: move.castle.rookTo };
        return p;
      });
    return { pieces: this.pieces, captured };
  }
}
