import { describe, expect, it } from 'vitest';
import {
  historyMove,
  SCREEN_ROUTE,
  ScreenHistory,
  routePath,
  screenOfRoute,
  slideDirection,
  type Screen,
} from '../../src/lib/app/navigation';

describe('screen routes', () => {
  it('maps every screen to its own route and back', () => {
    const routes = Object.values(SCREEN_ROUTE);
    expect(new Set(routes).size).toBe(routes.length);
    for (const [screen, route] of Object.entries(SCREEN_ROUTE)) expect(screenOfRoute(route)).toBe(screen);
  });

  it('writes the address of a route without its group, ending in a slash', () => {
    expect(routePath(SCREEN_ROUTE.menu)).toBe('/');
    expect(routePath(SCREEN_ROUTE.setup)).toBe('/setup/');
    expect(routePath(SCREEN_ROUTE.review)).toBe('/games/review/');
  });

  it('knows no screen for an unknown route', () => {
    expect(screenOfRoute(null)).toBeNull();
    expect(screenOfRoute('/nowhere')).toBeNull();
    expect(screenOfRoute('/setup')).toBeNull();
  });
});

describe('historyMove', () => {
  it('goes back when the screen wanted is the one behind', () => {
    expect(historyMove('setup', 'menu', 'menu')).toBe('back');
    expect(historyMove('review', 'games', 'games')).toBe('back');
  });

  it('replaces when leaving upwards to a screen that is not behind (opened from a link)', () => {
    expect(historyMove('game', 'menu', null)).toBe('replace');
    expect(historyMove('editor', 'menu', 'games')).toBe('replace');
  });

  it('pushes a step forwards from the menu', () => {
    expect(historyMove('menu', 'setup', null)).toBe('push');
    expect(historyMove('menu', 'game', null)).toBe('push');
    expect(historyMove('games', 'review', 'menu')).toBe('push');
  });

  it('replaces the screen that set a game up, so back from the game is the menu', () => {
    for (const from of ['setup', 'editor', 'pair', 'friends'] as Screen[])
      expect(historyMove(from, 'game', 'menu')).toBe('replace');
  });

  it('replaces a finished game with its review', () => {
    expect(historyMove('game', 'review', 'menu')).toBe('replace');
  });

  it('never goes back forwards: a deeper screen behind is not where "up" leads', () => {
    expect(historyMove('menu', 'game', 'game')).toBe('push');
  });

  it('replaces the same screen (another game reviewed)', () => {
    expect(historyMove('review', 'review', 'games')).toBe('replace');
  });
});

describe('slideDirection', () => {
  it('slides back towards the menu and forwards away from it', () => {
    expect(slideDirection('game', 'menu')).toBe('back');
    expect(slideDirection('menu', 'setup')).toBe('forward');
  });
});

describe('ScreenHistory', () => {
  it('follows pushes, replacements and the back button', () => {
    const h = new ScreenHistory();
    h.enter('menu');
    h.went('setup', false);
    expect(h.previous).toBe('menu');
    h.went('game', true);
    expect(h.current).toBe('game');
    expect(h.previous).toBe('menu');
    h.traversed('menu', -1);
    expect(h.current).toBe('menu');
    expect(h.previous).toBeNull();
    h.traversed('game', 1);
    expect(h.current).toBe('game');
  });

  it('drops the entries ahead when a new one is pushed', () => {
    const h = new ScreenHistory();
    h.enter('menu');
    h.went('games', false);
    h.traversed('menu', -1);
    h.went('editor', false);
    expect(h.previous).toBe('menu');
    h.traversed('editor', 1);
    expect(h.current).toBe('editor');
  });

  it('learns what lies before the first entry it knew', () => {
    const h = new ScreenHistory();
    h.enter('game');
    expect(h.previous).toBeNull();
    h.traversed('menu', -1);
    expect(h.current).toBe('menu');
    expect(h.previous).toBeNull();
  });
});
