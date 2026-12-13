import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/lib/core/levels';
import { BOT_DROPS, BOT_SHAPES } from '../../src/lib/ui/bots';

describe('what a mated bot lets fall', () => {
  it('every rung of the ladder drops something', () => {
    for (const { id } of LEVELS) expect(BOT_DROPS[id]).toBeDefined();
  });

  it('drops parts of its own figure, each once, never its plinth or stem', () => {
    for (const { id } of LEVELS) {
      const { parts, origin } = BOT_DROPS[id];
      const shapes = BOT_SHAPES[id];
      expect(parts.length).toBeGreaterThan(0);
      expect(new Set(parts).size).toBe(parts.length);
      for (const i of parts) {
        expect(i).toBeGreaterThanOrEqual(2);
        expect(i).toBeLessThan(shapes.length);
      }
      // The pivot lies within the figure's drawing.
      expect(origin[0]).toBeGreaterThanOrEqual(0);
      expect(origin[0]).toBeLessThanOrEqual(100);
      expect(origin[1]).toBeGreaterThanOrEqual(0);
      expect(origin[1]).toBeLessThanOrEqual(120);
    }
  });

  it('keeps the eyes: the face must still show the defeat', () => {
    for (const { id } of LEVELS) {
      for (const i of BOT_DROPS[id].parts) expect(BOT_SHAPES[id][i]![0]).not.toBe('eye');
    }
  });
});
