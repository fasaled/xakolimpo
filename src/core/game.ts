import { Chess, type Move } from 'chess.js';
import type {
  Color,
  MoveInput,
  MoveRecord,
  Outcome,
  PieceOnSquare,
  PieceType,
  PromotionPiece,
  Square,
} from './types';
import { canMate } from './clock';
import { opposite } from './types';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/** Serializable form of a game: the start position plus the moves in UCI notation. */
export interface SavedGame {
  initialFen: string;
  moves: string[];
  resigned?: Color;
  /** The side whose clock ran out. */
  flagged?: Color;
  /** Ended in a draw both players agreed to. */
  drawn?: true;
}

const UCI_RE = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/;

/**
 * Single source of truth for the rules. Wraps chess.js so the rest of the app
 * never depends on it directly.
 *
 * Draw rules are applied automatically (no claiming): threefold repetition,
 * the fifty-move rule, insufficient material and stalemate end the game.
 */
export class GameState {
  readonly initialFen: string;
  private chess: Chess;
  private records: MoveRecord[] = [];
  private resignedBy: Color | null = null;
  private flaggedSide: Color | null = null;
  private agreedDraw = false;

  constructor(initialFen: string = START_FEN) {
    this.chess = new Chess(initialFen);
    this.initialFen = this.chess.fen();
  }

  get fen(): string {
    return this.chess.fen();
  }

  get turn(): Color {
    return this.chess.turn();
  }

  get history(): readonly MoveRecord[] {
    return this.records;
  }

  get lastMove(): MoveRecord | null {
    return this.records.at(-1) ?? null;
  }

  get inCheck(): boolean {
    return this.chess.inCheck();
  }

  get isOver(): boolean {
    return this.outcome !== null;
  }

  get outcome(): Outcome | null {
    if (this.resignedBy) return { winner: this.resignedBy === 'w' ? 'b' : 'w', reason: 'resignation' };
    if (this.agreedDraw) return { winner: null, reason: 'agreement' };
    if (this.flaggedSide) {
      const opponent = opposite(this.flaggedSide);
      return canMate(this.pieces(), opponent)
        ? { winner: opponent, reason: 'timeout' }
        : { winner: null, reason: 'timeout-draw' };
    }
    if (this.chess.isCheckmate()) return { winner: this.turn === 'w' ? 'b' : 'w', reason: 'checkmate' };
    if (this.chess.isStalemate()) return { winner: null, reason: 'stalemate' };
    if (this.chess.isInsufficientMaterial()) return { winner: null, reason: 'insufficient-material' };
    if (this.chess.isThreefoldRepetition()) return { winner: null, reason: 'threefold' };
    if (this.chess.isDrawByFiftyMoves()) return { winner: null, reason: 'fifty-move' };
    return null;
  }

  pieces(): PieceOnSquare[] {
    const out: PieceOnSquare[] = [];
    for (const row of this.chess.board()) {
      for (const cell of row) {
        if (cell) out.push({ square: cell.square as Square, type: cell.type, color: cell.color });
      }
    }
    return out;
  }

  pieceAt(square: Square): PieceOnSquare | null {
    const p = this.chess.get(square);
    return p ? { square, type: p.type, color: p.color } : null;
  }

  kingSquare(color: Color): Square | null {
    return (this.chess.findPiece({ type: 'k', color })[0] as Square | undefined) ?? null;
  }

  /** Squares of the pieces of `color` that attack `square` (pins are ignored, as in chess.js). */
  attackers(square: Square, color: Color): Square[] {
    return this.chess.attackers(square, color) as Square[];
  }

  /** Number of legal moves for the side to play. */
  get legalMoveCount(): number {
    return this.isOver ? 0 : this.chess.moves().length;
  }

  /** Distinct target squares a piece can move to (promotions collapsed). */
  legalTargets(from: Square): Square[] {
    if (this.isOver) return [];
    const targets = new Set<Square>();
    for (const m of this.chess.moves({ square: from, verbose: true })) targets.add(m.to as Square);
    return [...targets];
  }

  isPromotion(from: Square, to: Square): boolean {
    return this.chess.moves({ square: from, verbose: true }).some((m) => m.to === to && !!m.promotion);
  }

