import type { KeyValueStore } from '../core/persistence';

/** localStorage can be missing or throw (private mode, disabled storage): fall back to memory. */
export function browserStorage(): KeyValueStore {
  try {
    const probe = '__xakolimpo_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    const memory = new Map<string, string>();
    return {
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => void memory.set(k, v),
      removeItem: (k) => void memory.delete(k),
    };
  }
}
