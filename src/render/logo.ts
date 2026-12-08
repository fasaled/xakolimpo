import { Mesh, MeshBasicMaterial } from 'three';
import { LOGO_GLYPHS } from './glyphs';
import { PALETTE } from './palette';
import { meshVoxels, VoxelGrid } from './voxel';

const WORD = 'XAKOLIMPO';

/**
 * The «Xakolimpo» wordmark built from voxels (PLAN.md §4 bis): gold letters on an
 * obsidian outline. Unlit, so its colours stay constant while the camera orbits.
 * Returns a mesh one unit wide, centred on the origin and facing +Z.
 */
export function buildLogo(): { mesh: Mesh; aspect: number; dispose(): void } {
  const glyphs = [...WORD].map((ch) => LOGO_GLYPHS[ch]!);
  // Letters are 2 voxels apart so their outlines don't merge; plus a 1-voxel outline margin.
  const width = glyphs.reduce((w, g) => w + g[0]!.length + 2, -2) + 2;
  const height = 7 + 2;
  const depth = 3;
  const g = new VoxelGrid(width, height, depth);
  let x0 = 1;
  for (const glyph of glyphs) {
    glyph.forEach((row, r) =>
      [...row].forEach((ch, c) => {
        if (ch !== '#') return;
        const x = x0 + c;
        const y = height - 2 - r;
        g.set(x, y, 2, PALETTE.gold);
        g.set(x, y, 1, PALETTE.goldDeep);
        // Outline: the back layer, grown by one voxel in every direction.
        for (let dx = -1; dx <= 1; dx++)
          for (let dy = -1; dy <= 1; dy++) g.set(x + dx, y + dy, 0, PALETTE.obsidian);
      }),
    );
    x0 += glyph[0]!.length + 2;
  }
  const voxel = 1 / width;
  const geometry = meshVoxels(g, { voxelSize: voxel, jitter: 0.05 });
  geometry.translate(0, -(height * voxel) / 2, 0);
  const material = new MeshBasicMaterial({ vertexColors: true, fog: false });
  const mesh = new Mesh(geometry, material);
  mesh.renderOrder = 10;
  return {
    mesh,
    aspect: width / height,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
