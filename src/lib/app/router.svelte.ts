import { goto, type AfterNavigate } from '$app/navigation';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { historyMove, SCREEN_ROUTE, ScreenHistory, screenOfRoute, type Screen } from './navigation';

export interface GoOptions {
  query?: Record<string, string>;
  replace?: boolean;
}

/** What the controller needs from the router: writing a screen change into the address bar. */
export interface Navigator {
  /**
   * Shows `to`, with an optional query; `replace` keeps the screen left out of the history.
   * Resolves once the address has changed (at once when it already shows `to`, or when going back
   * through the history).
   */
  go(to: Screen, options?: GoOptions): Promise<void>;
  /** The app's own address (its root), for invitation links. */
  readonly home: string;
}

/** The SvelteKit side of the navigation: `goto` and the history, kept in step with the screens. */
export class Router implements Navigator {
  private readonly screens = new ScreenHistory();
  private replacing = false;

  get home(): string {
    return location.origin + resolve('/(app)');
  }

  async go(to: Screen, { query = {}, replace = false }: GoOptions = {}): Promise<void> {
    const pairs = Object.entries(query).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
    const search = pairs.length ? `?${pairs.join('&')}` : '';
    // The screen on view is the one in the address bar: after the back button, the controller
    // only learns of it as it arrives.
    const from = screenOfRoute(page.route.id);
    if (from === to && page.url.search === search) return;
    const move = replace || !from ? 'replace' : historyMove(from, to, this.screens.previous);
    if (move === 'back') {
      history.back();
      return;
    }
    this.replacing = move === 'replace';
    // The address is resolve()d; only its query is appended. (resolve() takes the query too, but
    // its types refuse a route that is one of several, as SCREEN_ROUTE[to] is.)
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    await goto(`${resolve(SCREEN_ROUTE[to])}${search}`, {
      replace: this.replacing,
    });
  }

  /** Takes note of a navigation that has happened; returns the screen now on, if the app has it. */
  record(navigation: AfterNavigate): Screen | null {
    const screen = screenOfRoute(navigation.to?.route.id);
    const replacing = this.replacing;
    this.replacing = false;
    if (!screen) return null;
    if (navigation.type === 'enter') this.screens.enter(screen);
    else if (navigation.type === 'popstate') this.screens.traversed(screen, navigation.delta ?? 0);
    else this.screens.went(screen, replacing);
    return screen;
  }
}
