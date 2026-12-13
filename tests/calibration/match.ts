/**
 * Calibration of the difficulty ladder (PLAN.md, "Niveles de dificultad"): plays games between
 * two players with the real Stockfish build and estimates their Elo difference. Run with
 * `npm run calibrate`; each *.calib.ts file is one match and Vitest runs them in parallel.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { it } from 'vitest';
import { GameState } from '../../src/lib/core/game';
import type { LevelId } from '../../src/lib/core/levels';
import type { PieceType } from '../../src/lib/core/types';
import { Bot } from '../../src/lib/engine/bot';
import { createRng } from '../../src/lib/engine/rng';
import { StockfishClient, type EngineWorker } from '../../src/lib/engine/stockfish';

/** A rung of the ladder, or Stockfish limited to an Elo (the anchor: 1320 is its minimum). */
export type Contestant = { level: LevelId } | { anchorElo: number; movetime: number };

interface Player {
  name: string;
  move(game: GameState): Promise<string | null>;
}

const GAMES = Number(process.env.CALIBRATION_GAMES ?? 60);
const MAX_PLIES = 240;
const OUT_DIR = process.env.CALIBRATION_OUT ?? 'node_modules/.cache/calibration';
const VALUES: Record<PieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

function nodeStockfish(): EngineWorker {
  const require = createRequire(import.meta.url);
  const load = require('stockfish') as (
    flavor: string,
    onLine: (line: string) => void,
  ) => { processCommand(cmd: string): void; terminate(): void };
  const worker: EngineWorker = {
    onmessage: null,
    onerror: null,
    postMessage: (cmd) => engine.processCommand(cmd),
    terminate: () => engine.terminate(),
  };
  const engine = load('lite-single', (line) => worker.onmessage?.({ data: line }));
  return worker;
}

function nameOf(c: Contestant): string {
  return 'level' in c ? `L${c.level}` : `SF${c.anchorElo}`;
}

function makePlayer(c: Contestant, client: StockfishClient, seed: number): Player {
  if ('level' in c) {
    const bot = new Bot(
      async () => client,
      createRng(seed),
      () => 0,
      async () => {},
    );
    return { name: nameOf(c), move: async (game) => (await bot.chooseMove(game, c.level))?.uci ?? null };
  }
  return {
    name: nameOf(c),
    move: async (game) =>
      (await client.search({ fen: game.fen, movetime: c.movetime, limitElo: c.anchorElo })).best,
  };
}

/** Score for White: 1, ½ or 0. A game that runs too long is judged on material (5 points ahead wins). */
async function playGame(white: Player, black: Player): Promise<{ score: number; plies: number }> {
  const game = new GameState();
  while (!game.isOver && game.history.length < MAX_PLIES) {
    const player = game.turn === 'w' ? white : black;
    const uci = await player.move(game);
    if (!uci || !game.moveUci(uci)) throw new Error(`${player.name} returned an illegal move: ${uci}`);
  }
  const plies = game.history.length;
  const outcome = game.outcome;
  if (outcome) return { score: outcome.winner === 'w' ? 1 : outcome.winner === 'b' ? 0 : 0.5, plies };
  const balance = game.pieces().reduce((sum, p) => sum + (p.color === 'w' ? 1 : -1) * VALUES[p.type], 0);
  return { score: balance >= 5 ? 1 : balance <= -5 ? 0 : 0.5, plies };
}

/** Elo difference from a score fraction (logistic model), with a 95 % interval. */
export function eloFromScore(points: number, games: number): { diff: number; low: number; high: number } {
  const clamp = (p: number) => Math.min(1 - 0.5 / games, Math.max(0.5 / games, p));
  const elo = (p: number) => -400 * Math.log10(1 / clamp(p) - 1);
  const p = points / games;
  const se = Math.sqrt((clamp(p) * (1 - clamp(p))) / games);
  return { diff: elo(p), low: elo(p - 1.96 * se), high: elo(p + 1.96 * se) };
}

/** Declares one match as a test: `a` against `b`, alternating colours, results written as JSON. */
export function calibrationMatch(a: Contestant, b: Contestant): void {
  const label = `${nameOf(a)} vs ${nameOf(b)}`;
  it(label, { timeout: 0 }, async () => {
    const client = new StockfishClient(nodeStockfish());
    await client.init(60_000);
    const pa = makePlayer(a, client, 1);
    const pb = makePlayer(b, client, 2);
    const started = Date.now();
    let points = 0;
    let wins = 0;
    let draws = 0;
    let plies = 0;
    for (let i = 0; i < GAMES; i++) {
      await client.newGame();
      const aIsWhite = i % 2 === 0;
      const r = aIsWhite ? await playGame(pa, pb) : await playGame(pb, pa);
      const scoreA = aIsWhite ? r.score : 1 - r.score;
      points += scoreA;
      if (scoreA === 1) wins++;
      else if (scoreA === 0.5) draws++;
      plies += r.plies;
    }
    client.terminate();
    const elo = eloFromScore(points, GAMES);
    const result = {
      a: nameOf(a),
      b: nameOf(b),
      games: GAMES,
      points,
      wins,
      draws,
      losses: GAMES - wins - draws,
      avgPlies: Math.round(plies / GAMES),
      seconds: Math.round((Date.now() - started) / 1000),
      eloDiff: Math.round(elo.diff),
      eloLow: Math.round(elo.low),
      eloHigh: Math.round(elo.high),
    };
    mkdirSync(OUT_DIR, { recursive: true });
    writeFileSync(join(OUT_DIR, `${result.a}-${result.b}.json`), JSON.stringify(result, null, 2));
    console.log(JSON.stringify(result));
  });
}
