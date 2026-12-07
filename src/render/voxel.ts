import { BufferAttribute, BufferGeometry, Color } from 'three';

/**
 * A dense voxel grid. Each cell holds 0 (empty) or an sRGB color + 1
 * (so that black is still a filled voxel).
 */
export class VoxelGrid {
  readonly cells: Uint32Array;

  constructor(
    readonly sx: number,
    readonly sy: number,
    readonly sz: number,
  ) {
    this.cells = new Uint32Array(sx * sy * sz);
  }

  private index(x: number, y: number, z: number): number {
    return x + this.sx * (z + this.sz * y);
  }

  inside(x: number, y: number, z: number): boolean {
    return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz;
  }

  set(x: number, y: number, z: number, color: number | null): void {
    if (!this.inside(x, y, z)) return;
    this.cells[this.index(x, y, z)] = color === null ? 0 : color + 1;
  }

  /** Color at a cell, or null if empty or outside. */
  get(x: number, y: number, z: number): number | null {
    if (!this.inside(x, y, z)) return null;
    const v = this.cells[this.index(x, y, z)]!;
    return v === 0 ? null : v - 1;
  }

  /** Fills a horizontal disc centred on the grid's XZ centre. */
  disc(y: number, radius: number, color: number): void {
    const cx = (this.sx - 1) / 2;
    const cz = (this.sz - 1) / 2;
    for (let x = 0; x < this.sx; x++) {
      for (let z = 0; z < this.sz; z++) {
        if ((x - cx) ** 2 + (z - cz) ** 2 <= radius * radius + 0.25) this.set(x, y, z, color);
      }
    }
  }

  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: number | null): void {
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, y, z, color);
  }
}

// Face definitions: normal, 4 corner offsets (counter-clockwise seen from outside), shade.
const FACES = [
  {
    n: [1, 0, 0],
    c: [
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
      [1, 0, 1],
    ],
    shade: 0.86,
  },
  {
    n: [-1, 0, 0],
    c: [
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
      [0, 0, 0],
    ],
    shade: 0.86,
  },
  {
    n: [0, 1, 0],
    c: [
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
      [0, 1, 0],
    ],
    shade: 1,
  },
  {
    n: [0, -1, 0],
    c: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
    shade: 0.6,
  },
  {
    n: [0, 0, 1],
    c: [
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
      [0, 0, 1],
    ],
    shade: 0.93,
  },
  {
    n: [0, 0, -1],
    c: [
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
      [1, 0, 0],
    ],
    shade: 0.93,
  },
] as const;

/** Deterministic per-voxel hash in [0, 1). */
function hash3(x: number, y: number, z: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export interface MeshOptions {
  voxelSize: number;
  /** Brightness variation per voxel, for a hand-made pixel-art look. */
  jitter?: number;
}

/**
 * Builds a geometry with only the faces between filled and empty cells.
 * Colors are baked per vertex (with a little shading per face direction so the
 * shape reads even under flat light). The model is centred on X/Z and sits on y = 0.
 */
export function meshVoxels(grid: VoxelGrid, { voxelSize, jitter = 0.05 }: MeshOptions): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const color = new Color();
  const ox = grid.sx / 2;
  const oz = grid.sz / 2;

  for (let y = 0; y < grid.sy; y++) {
    for (let z = 0; z < grid.sz; z++) {
      for (let x = 0; x < grid.sx; x++) {
        const c = grid.get(x, y, z);
        if (c === null) continue;
        const variation = 1 + (hash3(x, y, z) - 0.5) * 2 * jitter;
        for (const face of FACES) {
          if (grid.get(x + face.n[0], y + face.n[1], z + face.n[2]) !== null) continue;
          const base = positions.length / 3;
          color.setHex(c); // converts sRGB to the linear working space
          const k = face.shade * variation;
          for (const corner of face.c) {
            positions.push(
              (x + corner[0] - ox) * voxelSize,
              (y + corner[1]) * voxelSize,
              (z + corner[2] - oz) * voxelSize,
            );
            normals.push(face.n[0], face.n[1], face.n[2]);
            colors.push(color.r * k, color.g * k, color.b * k);
          }
          indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      }
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  geometry.setIndex(indices);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
