import type { LevelId } from '../core/levels';
import type { SamplingParams } from './sampling';

/** How each rung of the ladder chooses its moves (see PLAN.md, "Niveles de dificultad"). */
export type Strategy =
  | { kind: 'random'; captureBias: number }
  | ({ kind: 'sampled'; depth: number; multipv: number } & SamplingParams)
  | { kind: 'limited'; elo: number; movetime: number }
  | { kind: 'full'; movetime: number };

// Provisional parameters, to be tuned by the calibration script.
export const STRATEGIES: Record<LevelId, Strategy> = {
  1: { kind: 'random', captureBias: 0.5 },
  2: { kind: 'sampled', depth: 4, multipv: 10, temperature: 260, slip: 0.3 },
  3: { kind: 'sampled', depth: 6, multipv: 8, temperature: 160, slip: 0.18 },
  4: { kind: 'sampled', depth: 8, multipv: 6, temperature: 90, slip: 0.1 },
  5: { kind: 'sampled', depth: 10, multipv: 5, temperature: 50, slip: 0.05 },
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
