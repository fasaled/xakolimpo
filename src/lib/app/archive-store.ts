import { sanitizeArchived, type ArchivedGame } from '../core/archive';

/** Where finished games are kept. Entries must be plain objects (not reactive proxies): they are cloned. */
export interface ArchiveStore {
  /** Every game, the most recent first. */
  list(): Promise<ArchivedGame[]>;
  put(entry: ArchivedGame): Promise<void>;
  remove(ids: readonly string[]): Promise<void>;
  clear(): Promise<void>;
}

/** Keeps games for this visit only: tests, and browsers without IndexedDB (some private modes). */
export class MemoryArchiveStore implements ArchiveStore {
  private readonly games = new Map<string, ArchivedGame>();

  list(): Promise<ArchivedGame[]> {
    return Promise.resolve(
      [...this.games.values()].sort((a, b) => b.endedAt - a.endedAt).map((g) => structuredClone(g)),
    );
  }

  put(entry: ArchivedGame): Promise<void> {
    this.games.set(entry.id, structuredClone(entry));
    return Promise.resolve();
  }

  remove(ids: readonly string[]): Promise<void> {
    for (const id of ids) this.games.delete(id);
    return Promise.resolve();
  }

  clear(): Promise<void> {
    this.games.clear();
    return Promise.resolve();
  }
}

const DB_NAME = 'xakolimpo';
const DB_VERSION = 1;
const GAMES = 'games';

function done(request: IDBRequest): Promise<unknown> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function committed(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

/**
 * The history in IndexedDB (native, no library): one record per game, keyed by id. Records are
 * checked with `sanitizeArchived` when read, so a damaged one is skipped instead of breaking the list.
 */
export class IdbArchiveStore implements ArchiveStore {
  private constructor(private readonly db: IDBDatabase) {}

  static async open(factory: IDBFactory = indexedDB): Promise<IdbArchiveStore> {
    const request = factory.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(GAMES)) db.createObjectStore(GAMES, { keyPath: 'id' });
    };
    const db = (await done(request)) as IDBDatabase;
    return new IdbArchiveStore(db);
  }

  async list(): Promise<ArchivedGame[]> {
    const tx = this.db.transaction(GAMES, 'readonly');
    const rows = (await done(tx.objectStore(GAMES).getAll())) as unknown[];
    return rows
      .map(sanitizeArchived)
      .filter((g): g is ArchivedGame => g !== null)
      .sort((a, b) => b.endedAt - a.endedAt);
  }

  async put(entry: ArchivedGame): Promise<void> {
    const tx = this.db.transaction(GAMES, 'readwrite');
    tx.objectStore(GAMES).put(entry);
    await committed(tx);
  }

  async remove(ids: readonly string[]): Promise<void> {
    const tx = this.db.transaction(GAMES, 'readwrite');
    const store = tx.objectStore(GAMES);
    for (const id of ids) store.delete(id);
    await committed(tx);
  }

  async clear(): Promise<void> {
    const tx = this.db.transaction(GAMES, 'readwrite');
    tx.objectStore(GAMES).clear();
    await committed(tx);
  }
}

/** The best store this browser offers. */
export async function openArchiveStore(): Promise<ArchiveStore> {
  try {
    if (typeof indexedDB === 'undefined') throw new Error('No IndexedDB');
    return await IdbArchiveStore.open();
  } catch (error) {
    console.warn('Game history will not be kept after this visit', error);
    return new MemoryArchiveStore();
  }
}
