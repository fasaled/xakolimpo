import type { BufferGeometry } from 'three';
import type { Color, PieceType } from '../core/types';
import { SIDES, type SidePalette } from './palette';
import { meshVoxels, VoxelGrid } from './voxel';

/**
 * Voxel pieces, art direction A (PLAN.md §4): Olympus (marble and gold) against the
 * Underworld (obsidian, Styx fire and bronze). Each piece is a simplified Staunton
 * silhouette built from a lathe profile; the mythological details stay small so the
 * chess shape always reads first. "Front" is -Z in the grid: pieces face the enemy.
 */

export const VOXEL = 0.062;
const W = 13; // grid width/depth: 13 voxels ≈ 0.8 of a square
const C = 6; // centre cell

type Role = 'b' | 's' | 't';
type Layer = readonly [radius: number, role: Role];

const roleColor = (p: SidePalette, r: Role) => (r === 'b' ? p.body : r === 's' ? p.shade : p.trim);

function lathe(g: VoxelGrid, y0: number, layers: readonly Layer[], p: SidePalette): number {
  layers.forEach(([r, role], i) => g.disc(y0 + i, r, roleColor(p, role)));
  return y0 + layers.length;
}

/** Gold (or Styx) foot ring, then a shaded band that separates the piece from the square. */
const BASE: readonly Layer[] = [
  [5.5, 't'],
  [5, 's'],
  [4.5, 'b'],
  [4, 's'],
];

/** Angle bucket around the vertical axis, used for flutes, merlons and crown points. */
const bucket = (x: number, z: number, n: number) =>
  Math.floor(((Math.atan2(z - C, x - C) + Math.PI) / (2 * Math.PI)) * n) % n;

function ring(
  g: VoxelGrid,
  y: number,
  outer: number,
  inner: number,
  keep: (x: number, z: number) => boolean,
  color: number,
) {
  for (let x = 0; x < W; x++)
    for (let z = 0; z < W; z++) {
      const d2 = (x - C) ** 2 + (z - C) ** 2;
      if (d2 <= outer * outer + 0.25 && d2 > inner * inner + 0.25 && keep(x, z)) g.set(x, y, z, color);
    }
}

/** Recolours the first filled voxel seen from the front (-Z) in column (x, y). */
function paintFront(g: VoxelGrid, x: number, y: number, color: number) {
  for (let z = 0; z < W; z++)
    if (g.get(x, y, z) !== null) {
      g.set(x, y, z, color);
      return;
    }
}

/** Hoplite: a Corinthian helmet with a T-shaped visor and a crest running front to back. */
function pawn(p: SidePalette): VoxelGrid {
  const g = new VoxelGrid(W, 18, W);
  let y = lathe(g, 0, BASE, p);
  y = lathe(
    g,
    y,
    [
      [3, 'b'],
      [2.5, 'b'],
      [2, 's'],
      [3.5, 't'],
    ],
    p,
  );
  const helmet = y;
  y = lathe(
    g,
    y,
    [
      [2.5, 'b'],
      [3, 'b'],
      [3, 'b'],
      [3, 'b'],
      [2.5, 'b'],
      [1.5, 'b'],
    ],
    p,
  );
  // Visor: a vertical slit and the eye line.
  paintFront(g, C, helmet + 1, p.detail);
  paintFront(g, C, helmet + 2, p.detail);
  for (const x of [C - 1, C, C + 1]) paintFront(g, x, helmet + 3, p.detail);
  // Crest.
  g.box(C, y - 2, C - 3, C, y, C + 3, p.trim);
  g.box(C, y + 1, C - 2, C, y + 1, C + 3, p.trim);
  return g;
}

