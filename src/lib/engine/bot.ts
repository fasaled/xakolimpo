import type { PositionEval } from '../core/archive';
import type { GameState } from '../core/game';
import type { LevelId } from '../core/levels';
import { pickRandomish } from './random-bot';
import type { Rng } from './rng';
import { pickSampled } from './sampling';
import type { StockfishClient } from './stockfish';
import { BENCH_FEN, BENCH_NODES, blendNps, npsFrom } from './speed';
import { paceMs, STRATEGIES } from './strategies';
import { thinkPlan, underPressure, type BotClock } from './timing';

export interface BotMove {
  uci: string;
  /** True if the engine was unavailable and the weakest strategy was used instead. */
  fallback: boolean;
}

/** The work behind a hint, at full strength: the same hint on any device. */
export const HINT_NODES = 100_000;
/** A hint never keeps the player waiting longer than this, even on a very slow device. */
export const HINT_MAX_MS = 3_000;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, Math.max(0, ms)));

/**
 * Chooses moves for every rung of the ladder. The engine loads lazily (and in
 * the background) the first time it is needed; level 1 never needs it.
 */
export class Bot {
  private engine: Promise<StockfishClient | null> | null = null;
  /** The engine once started, to notice when it has died. */
  private started: StockfishClient | null = null;
  /** Whether the engine failed to start: tried again with the next game, not on every move. */
  private failed = false;
  /** Nodes per second on this device: measured when the engine starts, refined as it plays. */
  private nps: number | null;

  constructor(
    private readonly startEngine: () => Promise<StockfishClient>,
    private readonly rng: Rng,
    private readonly now: () => number = () => performance.now(),
    private readonly wait: (ms: number) => Promise<void> = sleep,
    /** The speed measured on an earlier visit, if any, and where to report new measurements. */
    speed: { known?: number | null; changed?: (nps: number) => void } = {},
  ) {
    this.nps = speed.known ?? null;
    this.speedChanged = speed.changed ?? (() => {});
  }

  private readonly speedChanged: (nps: number) => void;

  /** How fast the engine runs here, in nodes per second; null until measured. */
  get speed(): number | null {
    return this.nps;
  }

  /**
   * Starts downloading and initialising the engine without waiting for it. An engine that has
   * died (a crash, or the browser stopping its worker) is started again.
   */
  preload(): Promise<StockfishClient | null> {
    if (this.started && !this.started.alive) {
      this.started = null;
      this.engine = null;
    }
    if (this.engine) return this.engine;
    if (this.failed) return Promise.resolve(null);
    this.engine = this.startEngine().then(
      async (client) => {
        this.started = client;
        await this.measure(client);
        return client;
      },
      (error: unknown) => {
        console.warn('Stockfish failed to start', error);
        this.failed = true;
        this.engine = null;
        return null;
      },
    );
    return this.engine;
  }

  async newGame(): Promise<void> {
    this.failed = false;
    const engine = await this.preload();
    await engine?.newGame().catch(() => undefined);
  }

  /** One short search of a fixed size: how fast the engine runs on this device. */
  private async measure(client: StockfishClient): Promise<void> {
    try {
      const { nodes, timeMs } = await client.search({ fen: BENCH_FEN, nodes: BENCH_NODES });
      this.observe(nodes, timeMs, true);
    } catch {
      // Measured with the first moves instead.
    }
  }

  /** Takes the speed of a search into account; a fresh benchmark replaces the old estimate. */
  private observe(nodes: number, timeMs: number, replace = false): void {
    const measured = npsFrom(nodes, timeMs);
    // Tiny searches are mostly start-up cost: they say little about speed.
    if (measured === null || nodes < 5_000) return;
    this.nps = replace ? measured : blendNps(this.nps, measured);
    this.speedChanged(this.nps);
  }

  /** The engine's best move for the side to play, for the hint button; null without engine or moves. */
  async hint(game: GameState): Promise<string | null> {
    const legal = game.legalUci();
    if (legal.length === 0) return null;
    const engine = await this.preload();
    if (!engine?.alive) return null;
    try {
      const { best } = await engine.search({ fen: game.fen, nodes: HINT_NODES, movetime: HINT_MAX_MS });
      return best && legal.includes(best) ? best : null;
    } catch (error) {
      console.warn('Hint search failed', error);
      return null;
    }
  }

  /**
   * The engine's score and best move for a position, at full strength, for the game review.
   * Null without an engine or if the search fails.
   */
  async evaluate(fen: string, movetime: number): Promise<PositionEval | null> {
    const engine = await this.preload();
    if (!engine?.alive) return null;
    try {
      const { best, candidates } = await engine.search({ fen, movetime });
      const top = candidates[0];
      return top ? { cp: top.cp, best } : null;
    } catch (error) {
      console.warn('Review search failed', error);
      return null;
    }
  }

  /**
   * Returns null if the position has no legal moves. With `clock`, the bot spends time as a
   * player of its level would (see timing.ts) instead of its fixed pace.
   */
  async chooseMove(game: GameState, level: LevelId, clock?: BotClock): Promise<BotMove | null> {
    const started = this.now();
    const legal = game.legalUci();
    if (legal.length === 0) return null;
    const strategy = STRATEGIES[level];
    const plan = clock ? thinkPlan(level, clock, this.rng) : null;
    let uci: string | null = null;
    let fallback = false;

    if (strategy.kind !== 'random') {
      const engine = await this.preload();
      if (engine?.alive) {
        try {
          if (strategy.kind === 'sampled') {
            const { candidates } = await engine.search({
              fen: game.fen,
              depth: strategy.depth,
              multipv: Math.min(strategy.multipv, legal.length),
            });
            const valid = candidates.filter((c) => legal.includes(c.uci));
            const params = plan ? underPressure(strategy, plan.pressure, level) : strategy;
            if (valid.length > 0) uci = pickSampled(valid, params, this.rng);
          } else {
            // The level's own amount of work; with a clock running, the clock may cut it short.
            const { best, nodes, timeMs } = await engine.search({
              fen: game.fen,
              nodes: strategy.nodes,
              skill: strategy.kind === 'skilled' ? strategy.skill : null,
              ...(plan ? { movetime: Math.max(50, Math.round(plan.budgetMs * 0.8)) } : {}),
            });
            this.observe(nodes, timeMs);
            if (best && legal.includes(best)) uci = best;
          }
        } catch (error) {
          console.warn('Engine search failed', error);
        }
      }
      if (!uci) fallback = true;
    }

    uci ??= pickRandomish(game, strategy.kind === 'random' ? strategy.greed : 0.5, this.rng);
    if (!uci) return null;
    const pace = plan ? plan.budgetMs : paceMs(level, this.rng);
    await this.wait(pace - (this.now() - started));
    return { uci, fallback };
  }
}
