import { positionsOf, REVIEW_VERSION, type ArchivedGame, type PositionEval } from '../core/archive';
import { GameState } from '../core/game';
import { buildReview, type GameReviewResult } from '../core/review';
import type { MoveRecord } from '../core/types';
import { analyzeGame, type Evaluate } from '../engine/analyzer';
import type { ArchiveStore } from './archive-store';
import { BoardModel, type BoardPiece } from './board-model';

export type AnalysisState = 'idle' | 'running' | 'done' | 'failed';

/** How long a deletion can be undone, in ms. */
export const UNDO_MS = 6000;

/**
 * The game history: the list of finished games, deleting them (one, a selection or all, with
 * undo), and the viewer that replays a game and reviews it with the engine.
 */
export class HistoryController {
  entries = $state<ArchivedGame[]>([]);
  ready = $state(false);
  selecting = $state(false);
  selection = $state<string[]>([]);
  /** The last deletion, while it can still be undone. */
  removed = $state<ArchivedGame[] | null>(null);

  /** The game on view, the position shown (0 is the start) and its analysis so far. */
  current = $state<ArchivedGame | null>(null);
  ply = $state(0);
  evals = $state<(PositionEval | undefined)[]>([]);
  analysis = $state<AnalysisState>('idle');
  pieces = $state<BoardPiece[]>([]);
  /** True when the next board update must not slide (jumps, going back). */
  snap = $state(true);

  readonly positions = $derived(this.current ? positionsOf(this.current.game) : []);
  readonly review = $derived<GameReviewResult | null>(
    this.current ? buildReview(this.current.game, this.evals) : null,
  );

  private store: Promise<ArchiveStore>;
  private readonly board = new BoardModel();
  private analysisToken = 0;
  private undoTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    store: Promise<ArchiveStore>,
    private readonly evaluate: Evaluate,
  ) {
    this.store = store;
  }

  async load(): Promise<void> {
    const store = await this.store;
    this.entries = await store.list();
    this.ready = true;
  }

  /** Adds a finished game to the top of the history. */
  async archive(entry: ArchivedGame): Promise<void> {
    this.entries = [entry, ...this.entries.filter((e) => e.id !== entry.id)];
    await (await this.store).put($state.snapshot(entry));
  }

  /** Drops a game without offering undo (a finished game taken back and played on). */
  async discard(id: string): Promise<void> {
    this.entries = this.entries.filter((e) => e.id !== id);
    await (await this.store).remove([id]);
  }

  // ------------------------------------------------------------ deleting

  startSelecting(id?: string): void {
    this.selecting = true;
    this.selection = id ? [id] : [];
  }

  stopSelecting(): void {
    this.selecting = false;
    this.selection = [];
  }

  toggle(id: string): void {
    this.selection = this.selection.includes(id)
      ? this.selection.filter((s) => s !== id)
      : [...this.selection, id];
  }

  get allSelected(): boolean {
    return this.entries.length > 0 && this.selection.length === this.entries.length;
  }

  selectAll(): void {
    this.selection = this.allSelected ? [] : this.entries.map((e) => e.id);
  }

  /** Deletes games at once; they can be brought back with `undoRemove` for a few seconds. */
  async remove(ids: readonly string[]): Promise<void> {
    const gone = this.entries.filter((e) => ids.includes(e.id));
    if (gone.length === 0) return;
    this.entries = this.entries.filter((e) => !ids.includes(e.id));
    this.stopSelecting();
    this.removed = gone;
    clearTimeout(this.undoTimer);
    this.undoTimer = setTimeout(() => (this.removed = null), UNDO_MS);
    await (await this.store).remove(ids);
  }

  async removeAll(): Promise<void> {
    await this.remove(this.entries.map((e) => e.id));
  }

  async undoRemove(): Promise<void> {
    const back = this.removed;
    if (!back) return;
    clearTimeout(this.undoTimer);
    this.removed = null;
    this.entries = [...this.entries, ...back].sort((a, b) => b.endedAt - a.endedAt);
    const store = await this.store;
    for (const entry of back) await store.put($state.snapshot(entry));
  }

  dismissUndo(): void {
    clearTimeout(this.undoTimer);
    this.removed = null;
  }

  // -------------------------------------------------------------- viewer

  /** Opens a game at its final position and starts its review if it has none yet. */
  open(id: string): boolean {
    const entry = this.entries.find((e) => e.id === id);
    if (!entry) return false;
    this.cancelAnalysis();
    this.current = entry;
    this.evals = entry.review ? [...entry.review.positions] : [];
    this.analysis = entry.review ? 'done' : 'idle';
    this.jump(entry.game.moves.length);
    if (!entry.review) void this.analyze();
    return true;
  }

  close(): void {
    this.cancelAnalysis();
    this.current = null;
    this.evals = [];
    this.pieces = [];
  }

  get lastPly(): number {
    return this.current?.game.moves.length ?? 0;
  }

  /** Shows position `ply`; one step forwards slides the piece, anything else jumps. */
  go(ply: number): void {
    const target = Math.max(0, Math.min(this.lastPly, ply));
    if (target === this.ply) return;
    if (target === this.ply + 1) {
      const record = this.moveAt(this.ply);
      if (record) {
        this.ply = target;
        this.snap = false;
        this.pieces = this.board.apply(record).pieces;
        return;
      }
    }
    this.jump(target);
  }

  /** The move that leads from position `ply` to the next, with what the board needs to draw it. */
  moveAt(ply: number): MoveRecord | null {
    const pos = this.positions[ply];
    const uci = this.current?.game.moves[ply];
    if (!pos || !uci) return null;
    return new GameState(pos.fen).moveUci(uci);
  }

  private jump(ply: number): void {
    this.ply = ply;
    this.snap = true;
    const pos = this.positions[ply];
    this.pieces = pos ? this.board.reset(pos.pieces()) : [];
  }

  // ------------------------------------------------------------ analysis

  /** Reviews the open game with the engine; the result is saved with the game. */
  async analyze(): Promise<void> {
    const entry = this.current;
    if (!entry || this.analysis === 'running') return;
    const token = ++this.analysisToken;
    this.analysis = 'running';
    const result = await analyzeGame(
      $state.snapshot(entry.game),
      $state.snapshot(entry.outcome),
      this.evaluate,
      (i, value) => {
        if (token !== this.analysisToken) return;
        const next = [...this.evals];
        next[i] = value;
        this.evals = next;
      },
      () => token !== this.analysisToken,
    );
    if (token !== this.analysisToken) return;
    if (!result) {
      this.analysis = 'failed';
      return;
    }
    this.analysis = 'done';
    const reviewed: ArchivedGame = {
      ...$state.snapshot(entry),
      review: { version: REVIEW_VERSION, positions: result },
    };
    this.entries = this.entries.map((e) => (e.id === reviewed.id ? reviewed : e));
    if (this.current?.id === reviewed.id) this.current = reviewed;
    await (await this.store).put(reviewed);
  }

  private cancelAnalysis(): void {
    this.analysisToken++;
    if (this.analysis === 'running') this.analysis = 'idle';
  }
}
