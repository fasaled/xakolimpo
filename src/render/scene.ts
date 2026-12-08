import {
  CircleGeometry,
  Color as ThreeColor,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Raycaster,
  RingGeometry,
  Shape,
  ShapeGeometry,
  Path,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
  type Texture,
} from 'three';
import type { Quality } from '../core/settings';
import {
  coordsToSquare,
  squareToCoords,
  type Color,
  type MoveRecord,
  type PieceOnSquare,
  type Square,
} from '../core/types';
import { buildBoardWorld, skyTexture, squareCenter, type BoardWorld } from './board';
import { buildEnvironment, type Environment } from './environment';
import { buildLogo } from './logo';
import { PALETTE } from './palette';
import { disposePieceGeometries, pieceGeometry } from './pieces';
import { easeInOutCubic, easeOutBack, easeOutCubic, Tweens } from './tween';

export interface Highlights {
  selected: Square | null;
  targets: { square: Square; capture: boolean }[];
  lastMove: { from: Square; to: Square } | null;
  check: Square | null;
}

const NO_HIGHLIGHTS: Highlights = { selected: null, targets: [], lastMove: null, check: null };

const PIXEL_RATIO: Record<Quality, number> = { low: 1, medium: 1.5, high: 2 };
const SHADOW_SIZE: Record<Quality, number> = { low: 0, medium: 1024, high: 2048 };

/** Scene lighting and sky for each theme (PLAN.md §4 bis: Olympus by day and by night). */
const THEMES = {
  day: {
    skyTop: PALETTE.sky,
    skyBottom: PALETTE.skyLight,
    hemi: [0xdff2ff, 0x9c8a66, 1.15],
    sun: [0xfff1d6, 2.6],
  },
  night: {
    skyTop: PALETTE.nightTop,
    skyBottom: PALETTE.nightBottom,
    hemi: [0xa9b2ff, 0x4a3f6a, 1.3],
    sun: [0xcfdcff, 2.2],
  },
} as const;

export type SceneTheme = keyof typeof THEMES;

const ELEVATION = (57 * Math.PI) / 180;
const FOV = 38;
const TAP_SLOP_PX = 12;

interface PieceMesh extends Mesh {
  userData: { square: Square; type: PieceOnSquare['type']; color: Color };
}

/**
 * Owns the Three.js scene: board, pieces, highlights, camera and input picking.
 * It renders on demand only (when something changes or animates).
 */
