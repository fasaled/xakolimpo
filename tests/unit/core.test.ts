import { describe, expect, it } from 'vitest';
import { GameState } from '../../src/lib/core/game';
import { detectLocale, dictionaries, translate } from '../../src/lib/core/i18n';
import {
  EMPTY_PROGRESS,
  Persistence,
  recordResult,
  suggestLevel,
  type KeyValueStore,
} from '../../src/lib/core/persistence';
import { animFactor, DEFAULT_SETTINGS, sanitizeSettings, resolveTheme } from '../../src/lib/core/settings';

class MemoryStore implements KeyValueStore {
  data = new Map<string, string>();
  getItem = (k: string) => this.data.get(k) ?? null;
  setItem = (k: string, v: string) => void this.data.set(k, v);
  removeItem = (k: string) => void this.data.delete(k);
}

describe('i18n', () => {
  it('detects the browser language with English as fallback', () => {
    expect(detectLocale(['es-ES', 'en'])).toBe('es');
    expect(detectLocale(['eu-ES', 'es'])).toBe('es');
    expect(detectLocale(['en-GB'])).toBe('en');
    expect(detectLocale(['fr-FR'])).toBe('en');
    expect(detectLocale([])).toBe('en');
  });

  it('both dictionaries have the same keys and placeholders', () => {
    const es = dictionaries.es;
    const en = dictionaries.en;
    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
    const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const key of Object.keys(es) as (keyof typeof es)[]) {
      expect(placeholders(en[key]), key).toEqual(placeholders(es[key]));
      expect(en[key].trim(), key).not.toBe('');
    }
  });

  it('interpolates parameters', () => {
    expect(translate('es', 'setup.record', { wins: 2, losses: 1, draws: 0 })).toBe(
      '2 ganadas, 1 perdidas, 0 tablas',
    );
    expect(translate('en', 'over.suggestUp', { name: 'Titan', elo: 1700 })).toBe('Try Titan (≈ 1700)?');
  });
});

describe('settings', () => {
  it('sanitizes stored values and keeps valid ones', () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings({ pieceStyle: 'ultra', sound: false, language: 'en' })).toEqual({
      ...DEFAULT_SETTINGS,
      sound: false,
      language: 'en',
    });
  });

  it('keeps a valid theme and resolves automatic to the system preference', () => {
    expect(sanitizeSettings({ theme: 'dark' }).theme).toBe('dark');
    expect(sanitizeSettings({ theme: 'night' }).theme).toBe('dark'); // stored by v0.2
    expect(sanitizeSettings({ theme: 'dusk' }).theme).toBe('time');
    expect(sanitizeSettings({ theme: 'auto' }).theme).toBe('auto'); // a choice stored before v1.6 stays
    expect(sanitizeSettings({ pieceStyle: 'lapis' }).pieceStyle).toBe('lapis');
    expect(sanitizeSettings({ pieceStyle: 'kids' }).pieceStyle).toBe('kids');
    expect(sanitizeSettings({ owl: false }).owl).toBe(false);
    expect(sanitizeSettings({ owl: 'no' }).owl).toBe(true);
    expect(resolveTheme('auto', true, true)).toBe('dark');
    expect(resolveTheme('auto', false, false)).toBe('light');
    expect(resolveTheme('light', true, false)).toBe('light');
    // By the hour (the default from v1.6): light while the sun is up, whatever the system says.
    expect(DEFAULT_SETTINGS.theme).toBe('time');
    expect(resolveTheme('time', true, true)).toBe('light');
    expect(resolveTheme('time', false, false)).toBe('dark');
  });

  it('shows the Olympus background unless the plain one was chosen', () => {
    expect(DEFAULT_SETTINGS.backdrop).toBe('olympus');
    expect(sanitizeSettings({ backdrop: 'plain' }).backdrop).toBe('plain');
    expect(sanitizeSettings({ backdrop: 'space' }).backdrop).toBe('olympus');
  });

  it('reduced motion disables animation', () => {
    expect(animFactor('slow', true)).toBe(0);
    expect(animFactor('fast', false)).toBeLessThan(animFactor('normal', false));
  });
});

