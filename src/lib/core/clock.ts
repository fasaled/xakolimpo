import type { Color, PieceOnSquare } from './types';

export type TimeCategory = 'bullet' | 'blitz' | 'rapid' | 'classical';

/** A Fischer time control: minutes each, plus seconds added after every move. */
export interface TimeControl {
  id: string;
  minutes: number;
  increment: number;
  category: TimeCategory;
}

const tc = (minutes: number, increment: number, category: TimeCategory): TimeControl => ({
  id: `${minutes}+${increment}`,
  minutes,
  increment,
  category,
});

/** The standard controls offered (PLAN.md §7 bis, "Reloj"). */
export const TIME_CONTROLS: readonly TimeControl[] = [
  tc(1, 0, 'bullet'),
  tc(2, 1, 'bullet'),
  tc(3, 0, 'blitz'),
  tc(3, 2, 'blitz'),
  tc(5, 0, 'blitz'),
  tc(5, 3, 'blitz'),
  tc(10, 0, 'rapid'),
  tc(10, 5, 'rapid'),
  tc(15, 10, 'rapid'),
  tc(30, 0, 'classical'),
  tc(30, 20, 'classical'),
];

export function timeControl(id: string | null | undefined): TimeControl | null {
  return TIME_CONTROLS.find((t) => t.id === id) ?? null;
}

/**
 * Both clocks. Only one runs at a time: `running` since `since` (a timestamp from the injected
 * clock, in ms). Times are in milliseconds.
 */
export interface ClockState {
  initial: number;
  increment: number;
  remaining: Record<Color, number>;
  running: Color | null;
  since: number | null;
}

export function createClock(control: TimeControl): ClockState {
  const initial = control.minutes * 60_000;
  return {
    initial,
    increment: control.increment * 1000,
    remaining: { w: initial, b: initial },
    running: null,
    since: null,
  };
}

/** Time left on `color`'s clock at `now`, never below zero. */
export function timeLeft(clock: ClockState, color: Color, now: number): number {
  const base = clock.remaining[color];
  if (clock.running !== color || clock.since === null) return Math.max(0, base);
  return Math.max(0, base - (now - clock.since));
}

/** Starts `color`'s clock (the other one is assumed stopped). */
export function startClock(clock: ClockState, color: Color, now: number): ClockState {
  const stopped = pauseClock(clock, now);
  return { ...stopped, running: color, since: now };
}

/** Freezes the running clock, keeping its time. */
export function pauseClock(clock: ClockState, now: number): ClockState {
  if (clock.running === null) return clock;
  const remaining = { ...clock.remaining, [clock.running]: timeLeft(clock, clock.running, now) };
  return { ...clock, remaining, running: null, since: null };
}

/**
 * The mover finished a move at `now`: their clock stops and gains the increment, and the
 * opponent's starts. The first move of each side is free, as in most online play: a clock only
 * starts once its side has a move to make after the opening move.
 */
export function pressClock(clock: ClockState, mover: Color, now: number, start = true): ClockState {
  const left = timeLeft(clock, mover, now);
  const remaining = { ...clock.remaining, [mover]: left + clock.increment };
  const next: Color = mover === 'w' ? 'b' : 'w';
  return start
    ? { ...clock, remaining, running: next, since: now }
    : { ...clock, remaining, running: null, since: null };
}

/** The side whose time has run out at `now`, if any. */
export function flagged(clock: ClockState, now: number): Color | null {
  if (clock.running === null) return null;
  return timeLeft(clock, clock.running, now) <= 0 ? clock.running : null;
}

/** Clock text: "4:59", and tenths under ten seconds ("0:09.4"). */
export function formatClock(ms: number): string {
  const clamped = Math.max(0, ms);
  if (clamped < 10_000) {
    const tenths = Math.floor(clamped / 100);
    return `0:0${Math.floor(tenths / 10)}.${tenths % 10}`;
  }
  const total = Math.ceil(clamped / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** When the shown text of a clock with `ms` left will next change, in ms from now. */
export function nextTick(ms: number): number {
  if (ms <= 0) return 0;
  if (ms <= 10_000) return ms % 100 || 100;
  return ms % 1000 || 1000;
}

/**
 * Whether `color` can still mate with what it has, for a flag fall: losing on time is a draw if
 * the opponent could not checkmate by any series of legal moves (FIDE 6.9). Approximated the way
 * online servers do: a lone king never can; a single knight or bishop only when the side out of
 * time still has other men that could block its king in.
 */
export function canMate(pieces: readonly PieceOnSquare[], color: Color): boolean {
  const own = pieces.filter((p) => p.color === color && p.type !== 'k');
  if (own.some((p) => p.type === 'p' || p.type === 'r' || p.type === 'q')) return true;
  if (own.length >= 2) return true;
  if (own.length === 0) return false;
  return pieces.some((p) => p.color !== color && p.type !== 'k');
}