export class BoardScene {
  /** Called when the player taps a square. */
  onSquareTap: (square: Square) => void = () => {};

  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 0.1, 100);
  private readonly sun = new DirectionalLight(0xfff1d6, 2.6);
  private readonly hemi = new HemisphereLight(0xdff2ff, 0x9c8a66, 1.15);
  private readonly world: BoardWorld;
  private readonly environment: Environment;
  private readonly logo = buildLogo();
  private readonly skies: Record<SceneTheme, Texture>;
  private readonly turnEdge: Mesh<ShapeGeometry, MeshBasicMaterial>;
  private readonly piecesGroup = new Group();
  private readonly overlayGroup = new Group();
  private readonly pieceMaterial = new MeshLambertMaterial({ vertexColors: true });
  private readonly meshes = new Map<Square, PieceMesh>();
  private readonly tweens = new Tweens(() => this.requestRender());
  private readonly overlay = createOverlayKit();
  private readonly resizeObserver: ResizeObserver;
  private readonly raycaster = new Raycaster();
  private readonly groundPlane = new Plane(new Vector3(0, 1, 0), 0);

  private frameHandle = 0;
  private azimuth = 0;
  private idleOrbit = false;
  private lastFrame = 0;
  private animFactor = 1;
  private checkPulseUntil = 0;
  private checkSquare: Square | null = null;
  private logoVisible = false;
  /** Where the logo goes, in CSS pixels relative to the canvas (the page heading's box). */
  private logoAnchor: { centerY: number; height: number; maxWidth: number } | null = null;
  private pointerStart: { x: number; y: number; id: number } | null = null;
  private disposed = false;

  constructor(private readonly container: HTMLElement) {
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'default' });
    this.renderer.shadowMap.type = PCFShadowMap;
    const canvas = this.renderer.domElement;
    canvas.classList.add('board-canvas');
    canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(canvas);

    this.skies = {
      day: skyTexture(THEMES.day.skyTop, THEMES.day.skyBottom),
      night: skyTexture(THEMES.night.skyTop, THEMES.night.skyBottom),
    };
    this.scene.background = this.skies.day;
    this.scene.fog = new Fog(new ThreeColor(PALETTE.skyLight), 30, 60);

    this.scene.add(this.hemi);
    this.sun.position.set(-4, 10, 6);
    const shadowCam = this.sun.shadow.camera;
    shadowCam.left = shadowCam.bottom = -6;
    shadowCam.right = shadowCam.top = 6;
    shadowCam.near = 1;
    shadowCam.far = 30;
    this.sun.shadow.bias = -0.0008;
    this.scene.add(this.sun);

    this.world = buildBoardWorld();
    this.environment = buildEnvironment();
    this.turnEdge = createTurnEdge();
    this.scene.add(
      this.world.group,
      this.environment.group,
      this.turnEdge,
      this.piecesGroup,
      this.overlayGroup,
    );
    // The logo rides with the camera so it stays put on screen while the board orbits.
    this.logo.mesh.visible = false;
    this.camera.add(this.logo.mesh);
    this.scene.add(this.camera);

    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('pointercancel', this.handlePointerCancel);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.requestRender);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.setQuality('medium');
    this.resize();
  }

  // ---------------------------------------------------------------- settings

  setQuality(quality: Quality): void {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PIXEL_RATIO[quality]));
    const size = SHADOW_SIZE[quality];
    this.renderer.shadowMap.enabled = size > 0;
    this.sun.castShadow = size > 0;
    if (size > 0) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    for (const mesh of this.meshes.values()) mesh.castShadow = size > 0;
    this.scene.traverse((o) => {
      if ('material' in o && o instanceof Mesh) (o.material as MeshLambertMaterial).needsUpdate = true;
    });
    this.resize();
  }

  /** Multiplier for animation durations; 0 disables animation (reduced motion). */
  setAnimFactor(factor: number): void {
    this.animFactor = factor;
  }

  /** Day or night sky and lighting. */
  setTheme(theme: SceneTheme): void {
    const t = THEMES[theme];
    this.scene.background = this.skies[theme];
    (this.scene.fog as Fog).color.setHex(t.skyBottom);
    this.hemi.color.setHex(t.hemi[0]);
    this.hemi.groundColor.setHex(t.hemi[1]);
    this.hemi.intensity = t.hemi[2];
    this.sun.color.setHex(t.sun[0]);
    this.sun.intensity = t.sun[1];
    this.environment.setNight(theme === 'night');
    this.requestRender();
  }

  /** Tints the board's inner edge with the colour of the side to move (null: neutral). */
  setTurn(color: Color | null): void {
    this.turnEdge.material.color.setHex(
      color === 'w' ? PALETTE.gold : color === 'b' ? PALETTE.styx : PALETTE.frameEdge,
    );
    this.requestRender();
  }

  /** Places the wordmark over a page element (the menu's heading), in viewport pixels. */
  setLogoAnchor(rect: { top: number; bottom: number; width: number } | null): void {
    const canvasTop = this.renderer.domElement.getBoundingClientRect().top;
    this.logoAnchor = rect && {
      centerY: (rect.top + rect.bottom) / 2 - canvasTop,
      height: rect.bottom - rect.top,
      maxWidth: rect.width,
    };
    this.updateCamera();
    this.requestRender();
  }

  /** Shows the voxel wordmark (main menu only). */
  setLogoVisible(visible: boolean): void {
    this.logoVisible = visible;
    this.updateCamera();
    this.requestRender();
  }

  /** Slowly circles the board (menu backdrop). */
  setIdleOrbit(on: boolean): void {
    this.idleOrbit = on && this.animFactor > 0;
    this.requestRender();
  }

  /** Points the camera from `color`'s side of the board. */
  setOrientation(color: Color, animate = true): Promise<void> {
    const target = color === 'w' ? 0 : Math.PI;
    // Normalise so we always take the short way round.
    const from = ((this.azimuth % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    let delta = target - from;
    if (delta > Math.PI) delta -= 2 * Math.PI;
    if (delta < -Math.PI) delta += 2 * Math.PI;
    if (!animate || Math.abs(delta) < 1e-3) {
      this.azimuth = target;
      this.updateCamera();
      this.requestRender();
      return Promise.resolve();
    }
    const promise = this.tweens.add(performance.now(), 750 * this.animFactor, (t) => {
      this.azimuth = from + delta * easeInOutCubic(t);
    });
    this.requestRender();
    return promise;
  }

  // ------------------------------------------------------------------ pieces

  /** Puts every piece where it should be, without animation. */
  setPieces(pieces: readonly PieceOnSquare[]): void {
    this.tweens.finishAll();
    const wanted = new Map(pieces.map((p) => [p.square, p]));
    for (const [square, mesh] of this.meshes) {
      const p = wanted.get(square);
      if (!p || p.type !== mesh.userData.type || p.color !== mesh.userData.color) {
        this.piecesGroup.remove(mesh);
        this.meshes.delete(square);
      }
    }
    for (const p of pieces) {
      const existing = this.meshes.get(p.square);
      if (existing) {
        this.placeMesh(existing, p.square);
        existing.scale.setScalar(1);
      } else this.addMesh(p);
    }
    this.requestRender();
  }

  /** Animates a move that has just been played, then syncs to `after`. */
  async playMove(move: MoveRecord, after: readonly PieceOnSquare[]): Promise<void> {
    this.tweens.finishAll();
    const now = performance.now();
    const mover = this.meshes.get(move.from);
    const captured = move.captureSquare ? this.meshes.get(move.captureSquare) : undefined;
    const rook = move.castle ? this.meshes.get(move.castle.rookFrom) : undefined;
    const jobs: Promise<void>[] = [];
    const f = this.animFactor;

    if (mover) {
      this.meshes.delete(move.from);
      const from = this.squarePosition(move.from);
      const to = this.squarePosition(move.to);
      const dist = Math.hypot(to.x - from.x, to.z - from.z);
      const duration = (240 + 45 * dist) * f;
      const arc = move.piece === 'n' ? 0.75 : 0.18 + 0.05 * dist;
      jobs.push(
        this.tweens
          .add(now, duration, (t) => {
            const e = easeInOutCubic(t);
            mover.position.set(
              from.x + (to.x - from.x) * e,
              Math.sin(Math.PI * e) * arc,
              from.z + (to.z - from.z) * e,
            );
          })
          .then(() =>
            // A small squash on landing gives the move some weight.
            this.tweens.add(performance.now(), 140 * f, (t) => {
              const s = 1 - 0.12 * Math.sin(Math.PI * t);
              mover.scale.set(1 + (1 - s) * 0.5, s, 1 + (1 - s) * 0.5);
            }),
          ),
      );
      if (captured) {
        this.meshes.delete(move.captureSquare!);
        jobs.push(
          this.tweens.add(
            now,
            200 * f,
            (t) => {
              const e = easeOutCubic(t);
              captured.scale.setScalar(1 - e);
              captured.position.y = -0.2 * e;
            },
            duration * 0.65,
          ),
        );
      }
      if (rook && move.castle) {
        this.meshes.delete(move.castle.rookFrom);
        const rFrom = this.squarePosition(move.castle.rookFrom);
        const rTo = this.squarePosition(move.castle.rookTo);
        jobs.push(
          this.tweens.add(
            now,
            duration,
            (t) => {
              const e = easeInOutCubic(t);
              rook.position.set(rFrom.x + (rTo.x - rFrom.x) * e, Math.sin(Math.PI * e) * 0.35, rFrom.z);
            },
            60 * f,
          ),
        );
      }
      this.requestRender();
      await Promise.all(jobs);
      if (captured) this.piecesGroup.remove(captured);
      mover.userData.square = move.to;
      this.meshes.set(move.to, mover as PieceMesh);
      if (rook && move.castle) {
        rook.userData.square = move.castle.rookTo;
        this.meshes.set(move.castle.rookTo, rook);
      }
    }
    this.setPieces(after);
    if (move.promotion) {
      const promoted = this.meshes.get(move.to);
      if (promoted) {
        void this.tweens.add(performance.now(), 260 * f, (t) =>
          promoted.scale.setScalar(0.5 + 0.5 * easeOutBack(t)),
        );
        this.requestRender();
      }
    }
  }

  // -------------------------------------------------------------- highlights

  setHighlights(h: Highlights = NO_HIGHLIGHTS): void {
    this.overlayGroup.clear();
    const k = this.overlay;
    const add = (geometry: BufferGeometry, material: MeshBasicMaterial, square: Square, y: number) => {
      const mesh = new Mesh(geometry, material);
      const p = this.squarePosition(square);
      mesh.position.set(p.x, y, p.z);
      mesh.renderOrder = 1;
      this.overlayGroup.add(mesh);
    };
    if (h.lastMove) {
      add(k.square, k.last, h.lastMove.from, 0.004);
      add(k.square, k.last, h.lastMove.to, 0.004);
    }
    if (h.selected) add(k.square, k.selected, h.selected, 0.006);
    if (h.check) add(k.square, k.check, h.check, 0.008);
    for (const t of h.targets) {
      if (t.capture) {
        add(k.ringOuter, k.targetEdge, t.square, 0.01);
        add(k.ring, k.target, t.square, 0.012);
      } else {
        add(k.dotOuter, k.targetEdge, t.square, 0.01);
        add(k.dot, k.target, t.square, 0.012);
      }
    }

    if (h.check && h.check !== this.checkSquare)
      this.checkPulseUntil = performance.now() + 1600 * Math.max(this.animFactor, 0);
    this.checkSquare = h.check;
    this.requestRender();
  }

  // ------------------------------------------------------------- geometry

  /** CSS-pixel position of a square's centre within the container (used by tests). */
  projectSquare(square: Square): { x: number; y: number } {
    const p = this.squarePosition(square);
    const v = new Vector3(p.x, 0.05, p.z).project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return { x: rect.left + ((v.x + 1) / 2) * rect.width, y: rect.top + ((1 - v.y) / 2) * rect.height };
  }

  private squarePosition(square: Square) {
    const { file, rank } = squareToCoords(square);
    return squareCenter(file, rank);
  }

  private placeMesh(mesh: PieceMesh, square: Square) {
    const p = this.squarePosition(square);
    mesh.position.set(p.x, 0, p.z);
    mesh.userData.square = square;
  }

  private addMesh(p: PieceOnSquare): PieceMesh {
    const mesh = new Mesh(pieceGeometry(p.type, p.color), this.pieceMaterial) as unknown as PieceMesh;
    mesh.userData = { square: p.square, type: p.type, color: p.color };
    mesh.rotation.y = p.color === 'b' ? Math.PI : 0;
    mesh.castShadow = this.sun.castShadow;
    this.placeMesh(mesh, p.square);
    this.piecesGroup.add(mesh);
    this.meshes.set(p.square, mesh);
    return mesh;
  }

  // ---------------------------------------------------------- camera/render

  private resize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.updateCamera();
    this.requestRender();
  }

  private updateCamera(): void {
    const vHalf = (FOV * Math.PI) / 360;
    const hHalf = Math.atan(Math.tan(vHalf) * this.camera.aspect);
    // The tiles plus most of the frame (coordinates included); the outer plinth may crop.
    const boardHalf = 4.45;
    // Distance so the board fits the width, and its (foreshortened) depth fits the height.
    const byWidth = boardHalf / Math.tan(hHalf) + boardHalf * Math.cos(ELEVATION);
    const byHeight =
      (boardHalf * Math.sin(ELEVATION) + 0.6) / Math.tan(vHalf) + boardHalf * Math.cos(ELEVATION);
    const d = Math.max(byWidth, byHeight) * 1.02;
    const horizontal = d * Math.cos(ELEVATION);
    this.camera.position.set(
      Math.sin(this.azimuth) * horizontal,
      d * Math.sin(ELEVATION),
      Math.cos(this.azimuth) * horizontal,
    );
    this.camera.lookAt(0, 0.15, 0);
    this.camera.updateProjectionMatrix();
    // Fog only softens the distant scenery, never the board.
    const fog = this.scene.fog as Fog;
    fog.near = d + 6;
    fog.far = d + 40;
    if (this.logoVisible && this.logoAnchor) {
      // Convert the anchor box from pixels to the plane L units in front of the camera.
      const L = 4;
      const halfH = L * Math.tan(vHalf);
      const px = (2 * halfH) / Math.max(1, this.container.clientHeight); // world units per pixel
      const a = this.logoAnchor;
      const width = Math.min(a.height * 1.15 * this.logo.aspect, a.maxWidth) * px;
      this.logo.mesh.scale.setScalar(width);
      this.logo.mesh.position.set(0, halfH - a.centerY * px, -L);
    }
    this.logo.mesh.visible = this.logoVisible && this.logoAnchor !== null;
  }

  readonly requestRender = (): void => {
    if (this.frameHandle || this.disposed) return;
    this.frameHandle = requestAnimationFrame(this.frame);
  };

  private readonly frame = (now: number): void => {
    this.frameHandle = 0;
    const dt = this.lastFrame ? Math.min(0.1, (now - this.lastFrame) / 1000) : 0;
    this.lastFrame = now;
    this.tweens.step(now);
    if (this.idleOrbit) {
      this.azimuth += dt * 0.12;
      this.environment.update(now);
      this.logo.mesh.rotation.x = 0.06 * Math.sin(now / 1400);
    }

    const pulsing = this.checkSquare !== null && now < this.checkPulseUntil;
    this.overlay.check.opacity = pulsing ? 0.45 + 0.3 * Math.sin(now / 90) : 0.6;

    this.updateCamera();
    this.renderer.render(this.scene, this.camera);
    if (this.tweens.busy || this.idleOrbit || pulsing) this.requestRender();
    else this.lastFrame = 0;
  };

  // ------------------------------------------------------------------ input

  private readonly handlePointerDown = (e: PointerEvent) => {
    if (!e.isPrimary) return;
    this.pointerStart = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };

  private readonly handlePointerCancel = () => {
    this.pointerStart = null;
  };

  private readonly handlePointerUp = (e: PointerEvent) => {
    const start = this.pointerStart;
    this.pointerStart = null;
    if (!start || start.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > TAP_SLOP_PX) return;
    const square = this.pick(e.clientX, e.clientY);
    if (square) this.onSquareTap(square);
  };

  private pick(clientX: number, clientY: number): Square | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = this.raycaster.intersectObjects(this.piecesGroup.children, false)[0];
    if (hit) return (hit.object as PieceMesh).userData.square;
    const point = this.raycaster.ray.intersectPlane(this.groundPlane, new Vector3());
    if (!point) return null;
    return coordsToSquare(Math.floor(point.x + 4), Math.floor(4 - point.z));
  }

  private readonly handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameHandle);
    this.resizeObserver.disconnect();
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('pointerup', this.handlePointerUp);
    canvas.removeEventListener('pointercancel', this.handlePointerCancel);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.requestRender);
    this.world.dispose();
    this.environment.dispose();
    this.logo.dispose();
    this.turnEdge.geometry.dispose();
    this.turnEdge.material.dispose();
    this.overlay.dispose();
    this.pieceMaterial.dispose();
    this.skies.day.dispose();
    this.skies.night.dispose();
    disposePieceGeometries();
    this.renderer.dispose();
    canvas.remove();
  }
}

