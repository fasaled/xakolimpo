export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
export const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
};

interface Tween {
  start: number;
  duration: number;
  update: (t: number) => void;
  resolve: () => void;
}

/** Minimal tween runner driven by the scene's render loop. */
export class Tweens {
  private active: Tween[] = [];

  /**
   * @param onAdd Called whenever a tween is queued, so an on-demand render loop wakes up even
   *   when the tween is added from a promise callback after the current frame has finished.
   */
  constructor(private readonly onAdd: () => void = () => {}) {}

  get busy(): boolean {
    return this.active.length > 0;
  }

  /** Runs `update` with t in [0, 1]. A zero duration applies the end state immediately. */
  add(now: number, duration: number, update: (t: number) => void, delay = 0): Promise<void> {
    if (duration <= 0 && delay <= 0) {
      update(1);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.active.push({ start: now + delay, duration: Math.max(1, duration), update, resolve });
      this.onAdd();
    });
  }

  step(now: number): void {
    const still: Tween[] = [];
    for (const tween of this.active) {
      if (now < tween.start) {
        still.push(tween);
        continue;
      }
      const t = Math.min(1, (now - tween.start) / tween.duration);
      tween.update(t);
      if (t < 1) still.push(tween);
      else tween.resolve();
    }
    this.active = still;
  }

  /** Jumps every tween to its end state. */
  finishAll(): void {
    const all = this.active;
    this.active = [];
    for (const tween of all) {
      tween.update(1);
      tween.resolve();
    }
  }
}
