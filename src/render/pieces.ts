import type { BufferGeometry } from 'three';
import type { Color, PieceType } from '../core/types';
import { SIDES, type SidePalette } from './palette';
import { meshVoxels, VoxelGrid } from './voxel';

/**
 * Provisional voxel pieces (v0.1). Each one is a simplified Staunton silhouette
 * built from a lathe profile, with mythological details kept small so the
 * chess shape always reads first. Knights face -Z (towards black's side).
 */

export const VOXEL = 0.058;
const W = 13; // grid width/depth: 13 voxels ≈ 0.75 of a square
const C = 6; // centre cell

type Role = 'b' | 's' | 't';
type Layer = readonly [radius: number, role: Role];

const roleColor = (p: SidePalette, r: Role) => (r === 'b' ? p.body : r === 's' ? p.shade : p.trim);

function lathe(g: VoxelGrid, y0: number, layers: readonly Layer[], p: SidePalette): number {
  layers.forEach(([r, role], i) => g.disc(y0 + i, r, roleColor(p, role)));
  return y0 + layers.length;
}

const BASE: readonly Layer[] = [
  [5.5, 't'],
  [5, 'b'],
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

function pawn(p: SidePalette): VoxelGrid {
  const g = new VoxelGrid(W, 16, W);
  let y = lathe(g, 0, BASE, p);
  y = lathe(
    g,
    y,
    [
      [3, 'b'],
      [2.5, 'b'],
      [2, 'b'],
      [3.5, 't'],
      [2.5, 'b'],
      [3, 'b'],
      [3, 'b'],
      [3, 'b'],
      [2.5, 'b'],
      [1.5, 'b'],
    ],
    p,
  );
  // Hoplite helmet crest, running front to back.
  g.box(C, y - 2, C - 3, C, y, C + 3, p.trim);
  g.box(C, y + 1, C - 1, C, y + 1, C + 2, p.trim);
  return g;
}

function rook(p: SidePalette): VoxelGrid {
  const g = new VoxelGrid(W, 17, W);
  let y = lathe(g, 0, BASE, p);
  // Doric column with flutes.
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

function knight(p: SidePalette, side: Color): VoxelGrid {
  const g = new VoxelGrid(W, 21, W);
  const y = lathe(g, 0, [...BASE, [3.5, 'b']], p);
  const dark = side === 'w' ? 0x1e2a5a : p.trim;
  g.box(4, y, 5, 8, y + 6, 9, p.body); // neck
  g.box(4, y + 4, 3, 8, y + 9, 7, p.body); // chest leaning forward
  g.box(4, y + 7, 1, 8, y + 11, 6, p.body); // head
  g.box(5, y + 7, 0, 7, y + 9, 1, p.shade); // muzzle
  g.box(4, y + 7, 1, 8, y + 7, 2, null); // jaw line
  g.set(4, y + 10, 3, dark); // eyes
  g.set(8, y + 10, 3, dark);
  g.box(5, y + 12, 5, 5, y + 13, 5, p.body); // ears
  g.box(7, y + 12, 5, 7, y + 13, 5, p.body);
  if (side === 'w') {
    // Pegasus: golden mane and small folded wings.
    g.box(C, y + 5, 7, C, y + 12, 9, p.trim);
    for (const x of [3, 9]) {
      g.box(x, y + 4, 6, x, y + 7, 9, p.trim);
      g.box(x, y + 8, 8, x, y + 8, 9, p.trim);
    }
  } else {
    // Steed of Hades: a tall mane of Styx fire.
    g.box(C, y + 4, 7, C, y + 13, 9, p.trim);
    g.box(C, y + 14, 6, C, y + 14, 7, p.trim);
    g.box(C - 1, y + 9, 9, C + 1, y + 12, 10, p.accent);
  }
  return g;
}

function bishop(p: SidePalette): VoxelGrid {
  const g = new VoxelGrid(W, 22, W);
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
      [2.5, 'b'],
      [3.5, 't'],
    ],
    p,
  );
  const mitreStart = y;
  lathe(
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
      [1, 't'],
    ],
    p,
  );
  // The mitre's diagonal slit, cut into the surface only.
  for (let k = 0; k < 6; k++) {
    for (let z = 0; z < W; z++) if (Math.abs(z - C) >= 2) g.set(4 + k, mitreStart + 1 + k, z, null);
  }
  return g;
}

function queen(p: SidePalette): VoxelGrid {
  const g = new VoxelGrid(W, 25, W);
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
      [2.5, 'b'],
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

function king(p: SidePalette): VoxelGrid {
  const g = new VoxelGrid(W, 29, W);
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
      [2.5, 'b'],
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
      [4, 't'],
      [3.5, 'b'],
      [3, 'b'],
      [2, 'b'],
    ],
    p,
  );
  // Cross, three voxels wide so it reads from the front.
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
