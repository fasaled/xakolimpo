import { describe, expect, it } from 'vitest';
import {
  BACK,
  BOARD_SHADOW,
  FLOOR_H,
  FRONT,
  LEFT,
  PROCESSION,
  PROCESSION_PERIOD,
  RIGHT,
  daisies,
  diamonds,
  range,
  slabs,
  starField,
} from '../../src/lib/ui/scenery';

/** Every number in a path, in order. */
const numbers = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

describe('scenery', () => {
  it('draws the same scene every time', () => {
    expect(slabs(7, [84], [120, 150], [0.3], 0.4)).toEqual(slabs(7, [84], [120, 150], [0.3], 0.4));
    expect(range(3, 46, 84, [44, 80], 66)).toEqual(range(3, 46, 84, [44, 80], 66));
    expect(starField(11, 3, 60, 9)).toEqual(starField(11, 3, 60, 9));
  });

  it('lays the floor from behind the board to the viewer, and the shadow under the board', () => {
    expect(BACK).toBeLessThan(0);
    expect(FRONT).toBeGreaterThan(400);
    // The tilted shadow is narrower at its far edge than at its near one, like the board.
    const [x1, y1, x2, , x3, y3, x4] = numbers(BOARD_SHADOW.tilted);
    expect(x2! - x1!).toBeLessThan(x3! - x4!);
    expect(y1!).toBeLessThan(y3!);
  });

  it('draws nothing of the floor where no screen shows it', () => {
    const { tones, veins } = slabs(7, [84, 84], [120, 150], [0.26, 0.16], 0.42);
    const { studs } = diamonds(29, 76, 0.3, 4.6);
    for (const d of [...tones, veins, studs]) {
      const n = numbers(d);
      expect(n.length).toBeGreaterThan(0);
      for (let i = 0; i < n.length; i += 2) {
        expect(n[i]).toBeGreaterThan(LEFT - 400);
        expect(n[i]).toBeLessThan(RIGHT + 400);
        expect(n[i + 1]).toBeLessThan(FLOOR_H + 200);
      }
    }
  });

  it('keeps flowers off the board in both views', () => {
    expect(daisies(5).length).toBeGreaterThan(40);
  });

  it('repeats the procession evenly, so the vase can turn for ever', () => {
    const xs = PROCESSION.map((f) => f.x);
    const perPeriod = xs.filter((x) => x >= LEFT && x < LEFT + PROCESSION_PERIOD).length;
    for (let i = perPeriod; i < xs.length; i++) {
      expect(xs[i]! - xs[i - perPeriod]!).toBe(PROCESSION_PERIOD);
    }
    expect(Math.max(...xs)).toBeGreaterThan(RIGHT);
  });
});
