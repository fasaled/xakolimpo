import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';
import { GameState } from '../../src/lib/core/game';
import { LEVELS } from '../../src/lib/core/levels';
import { Bot } from '../../src/lib/engine/bot';
import { pickRandomish } from '../../src/lib/engine/random-bot';
import { createRng } from '../../src/lib/engine/rng';
import { pickSampled } from '../../src/lib/engine/sampling';
import { StockfishClient, type EngineWorker } from '../../src/lib/engine/stockfish';
import {
  BENCH_NODES,
  blendNps,
  expectedMoveMs,
  levelPlayable,
  MAX_MOVE_MS,
  npsFrom,
  playableLevel,
} from '../../src/lib/engine/speed';
import { levelNodes, paceMs, STRATEGIES } from '../../src/lib/engine/strategies';
import { mateToCp, parseBestMove, parseInfo } from '../../src/lib/engine/uci';

describe('UCI parsing', () => {
  it('parses centipawn and multipv info lines', () => {
    const info = parseInfo(
      'info depth 12 seldepth 18 multipv 2 score cp -35 nodes 1234 nps 9999 time 50 pv e7e5 g1f3 b8c6',
    );
    expect(info).toEqual({ multipv: 2, candidate: { uci: 'e7e5', cp: -35, depth: 12 } });
  });

  it('maps mate scores so faster mates rank higher', () => {
    expect(parseInfo('info depth 5 score mate 2 pv d8h4')?.candidate.cp).toBe(mateToCp(2));
    expect(mateToCp(1)).toBeGreaterThan(mateToCp(3));
    expect(mateToCp(-1)).toBeLessThan(mateToCp(-4));
    expect(mateToCp(-4)).toBeLessThan(-1000);
  });

  it('ignores bound and non-PV lines', () => {
    expect(parseInfo('info depth 10 score cp 20 lowerbound nodes 1 pv e2e4')).toBeNull();
    expect(parseInfo('info string NNUE evaluation using nn.nnue')).toBeNull();
    expect(parseInfo('info depth 1 currmove e2e4 currmovenumber 1')).toBeNull();
  });

  it('parses bestmove', () => {
    expect(parseBestMove('bestmove e2e4 ponder e7e5')).toBe('e2e4');
    expect(parseBestMove('bestmove (none)')).toBeNull();
  });
});

describe('sampled move choice', () => {
  const cands = [
    { uci: 'a', cp: 100, depth: 8 },
    { uci: 'b', cp: 60, depth: 8 },
    { uci: 'c', cp: -400, depth: 8 },
  ];

  const frequencies = (temperature: number, slip: number) => {
    const rng = createRng(42);
    const counts: Record<string, number> = { a: 0, b: 0, c: 0 };
    for (let i = 0; i < 4000; i++) counts[pickSampled(cands, { temperature, slip }, rng)]! += 1;
    return counts;
  };

  it('prefers better moves', () => {
    const f = frequencies(60, 0);
    expect(f.a).toBeGreaterThan(f.b!);
    expect(f.b).toBeGreaterThan(f.c!);
  });

  it('a lower temperature plays the best move more often', () => {
    expect(frequencies(20, 0).a).toBeGreaterThan(frequencies(200, 0).a!);
  });

  it('slips sometimes pick bad moves', () => {
    expect(frequencies(1, 0).c).toBe(0);
    expect(frequencies(1, 0.3).c).toBeGreaterThan(0);
  });

  it('handles a single candidate and rejects none', () => {
    expect(pickSampled([cands[0]!], { temperature: 50, slip: 1 }, createRng(1))).toBe('a');
    expect(() => pickSampled([], { temperature: 50, slip: 0 }, createRng(1))).toThrow();
  });
});

