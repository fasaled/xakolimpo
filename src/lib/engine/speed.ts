import { LEVELS, type LevelId } from '../core/levels';
import { levelNodes } from './strategies';

/**
 * How fast the engine runs on this device, and which levels it can play at a pace that is still
 * fun (PLAN.md, "Niveles de dificultad"). Levels are limited by nodes, so a slow device plays them
 * just as well, only slower; a level whose move would take too long is not offered there.
 */

/** A middlegame position searched once to measure the device. */
export const BENCH_FEN = 'r1bq1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N1PN2/PP3PPP/R2QKB1R w KQ - 0 9';
export const BENCH_NODES = 40_000;

/** The longest a bot may usually take over a move here: beyond it, the level is not offered. */
export const MAX_MOVE_MS = 6_000;

/** Busy positions run slower than the reference one: expected times allow for it. */
const SLACK = 1.3;

/** Nodes per second from a search of `nodes` that took `ms`; null when it says nothing. */
export function npsFrom(nodes: number, ms: number): number | null {
  return nodes > 0 && ms > 0 ? Math.round((nodes * 1000) / ms) : null;
}

/** Blends a new measurement into the running estimate, so one odd search moves it only a little. */
export function blendNps(current: number | null, measured: number): number {
  return current === null ? measured : Math.round(current * 0.7 + measured * 0.3);
}

/** How long a move of `level` should take here, engine time only. */
export function expectedMoveMs(level: LevelId, nps: number): number {
  return (levelNodes(level) / Math.max(1, nps)) * 1000 * SLACK;
}

/** Whether `level` plays at a bearable pace here. Unknown speed: every level is offered. */
export function levelPlayable(level: LevelId, nps: number | null): boolean {
  return nps === null || expectedMoveMs(level, nps) <= MAX_MOVE_MS;
}

/** The strongest level playable here, at most `wanted`. */
export function playableLevel(wanted: LevelId, nps: number | null): LevelId {
  for (let id = wanted; id > 1; id--) if (levelPlayable(id as LevelId, nps)) return id as LevelId;
  return LEVELS[0]!.id;
}
