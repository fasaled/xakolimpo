import { parseBestMove, parseInfo, type Candidate } from './uci';

/** The part of the Worker API the client needs; a fake can be injected in tests. */
export interface EngineWorker {
  postMessage(message: string): void;
  terminate(): void;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: ((event: unknown) => void) | null;
}

export interface SearchOptions {
  fen: string;
  multipv?: number;
  depth?: number;
  movetime?: number;
  /** Limit strength to this Elo (Stockfish accepts 1320–3190); null for full strength. */
  limitElo?: number | null;
}

export interface SearchResult {
  best: string | null;
  /** Candidates ordered by engine preference (multipv rank). */
  candidates: Candidate[];
}

/**
 * Talks UCI to Stockfish running in a Web Worker. Searches are serialized, so
 * option changes never race with a running search.
 */
export class StockfishClient {
  private listeners = new Set<(line: string) => void>();
  private queue: Promise<unknown> = Promise.resolve();
  private dead = false;

  constructor(private readonly worker: EngineWorker) {
    worker.onmessage = (event) => {
      if (typeof event.data !== 'string') return; // download progress objects
      for (const listener of [...this.listeners]) listener(event.data);
    };
    worker.onerror = () => {
      this.dead = true;
      for (const listener of [...this.listeners]) listener('__error__');
    };
  }

  get alive(): boolean {
    return !this.dead;
  }

  private send(command: string): void {
    this.worker.postMessage(command);
  }

  private waitFor(match: (line: string) => boolean, timeoutMs: number, onLine?: (line: string) => void) {
    return new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.listeners.delete(listener);
        reject(new Error('Engine timeout'));
      }, timeoutMs);
      const listener = (line: string) => {
        if (line === '__error__') {
          clearTimeout(timer);
          this.listeners.delete(listener);
          reject(new Error('Engine crashed'));
          return;
        }
        onLine?.(line);
        if (match(line)) {
          clearTimeout(timer);
          this.listeners.delete(listener);
          resolve(line);
        }
      };
      this.listeners.add(listener);
    });
  }

  /** Handshake. Rejects if the engine does not answer in time. */
  async init(timeoutMs = 20_000): Promise<void> {
    const uciok = this.waitFor((l) => l === 'uciok', timeoutMs);
    this.send('uci');
    await uciok;
    this.send('setoption name Hash value 16');
    await this.isReady(timeoutMs);
  }

  private async isReady(timeoutMs = 10_000): Promise<void> {
    const ready = this.waitFor((l) => l === 'readyok', timeoutMs);
    this.send('isready');
    await ready;
  }

  newGame(): Promise<void> {
    return this.enqueue(async () => {
      this.send('ucinewgame');
      await this.isReady();
    });
  }

  search(options: SearchOptions): Promise<SearchResult> {
    return this.enqueue(() => this.runSearch(options));
  }

  /** Asks the engine to finish the current search early (it still answers bestmove). */
  stop(): void {
    this.send('stop');
  }

  terminate(): void {
    this.dead = true;
    try {
      this.send('quit');
    } finally {
      this.worker.terminate();
    }
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task);
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async runSearch(opts: SearchOptions): Promise<SearchResult> {
    if (this.dead) throw new Error('Engine is not running');
    const limit = opts.limitElo ?? null;
    this.send(`setoption name UCI_LimitStrength value ${limit !== null}`);
    if (limit !== null)
      this.send(`setoption name UCI_Elo value ${Math.round(Math.min(3190, Math.max(1320, limit)))}`);
    this.send(`setoption name MultiPV value ${opts.multipv ?? 1}`);
    await this.isReady();

    const byRank = new Map<number, Candidate>();
    const done = this.waitFor(
      (l) => l.startsWith('bestmove'),
      (opts.movetime ?? 5_000) + 15_000,
      (line) => {
        const info = parseInfo(line);
        if (info) byRank.set(info.multipv, info.candidate);
      },
    );
    this.send(`position fen ${opts.fen}`);
    this.send(opts.depth ? `go depth ${opts.depth}` : `go movetime ${opts.movetime ?? 1000}`);
    let bestLine: string;
    try {
      bestLine = await done;
    } catch (error) {
      if (!(error instanceof Error) || error.message !== 'Engine timeout') throw error;
      // The engine is still thinking: stop it and swallow its late answer, or the next search
      // would take that stale move for its own.
      const late = this.waitFor((l) => l.startsWith('bestmove'), 5_000);
      this.send('stop');
      await late.catch(() => {
        this.dead = true;
      });
      throw error;
    }
    const candidates = [...byRank.entries()].sort((a, b) => a[0] - b[0]).map(([, c]) => c);
    return { best: parseBestMove(bestLine), candidates };
  }
}

/** Starts the bundled engine (static/engine/stockfish.js + .wasm, served from the app's base). */
export async function startBundledEngine(): Promise<StockfishClient> {
  const url = new URL(`${import.meta.env.BASE_URL}engine/stockfish.js`, document.baseURI);
  const client = new StockfishClient(new Worker(url) as unknown as EngineWorker);
  try {
    await client.init();
    return client;
  } catch (error) {
    client.terminate();
    throw error;
  }
}
