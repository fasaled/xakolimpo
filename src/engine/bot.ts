import type { PositionEval } from '../core/archive';
import type { GameState } from '../core/game';
import type { LevelId } from '../core/levels';
import { pickRandomish } from './random-bot';
import type { Rng } from './rng';
import { pickSampled } from './sampling';
import type { StockfishClient } from './stockfish';
import { paceMs, STRATEGIES } from './strategies';

export interface BotMove {
  uci: string;
  /** True if the engine was unavailable and the weakest strategy was used instead. */
  fallback: boolean;
}

/** Thinking time for a hint, at full strength. */
export const HINT_MOVETIME_MS = 600;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, Math.max(0, ms)));

/**
 * Chooses moves for every rung of the ladder. The engine loads lazily (and in
 * the background) the first time it is needed; level 1 never needs it.
 */
export class Bot {
  private engine: Promise<StockfishClient | null> | null = null;

  constructor(
    private readonly startEngine: () => Promise<StockfishClient>,
    private readonly rng: Rng,
    private readonly now: () => number = () => performance.now(),
    private readonly wait: (ms: number) => Promise<void> = sleep,
  ) {}

  /** Starts downloading and initialising the engine without waiting for it. */
  preload(): Promise<StockfishClient | null> {
    this.engine ??= this.startEngine().catch((error: unknown) => {
      console.warn('Stockfish failed to start', error);
      return null;
    });
    return this.engine;
  }

  async newGame(): Promise<void> {
    const engine = await this.preload();
    await engine?.newGame().catch(() => undefined);
  }

  /** The engine's best move for the side to play, for the hint button; null without engine or moves. */
  async hint(game: GameState): Promise<string | null> {
    const legal = game.legalUci();
    if (legal.length === 0) return null;
    const engine = await this.preload();
    if (!engine?.alive) return null;
    try {
      const { best } = await engine.search({ fen: game.fen, movetime: HINT_MOVETIME_MS, limitElo: null });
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
      const { best, candidates } = await engine.search({ fen, movetime, limitElo: null });
      const top = candidates[0];
      return top ? { cp: top.cp, best } : null;
    } catch (error) {
      console.warn('Review search failed', error);
      return null;
    }
  }

  /** Returns null if the position has no legal moves. */
  async chooseMove(game: GameState, level: LevelId): Promise<BotMove | null> {
    const started = this.now();
    const legal = game.legalUci();
    if (legal.length === 0) return null;
    const strategy = STRATEGIES[level];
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
            if (valid.length > 0) uci = pickSampled(valid, strategy, this.rng);
          } else {
            const { best } = await engine.search({
              fen: game.fen,
              movetime: strategy.movetime,
              limitElo: strategy.kind === 'limited' ? strategy.elo : null,
            });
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
    await this.wait(paceMs(level, this.rng) - (this.now() - started));
    return { uci, fallback };
  }
}
