import { Chess } from 'chess.js';
import { START_FEN } from './game';
import type { Color, PieceType, Square } from './types';

/**
 * A position being set up by hand (the free board) and the classic odds games. Everything that
 * makes a position playable is checked here: chess.js accepts positions Stockfish cannot handle,
 * such as the side not to move being in check, or castling without the king and rook at home.
 */

export interface Placed {
  type: PieceType;
  color: Color;
}

export type Placement = Partial<Record<Square, Placed>>;

export interface Castling {
  /** White short (king side), white long, black short, black long. */
  K: boolean;
  Q: boolean;
  k: boolean;
  q: boolean;
}

export interface Setup {
  board: Placement;
  turn: Color;
  castling: Castling;
  enPassant: Square | null;
}

export type SetupProblem =
  | { code: 'noKing'; color: Color }
  | { code: 'manyKings'; color: Color }
  | { code: 'pawnOnEdge' }
  | { code: 'manyPawns'; color: Color }
  | { code: 'manyPieces'; color: Color }
  /** The side that does not move is in check: its king could be taken. */
  | { code: 'idleInCheck'; color: Color }
  | { code: 'checkmate' }
  | { code: 'stalemate' };

const FILES = 'abcdefgh';
const NO_CASTLING: Castling = { K: false, Q: false, k: false, q: false };
const FEN_PIECE = /^[pnbrqkPNBRQK]$/;

export function squareAt(file: number, rank: number): Square {
  return `${FILES[file]}${rank}` as Square;
}

export const ALL_SQUARES: readonly Square[] = Array.from({ length: 64 }, (_, i) =>
  squareAt(i % 8, 8 - Math.floor(i / 8)),
);

export function emptySetup(): Setup {
  return { board: {}, turn: 'w', castling: { ...NO_CASTLING }, enPassant: null };
}

export function startSetup(): Setup {
  return setupFromFen(START_FEN) ?? emptySetup();
}

/**
 * Reads a FEN, leniently: the placement must be well formed, the rest may be missing (white to
 * move, no castling, no en passant). Returns null when it is not a FEN at all. Whether the
 * position can be played is a separate question: `setupProblems`.
 */
export function setupFromFen(fen: string): Setup | null {
  const [placement, turn = 'w', castling = '-', ep = '-'] = fen.trim().split(/\s+/);
  const rows = placement?.split('/') ?? [];
  if (rows.length !== 8) return null;
  const board: Placement = {};
  for (let r = 0; r < 8; r++) {
    let file = 0;
    for (const ch of rows[r] ?? '') {
      if (/[1-8]/.test(ch)) file += Number(ch);
      else if (FEN_PIECE.test(ch) && file < 8) {
        const color: Color = ch === ch.toUpperCase() ? 'w' : 'b';
        board[squareAt(file, 8 - r)] = { type: ch.toLowerCase() as PieceType, color };
        file += 1;
      } else return null;
    }
    if (file !== 8) return null;
  }
  if (turn !== 'w' && turn !== 'b') return null;
  if (!/^(-|K?Q?k?q?)$/.test(castling)) return null;
  if (!/^(-|[a-h][36])$/.test(ep)) return null;
  const setup: Setup = {
    board,
    turn,
    castling: {
      K: castling.includes('K'),
      Q: castling.includes('Q'),
      k: castling.includes('k'),
      q: castling.includes('q'),
    },
    enPassant: ep === '-' ? null : (ep as Square),
  };
  return normalize(setup);
}

/** Castling rights that the placement allows: king and rook on their starting squares. */
export function possibleCastling(board: Placement): Castling {
  const is = (sq: Square, type: PieceType, color: Color) =>
    board[sq]?.type === type && board[sq]?.color === color;
  const wk = is('e1', 'k', 'w');
  const bk = is('e8', 'k', 'b');
  return {
    K: wk && is('h1', 'r', 'w'),
    Q: wk && is('a1', 'r', 'w'),
    k: bk && is('h8', 'r', 'b'),
    q: bk && is('a8', 'r', 'b'),
  };
}

/**
 * Squares where the side to move could capture en passant: the other side's pawn has just moved
 * two squares (the squares it crossed are empty) and one of ours stands next to it.
 */
export function enPassantSquares(setup: Setup): Square[] {
  const { board, turn } = setup;
  const them: Color = turn === 'w' ? 'b' : 'w';
  // White captures on rank 6 a black pawn on rank 5; black on rank 3 a white pawn on rank 4.
  const [target, pawnRank, fromRank] = turn === 'w' ? [6, 5, 7] : [3, 4, 2];
  const out: Square[] = [];
  for (let f = 0; f < 8; f++) {
    const pawn = board[squareAt(f, pawnRank)];
    if (pawn?.type !== 'p' || pawn.color !== them) continue;
    if (board[squareAt(f, target)] || board[squareAt(f, fromRank)]) continue;
    const ours = [f - 1, f + 1].some((g) => {
      if (g < 0 || g > 7) return false;
      const p = board[squareAt(g, pawnRank)];
      return p?.type === 'p' && p.color === turn;
    });
    if (ours) out.push(squareAt(f, target));
  }
  return out;
}