/** A thin strip around the tiles, tinted with the colour of the side to move. */
function createTurnEdge(): Mesh<ShapeGeometry, MeshBasicMaterial> {
  const outer = 4.1;
  const inner = 4.0;
  const shape = new Shape()
    .moveTo(-outer, -outer)
    .lineTo(outer, -outer)
    .lineTo(outer, outer)
    .lineTo(-outer, outer)
    .closePath();
  shape.holes.push(
    new Path()
      .moveTo(-inner, -inner)
      .lineTo(-inner, inner)
      .lineTo(inner, inner)
      .lineTo(inner, -inner)
      .closePath(),
  );
  const geometry = new ShapeGeometry(shape).rotateX(-Math.PI / 2);
  const mesh = new Mesh(geometry, new MeshBasicMaterial({ color: PALETTE.frameEdge, fog: false }));
  mesh.position.y = 0.004;
  return mesh;
}

/**
 * Overlay shapes: last move and selection in gold, legal targets in Styx fire with a dark
 * edge (so they read on both square colours), check in ember.
 */
function createOverlayKit() {
  const flat = <T extends BufferGeometry>(g: T) => g.rotateX(-Math.PI / 2) as T;
  const square = flat(new PlaneGeometry(1, 1));
  const dot = flat(new CircleGeometry(0.16, 4)).rotateY(Math.PI / 4);
  const dotOuter = flat(new CircleGeometry(0.24, 4)).rotateY(Math.PI / 4);
  const ring = flat(new RingGeometry(0.4, 0.48, 4, 1)).rotateY(Math.PI / 4);
  const ringOuter = flat(new RingGeometry(0.36, 0.52, 4, 1)).rotateY(Math.PI / 4);
  const mat = (color: number, opacity: number) =>
    new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false });
  const kit = {
    square,
    dot,
    ring,
    last: mat(PALETTE.gold, 0.42),
    selected: mat(PALETTE.gold, 0.7),
    check: mat(PALETTE.ember, 0.6),
    target: mat(PALETTE.styx, 1),
    targetEdge: mat(PALETTE.obsidian, 0.85),
    dotOuter,
    ringOuter,
    dispose() {
      [square, dot, ring, dotOuter, ringOuter].forEach((g) => g.dispose());
      [kit.last, kit.selected, kit.check, kit.target, kit.targetEdge].forEach((m) => m.dispose());
    },
  };
  return kit;
}
