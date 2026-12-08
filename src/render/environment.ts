import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Points,
  PointsMaterial,
} from 'three';
import { createRng } from '../engine/rng';
import { PALETTE } from './palette';
import { meshVoxels, VoxelGrid } from './voxel';

/**
 * Scenery around the board (PLAN.md §4, direction A): floating islands with temple ruins,
 * braziers burning gold fire on Olympus' side and Styx fire on the Underworld's, drifting
 * motes of light and, at night, stars. Everything stays outside the board's footprint so
 * it never hides a piece.
 */

function island(seed: number): VoxelGrid {
  const rng = createRng(seed);
  const R = 7;
  const g = new VoxelGrid(2 * R + 1, 9, 2 * R + 1);
  for (let layer = 0; layer < 9; layer++) {
    const y = 8 - layer;
    const radius = R * (1 - layer / 10) ** 1.6 - (layer > 0 ? rng() * 0.8 : 0);
    for (let x = 0; x <= 2 * R; x++)
      for (let z = 0; z <= 2 * R; z++) {
        const d = Math.hypot(x - R, z - R) + rng() * 0.9;
        if (d > radius) continue;
        const color = layer === 0 ? PALETTE.grass : rng() < 0.3 ? PALETTE.rockDark : PALETTE.rock;
        g.set(x, y, z, color);
      }
  }
  return g;
}

function column(height: number, broken: boolean): VoxelGrid {
  const g = new VoxelGrid(7, height + 3, 7);
  g.box(0, 0, 0, 6, 0, 6, PALETTE.marbleShade);
  for (let y = 1; y <= height; y++) {
    g.disc(y, 2.2, PALETTE.marble);
    for (const [x, z] of [
      [3, 1],
      [1, 3],
      [5, 3],
      [3, 5],
    ] as const)
      g.set(x, y, z, PALETTE.marbleShade);
  }
  if (broken) {
    // A jagged top.
    g.box(2, height, 2, 3, height, 3, null);
    g.set(4, height - 1, 2, null);
  } else {
    g.box(0, height + 1, 0, 6, height + 1, 6, PALETTE.marble);
    g.box(1, height + 2, 1, 5, height + 2, 5, PALETTE.gold);
  }
  return g;
}

function brazier(): VoxelGrid {
  const g = new VoxelGrid(9, 12, 9);
  g.box(2, 0, 2, 6, 0, 6, PALETTE.bronze);
  g.box(3, 1, 3, 5, 6, 5, PALETTE.bronze);
  g.box(2, 5, 2, 6, 5, 6, PALETTE.goldDeep);
  g.disc(7, 2.5, PALETTE.bronze);
  g.disc(8, 3.5, PALETTE.bronze);
  g.disc(9, 4, PALETTE.goldDeep);
  g.disc(9, 3, 0x3a2a2a); // coals
  return g;
}

function flame(core: number, outer: number, seed: number): VoxelGrid {
  const rng = createRng(seed);
  const g = new VoxelGrid(7, 9, 7);
  for (let y = 0; y < 9; y++) {
    const r = 2.8 * (1 - y / 9) + rng() * 0.6;
    for (let x = 0; x < 7; x++)
      for (let z = 0; z < 7; z++) {
        const d = Math.hypot(x - 3, z - 3);
        if (d > r) continue;
        g.set(x, y, z, d < r * 0.5 && y < 6 ? core : outer);
      }
  }
  return g;
}

export interface Environment {
  group: Group;
  /** Animates flames and motes; only called while the scene is already animating. */
  update(now: number): void;
  setNight(night: boolean): void;
  dispose(): void;
}

