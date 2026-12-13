import { describe, expect, it } from 'vitest';
import { project, unproject } from '../../src/lib/ui/projection';

const tilt = { size: 400, angle: 34, distance: 1000 };

describe('perspective projection', () => {
  it('keeps the near edge in place and shrinks the far one', () => {
    expect(project(tilt, 0, 400)).toEqual({ x: 0, y: 400 });
    const farLeft = project(tilt, 0, 0);
    const farRight = project(tilt, 400, 0);
    expect(farRight.x - farLeft.x).toBeLessThan(400);
    expect(farLeft.y).toBeGreaterThan(0);
  });

  it('turns screen points back into board points', () => {
    for (const [x, y] of [
      [10, 10],
      [200, 120],
      [390, 395],
      [55, 300],
    ] as const) {
      const p = project(tilt, x, y);
      const back = unproject(tilt, p.x, p.y);
      expect(back.x).toBeCloseTo(x, 6);
      expect(back.y).toBeCloseTo(y, 6);
    }
  });

  it('is the identity when flat', () => {
    expect(unproject({ ...tilt, angle: 0 }, 123, 45)).toEqual({ x: 123, y: 45 });
  });
});

describe('footprint', () => {
  it('is the tilted height plus room for the back row', async () => {
    const { footprint } = await import('../../src/lib/ui/projection');
    expect(footprint()).toBeGreaterThan(0.6);
    expect(footprint()).toBeLessThan(0.9);
  });
});
