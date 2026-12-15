import { describe, expect, it } from 'vitest';
import {
  canMate,
  createClock,
  flagged,
  formatClock,
  nextTick,
  pauseClock,
  pressClock,
  startClock,
  timeControl,
  timeLeft,
  TIME_CONTROLS,
} from '../../src/lib/core/clock';
import { GameState } from '../../src/lib/core/game';
import { sanitizeArchived } from '../../src/lib/core/archive';
import { createRng } from '../../src/lib/engine/rng';
import {
  CEILING_MS,
  closeCandidates,
  moveTime,
  tempo,
  thinkPlan,
  underPressure,
  type MoveContext,
} from '../../src/lib/engine/timing';
import type { LevelId } from '../../src/lib/core/levels';

const blitz = timeControl('3+2')!;

describe('time controls', () => {
  it('offers the standard Fischer controls', () => {
    expect(TIME_CONTROLS.map((t) => t.id)).toEqual([
      '1+0',
      '2+1',
      '3+0',
      '3+2',
      '5+0',
      '5+3',
      '10+0',
      '10+5',
      '15+10',
      '30+0',
      '30+20',
    ]);
    expect(timeControl('7+7')).toBeNull();
  });
});

describe('clock', () => {
  it('runs one side at a time and adds the increment on each press', () => {
    let clock = startClock(createClock(blitz), 'w', 0);
    expect(timeLeft(clock, 'w', 10_000)).toBe(170_000);
    expect(timeLeft(clock, 'b', 10_000)).toBe(180_000);
    clock = pressClock(clock, 'w', 10_000);
    expect(clock.running).toBe('b');
    expect(timeLeft(clock, 'w', 50_000)).toBe(172_000);
    expect(timeLeft(clock, 'b', 15_000)).toBe(175_000);
  });

  it('pauses and resumes without losing time', () => {
    let clock = startClock(createClock(blitz), 'b', 0);
    clock = pauseClock(clock, 4_000);
    expect(timeLeft(clock, 'b', 60_000)).toBe(176_000);
    clock = startClock(clock, 'b', 60_000);
    expect(timeLeft(clock, 'b', 61_000)).toBe(175_000);
  });

  it('flags the running side at zero', () => {
    const clock = startClock(createClock(timeControl('1+0')!), 'w', 0);
    expect(flagged(clock, 59_999)).toBeNull();
    expect(flagged(clock, 60_000)).toBe('w');
    expect(timeLeft(clock, 'w', 90_000)).toBe(0);
  });

  it('formats minutes, then tenths under ten seconds', () => {
    expect(formatClock(180_000)).toBe('3:00');
    expect(formatClock(179_001)).toBe('3:00');
    expect(formatClock(61_000)).toBe('1:01');
    expect(formatClock(10_000)).toBe('0:10');
    expect(formatClock(9_480)).toBe('0:09.4');
    expect(formatClock(-5)).toBe('0:00.0');
    expect(nextTick(61_250)).toBe(250);
    expect(nextTick(9_480)).toBe(80);
  });
});

describe('losing on time', () => {
  it('loses on time, unless the opponent has nothing to mate with', () => {
    const lost = new GameState('4k3/8/8/8/8/8/4P3/4K3 b - - 0 1');
    lost.flag('b');
    expect(lost.outcome).toEqual({ winner: 'w', reason: 'timeout' });
    const drawn = new GameState('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1');
    drawn.flag('w');
    expect(drawn.outcome).toEqual({ winner: null, reason: 'timeout-draw' });
  });

  it('counts a lone minor piece only if the flagged side has men to block with', () => {
    const pieces = new GameState('4k3/4p3/8/8/8/8/8/2B1K3 w - - 0 1').pieces();
    expect(canMate(pieces, 'w')).toBe(true);
    expect(canMate(new GameState('4k3/8/8/8/8/8/8/2B1K3 w - - 0 1').pieces(), 'w')).toBe(false);
    expect(canMate(new GameState('4k3/8/8/8/8/8/8/1NB1K3 w - - 0 1').pieces(), 'w')).toBe(true);
  });

  it('survives saving and the archive', () => {
    const game = new GameState();
    game.moveUci('e2e4');
    game.flag('b');
    const saved = game.serialize();
    expect(saved.flagged).toBe('b');
    expect(GameState.deserialize(saved).outcome?.reason).toBe('timeout');
    const entry = sanitizeArchived({
      id: 'x',
      endedAt: 1,
      mode: 'local',
      humanColor: 'w',
      level: 2,
      game: saved,
      outcome: { winner: 'w', reason: 'timeout' },
      finalFen: '',
      clock: { control: '3+2', remaining: { w: 170_000, b: 0 } },
    });
    expect(entry?.outcome?.reason).toBe('timeout');
    expect(entry?.clock?.remaining.b).toBe(0);
  });
});