export function buildEnvironment(): Environment {
  const group = new Group();
  const disposables: { dispose(): void }[] = [];
  const lit = new MeshLambertMaterial({ vertexColors: true });
  const glow = new MeshBasicMaterial({ vertexColors: true, fog: false });
  disposables.push(lit, glow);
  const rng = createRng(77);

  const add = (grid: VoxelGrid, size: number, material: Material = lit) => {
    const geometry = meshVoxels(grid, { voxelSize: size, jitter: 0.04 });
    disposables.push(geometry);
    return new Mesh(geometry, material);
  };

  // Islands with ruins, in a wide ring below the board.
  const spots = [
    { angle: 0.6, radius: 11, y: -4.2, ruin: 'temple' },
    { angle: 2.3, radius: 12.5, y: -5.5, ruin: 'broken' },
    { angle: 3.7, radius: 10.5, y: -3.6, ruin: 'pair' },
    { angle: 5.2, radius: 12, y: -5, ruin: 'broken' },
  ] as const;
  spots.forEach((spot, i) => {
    const holder = new Group();
    holder.position.set(Math.cos(spot.angle) * spot.radius, spot.y, Math.sin(spot.angle) * spot.radius);
    holder.rotation.y = rng() * Math.PI * 2;
    const land = add(island(300 + i), 0.32);
    land.position.y = -9 * 0.32;
    holder.add(land);
    const columns: [number, number, number, boolean][] =
      spot.ruin === 'temple'
        ? [
            [-1.2, -0.8, 14, false],
            [0, -0.8, 14, false],
            [1.2, -0.8, 14, false],
            [-1.2, 0.8, 9, true],
          ]
        : spot.ruin === 'pair'
          ? [
              [-0.7, 0, 12, false],
              [0.7, 0, 7, true],
            ]
          : [[0, 0, 6 + Math.floor(rng() * 5), true]];
    for (const [x, z, h, broken] of columns) {
      const mesh = add(column(h, broken), 0.15);
      mesh.position.set(x, 0, z);
      holder.add(mesh);
    }
    group.add(holder);
  });

  // Braziers beside the far and near corners: gold fire for white, Styx fire for black.
  const flames: Mesh[] = [];
  for (const [x, z] of [
    [-5.7, 5.7],
    [5.7, 5.7],
    [-5.7, -5.7],
    [5.7, -5.7],
  ] as const) {
    const white = z > 0;
    const stand = add(brazier(), 0.11);
    stand.position.set(x, -1, z);
    group.add(stand);
    const fire = add(
      white
        ? flame(PALETTE.gold, 0xff8a1f, Math.abs(x * 10))
        : flame(PALETTE.styx, 0x7b5cff, Math.abs(x * 11)),
      0.1,
      glow,
    );
    fire.position.set(x, -1 + 10 * 0.11, z);
    group.add(fire);
    flames.push(fire);
  }

  // Motes of light (menu backdrop only: they drift while the camera orbits).
  const moteCount = 70;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSeeds = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const a = rng() * Math.PI * 2;
    const r = 2 + rng() * 7;
    motePositions.set([Math.cos(a) * r, rng() * 4, Math.sin(a) * r], i * 3);
    moteSeeds[i] = rng() * 100;
  }
  const moteGeometry = new BufferGeometry();
  moteGeometry.setAttribute('position', new BufferAttribute(motePositions, 3));
  const moteMaterial = new PointsMaterial({
    color: PALETTE.gold,
    size: 0.09,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const motes = new Points(moteGeometry, moteMaterial);
  group.add(motes);
  disposables.push(moteGeometry, moteMaterial);

  // Stars on a dome, shown at night.
  const starCount = 260;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const a = rng() * Math.PI * 2;
    const h = 0.15 + rng() * 0.85;
    const r = Math.sqrt(1 - h * h);
    starPositions.set([Math.cos(a) * r * 45, h * 45 - 6, Math.sin(a) * r * 45], i * 3);
  }
  const starGeometry = new BufferGeometry();
  starGeometry.setAttribute('position', new BufferAttribute(starPositions, 3));
  const starMaterial = new PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false });
  const stars = new Points(starGeometry, starMaterial);
  stars.visible = false;
  group.add(stars);
  disposables.push(starGeometry, starMaterial);

  const base = Float32Array.from(motePositions);
  return {
    group,
    update(now) {
      const t = now / 1000;
      flames.forEach((f, i) => {
        f.scale.set(1, 1 + 0.12 * Math.sin(t * 7 + i * 1.7) + 0.05 * Math.sin(t * 13 + i), 1);
      });
      const pos = moteGeometry.attributes.position as BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        const s = moteSeeds[i]!;
        pos.setXYZ(
          i,
          base[i * 3]! + Math.sin(t * 0.3 + s) * 0.3,
          base[i * 3 + 1]! + ((t * 0.15 + s) % 4),
          base[i * 3 + 2]! + Math.cos(t * 0.25 + s) * 0.3,
        );
      }
      pos.needsUpdate = true;
    },
    setNight(night) {
      stars.visible = night;
      moteMaterial.color.setHex(night ? PALETTE.styx : PALETTE.gold);
    },
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