describe('ladder', () => {
  it('has 10 rungs, each with a strategy', () => {
    expect(LEVELS.map((l) => l.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    for (const l of LEVELS) expect(STRATEGIES[l.id]).toBeDefined();
  });

  it('engine levels search more nodes and weaken themselves less as they climb', () => {
    const engine = LEVELS.map((l) => STRATEGIES[l.id]).filter(
      (s) => s.kind === 'skilled' || s.kind === 'full',
    );
    expect(engine.at(-1)?.kind).toBe('full');
    for (let i = 1; i < engine.length; i++) {
      const [weak, strong] = [engine[i - 1]!, engine[i]!];
      expect(strong.nodes).toBeGreaterThan(weak.nodes);
      if (weak.kind === 'skilled' && strong.kind === 'skilled')
        expect(strong.skill).toBeGreaterThan(weak.skill);
    }
    expect(levelNodes(1)).toBe(0);
    expect(levelNodes(5)).toBe(0);
  });

  // The strength order itself is measured by `npm run calibrate`; these are its structural rules.
  it('stronger sampled levels never search shallower, and at equal depth are less noisy', () => {
    const sampled = LEVELS.map((l) => STRATEGIES[l.id]).filter((s) => s.kind === 'sampled');
    for (let i = 1; i < sampled.length; i++) {
      const [weak, strong] = [sampled[i - 1]!, sampled[i]!];
      expect(strong.depth).toBeGreaterThanOrEqual(weak.depth);
      if (strong.depth === weak.depth) {
        expect(strong.temperature).toBeLessThan(weak.temperature);
        expect(strong.slip).toBeLessThan(weak.slip);
      }
    }
  });

  it('paces replies between ~0.5 and ~1.5 seconds', () => {
    const rng = createRng(3);
    for (let i = 0; i < 100; i++) {
      const ms = paceMs(((i % 10) + 1) as never, rng);
      expect(ms).toBeGreaterThanOrEqual(500);
      expect(ms).toBeLessThanOrEqual(1400);
    }
  });
});

describe('random bot', () => {
  it('always plays a legal move', () => {
    const rng = createRng(7);
    const game = new GameState();
    for (let i = 0; i < 60 && !game.isOver; i++) {
      const uci = pickRandomish(game, 0.5, rng)!;
      expect(game.legalUci()).toContain(uci);
      game.moveUci(uci);
    }
  });

  it('grabs the most valuable capture when greedy', () => {
    // The pawn can take a knight or the queen; the greedy choice is the queen.
    const game = new GameState('4k3/8/8/2n1q3/3P4/8/8/4K3 w - - 0 1');
    for (let seed = 1; seed <= 5; seed++) expect(pickRandomish(game, 1, createRng(seed))).toBe('d4e5');
  });

  it('takes a mate in one when greedy, without changing the game', () => {
    const game = new GameState('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1');
    expect(pickRandomish(game, 1, createRng(3))).toBe('a1a8');
    expect(game.history).toHaveLength(0);
  });
});

/** Fake engine answering with fixed lines. */
class FakeWorker implements EngineWorker {
  onmessage: EngineWorker['onmessage'] = null;
  onerror: EngineWorker['onerror'] = null;
  sent: string[] = [];
  constructor(private readonly respond: (cmd: string) => string[]) {}
  postMessage(cmd: string) {
    this.sent.push(cmd);
    const lines = this.respond(cmd);
    queueMicrotask(() => lines.forEach((data) => this.onmessage?.({ data })));
  }
  terminate() {}
}

const fakeEngine = (best: string, infos: string[] = []) =>
  new FakeWorker((cmd) => {
    if (cmd === 'uci') return ['id name Fake', 'uciok'];
    if (cmd === 'isready') return ['readyok'];
    if (cmd.startsWith('go')) return [...infos, `bestmove ${best}`];
    return [];
  });

describe('Stockfish client and bot (fake engine)', () => {
  it('collects multipv candidates in rank order', async () => {
    const client = new StockfishClient(
      fakeEngine('e2e4', [
        'info depth 4 multipv 1 score cp 30 pv e2e4',
        'info depth 4 multipv 2 score cp 20 pv d2d4',
      ]),
    );
    await client.init(1000);
    const res = await client.search({ fen: new GameState().fen, depth: 4, multipv: 2 });
    expect(res.best).toBe('e2e4');
    expect(res.candidates.map((c) => c.uci)).toEqual(['e2e4', 'd2d4']);
  });

  it('limits a search by nodes and skill, at full strength unless told', async () => {
    const worker = fakeEngine('e2e4');
    const client = new StockfishClient(worker);
    await client.init(1000);
    expect(worker.sent).toContain('setoption name UCI_LimitStrength value false');
    await client.search({ fen: new GameState().fen, nodes: 20_000, skill: 3 });
    expect(worker.sent).toContain('setoption name Skill Level value 3');
    expect(worker.sent.at(-1)).toBe('go nodes 20000');
    await client.search({ fen: new GameState().fen, nodes: 5_000, movetime: 300 });
    expect(worker.sent).toContain('setoption name Skill Level value 20');
    expect(worker.sent.at(-1)).toMatch(/^go .*nodes 5000/);
    expect(worker.sent.at(-1)).toMatch(/movetime 300/);
  });

  it('reports the nodes and time of the last search', async () => {
    const client = new StockfishClient(
      fakeEngine('e2e4', ['info depth 9 score cp 20 nodes 40000 nps 80000 time 500 pv e2e4']),
    );
    await client.init(1000);
    const res = await client.search({ fen: new GameState().fen, nodes: 40_000 });
    expect(res).toMatchObject({ nodes: 40_000, timeMs: 500 });
  });

  it('stops a search that runs out of time so its late answer is not taken by the next one', async () => {
    vi.useFakeTimers();
    try {
      let searches = 0;
      const worker = new FakeWorker((cmd) => {
        if (cmd === 'uci') return ['uciok'];
        if (cmd === 'isready') return ['readyok'];
        // The first search never finishes on its own; it answers only when stopped.
        if (cmd.startsWith('go')) return ++searches === 1 ? [] : ['bestmove g1f3'];
        if (cmd === 'stop') return ['bestmove e2e4'];
        return [];
      });
      const client = new StockfishClient(worker);
      const ready = client.init(1000);
      await vi.runAllTimersAsync();
      await ready;
      const first = client.search({ fen: new GameState().fen, movetime: 10 });
      const failed = expect(first).rejects.toThrow('Engine timeout');
      await vi.advanceTimersByTimeAsync(16_000);
      await failed;
      expect(worker.sent).toContain('stop');
      const second = client.search({ fen: new GameState().fen, movetime: 10 });
      await vi.runAllTimersAsync();
      expect((await second).best).toBe('g1f3');
      expect(client.alive).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  const instantBot = (start: () => Promise<StockfishClient>) =>
    new Bot(
      start,
      createRng(5),
      () => 0,
      async () => {},
    );

  it('uses the engine for strong levels', async () => {
    const bot = instantBot(async () => {
      const c = new StockfishClient(fakeEngine('g1f3'));
      await c.init(1000);
      return c;
    });
    expect(await bot.chooseMove(new GameState(), 8)).toEqual({ uci: 'g1f3', fallback: false });
  });

  it('with a clock, takes back at once and thinks longer over a quiet move', async () => {
    const waited = async (best: string): Promise<number> => {
      const waits: number[] = [];
      const bot = new Bot(
        async () => {
          const c = new StockfishClient(fakeEngine(best));
          await c.init(1000);
          return c;
        },
        createRng(5),
        () => 0,
        async (ms) => void waits.push(ms),
      );
      const game = new GameState();
      for (const uci of ['e2e4', 'd7d5', 'g1f3', 'g8f6', 'e4d5']) game.moveUci(uci);
      const clock = { remaining: 600_000, increment: 0, initial: 600_000 };
      expect((await bot.chooseMove(game, 8, clock))?.uci).toBe(best);
      return waits.at(-1)!;
    };
    const recapture = await waited('f6d5');
    const quiet = await waited('e7e6');
    expect(recapture).toBeLessThan(quiet * 0.5);
    expect(quiet).toBeLessThan(5_000);
  });

  it('plays engine levels with their own nodes and skill', async () => {
    const worker = fakeEngine('g1f3');
    const bot = instantBot(async () => {
      const c = new StockfishClient(worker);
      await c.init(1000);
      return c;
    });
    await bot.chooseMove(new GameState(), 7);
    const strategy = STRATEGIES[7] as { skill: number; nodes: number };
    expect(worker.sent).toContain(`setoption name Skill Level value ${strategy.skill}`);
    expect(worker.sent.at(-1)).toBe(`go nodes ${strategy.nodes}`);
  });

  it('measures the device when the engine starts and keeps the estimate', async () => {
    const reported: number[] = [];
    const bot = new Bot(
      async () => {
        const c = new StockfishClient(
          fakeEngine('g1f3', [`info depth 10 score cp 20 nodes ${BENCH_NODES} time 400 pv g1f3`]),
        );
        await c.init(1000);
        return c;
      },
      createRng(5),
      () => 0,
      async () => {},
      { known: null, changed: (nps) => reported.push(nps) },
    );
    await bot.preload();
    expect(bot.speed).toBe(100_000);
    expect(reported).toEqual([100_000]);
  });

  it('starts the engine again after it has died', async () => {
    let starts = 0;
    const clients: StockfishClient[] = [];
    const bot = instantBot(async () => {
      starts++;
      const c = new StockfishClient(fakeEngine('g1f3'));
      await c.init(1000);
      clients.push(c);
      return c;
    });
    expect(await bot.chooseMove(new GameState(), 8)).toEqual({ uci: 'g1f3', fallback: false });
    clients[0]!.terminate();
    expect(await bot.chooseMove(new GameState(), 8)).toEqual({ uci: 'g1f3', fallback: false });
    expect(starts).toBe(2);
  });

  it('falls back to legal random moves if the engine fails to start', async () => {
    const bot = instantBot(() => Promise.reject(new Error('no wasm')));
    const game = new GameState();
    const move = await bot.chooseMove(game, 6);
    expect(move?.fallback).toBe(true);
    expect(game.legalUci()).toContain(move?.uci);
  });

  it('ignores illegal engine output', async () => {
    const bot = instantBot(async () => {
      const c = new StockfishClient(fakeEngine('e2e5'));
      await c.init(1000);
      return c;
    });
    const move = await bot.chooseMove(new GameState(), 9);
    expect(move?.fallback).toBe(true);
  });

  it('level 1 never starts the engine', async () => {
    let started = false;
    const bot = instantBot(async () => {
      started = true;
      throw new Error('should not start');
    });
    expect(await bot.chooseMove(new GameState(), 1)).not.toBeNull();
    expect(started).toBe(false);
  });

  it('returns null when there are no legal moves', async () => {
    const bot = instantBot(() => Promise.reject(new Error('x')));
    expect(await bot.chooseMove(new GameState('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'), 1)).toBeNull();
  });
});

/** Adapts the Node build of Stockfish to the Worker-like interface. */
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

describe('real Stockfish (lite, single-threaded)', () => {
  it('finds mate in one and plays every ladder strategy legally', async () => {
    const client = new StockfishClient(nodeStockfish());
    await client.init(30_000);
    const mateIn1 = new GameState('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1');
    const res = await client.search({ fen: mateIn1.fen, depth: 8, multipv: 3 });
    expect(res.best).toBe('a1a8');
    expect(res.candidates[0]?.cp).toBeGreaterThan(90_000);

    const bot = new Bot(
      async () => client,
      createRng(11),
      () => 0,
      async () => {},
    );
    for (const level of [2, 5, 6, 10] as const) {
      const game = new GameState();
      const move = await bot.chooseMove(game, level);
      expect(move?.fallback).toBe(false);
      expect(game.legalUci()).toContain(move?.uci);
    }
    client.terminate();
  }, 60_000);
});

describe('device speed', () => {
  it('turns a search into nodes per second, ignoring empty ones', () => {
    expect(npsFrom(40_000, 400)).toBe(100_000);
    expect(npsFrom(0, 400)).toBeNull();
    expect(npsFrom(40_000, 0)).toBeNull();
  });

  it('blends new measurements into the estimate', () => {
    expect(blendNps(null, 50_000)).toBe(50_000);
    expect(blendNps(100_000, 50_000)).toBe(85_000);
  });

  it('offers every level on a fast device and while the speed is unknown', () => {
    for (const l of LEVELS) {
      expect(levelPlayable(l.id, null)).toBe(true);
      expect(levelPlayable(l.id, 900_000)).toBe(true);
    }
  });

  it('withholds only the levels too slow for the device, strongest first', () => {
    // Fast enough for level 8 but not for 9 and 10.
    const nps = Math.ceil((levelNodes(8) * 1000 * 1.3) / MAX_MOVE_MS);
    expect(expectedMoveMs(8, nps)).toBeLessThanOrEqual(MAX_MOVE_MS);
    const playable = LEVELS.filter((l) => levelPlayable(l.id, nps)).map((l) => l.id);
    expect(playable).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(playableLevel(10, nps)).toBe(8);
    expect(playableLevel(6, nps)).toBe(6);
    // Levels that barely use the engine are always there.
    expect(playableLevel(10, 1)).toBe(5);
  });
});