  isLegal(input: MoveInput): boolean {
    return this.chess
      .moves({ square: input.from, verbose: true })
      .some((m) => m.to === input.to && (m.promotion ?? undefined) === (input.promotion ?? undefined));
  }

  /** Standard notation (Nf3) of a legal move given in UCI form (g1f3), or null if it is illegal. */
  sanOf(uci: string): string | null {
    const input = parseUci(uci);
    if (!input || this.isOver) return null;
    const move = this.chess
      .moves({ square: input.from, verbose: true })
      .find((m) => m.to === input.to && (m.promotion ?? undefined) === (input.promotion ?? undefined));
    return move?.san ?? null;
  }

  legalUci(): string[] {
    if (this.isOver) return [];
    return this.chess.moves({ verbose: true }).map((m) => m.lan);
  }

  /** Plays a move. Returns null (and changes nothing) if it is illegal or the game is over. */
  move(input: MoveInput): MoveRecord | null {
    if (this.isOver || !this.isLegal(input)) return null;
    const m = this.chess.move({ from: input.from, to: input.to, promotion: input.promotion });
    const record = toRecord(m, this.chess.inCheck());
    this.records.push(record);
    return record;
  }

  moveUci(uci: string): MoveRecord | null {
    const parsed = parseUci(uci);
    return parsed ? this.move(parsed) : null;
  }

  /** Takes back the last move (or a resignation, a flag fall or an agreed draw). */
  undo(): MoveRecord | null {
    if (this.resignedBy || this.flaggedSide || this.agreedDraw) {
      this.resignedBy = null;
      this.flaggedSide = null;
      this.agreedDraw = false;
      return null;
    }
    const m = this.chess.undo();
    if (!m) return null;
    return this.records.pop() ?? null;
  }

  resign(color: Color): void {
    if (!this.isOver) this.resignedBy = color;
  }

  /** `color` ran out of time: a loss, or a draw if the opponent has no mating material. */
  flag(color: Color): void {
    if (!this.isOver) this.flaggedSide = color;
  }

  /** Both players agree to a draw. */
  agreeDraw(): void {
    if (!this.isOver) this.agreedDraw = true;
  }

  serialize(): SavedGame {
    const saved: SavedGame = { initialFen: this.initialFen, moves: this.records.map((r) => r.uci) };
    if (this.resignedBy) saved.resigned = this.resignedBy;
    if (this.flaggedSide) saved.flagged = this.flaggedSide;
    if (this.agreedDraw) saved.drawn = true;
    return saved;
  }

  /** Rebuilds a game by replaying its moves. Throws if the data is inconsistent. */
  static deserialize(data: SavedGame): GameState {
    const game = new GameState(data.initialFen);
    for (const uci of data.moves) {
      if (!game.moveUci(uci)) throw new Error(`Illegal move in saved game: ${uci}`);
    }
    if (data.resigned) game.resign(data.resigned);
    if (data.flagged) game.flag(data.flagged);
    if (data.drawn) game.agreeDraw();
    return game;
  }

  /** Movement counts for testing the move generator (perft). */
  perft(depth: number): number {
    return this.chess.perft(depth);
  }
}

export function parseUci(uci: string): MoveInput | null {
  const m = UCI_RE.exec(uci);
  if (!m) return null;
  const input: MoveInput = { from: m[1] as Square, to: m[2] as Square };
  if (m[3]) input.promotion = m[3] as PromotionPiece;
  return input;
}

function toRecord(m: Move, givesCheck: boolean): MoveRecord {
  const record: MoveRecord = {
    from: m.from as Square,
    to: m.to as Square,
    san: m.san,
    uci: m.lan,
    color: m.color,
    piece: m.piece as PieceType,
    givesCheck,
  };
  if (m.promotion) record.promotion = m.promotion as PromotionPiece;
  if (m.captured) {
    record.captured = m.captured as PieceType;
    record.captureSquare = m.isEnPassant() ? (`${m.to[0]}${m.from[1]}` as Square) : (m.to as Square);
  }
  if (m.isKingsideCastle() || m.isQueensideCastle()) {
    const rank = m.color === 'w' ? '1' : '8';
    record.castle = m.isKingsideCastle()
      ? { rookFrom: `h${rank}` as Square, rookTo: `f${rank}` as Square }
      : { rookFrom: `a${rank}` as Square, rookTo: `d${rank}` as Square };
  }
  return record;
}