describe('persistence', () => {
  it('round-trips settings and sessions', () => {
    const store = new MemoryStore();
    const p = new Persistence(store);
    p.saveSettings({ ...DEFAULT_SETTINGS, pieceStyle: 'pottery' });
    expect(p.loadSettings().pieceStyle).toBe('pottery');

    const game = new GameState();
    game.moveUci('e2e4');
    p.saveSession({ mode: 'bot', humanColor: 'w', level: 3, game: game.serialize() });
    expect(p.loadSession()?.game.moves).toEqual(['e2e4']);
    p.clearSession();
    expect(p.loadSession()).toBeNull();
  });

  it('keeps a game with another device only with its game id and rival key', () => {
    const store = new MemoryStore();
    const p = new Persistence(store);
    const game = new GameState();
    game.moveUci('e2e4');
    const remote = { gameId: '0123456789abcdef', rivalKey: 'B'.repeat(87), clock: '5+3' };
    p.saveSession({ mode: 'remote', humanColor: 'b', level: 3, game: game.serialize(), remote });
    expect(p.loadSession()?.remote).toEqual(remote);
    p.saveSession({ mode: 'remote', humanColor: 'b', level: 3, game: game.serialize() });
    expect(p.loadSession()).toBeNull();
    p.saveSession({
      mode: 'remote',
      humanColor: 'b',
      level: 3,
      game: game.serialize(),
      remote: { ...remote, gameId: 'not-hex' },
    });
    expect(p.loadSession()).toBeNull();
    // Other modes drop a stray remote block.
    p.saveSession({ mode: 'bot', humanColor: 'w', level: 3, game: game.serialize(), remote });
    expect(p.loadSession()?.remote).toBeUndefined();
  });

  it('discards corrupted or unknown-version data', () => {
    const store = new MemoryStore();
    const p = new Persistence(store);
    store.setItem('xakolimpo:session', '{not json');
    expect(p.loadSession()).toBeNull();
    store.setItem('xakolimpo:session', JSON.stringify({ v: 99, data: {} }));
    expect(p.loadSession()).toBeNull();
    store.setItem(
      'xakolimpo:session',
      JSON.stringify({
        v: 1,
        data: { mode: 'bot', humanColor: 'w', level: 3, game: { initialFen: 'x', moves: ['e2e4'] } },
      }),
    );
    expect(p.loadSession()).toBeNull();
    expect(p.loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('survives storage that throws', () => {
    const p = new Persistence({
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('full');
      },
      removeItem: () => undefined,
    });
    expect(() => p.saveSettings(DEFAULT_SETTINGS)).not.toThrow();
    expect(p.loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('records results and suggests level changes', () => {
    let progress = structuredClone(EMPTY_PROGRESS);
    progress = recordResult(progress, 3, 'win');
    expect(suggestLevel(progress, 3)).toBeNull();
    progress = recordResult(progress, 3, 'win');
    expect(suggestLevel(progress, 3)).toBe(4);
    progress = recordResult(progress, 3, 'loss');
    progress = recordResult(progress, 3, 'loss');
    expect(suggestLevel(progress, 3)).toBeNull();
    progress = recordResult(progress, 3, 'loss');
    expect(suggestLevel(progress, 3)).toBe(2);
    expect(progress.levels[3]).toEqual({ wins: 2, losses: 3, draws: 0, streak: -3 });
    expect(suggestLevel(recordResult(recordResult(EMPTY_PROGRESS, 10, 'win'), 10, 'win'), 10)).toBeNull();
  });

  it('round-trips progress', () => {
    const p = new Persistence(new MemoryStore());
    p.saveProgress({ ...recordResult(EMPTY_PROGRESS, 2, 'draw'), onboardingDone: true, lastLevel: 5 });
    const loaded = p.loadProgress();
    expect(loaded.onboardingDone).toBe(true);
    expect(loaded.lastLevel).toBe(5);
    expect(loaded.levels[2]?.draws).toBe(1);
  });

  it('remembers that installing was suggested', () => {
    const p = new Persistence(new MemoryStore());
    expect(p.loadProgress().installOffered).toBe(false);
    p.saveProgress({ ...EMPTY_PROGRESS, installOffered: true });
    expect(p.loadProgress().installOffered).toBe(true);
  });
});
