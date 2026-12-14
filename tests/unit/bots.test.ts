import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/lib/core/levels';
import { BOT_DROPS, BOT_SHAPES } from '../../src/lib/ui/bots';
import { BASE } from '../../src/lib/ui/pieces';

describe('what a mated bot lets fall', () => {
  it('every rung of the ladder drops something', () => {
    for (const { id } of LEVELS) expect(BOT_DROPS[id]).toBeDefined();
  });

  it('drops parts of its own figure, never its plinth or stem, about a point of the drawing', () => {
    for (const { id } of LEVELS) {
      const { origin } = BOT_DROPS[id];
      const dropped = BOT_SHAPES[id].filter((shape) => shape[2] === 'drop');
      expect(dropped.length).toBeGreaterThan(0);
      expect(dropped.length).toBeLessThan(BOT_SHAPES[id].length / 2);
      // The pieces' plinth, less its highlight: the characters carry no glints.
      for (const shape of BASE.filter(([role]) => role !== 'glint')) expect(BOT_SHAPES[id]).toContain(shape);
      expect(BOT_SHAPES[id].some(([role]) => role === 'glint')).toBe(false);
      // The pivot lies within the figure's drawing.
      expect(origin[0]).toBeGreaterThanOrEqual(0);
      expect(origin[0]).toBeLessThanOrEqual(100);
      expect(origin[1]).toBeGreaterThanOrEqual(0);
      expect(origin[1]).toBeLessThanOrEqual(120);
    }
  });

  it('keeps the eyes: the face must still show the defeat', () => {
    for (const { id } of LEVELS) {
      for (const [role, , tag] of BOT_SHAPES[id]) if (tag === 'drop') expect(role).not.toBe('eye');
    }
  });
});
