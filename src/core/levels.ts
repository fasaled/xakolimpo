/**
 * The difficulty ladder shown to players. Elo values are provisional estimates
 * until the calibration script runs (see PLAN.md, "Niveles de dificultad").
 */
export type LevelId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export interface LevelInfo {
  id: LevelId;
  /** Approximate Elo; the top level shows "2800+". */
  elo: number;
  eloLabel: string;
}

const ELOS: Record<LevelId, number> = {
  1: 400,
  2: 600,
  3: 800,
  4: 1000,
  5: 1200,
  6: 1400,
  7: 1700,
  8: 2000,
  9: 2400,
  10: 2800,
};

export const LEVELS: readonly LevelInfo[] = (Object.keys(ELOS) as unknown as LevelId[]).map((k) => {
  const id = Number(k) as LevelId;
  return { id, elo: ELOS[id], eloLabel: id === 10 ? '2800+' : `≈ ${ELOS[id]}` };
});

export const MIN_LEVEL: LevelId = 1;
export const MAX_LEVEL: LevelId = 10;

export function levelInfo(id: LevelId): LevelInfo {
  return LEVELS[id - 1]!;
}

export function isLevelId(value: unknown): value is LevelId {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 10;
}

export type Experience = 'learning' | 'sometimes' | 'often';

/** First-time question: starting rung for each answer. */
export const STARTING_LEVEL: Record<Experience, LevelId> = {
  learning: 2,
  sometimes: 4,
  often: 7,
};
