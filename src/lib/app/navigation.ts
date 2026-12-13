/**
 * The app's screens and their addresses (PLAN.md §3, v2.0). The controller decides which screen is
 * on (at once, so game logic never waits for the router); the router writes it into the address
 * bar and history. Nothing here touches the DOM or SvelteKit, so the rules can be tested.
 */

export type Screen = 'menu' | 'setup' | 'game' | 'games' | 'review' | 'pair' | 'friends' | 'editor';

/** The route of each screen: its SvelteKit route id, in the (app) group under src/routes. */
export const SCREEN_ROUTE = {
  menu: '/(app)',
  setup: '/(app)/setup',
  game: '/(app)/play',
  games: '/(app)/games',
  review: '/(app)/games/review',
  pair: '/(app)/pair',
  friends: '/(app)/friends',
  editor: '/(app)/editor',
} as const satisfies Record<Screen, string>;

export type ScreenRoute = (typeof SCREEN_ROUTE)[Screen];

/** The query parameter of the review screen that names the game. */
export const REVIEW_PARAM = 'game';

const BY_ROUTE = new Map<string, Screen>(
  Object.entries(SCREEN_ROUTE).map(([screen, route]) => [route, screen as Screen]),
);

/** The screen a route shows, or null for an address the app does not have. */
export function screenOfRoute(routeId: string | null | undefined): Screen | null {
  return (routeId && BY_ROUTE.get(routeId)) || null;
}

/** The address of a route id, from the base path: groups are not part of it (`/(app)` is `/`). */
export function routePath(routeId: string): string {
  const path = routeId.replace(/\/\([^)]+\)/g, '');
  return path ? `${path}/` : '/';
}

/** How deep each screen sits: the slide between two screens goes forwards or back by it. */
export const SCREEN_DEPTH: Record<Screen, number> = {
  menu: 0,
  setup: 1,
  games: 1,
  friends: 1,
  editor: 1,
  pair: 2,
  game: 3,
  review: 3,
};

/**
 * How a screen change is written into the history:
 * - `back`: the screen before in the history is the one wanted; go back to it, so the system's
 *   back button and the app's own agree and the history does not grow with every round trip;
 * - `replace`: the screen left is done with (choosing a game once it starts, a finished game once
 *   it is reviewed, a screen left upwards that was opened from outside the app);
 * - `push`: a new step forwards.
 */
export type HistoryMove = 'push' | 'replace' | 'back';

export function historyMove(from: Screen, to: Screen, previous: Screen | null): HistoryMove {
  if (from === to) return 'replace';
  if (previous === to && SCREEN_DEPTH[to] <= SCREEN_DEPTH[from]) return 'back';
  if (SCREEN_DEPTH[to] < SCREEN_DEPTH[from]) return 'replace';
  // Into a game from the screens that set it up: back from the game goes to where they started.
  if (to === 'game' && from !== 'menu') return 'replace';
  if (to === 'review' && from === 'game') return 'replace';
  return 'push';
}

/** Which way the screens slide. */
export function slideDirection(from: Screen, to: Screen): 'forward' | 'back' {
  return SCREEN_DEPTH[to] < SCREEN_DEPTH[from] ? 'back' : 'forward';
}

/**
 * A record of the app's own history entries, so the app knows which screen is behind the current
 * one. It follows what the router reports; entries from before the app was opened are unknown.
 */
export class ScreenHistory {
  private entries: Screen[] = [];
  private index = -1;

  get current(): Screen | null {
    return this.entries[this.index] ?? null;
  }

  /** The screen one step back in the history, if the app knows it. */
  get previous(): Screen | null {
    return this.index > 0 ? (this.entries[this.index - 1] ?? null) : null;
  }

  /** The app has opened on `screen` (a first load or a reload). */
  enter(screen: Screen): void {
    this.entries = [screen];
    this.index = 0;
  }

  /** A navigation the app made: a new entry, or the current one replaced. */
  went(screen: Screen, replace: boolean): void {
    if (replace && this.index >= 0) {
      this.entries[this.index] = screen;
      return;
    }
    this.entries = [...this.entries.slice(0, this.index + 1), screen];
    this.index = this.entries.length - 1;
  }

  /** The browser moved `delta` entries through the history (back is negative) and shows `screen`. */
  traversed(screen: Screen, delta: number): void {
    const target = this.index + delta;
    if (target < 0) {
      // Back past the first entry the app knew: what lies before is now known.
      this.entries = [screen];
      this.index = 0;
    } else if (target >= this.entries.length) {
      this.entries = [...this.entries, screen];
      this.index = this.entries.length - 1;
    } else {
      this.index = target;
      this.entries[target] = screen;
    }
  }
}
