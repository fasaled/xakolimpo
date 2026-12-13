import { GameState, type SavedGame } from './game';
import { isLevelId, type LevelId } from './levels';
import { cleanName } from './friends';
import { GAME_MODES, isSavedClock, type SavedClock } from './persistence';
import type { GameMode } from './persistence';
import type { Color, Outcome, OutcomeReason, PieceOnSquare, PieceType, Square } from './types';

/** The engine's view of one position: score for the side to move, and its best move. */
export interface PositionEval {
  /** Centipawns from the side to move's point of view; mates map to ±100000 (see engine/uci). */
  cp: number;
  /** Best move in UCI notation; null when the position has no legal moves. */
  best: string | null;
}

/** An automatic review: one evaluation per position, from the start to the final one. */
export interface StoredReview {
  /** Bumped when the analysis changes enough that old reviews should be redone. */
  version: number;
  positions: PositionEval[];
}

export const REVIEW_VERSION = 1;

/**
 * A game kept in the history: a finished one, or an unfinished one that another game replaced
 * (a game in progress is never lost: PLAN.md §2).
 */
export interface ArchivedGame {
  id: string;
  /** When the game ended or was set aside, in ms since the epoch. */
  endedAt: number;
  mode: GameMode;
  /** The human's side against the bot; white in two-player games. */
  humanColor: Color;
  level: LevelId;
  game: SavedGame;
  /** How it ended; null for an unfinished game set aside when another one began. */
  outcome: Outcome | null;
  /** The final position (for the list's thumbnail); always rebuilt from the moves when read. */
  finalFen: string;
  /** Timed games: the control and the time each side had left at the end. */
  clock?: SavedClock;
  review?: StoredReview;
  /** Against another device: the friend's name when the game ended. */
  rival?: string;
}

export type PlayerResult = 'win' | 'loss' | 'draw' | 'unfinished';

/** The result from the bottom player's point of view (the human against the bot, white otherwise). */
export function resultFor(entry: Pick<ArchivedGame, 'humanColor' | 'outcome'>): PlayerResult {
  if (!entry.outcome) return 'unfinished';
  const { winner } = entry.outcome;
  if (winner === null) return 'draw';
  return winner === entry.humanColor ? 'win' : 'loss';
}

/** Full moves played, rounded up: 1. e4 counts as one. */
export function moveCount(entry: Pick<ArchivedGame, 'game'>): number {
  return Math.ceil(entry.game.moves.length / 2);
}

const REASONS: readonly OutcomeReason[] = [
  'checkmate',
  'stalemate',
  'threefold',
  'fifty-move',
  'insufficient-material',
  'resignation',
  'timeout',
  'timeout-draw',
  'agreement',
];

function isColor(v: unknown): v is Color {
  return v === 'w' || v === 'b';
}

function sanitizeReview(raw: unknown, positions: number): StoredReview | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Partial<StoredReview>;
  if (r.version !== REVIEW_VERSION || !Array.isArray(r.positions) || r.positions.length !== positions)
    return undefined;
  const ok = r.positions.every(
    (p: Partial<PositionEval> | null) =>
      !!p &&
      typeof p.cp === 'number' &&
      Number.isFinite(p.cp) &&
      (p.best === null || typeof p.best === 'string'),
  );
  return ok ? { version: r.version, positions: r.positions } : undefined;
}

/**
 * Checks a record read back from storage and rebuilds its outcome from the moves, so a damaged
 * or tampered entry can never show something impossible. Returns null if it cannot be trusted.
 */
export function sanitizeArchived(raw: unknown): ArchivedGame | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<ArchivedGame>;
  if (typeof r.id !== 'string' || r.id.length === 0) return null;
  if (typeof r.endedAt !== 'number' || !Number.isFinite(r.endedAt)) return null;
  const mode = r.mode;
  if (!mode || !GAME_MODES.includes(mode)) return null;
  if (!isColor(r.humanColor) || !isLevelId(r.level)) return null;
  const g = r.game;
  if (!g || typeof g.initialFen !== 'string' || !Array.isArray(g.moves)) return null;
  if (g.resigned !== undefined && !isColor(g.resigned)) return null;
  if (g.flagged !== undefined && !isColor(g.flagged)) return null;
  if (g.drawn !== undefined && g.drawn !== true) return null;
  let outcome: Outcome | null;
  let finalFen: string;
  try {
    const replay = GameState.deserialize(g);
    outcome = replay.outcome;
    finalFen = replay.fen;
  } catch {
    return null;
  }
  // No outcome: an unfinished game that another one replaced.
  if (outcome && !REASONS.includes(outcome.reason)) return null;
  const game: SavedGame = { initialFen: g.initialFen, moves: g.moves.map(String) };
  if (g.resigned) game.resigned = g.resigned;
  if (g.flagged) game.flagged = g.flagged;
  if (g.drawn) game.drawn = true;
  const entry: ArchivedGame = {
    id: r.id,
    endedAt: r.endedAt,
    mode,
    humanColor: r.humanColor,
    level: r.level,
    game,
    outcome,
    finalFen,
  };
  if (typeof r.rival === 'string' && cleanName(r.rival)) entry.rival = cleanName(r.rival);
  if (isSavedClock(r.clock)) entry.clock = { control: r.clock.control, remaining: { ...r.clock.remaining } };
  const review = sanitizeReview(r.review, g.moves.length + 1);
  if (review) entry.review = review;
  return entry;
}

/**
 * Positions of a game, from the start to after the last move. Each is rebuilt from its FEN, so
 * it knows the pieces and the side to move but not the earlier history (repetitions).
 */
export function positionsOf(saved: SavedGame): GameState[] {
  const game = new GameState(saved.initialFen);
  const states = [new GameState(game.fen)];
  for (const uci of saved.moves) {
    if (!game.moveUci(uci)) throw new Error(`Illegal move in archived game: ${uci}`);
    states.push(new GameState(game.fen));
  }
  return states;
}

/** The pieces of a FEN's placement field. */
export function piecesFromFen(fen: string): PieceOnSquare[] {
  const rows = (fen.split(' ')[0] ?? '').split('/');
  const out: PieceOnSquare[] = [];
  rows.forEach((row, r) => {
    let file = 0;
    for (const ch of row) {
      if (/[1-8]/.test(ch)) {
        file += Number(ch);
        continue;
      }
      const lower = ch.toLowerCase();
      if (!'pnbrqk'.includes(lower) || file > 7) continue;
      const square = `${'abcdefgh'[file]}${8 - r}` as Square;
      out.push({ square, type: lower as PieceType, color: ch === lower ? 'b' : 'w' });
      file++;
    }
  });
  return out;
}
