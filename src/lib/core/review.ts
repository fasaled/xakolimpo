import { positionsOf, type PositionEval } from './archive';
import { GameState, parseUci, type SavedGame } from './game';
import type { Color, PieceType, Square } from './types';

/** Score of a forced mate, in centipawns; mate in n is MATE_SCORE − n (see engine/uci). */
export const MATE_SCORE = 100_000;
const MATE_ZONE = MATE_SCORE - 1_000;

export type MoveClass = 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';

/** Why a move was worse than the engine's choice, told from the mover's side. */
export type Reason =
  | { kind: 'missedMate'; n: number; best: string }
  | { kind: 'allowsMate'; n: number }
  | { kind: 'hangs'; piece: PieceType; square: Square; reply: string; undefended: boolean }
  | { kind: 'fork'; piece: PieceType; reply: string }
  | { kind: 'missedCapture'; piece: PieceType; square: Square; best: string }
  | { kind: 'better'; best: string };

export interface MoveReview {
  /** Index of the move in the game (0 is the first move). */
  ply: number;
  color: Color;
  san: string;
  uci: string;
  cls: MoveClass;
  /** Winning chances the move gave away, in percentage points (0–100). */
  loss: number;
  /** The engine's choice, when the move was not it. */
  best: { uci: string; san: string } | null;
  reason: Reason | null;
}

export interface GameReviewResult {
  moves: MoveReview[];
  /** White's winning chances (0–100) in every position, for the advantage graph. */
  whiteWin: number[];
  /** Accuracy (0–100) of each side, or null if it made no move. */
  accuracy: Record<Color, number | null>;
  counts: Record<Color, Record<MoveClass, number>>;
  /** Plies of the turning points: the costliest mistakes, in game order. */
  keyMoments: number[];
}

/** Thresholds in winning-chance points, as lichess uses (0.1/0.2/0.3 on its −1…1 scale). */
const INACCURACY = 5;
const MISTAKE = 10;
const BLUNDER = 15;
const KEY_MOMENTS = 3;

const VALUE: Record<PieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

