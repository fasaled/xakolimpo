import type { LevelId } from '../core/levels';
import type { SamplingParams } from './sampling';

/**
 * How each rung of the ladder chooses its moves (PLAN.md, "Niveles de dificultad"). Every level
 * that uses the engine is limited by the work it does (search depth or nodes), never by time: the
 * same level plays the same chess on any device, and only takes longer on a slower one.
 */
export type Strategy =
  | { kind: 'random'; greed: number }
  | ({ kind: 'sampled'; depth: number; multipv: number } & SamplingParams)
  /** Stockfish's own weakening (`Skill Level`, 0–19) over a fixed number of nodes. */
  | { kind: 'skilled'; skill: number; nodes: number }
  | { kind: 'full'; nodes: number };

// Each level beats the one below (`npm run calibrate`, 2026-12-13): see PLAN.md for the matches.
export const STRATEGIES: Record<LevelId, Strategy> = {
  1: { kind: 'random', greed: 1 },
  2: { kind: 'sampled', depth: 1, multipv: 12, temperature: 150, slip: 0.22 },
  3: { kind: 'sampled', depth: 2, multipv: 10, temperature: 170, slip: 0.25 },
  4: { kind: 'sampled', depth: 2, multipv: 10, temperature: 110, slip: 0.15 },
  5: { kind: 'sampled', depth: 2, multipv: 8, temperature: 100, slip: 0.13 },
  6: { kind: 'skilled', skill: 3, nodes: 20_000 },
  7: { kind: 'skilled', skill: 7, nodes: 40_000 },
  8: { kind: 'skilled', skill: 10, nodes: 60_000 },
  9: { kind: 'skilled', skill: 15, nodes: 130_000 },
  10: { kind: 'full', nodes: 200_000 },
};

/** The nodes a level searches for one move (0 for the levels that barely use the engine). */
export function levelNodes(level: LevelId): number {
  const s = STRATEGIES[level];
  return s.kind === 'skilled' || s.kind === 'full' ? s.nodes : 0;
}

/**
 * Minimum time the bot appears to think, so replies never feel instant, with
 * some variation so the rhythm feels natural. Engine time counts towards it.
 */
export function paceMs(level: LevelId, rng: () => number): number {
  const base = level <= 5 ? 550 : 700;
  return base + Math.floor(rng() * 650);
}
