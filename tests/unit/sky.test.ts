import { describe, expect, it } from 'vitest';
import { arcPoint, placeFor, skyAt, skyNow, sunTimes, TWILIGHT_MIN } from '../../src/lib/core/sky';

const hm = (h: number, m: number) => h * 60 + m;

function normal(times: ReturnType<typeof sunTimes>): { rise: number; set: number } {
  if (times.kind !== 'normal') throw new Error(`expected a normal day, got ${times.kind}`);
  return times;
}

describe('sun times', () => {
  it('match the almanac for Madrid within a few minutes', () => {
    const madrid = placeFor('Europe/Madrid', 60);
    // 21 June (CEST, +2h): 06:45 and 21:48. 21 December (CET, +1h): 08:34 and 17:53.
    const summer = normal(sunTimes(172, madrid, 120));
    expect(Math.abs(summer.rise - hm(6, 45))).toBeLessThan(6);
    expect(Math.abs(summer.set - hm(21, 48))).toBeLessThan(6);
    const winter = normal(sunTimes(355, madrid, 60));
    expect(Math.abs(winter.rise - hm(8, 34))).toBeLessThan(6);
    expect(Math.abs(winter.set - hm(17, 53))).toBeLessThan(6);
  });

  it('turn the seasons round south of the equator', () => {
    // Buenos Aires on 21 June (-3h): 08:00 and 17:50.
    const june = normal(sunTimes(172, placeFor('America/Argentina/Buenos_Aires', -180), -180));
    expect(Math.abs(june.rise - hm(8, 0))).toBeLessThan(6);
    expect(Math.abs(june.set - hm(17, 50))).toBeLessThan(6);
  });

  it('know the midnight sun and the polar night', () => {
    const tromso = { lat: 69.6, lon: 19 };
    expect(sunTimes(172, tromso, 120).kind).toBe('polarDay');
    expect(sunTimes(355, tromso, 60).kind).toBe('polarNight');
  });

  it('fall back to the meridian of the clock for an unknown zone', () => {
    expect(placeFor('Etc/Unknown', 120)).toEqual({ lat: 40, lon: 30 });
    expect(placeFor(undefined, -300)).toEqual({ lat: 40, lon: -75 });
  });
});

describe('the sky at a moment', () => {
  const times = { kind: 'normal', rise: hm(7, 0), set: hm(19, 0) } as const;

  it('is day between sunrise and sunset, with the sun across in proportion', () => {
    expect(skyAt(hm(13, 0), times)).toEqual({ day: true, progress: 0.5, glow: 0 });
    expect(skyAt(hm(7, 0), times).day).toBe(true);
    expect(skyAt(hm(19, 0), times).day).toBe(false);
  });

  it('carries the moon across the night, past midnight', () => {
    expect(skyAt(hm(1, 0), times)).toMatchObject({ day: false, progress: 0.5 });
    expect(skyAt(hm(19, 0), times).progress).toBe(0);
    expect(skyAt(hm(6, 59), times).progress).toBeCloseTo(1, 2);
  });

  it('glows around sunrise and sunset, and not at noon or midnight', () => {
    expect(skyAt(hm(19, 0), times).glow).toBe(1);
    expect(skyAt(hm(19, 0) - TWILIGHT_MIN / 2, times).glow).toBeCloseTo(0.5);
    expect(skyAt(hm(7, 0) + TWILIGHT_MIN, times).glow).toBe(0);
    expect(skyAt(hm(0, 0), times).glow).toBe(0);
  });

  it('reads the clock it is given', () => {
    // A local date: the machine's own time zone, whatever it is, at noon in midsummer is day.
    expect(skyNow(new Date(2026, 5, 21, 13, 30), 'Europe/Madrid').day).toBe(true);
  });
});

describe('the arc', () => {
  const arc = { cx: 200, rx: 200, base: 150, ry: 120 };

  it('rises on the left, tops in the middle and sets on the right', () => {
    expect(arcPoint(0, arc)).toEqual({ x: 0, y: 150 });
    const top = arcPoint(0.5, arc);
    expect(top.x).toBeCloseTo(200);
    expect(top.y).toBeCloseTo(30);
    expect(arcPoint(1, arc).x).toBeCloseTo(400);
  });

  it('rises steeply when asked, with the same feet and top', () => {
    const steep = { ...arc, lift: 0.5 };
    expect(arcPoint(0.15, steep).y).toBeLessThan(arcPoint(0.15, arc).y);
    expect(arcPoint(0.5, steep).y).toBeCloseTo(30);
    expect(arcPoint(0, steep).y).toBeCloseTo(150);
  });
});