/** Drops castling rights and an en passant square that the placement no longer allows. */
export function normalize(setup: Setup): Setup {
  const possible = possibleCastling(setup.board);
  const castling: Castling = {
    K: setup.castling.K && possible.K,
    Q: setup.castling.Q && possible.Q,
    k: setup.castling.k && possible.k,
    q: setup.castling.q && possible.q,
  };
  const enPassant =
    setup.enPassant && enPassantSquares(setup).includes(setup.enPassant) ? setup.enPassant : null;
  return { ...setup, castling, enPassant };
}

export function setupToFen(setup: Setup): string {
  const s = normalize(setup);
  const rows: string[] = [];
  for (let rank = 8; rank >= 1; rank--) {
    let row = '';
    let empty = 0;
    for (let file = 0; file < 8; file++) {
      const p = s.board[squareAt(file, rank)];
      if (!p) {
        empty += 1;
        continue;
      }
      if (empty) row += String(empty);
      empty = 0;
      row += p.color === 'w' ? p.type.toUpperCase() : p.type;
    }
    if (empty) row += String(empty);
    rows.push(row);
  }
  const castling = (['K', 'Q', 'k', 'q'] as const).filter((k) => s.castling[k]).join('') || '-';
  return `${rows.join('/')} ${s.turn} ${castling} ${s.enPassant ?? '-'} 0 1`;
}

function count(board: Placement, color: Color, type?: PieceType): number {
  return Object.values(board).filter((p) => p.color === color && (!type || p.type === type)).length;
}

/** Everything that keeps the position from being played; empty when it can be. */
export function setupProblems(setup: Setup): SetupProblem[] {
  const problems: SetupProblem[] = [];
  const { board } = setup;
  for (const color of ['w', 'b'] as const) {
    const kings = count(board, color, 'k');
    if (kings === 0) problems.push({ code: 'noKing', color });
    if (kings > 1) problems.push({ code: 'manyKings', color });
  }
  const edge = Object.entries(board).some(([sq, p]) => p.type === 'p' && /[18]$/.test(sq));
  if (edge) problems.push({ code: 'pawnOnEdge' });
  for (const color of ['w', 'b'] as const) {
    if (count(board, color, 'p') > 8) problems.push({ code: 'manyPawns', color });
    if (count(board, color) > 16) problems.push({ code: 'manyPieces', color });
  }
  if (problems.length) return problems;

  // Kings and pawns are sound, so chess.js can load it and look for checks.
  const fen = setupToFen(setup);
  const idle: Color = setup.turn === 'w' ? 'b' : 'w';
  const flipped = new Chess(`${fen.split(' ')[0]} ${idle} - - 0 1`);
  if (flipped.inCheck()) return [{ code: 'idleInCheck', color: idle }];
  const chess = new Chess(fen);
  if (chess.isCheckmate()) return [{ code: 'checkmate' }];
  if (chess.isStalemate()) return [{ code: 'stalemate' }];
  return [];
}

/** A FEN as it would be played: normalized, or null when the position cannot be played. */
export function playableFen(fen: string): string | null {
  const setup = setupFromFen(fen);
  if (!setup || setupProblems(setup).length) return null;
  return setupToFen(setup);
}

// ------------------------------------------------------------------ odds

/** Classic odds: the piece the stronger player gives away, from the least to the most. */
export type Odds = 'pawn' | 'knight' | 'rook' | 'queen';
export const ODDS: readonly Odds[] = ['pawn', 'knight', 'rook', 'queen'];

/** Which piece goes, by the giver's colour: the f-pawn, the queen's knight and rook, the queen. */
const ODDS_SQUARE: Record<Odds, Record<Color, Square>> = {
  pawn: { w: 'f2', b: 'f7' },
  knight: { w: 'b1', b: 'b8' },
  rook: { w: 'a1', b: 'a8' },
  queen: { w: 'd1', b: 'd8' },
};

/** The starting position without the piece `giver` gives away (castling follows the rook). */
export function oddsSetup(giver: Color, odds: Odds): Setup {
  const setup = startSetup();
  delete setup.board[ODDS_SQUARE[odds][giver]];
  return normalize(setup);
}

export function oddsFen(giver: Color, odds: Odds): string {
  return setupToFen(oddsSetup(giver, odds));
}

/** Recognizes a classic odds start, to name it; null for the standard start or anything else. */
export function oddsOf(fen: string): { giver: Color; odds: Odds } | null {
  const placement = fen.split(' ').slice(0, 3).join(' ');
  for (const giver of ['w', 'b'] as const)
    for (const odds of ODDS)
      if (oddsFen(giver, odds).split(' ').slice(0, 3).join(' ') === placement) return { giver, odds };
  return null;
}

/** Whether a game starts from the standard position (side to move and castling included). */
export function isStandardStart(fen: string): boolean {
  return fen.split(' ').slice(0, 4).join(' ') === START_FEN.split(' ').slice(0, 4).join(' ');
}

/**
 * The start of a game set up for the player playing `setFor`, when they play `color`: the same
 * position, except that an odds start moves the advantage along with the player.
 */
export function carryStart(fen: string, setFor: Color, color: Color): string {
  if (setFor === color) return fen;
  const odds = oddsOf(fen);
  return odds ? oddsFen(odds.giver === 'w' ? 'b' : 'w', odds.odds) : fen;
}
