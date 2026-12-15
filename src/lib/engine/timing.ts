import type { LevelId } from '../core/levels';
import type { Rng } from './rng';
import type { SamplingParams } from './sampling';

/** What the bot knows about its own clock, in ms. */
export interface BotClock {
  remaining: number;
  increment: number;
  initial: number;
}

export interface ThinkPlan {
  /** How long to take over an ordinary move, engine time included. */
  budgetMs: number;
  /** The most this move may take, however hard the position: good managers never stake more. */
  capMs: number;
  /** 0 when relaxed, up to 1 when nearly out of time: weak levels then play worse. */
  pressure: number;
}

/** The share of the clock a good manager spends on one move: about one fortieth, plus most of the increment. */
function managedBudget(clock: BotClock): number {
  return clock.remaining / 30 + clock.increment * 0.8;
}

/**
 * Roughly how long a player of this level likes to think, clock or not. Weak players take
 * their time over every move.
 */
const HABIT_MS: Record<LevelId, number> = {
  1: 3200,
  2: 2900,
  3: 2600,
  4: 2300,
  5: 2000,
  6: 1800,
  7: 1600,
  8: 1400,
  9: 1200,
  10: 1000,
};

/**
 * How much each level adapts its habit to the clock: 0 ignores the clock, 1 spends exactly the
 * managed share. Strong levels manage time well; weak ones barely look at the clock, so in a
 * fast game they can lose on time.
 */
function adaptation(level: LevelId): number {
  return Math.min(1, 0.25 + 0.125 * (level - 1));
}

/**
 * The longest any level plans to spend on an ordinary move, however much time is on the clock.
 * A person across the board may sit for a minute in a long game; a bot that does so on every
 * move only feels stuck.
 */
export const CEILING_MS = 4_500;

/** The thinking time for one move with a clock running, and how hard the clock presses. */
export function thinkPlan(level: LevelId, clock: BotClock, rng: Rng): ThinkPlan {
  const a = adaptation(level);
  // Under ten seconds, or a tenth of the start, the clock weighs on the player.
  const comfort = Math.max(10_000, clock.initial * 0.1);
  const pressure = Math.min(1, Math.max(0, 1 - clock.remaining / comfort));
  // In time trouble everyone hurries, but a weak player's habit still costs them.
  const hurry = 1 - 0.6 * pressure;
  const wanted = Math.min(CEILING_MS, (1 - a) * HABIT_MS[level] + a * managedBudget(clock)) * hurry;
  const jitter = 0.75 + rng() * 0.5;
  // A quick move takes at least a blink, but less than that when the clock is almost empty.
  const floor = Math.min(120, clock.remaining / 40);
  // Good managers never stake more than half their time on one move; weak ones may flag.
  const capMs = a >= 1 ? clock.remaining * 0.5 : Infinity;
  const budgetMs = Math.max(floor, Math.min(capMs, wanted * jitter));
  return { budgetMs, capMs, pressure };
}

/** What the bot can tell about the move it is about to play, to pace it as a person would. */
export interface MoveContext {
  /** Half-moves played so far in the game. */
  ply: number;
  /** Legal moves in the position. */
  legalMoves: number;
  /** Whether the bot is in check. */
  inCheck: boolean;
  /** Whether the move takes back the piece that has just captured. */
  recapture: boolean;
  /**
   * How many of the engine's candidates score about as well as the best one, itself included;
   * null when the search gave no list to compare (the levels that ask for a single move).
   */
  close: number | null;
}

/** Candidates within this many centipawns of the best one count as just as good. */
export const CLOSE_CP = 40;
/** Until this ply the game is still the opening, played from memory. */
const OPENING_PLIES = 16;
const TEMPO_MIN = 0.12;
const TEMPO_MAX = 1.6;

/** How many of the candidates are about as good as the best one. */
export function closeCandidates(scores: readonly number[]): number | null {
  if (scores.length < 2) return null;
  const best = Math.max(...scores);
  return scores.filter((cp) => best - cp <= CLOSE_CP).length;
}

/**
 * How much of its usual time a move deserves: well under 1 for a forced move, a recapture or
 * the opening, over 1 when there is a lot to choose from. Nobody thinks equally long about
 * every move.
 */
export function tempo(context: MoveContext): number {
  if (context.legalMoves <= 1) return TEMPO_MIN;
  let factor = 1;
  // The opening speeds up from a quick first move to the normal pace.
  if (context.ply < OPENING_PLIES) factor *= 0.3 + 0.7 * (context.ply / OPENING_PLIES);
  if (context.recapture) factor *= 0.35;
  else if (context.inCheck) factor *= 0.6;
  if (context.close !== null) {
    // One move stands out, or several look alike and have to be told apart.
    if (context.close === 1) factor *= 0.6;
    else if (context.close >= 3) factor *= 1.35;
  }
  // Few options are soon looked over; a crowded board takes longer.
  factor *= 0.45 + 0.75 * Math.min(1, context.legalMoves / 40);
  return Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, factor));
}

/** The time to take over this particular move: the plan's budget, bent by the position. */
export function moveTime(plan: ThinkPlan, context: MoveContext): number {
  const blink = Math.min(120, plan.budgetMs);
  return Math.max(blink, Math.min(plan.capMs, plan.budgetMs * tempo(context)));
}

/** Sampling under time pressure: hotter and with more slips, more so for weaker levels. */
export function underPressure(params: SamplingParams, pressure: number, level: LevelId): SamplingParams {
  if (pressure <= 0) return params;
  const frailty = 1 - (level - 1) / 9;
  return {
    temperature: params.temperature * (1 + pressure * (0.5 + frailty)),
    slip: Math.min(0.6, params.slip + pressure * 0.15 * (0.5 + frailty)),
  };
}
