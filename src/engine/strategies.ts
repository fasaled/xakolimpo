import type { LevelId } from '../core/levels';
import type { SamplingParams } from './sampling';

/** How each rung of the ladder chooses its moves (see PLAN.md, "Niveles de dificultad"). */
export type Strategy =
  | { kind: 'random'; greed: number }
  | ({ kind: 'sampled'; depth: number; multipv: number } & SamplingParams)
  | { kind: 'limited'; elo: number; movetime: number }
  | { kind: 'full'; movetime: number };

// Levels 1–5 tuned with `npm run calibrate` (2026-12-08): see PLAN.md for the measurements.
export const STRATEGIES: Record<LevelId, Strategy> = {
  1: { kind: 'random', greed: 1 },
  2: { kind: 'sampled', depth: 1, multipv: 12, temperature: 150, slip: 0.22 },
  3: { kind: 'sampled', depth: 2, multipv: 10, temperature: 170, slip: 0.25 },
  4: { kind: 'sampled', depth: 2, multipv: 10, temperature: 110, slip: 0.15 },
  5: { kind: 'sampled', depth: 2, multipv: 8, temperature: 100, slip: 0.13 },
  6: { kind: 'limited', elo: 1400, movetime: 600 },
  7: { kind: 'limited', elo: 1700, movetime: 800 },
  8: { kind: 'limited', elo: 2000, movetime: 1000 },
  9: { kind: 'limited', elo: 2400, movetime: 1200 },
  10: { kind: 'full', movetime: 1500 },
};

/**
 * Minimum time the bot appears to think, so replies never feel instant, with
 * some variation so the rhythm feels natural. Engine time counts towards it.
 */
export function paceMs(level: LevelId, rng: () => number): number {
  const base = level <= 5 ? 550 : 700;
  return base + Math.floor(rng() * 650);
}
