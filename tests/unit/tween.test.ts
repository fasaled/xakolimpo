import { describe, expect, it } from 'vitest';
import { Tweens } from '../../src/render/tween';

describe('Tweens', () => {
  it('wakes the render loop for tweens chained after another one finishes', async () => {
    let wakeups = 0;
    const tweens = new Tweens(() => wakeups++);
    let chainedDone = false;
    void tweens
      .add(0, 100, () => {})
      .then(() => tweens.add(100, 50, () => {}))
      .then(() => (chainedDone = true));
    expect(wakeups).toBe(1);

    tweens.step(100); // first tween ends; the chained one is queued in a microtask
    expect(tweens.busy).toBe(false);
    await Promise.resolve();
    await Promise.resolve();
    expect(wakeups).toBe(2);
    expect(tweens.busy).toBe(true);

    tweens.step(150);
    await Promise.resolve();
    await Promise.resolve();
    expect(chainedDone).toBe(true);
  });

  it('applies zero-duration tweens immediately', async () => {
    const tweens = new Tweens();
    let value = 0;
    await tweens.add(0, 0, (t) => (value = t));
    expect(value).toBe(1);
  });
});