/** Plays `moves` bot moves on one clock and returns whether it ran out. */
function simulate(level: LevelId, control: string, moves: number): boolean {
  const tc = timeControl(control)!;
  const rng = createRng(7);
  const initial = tc.minutes * 60_000;
  let remaining = initial;
  for (let i = 0; i < moves; i++) {
    remaining -= thinkPlan(level, { remaining, increment: tc.increment * 1000, initial }, rng).budgetMs;
    if (remaining <= 0) return true;
    remaining += tc.increment * 1000;
  }
  return false;
}

describe('bot time management', () => {
  it('weak levels can run out in bullet; strong ones never do', () => {
    expect(simulate(1, '1+0', 40)).toBe(true);
    expect(simulate(10, '1+0', 120)).toBe(false);
    expect(simulate(6, '3+0', 80)).toBe(false);
    expect(simulate(1, '10+5', 60)).toBe(false);
  });

  it('strong levels never stake half their clock; weak ones hurry but may still flag', () => {
    const low = { remaining: 2_000, increment: 0, initial: 60_000 };
    const strong = thinkPlan(10, low, () => 0.99);
    expect(strong.budgetMs).toBeLessThanOrEqual(1_000);
    expect(strong.pressure).toBeGreaterThan(0.7);
    const weak = thinkPlan(1, low, () => 0.99);
    expect(weak.budgetMs).toBeGreaterThan(1_000);
    expect(weak.budgetMs).toBeLessThan(thinkPlan(1, { ...low, remaining: 60_000 }, () => 0.99).budgetMs);
  });

  it('never plans long thinks, however much time is on the clock', () => {
    for (const level of [1, 5, 7, 10] as LevelId[]) {
      const clock = { remaining: 30 * 60_000, increment: 20_000, initial: 30 * 60_000 };
      // The jitter may stretch the ceiling by a quarter, no more.
      expect(thinkPlan(level, clock, () => 0.999).budgetMs).toBeLessThanOrEqual(CEILING_MS * 1.25);
    }
    // A short clock is still what limits a good manager.
    const bullet = { remaining: 60_000, increment: 0, initial: 60_000 };
    expect(thinkPlan(10, bullet, () => 0.5).budgetMs).toBeCloseTo(2_000);
  });

  it('paces each move by the position', () => {
    const quiet: MoveContext = { ply: 40, legalMoves: 30, inCheck: false, recapture: false, close: null };
    const normal = tempo(quiet);
    expect(tempo({ ...quiet, legalMoves: 1 })).toBeLessThan(0.2);
    expect(tempo({ ...quiet, recapture: true })).toBeLessThan(normal * 0.5);
    expect(tempo({ ...quiet, ply: 1 })).toBeLessThan(normal * 0.5);
    expect(tempo({ ...quiet, inCheck: true })).toBeLessThan(normal);
    expect(tempo({ ...quiet, legalMoves: 6 })).toBeLessThan(normal);
    expect(tempo({ ...quiet, close: 1 })).toBeLessThan(normal);
    expect(tempo({ ...quiet, close: 2 })).toBe(normal);
    expect(tempo({ ...quiet, close: 4 })).toBeGreaterThan(normal);
    expect(tempo({ ...quiet, legalMoves: 60, close: 6 })).toBeLessThanOrEqual(1.6);
  });

  it('counts the candidates that score about as well as the best', () => {
    expect(closeCandidates([])).toBeNull();
    expect(closeCandidates([50])).toBeNull();
    expect(closeCandidates([300, 20, -40])).toBe(1);
    expect(closeCandidates([35, 20, 0, -200])).toBe(3);
  });

  it('a hard position never makes a good manager stake more than its cap', () => {
    const hard: MoveContext = { ply: 60, legalMoves: 45, inCheck: false, recapture: false, close: 5 };
    const low = { remaining: 3_000, increment: 0, initial: 60_000 };
    const plan = thinkPlan(10, low, () => 0.99);
    expect(moveTime(plan, hard)).toBeLessThanOrEqual(1_500);
    // A forced move is played at once, but not faster than a blink.
    const calm = thinkPlan(10, { remaining: 600_000, increment: 0, initial: 600_000 }, () => 0.5);
    const forced = moveTime(calm, { ...hard, legalMoves: 1 });
    expect(forced).toBeGreaterThanOrEqual(120);
    expect(forced).toBeLessThan(1_000);
  });

  it('plays worse under pressure, the weaker the more', () => {
    const base = { temperature: 100, slip: 0.1 };
    expect(underPressure(base, 0, 3)).toEqual(base);
    const weak = underPressure(base, 1, 2);
    const strong = underPressure(base, 1, 5);
    expect(weak.temperature).toBeGreaterThan(strong.temperature);
    expect(weak.slip).toBeGreaterThan(strong.slip);
  });
});
