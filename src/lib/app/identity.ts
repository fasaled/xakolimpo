import { generateKeys } from '../net/protocol';

/**
 * This device's signing keys for play between two devices. The private key is not extractable
 * and lives in IndexedDB (a CryptoKey can be stored there, never read out), so a resumed game is
 * only accepted from the same rival. Without IndexedDB the keys last for this visit only.
 */

const DB_NAME = 'xakolimpo-keys';
const STORE = 'keys';
const ID = 'device';

let cached: Promise<CryptoKeyPair> | null = null;

export function deviceKeys(): Promise<CryptoKeyPair> {
  cached ??= load().catch((error: unknown) => {
    console.warn('Signing keys will not be kept after this visit', error);
    return generateKeys();
  });
  return cached;
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

async function load(): Promise<CryptoKeyPair> {
  if (typeof indexedDB === 'undefined') throw new Error('No IndexedDB');
  const open = indexedDB.open(DB_NAME, 1);
  open.onupgradeneeded = () => open.result.createObjectStore(STORE);
  const db = await request(open);
  try {
    const stored = (await request(db.transaction(STORE).objectStore(STORE).get(ID))) as
      CryptoKeyPair | undefined;
    if (stored?.privateKey && stored.publicKey) return stored;
    const keys = await generateKeys();
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(keys, ID);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    });
    return keys;
  } finally {
    db.close();
  }
}
