/**
 * The perspective view tilts the board with `transform: perspective(d) rotateX(θ)` around the
 * middle of its near edge. These map between the board's own flat coordinates (px, from its
 * top-left corner, before the transform) and where they land on screen (px, same origin), so
 * taps and drags can be turned back into squares.
 */
export interface Tilt {
  /** Board side, px. */
  size: number;
  /** Tilt, in degrees: 0 is the flat board. */
  angle: number;
  /** Perspective distance, px. */
  distance: number;
}

/** Where a point of the flat board appears on screen. */
export function project(t: Tilt, x: number, y: number): { x: number; y: number } {
  const ox = t.size / 2;
  const oy = t.size;
  const a = (t.angle * Math.PI) / 180;
  const dy = y - oy;
  // rotateX sends the far side (dy < 0) away from the viewer, to z = dy·sin θ < 0; perspective
  // then divides by w = 1 − z/d, which is above 1 there, so the far side shrinks.
  const w = 1 - (dy * Math.sin(a)) / t.distance;
  return { x: ox + (x - ox) / w, y: oy + (dy * Math.cos(a)) / w };
}

/** The point of the flat board under a point of the screen (the inverse of `project`). */
export function unproject(t: Tilt, sx: number, sy: number): { x: number; y: number } {
  const ox = t.size / 2;
  const oy = t.size;
  const a = (t.angle * Math.PI) / 180;
  const s = Math.sin(a);
  const c = Math.cos(a);
  const Y = sy - oy;
  // From Y = dy·c / w with w = 1 − dy·s/d:  dy = Y / (c + Y·s/d).
  const dy = Y / (c + (Y * s) / t.distance);
  const w = 1 - (dy * s) / t.distance;
  return { x: ox + (sx - ox) * w, y: oy + dy };
}

/** The perspective view: how far the board leans back, and the viewer's distance in board sides. */
export const TILT_DEG = 30;
export const DEPTH = 2.6;
/** Room above the far edge for the back-row pieces standing up, in board sides. */
const HEADROOM = 0.08;

/** Height of the tilted board on screen, as a share of its side (pieces included). */
export function footprint(): number {
  const far = project({ size: 1, angle: TILT_DEG, distance: DEPTH }, 0, 0);
  return 1 - far.y + HEADROOM;
}
