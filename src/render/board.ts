import {
  BoxGeometry,
  CanvasTexture,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  NearestFilter,
  SRGBColorSpace,
  type Texture,
} from 'three';
import { createRng } from '../engine/rng';
import { PALETTE } from './palette';
import { COORD_GLYPHS, type Glyph } from './glyphs';
import { meshVoxels, VoxelGrid } from './voxel';

/**
 * World layout: square (file f, rank r) is centred at x = f - 3.5, z = 3.5 - r,
 * so white's first rank is nearest +Z. Tiles' top surface is y = 0.
 */
export const squareCenter = (file: number, rank: number) => ({ x: file - 3.5, z: 3.5 - rank });

function noiseTexture(size: number, seed: number, min: number, max: number): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rng = createRng(seed);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const v = Math.round(255 * (min + (max - min) * rng()));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 1, 1);
    }
  const texture = new CanvasTexture(canvas);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Vertical sky gradient used as the scene background. */
export function skyTexture(top: number, bottom: number): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 2;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, `#${new Color(top).getHexString()}`);
  gradient.addColorStop(1, `#${new Color(bottom).getHexString()}`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 2, 256);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function frameAndPlinth(): VoxelGrid {
  // 0.125-unit voxels: 64 for the board, 4 per side of frame, 4 more for steps.
  const N = 80;
  const g = new VoxelGrid(N, 8, N);
  g.box(0, 0, 0, N - 1, 1, N - 1, PALETTE.plinth);
  g.box(2, 2, 2, N - 3, 3, N - 3, PALETTE.plinth);
  g.box(4, 4, 4, N - 5, 7, N - 5, PALETTE.frame);
  g.box(8, 6, 8, N - 9, 7, N - 9, null); // the tiles sit here
  // Greek key band on the frame's outer faces, between two gold lines; the top line
  // also edges the frame's upper surface, where the coordinates are.
  for (let u = 4; u < N - 4; u++) {
    for (let v = 0; v < 4; v++) {
      const on = v === 0 || v === 3 || (v === 2 ? u % 4 < 2 : (u + 2) % 4 < 2);
      const color = on ? PALETTE.gold : PALETTE.frameEdge;
      g.set(u, 4 + v, 4, color);
      g.set(u, 4 + v, N - 5, color);
      g.set(4, 4 + v, u, color);
      g.set(N - 5, 4 + v, u, color);
    }
  }
  return g;
}

/**
 * Raised file and rank labels on the frame, like a real board: files along the near
 * and far edges, ranks along the left and right, each upright for the player nearest.
 */
function coordinates(): VoxelGrid {
  const step = 0.0625;
  const n = 144; // covers -4.5..4.5
  const g = new VoxelGrid(n, 1, n);
  const cell = (w: number) => Math.floor((w + 4.5) / step);
  const stamp = (glyph: Glyph, wx: number, wz: number, flipped: boolean) => {
    const cx = cell(wx);
    const cz = cell(wz);
    glyph.forEach((row, r) =>
      [...row].forEach((ch, c) => {
        if (ch !== '#') return;
        // Seen from +Z (white), "up" on screen is -Z; black sees it turned 180°.
        const x = flipped ? cx + 1 - c : cx - 1 + c;
        const z = flipped ? cz + 2 - r : cz - 2 + r;
        g.set(x, 0, z, PALETTE.coordinates);
      }),
    );
  };
  for (let i = 0; i < 8; i++) {
    const file = COORD_GLYPHS['abcdefgh'[i]!]!;
    const rank = COORD_GLYPHS[String(i + 1)]!;
    const { x } = squareCenter(i, 0);
    const { z } = squareCenter(0, i);
    stamp(file, x, 4.25, false);
    stamp(file, x, -4.25, true);
    stamp(rank, -4.25, z, false);
    stamp(rank, 4.25, z, true);
  }
  return g;
}

function cloud(seed: number): VoxelGrid {
  const rng = createRng(seed);
  const g = new VoxelGrid(14, 5, 9);
  const puffs = 4 + Math.floor(rng() * 3);
  for (let i = 0; i < puffs; i++) {
    const cx = 2 + rng() * 10;
    const cz = 2 + rng() * 5;
    const r = 1.5 + rng() * 2;
    for (let x = 0; x < 14; x++)
      for (let y = 0; y < 5; y++)
        for (let z = 0; z < 9; z++)
          if ((x - cx) ** 2 + ((y - 1) * 1.6) ** 2 + (z - cz) ** 2 <= r * r) g.set(x, y, z, PALETTE.cloud);
  }
  return g;
}

export interface BoardWorld {
  group: Group;
  tiles: InstancedMesh;
  dispose(): void;
}

export function buildBoardWorld(): BoardWorld {
  const group = new Group();
  const disposables: { dispose(): void }[] = [];

  const plinthGeometry = meshVoxels(frameAndPlinth(), { voxelSize: 0.125, jitter: 0.035 });
  const voxelMaterial = new MeshLambertMaterial({ vertexColors: true });
  const plinth = new Mesh(plinthGeometry, voxelMaterial);
  plinth.position.y = -1;
  plinth.receiveShadow = true;
  group.add(plinth);
  const coordsGeometry = meshVoxels(coordinates(), { voxelSize: 0.0625, jitter: 0 });
  const coords = new Mesh(coordsGeometry, voxelMaterial);
  coords.scale.y = 0.5; // a low relief
  group.add(coords);
  disposables.push(plinthGeometry, coordsGeometry, voxelMaterial);

  const tileTexture = noiseTexture(16, 7, 0.86, 1);
  const tileGeometry = new BoxGeometry(1, 0.25, 1);
  tileGeometry.translate(0, -0.125, 0);
  const tileMaterial = new MeshLambertMaterial({ map: tileTexture });
  const tiles = new InstancedMesh(tileGeometry, tileMaterial, 64);
  tiles.receiveShadow = true;
  const m = new Matrix4();
  const light = new Color(PALETTE.squareLight);
  const dark = new Color(PALETTE.squareDark);
  for (let rank = 0; rank < 8; rank++)
    for (let file = 0; file < 8; file++) {
      const i = rank * 8 + file;
      const { x, z } = squareCenter(file, rank);
      // Rotating each tile's texture breaks up the repetition.
      m.makeRotationY(((file * 3 + rank * 5) % 4) * (Math.PI / 2)).setPosition(x, 0, z);
      tiles.setMatrixAt(i, m);
      tiles.setColorAt(i, (file + rank) % 2 === 0 ? dark : light);
    }
  group.add(tiles);
  disposables.push(tileTexture, tileGeometry, tileMaterial);

  const cloudMaterial = new MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.95 });
  disposables.push(cloudMaterial);
  const rng = createRng(2026);
  for (let i = 0; i < 9; i++) {
    const geometry = meshVoxels(cloud(100 + i), { voxelSize: 0.45, jitter: 0.03 });
    disposables.push(geometry);
    const mesh = new Mesh(geometry, cloudMaterial);
    const angle = (i / 9) * Math.PI * 2 + rng() * 0.4;
    const radius = 7.5 + rng() * 6;
    mesh.position.set(Math.cos(angle) * radius, -3.2 - rng() * 2.2, Math.sin(angle) * radius);
    mesh.rotation.y = rng() * Math.PI;
    group.add(mesh);
  }

  return {
    group,
    tiles,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