/** A fluted Doric column topped with merlons. */
function rook(p: SidePalette): VoxelGrid {
  const g = new VoxelGrid(W, 18, W);
  let y = lathe(g, 0, BASE, p);
  for (let i = 0; i < 7; i++) {
    g.disc(y, 3.5, p.body);
    ring(g, y, 3.5, 2.6, (x, z) => bucket(x, z, 12) % 2 === 0, p.shade);
    y++;
  }
  y = lathe(
    g,
    y,
    [
      [4, 't'],
      [4.5, 'b'],
      [4.5, 'b'],
    ],
    p,
  );
  g.disc(y, 2.5, p.shade);
  for (let k = 0; k < 2; k++)
    ring(g, y + k, 4.5, 2.6, (x, z) => bucket(x, z, 8) % 2 === 0, k === 1 ? p.trim : p.body);
  return g;
}

/** White: Pegasus, with a golden mane and folded wings. Black: Hades' steed, with a mane of Styx fire. */
function knight(p: SidePalette, side: Color): VoxelGrid {
  const g = new VoxelGrid(W, 22, W);
  const y = lathe(g, 0, [...BASE, [3.5, 'b']], p);
  g.box(4, y, 5, 8, y + 6, 9, p.body); // neck
  g.box(4, y + 4, 3, 8, y + 9, 7, p.body); // chest leaning forward
  g.box(4, y + 7, 1, 8, y + 11, 6, p.body); // head
  g.box(5, y + 7, 0, 7, y + 9, 1, p.shade); // muzzle
  g.box(4, y + 7, 1, 8, y + 7, 2, null); // jaw line
  g.set(5, y + 8, 0, p.detail); // nostrils
  g.set(7, y + 8, 0, p.detail);
  g.set(4, y + 10, 3, p.detail); // eyes
  g.set(8, y + 10, 3, p.detail);
  g.box(5, y + 12, 5, 5, y + 13, 5, p.body); // ears
  g.box(7, y + 12, 5, 7, y + 13, 5, p.body);
  if (side === 'w') {
    g.box(C, y + 5, 7, C, y + 12, 9, p.trim);
    for (const x of [3, 9]) {
      g.box(x, y + 4, 6, x, y + 7, 9, p.trim);
      g.box(x, y + 8, 8, x, y + 9, 10, p.trim);
      g.box(x, y + 10, 10, x, y + 10, 11, p.trim);
    }
  } else {
    g.box(C, y + 4, 7, C, y + 13, 9, p.trim);
    g.box(C, y + 14, 6, C, y + 15, 7, p.trim);
    g.box(C - 1, y + 9, 9, C + 1, y + 12, 10, p.trim);
    // Bronze bridle.
    g.box(4, y + 9, 2, 4, y + 9, 5, p.accent);
    g.box(8, y + 9, 2, 8, y + 9, 5, p.accent);
  }
  return g;
}

/** The oracle: a tall mitre with a diagonal slit and a small finial. */
function bishop(p: SidePalette): VoxelGrid {
  const g = new VoxelGrid(W, 23, W);
  let y = lathe(g, 0, BASE, p);
  y = lathe(
    g,
    y,
    [
      [3, 'b'],
      [2.5, 'b'],
      [2.5, 'b'],
      [2.5, 'b'],
      [2.5, 'b'],
      [2.5, 's'],
      [3.5, 't'],
    ],
    p,
  );
  const mitreStart = y;
  y = lathe(
    g,
    y,
    [
      [2.5, 'b'],
      [3, 'b'],
      [3.5, 'b'],
      [3.5, 'b'],
      [3.5, 'b'],
      [3, 'b'],
      [2.5, 'b'],
      [2, 'b'],
      [1, 'b'],
    ],
    p,
  );
  // The mitre's diagonal slit, cut into the surface only.
  for (let k = 0; k < 6; k++) {
    for (let z = 0; z < W; z++) if (Math.abs(z - C) >= 2) g.set(4 + k, mitreStart + 1 + k, z, null);
  }
  g.box(C, y, C, C, y + 1, C, p.trim);
  return g;
}