/** Winning chances (0–100) for a score in centipawns, with lichess's fitted curve. */
export function winPercent(cp: number): number {
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

/** Moves to mate in a score: positive if the side to move mates, negative if it is mated. */
export function mateIn(cp: number): number | null {
  if (cp >= MATE_ZONE) return MATE_SCORE - cp;
  if (cp <= -MATE_ZONE) return -(cp + MATE_SCORE);
  return null;
}

export function classify(loss: number, isBest: boolean): MoveClass {
  if (isBest) return 'best';
  if (loss >= BLUNDER) return 'blunder';
  if (loss >= MISTAKE) return 'mistake';
  if (loss >= INACCURACY) return 'inaccuracy';
  return 'good';
}

/** lichess's per-move accuracy, from the winning chances lost. */
function moveAccuracy(loss: number): number {
  const raw = 103.1668100711649 * Math.exp(-0.04354415386753951 * loss) - 3.166924740191411 + 1;
  return Math.min(100, Math.max(0, raw));
}

function emptyCounts(): Record<MoveClass, number> {
  return { best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 };
}

/**
 * Turns per-position evaluations into a review of every move. `evals` holds one entry per
 * position (moves + 1); positions not analysed yet may be missing, and their moves are skipped.
 */
export function buildReview(
  saved: SavedGame,
  evals: readonly (PositionEval | undefined)[],
): GameReviewResult {
  const positions = positionsOf(saved);
  const moves: MoveReview[] = [];
  const whiteWin: number[] = [];
  const counts = { w: emptyCounts(), b: emptyCounts() };
  const accSum = { w: 0, b: 0 };
  const accN = { w: 0, b: 0 };

  positions.forEach((pos, i) => {
    const e = evals[i];
    whiteWin.push(e ? winPercent(pos.turn === 'w' ? e.cp : -e.cp) : (whiteWin.at(-1) ?? 50));
  });

  saved.moves.forEach((uci, ply) => {
    const before = evals[ply];
    const after = evals[ply + 1];
    const pos = positions[ply];
    const next = positions[ply + 1];
    if (!before || !after || !pos || !next) return;
    const color = pos.turn;
    const san = pos.sanOf(uci) ?? uci;
    const loss = Math.max(0, winPercent(before.cp) - winPercent(-after.cp));
    const isBest = before.best === uci || pos.legalMoveCount <= 1;
    let cls = classify(loss, isBest);

    const missed = mateIn(before.cp);
    // The opponent being mated (in 0 or more moves) after the move means the mate is still on.
    const theirs = mateIn(after.cp);
    const missedMate = missed !== null && missed > 0 && !(theirs !== null && theirs <= 0);
    // Missing a short forced mate is always worth pointing out, however won the game still is.
    if (missedMate && missed <= 3 && (cls === 'good' || cls === 'best')) cls = 'inaccuracy';

    const bestSan = before.best && !isBest ? pos.sanOf(before.best) : null;
    const best = before.best && bestSan ? { uci: before.best, san: bestSan } : null;
    const reason =
      cls === 'best' || cls === 'good' ? null : explain({ pos, next, before, after, uci, missedMate, best });

    moves.push({ ply, color, san, uci, cls, loss, best, reason });
    counts[color][cls] += 1;
    accSum[color] += moveAccuracy(loss);
    accN[color] += 1;
  });

  const keyMoments = moves
    .filter((m) => m.cls === 'mistake' || m.cls === 'blunder')
    .sort((a, b) => b.loss - a.loss)
    .slice(0, KEY_MOMENTS)
    .map((m) => m.ply)
    .sort((a, b) => a - b);

  return {
    moves,
    whiteWin,
    accuracy: {
      w: accN.w ? accSum.w / accN.w : null,
      b: accN.b ? accSum.b / accN.b : null,
    },
    counts,
    keyMoments,
  };
}

interface Context {
  pos: GameState;
  next: GameState;
  before: PositionEval;
  after: PositionEval;
  uci: string;
  missedMate: boolean;
  best: { uci: string; san: string } | null;
}

/** Explains a weak move from the engine's best moves and the rules: no guessing beyond them. */
function explain(c: Context): Reason | null {
  const mover = c.pos.turn;
  const n = mateIn(c.before.cp);
  if (c.missedMate && n !== null && c.best) return { kind: 'missedMate', n, best: c.best.san };

  const against = mateIn(c.after.cp);
  const alreadyMated = (mateIn(c.before.cp) ?? 0) < 0;
  if (against !== null && against > 0 && !alreadyMated) return { kind: 'allowsMate', n: against };

  const reply = c.after.best ? parseUci(c.after.best) : null;
  const replySan = c.after.best ? c.next.sanOf(c.after.best) : null;
  if (reply && replySan) {
    const victim = c.next.pieceAt(reply.to);
    const attacker = c.next.pieceAt(reply.from);
    if (victim && attacker && victim.color === mover && victim.type !== 'k' && VALUE[victim.type] >= 3) {
      const undefended = c.next.attackers(reply.to, mover).length === 0;
      if (undefended || VALUE[victim.type] > VALUE[attacker.type])
        return { kind: 'hangs', piece: victim.type, square: reply.to, reply: replySan, undefended };
    }
    const fork = forkBy(c.next, c.after.best ?? '', mover);
    if (fork) return { kind: 'fork', piece: fork, reply: replySan };
  }

  if (c.best) {
    const target = parseUci(c.best.uci);
    const prize = target ? c.pos.pieceAt(target.to) : null;
    const capturer = target ? c.pos.pieceAt(target.from) : null;
    const played = parseUci(c.uci);
    const taken = played ? c.pos.pieceAt(played.to) : null;
    if (
      target &&
      prize &&
      capturer &&
      prize.color !== mover &&
      VALUE[prize.type] >= 3 &&
      (!taken || VALUE[taken.type] < VALUE[prize.type]) &&
      (c.pos.attackers(target.to, prize.color).length === 0 || VALUE[prize.type] > VALUE[capturer.type])
    )
      return { kind: 'missedCapture', piece: prize.type, square: target.to, best: c.best.san };
    return { kind: 'better', best: c.best.san };
  }
  return null;
}

/**
 * The piece type that forks after `uci` is played in `pos`, if it then attacks two or more of
 * `victim`'s pieces that are worth more than it, undefended, or the king.
 */
function forkBy(pos: GameState, uci: string, victim: Color): PieceType | null {
  const board = new GameState(pos.fen);
  const record = board.moveUci(uci);
  if (!record) return null;
  const forker = board.pieceAt(record.to);
  if (!forker) return null;
  let hits = 0;
  for (const piece of board.pieces()) {
    if (piece.color !== victim) continue;
    if (!board.attackers(piece.square, forker.color).includes(record.to)) continue;
    const worth =
      piece.type === 'k' ||
      VALUE[piece.type] > VALUE[forker.type] ||
      (piece.type !== 'p' && board.attackers(piece.square, victim).length === 0);
    if (worth) hits++;
  }
  return hits >= 2 ? forker.type : null;
}
