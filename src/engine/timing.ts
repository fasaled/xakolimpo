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
  /** How long to take over this move, engine time included. */
  budgetMs: number;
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

/** The thinking time for one move with a clock running, and how hard the clock presses. */
export function thinkPlan(level: LevelId, clock: BotClock, rng: Rng): ThinkPlan {
  const a = adaptation(level);
  // Under ten seconds, or a tenth of the start, the clock weighs on the player.
  const comfort = Math.max(10_000, clock.initial * 0.1);
  const pressure = Math.min(1, Math.max(0, 1 - clock.remaining / comfort));
  // In time trouble everyone hurries, but a weak player's habit still costs them.
  const hurry = 1 - 0.6 * pressure;
  const wanted = ((1 - a) * HABIT_MS[level] + a * managedBudget(clock)) * hurry;
  const jitter = 0.75 + rng() * 0.5;
  // A quick move takes at least a blink, but less than that when the clock is almost empty.
  const floor = Math.min(120, clock.remaining / 40);
  // Good managers never stake more than half their time on one move; weak ones may flag.
  const cap = a >= 1 ? clock.remaining * 0.5 : Infinity;
  const budgetMs = Math.max(floor, Math.min(cap, wanted * jitter));
  return { budgetMs, pressure };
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