/** A diadem of points above a slender body, with a jewel on top. */
function queen(p: SidePalette): VoxelGrid {
  const g = new VoxelGrid(W, 26, W);
  let y = lathe(g, 0, BASE, p);
  y = lathe(
    g,
    y,
    [
      [3.5, 'b'],
      [3, 'b'],
      [3, 'b'],
      [2.5, 'b'],
      [2.5, 'b'],
      [2.5, 'b'],
      [2.5, 'b'],
      [2.5, 's'],
      [4, 't'],
    ],
    p,
  );
  y = lathe(
    g,
    y,
    [
      [3, 'b'],
      [3, 'b'],
      [3.5, 'b'],
      [4, 'b'],
      [4.5, 'b'],
    ],
    p,
  );
  for (let k = 0; k < 2; k++) {
    g.disc(y + k, 3, p.body);
    ring(g, y + k, 4.5, 3.1, (x, z) => bucket(x, z, 10) % 2 === 0, p.trim);
  }
  y += 2;
  lathe(
    g,
    y,
    [
      [2.5, 'b'],
      [1.5, 'b'],
      [1, 't'],
      [1, 't'],
    ],
    p,
  );
  return g;
}

/**
 * The tallest piece, with the classic cross on top. White wears a laurel wreath;
 * black a spiked bronze crown.
 */
function king(p: SidePalette, side: Color): VoxelGrid {
  const g = new VoxelGrid(W, 31, W);
  let y = lathe(g, 0, BASE, p);
  y = lathe(
    g,
    y,
    [
      [3.5, 'b'],
      [3, 'b'],
      [3, 'b'],
      [3, 'b'],
      [2.5, 'b'],
      [2.5, 'b'],
      [2.5, 'b'],
      [2.5, 'b'],
      [2.5, 's'],
      [4, 't'],
    ],
    p,
  );
  y = lathe(
    g,
    y,
    [
      [3, 'b'],
      [3, 'b'],
      [3.5, 'b'],
      [4, 'b'],
    ],
    p,
  );
  // Wreath or crown band.
  for (let k = 0; k < 2; k++) {
    g.disc(y + k, 3.5, p.body);
    ring(g, y + k, 4.5, 3.1, (x, z) => (bucket(x, z, 12) + k) % 2 === 0, p.accent);
    ring(g, y + k, 4.5, 3.1, (x, z) => (bucket(x, z, 12) + k) % 2 === 1, p.trim);
  }
  if (side === 'b') ring(g, y + 2, 4.5, 3.6, (x, z) => bucket(x, z, 8) % 2 === 0, p.accent);
  y += 2;
  y = lathe(
    g,
    y,
    [
      [3.5, 'b'],
      [3, 'b'],
      [2, 'b'],
    ],
    p,
  );
  // Cross, three voxels wide so it reads from the front and the side.
  g.box(C - 1, y, C, C + 1, y + 5, C, p.trim);
  g.box(C - 3, y + 3, C, C + 3, y + 3, C, p.trim);
  g.box(C, y, C - 1, C, y + 5, C + 1, p.trim);
  return g;
}

const BUILDERS: Record<PieceType, (p: SidePalette, side: Color) => VoxelGrid> = {
  p: pawn,
  r: rook,
  n: knight,
  b: bishop,
  q: queen,
  k: king,
};

const cache = new Map<string, BufferGeometry>();

/** Shared, cached geometry for a piece. Do not dispose the result directly. */
export function pieceGeometry(type: PieceType, color: Color): BufferGeometry {
  const key = `${color}${type}`;
  let geometry = cache.get(key);
  if (!geometry) {
    geometry = meshVoxels(BUILDERS[type](SIDES[color], color), { voxelSize: VOXEL, jitter: 0.04 });
    cache.set(key, geometry);
  }
  return geometry;
}

export function disposePieceGeometries(): void {
  for (const g of cache.values()) g.dispose();
  cache.clear();
}
