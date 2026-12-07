import type { Rng } from './rng';
import type { Candidate } from './uci';

export interface SamplingParams {
  /** Softmax temperature in centipawns: higher means weaker, more varied play. */
  temperature: number;
  /** Probability of a "slip": a uniformly random choice among the candidates. */
  slip: number;
}

/**
 * Chooses a move among engine candidates so that weaker levels make human-like
 * mistakes (missing tactics) rather than absurd moves.
 */
export function pickSampled(candidates: readonly Candidate[], params: SamplingParams, rng: Rng): string {
  if (candidates.length === 0) throw new Error('No candidates to choose from');
  if (candidates.length === 1) return candidates[0]!.uci;

  if (rng() < params.slip) return candidates[Math.floor(rng() * candidates.length)]!.uci;

  const best = Math.max(...candidates.map((c) => c.cp));
  // Gaps are clamped at 30 pawns so mate scores don't dominate the arithmetic;
  // anything that far behind already has a negligible weight.
  const T = Math.max(1, params.temperature);
  const weights = candidates.map((c) => Math.exp((Math.max(c.cp, best - 3000) - best) / T));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < candidates.length; i++) {
    r -= weights[i]!;
    if (r <= 0) return candidates[i]!.uci;
  }
  return candidates.at(-1)!.uci;
}
