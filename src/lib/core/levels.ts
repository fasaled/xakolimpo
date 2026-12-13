/**
 * The ladder of opponents shown to players: ten rungs, each stronger than the one below
 * (`npm run calibrate` checks it). No rating is promised: the app is for playing, not for
 * measuring (v2.0). See PLAN.md, "Niveles de dificultad".
 */
export type LevelId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export interface LevelInfo {
  id: LevelId;
}

export const LEVELS: readonly LevelInfo[] = ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const).map((id) => ({ id }));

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
