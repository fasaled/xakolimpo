import { flushSync, untrack } from 'svelte';
import { Sfx, type SoundName } from '../audio/sfx';
import {
  createClock,
  nextTick,
  pauseClock,
  pressClock,
  startClock,
  timeControl,
  timeLeft,
  type ClockState,
  type TimeControl,
} from '../core/clock';
import { GameState } from '../core/game';
import { detectLocale, translate, type Locale, type MessageKey } from '../core/i18n';
import { levelInfo, STARTING_LEVEL, type Experience, type LevelId } from '../core/levels';
import {
  Persistence,
  recordResult,
  suggestLevel,
  type ColorChoice,
  type GameMode,
  type KeyValueStore,
  type Progress,
  type SavedClock,
} from '../core/persistence';
import { animFactor, resolveTheme, type Settings, type Theme } from '../core/settings';
import {
  opposite,
  type Color,
  type MoveRecord,
  type Outcome,
  type PieceType,
  type PromotionPiece,
  type Square,
} from '../core/types';
import type { ArchivedGame } from '../core/archive';
import { REVIEW_MOVETIME_MS } from '../engine/analyzer';
import { Bot } from '../engine/bot';
import { createRng } from '../engine/rng';
import { startBundledEngine } from '../engine/stockfish';
import { describeMove } from './announce';
import { openArchiveStore, type ArchiveStore } from './archive-store';
import { HistoryController } from './history.svelte';
import { BoardModel, type BoardPiece } from './board-model';

export type Screen = 'menu' | 'setup' | 'game' | 'games' | 'review';
export type Dialog =
  | 'settings'
  | 'history'
  | 'gameMenu'
  | 'confirmResign'
  | 'confirmRestart'
  | 'promotion'
  | 'gameOver'
  | 'installIos'
  | 'confirmClearHistory'
  | 'clock'
  | 'localStart'
  | null;

export interface Highlights {
  selected: Square | null;
  targets: { square: Square; capture: boolean }[];
  lastMove: { from: Square; to: Square } | null;
  check: Square | null;
  /** The move suggested by the hint button. */
  hint: { from: Square; to: Square } | null;
}

/** A captured piece breaking apart where it stood, after `delay` ms (when the attacker lands). */
export interface CaptureEffect {
  id: number;
  square: Square;
  type: PieceType;
  color: Color;
  delay: number;
}

/**
 * A passing look of one piece, by id: lifted while it slides (a knight hops higher), the pop of a
 * fresh promotion, and at the end the fallen king and the victor's glowing one.
 */
export type PieceFx = 'lift' | 'hop' | 'promote' | 'fallen' | 'victor';

/** How long the promotion pop lasts, in ms; keep in step with Board.svelte. */
const PROMOTE_MS = 600;
/** Pause between a decisive end and the game-over dialog, so the king's fall can be seen. */
const END_PAUSE_MS = 1300;
const DRAW_PAUSE_MS = 650;

/** Depth of each screen, for the direction of the slide between them. */
const SCREEN_ORDER: Record<Screen, number> = { menu: 0, setup: 1, games: 1, game: 2, review: 2 };

const NO_HIGHLIGHTS: Highlights = { selected: null, targets: [], lastMove: null, check: null, hint: null };
/** A clock under this many ms shows tenths, turns red and warns once. */
export const LOW_TIME_MS = 10_000;

/** Base duration of a move's slide, before the animation-speed setting. */
const MOVE_MS = 260;

export interface HistoryEntry {
  number: number;
  white?: string;
  black?: string;
}

/** Snapshot of the game that the UI renders. Recomputed after every change. */
export interface GameView {
  turn: Color;
  inCheck: boolean;
  outcome: Outcome | null;
  history: HistoryEntry[];
  /** Pieces captured *by* each side. */
  captured: Record<Color, PieceType[]>;
  plies: number;
}

const PIECE_ORDER: PieceType[] = ['q', 'r', 'b', 'n', 'p'];

function buildView(game: GameState): GameView {
  const history: HistoryEntry[] = [];
  const captured: Record<Color, PieceType[]> = { w: [], b: [] };
  const startsWithBlack = game.initialFen.split(' ')[1] === 'b';
  game.history.forEach((m, i) => {
    const ply = i + (startsWithBlack ? 1 : 0);
    const number = Math.floor(ply / 2) + 1;
    if (m.color === 'w') history.push({ number, white: m.san });
    else {
      const last = history.at(-1);
      if (last && last.number === number && !last.black) last.black = m.san;
      else history.push({ number, black: m.san });
    }
    if (m.captured) captured[m.color].push(m.captured);
  });
  for (const side of ['w', 'b'] as const)
    captured[side].sort((a, b) => PIECE_ORDER.indexOf(a) - PIECE_ORDER.indexOf(b));
  return {
    turn: game.turn,
    inCheck: game.inCheck,
    outcome: game.outcome,
    history,
    captured,
    plies: game.history.length,
  };
}

export class AppController {
  screen = $state<Screen>('menu');
  /** The screen on view: follows `screen`, inside a view transition where the browser has them. */
  shownScreen = $state<Screen>('menu');
  dialog = $state<Dialog>(null);
  settings = $state<Settings>() as Settings;
  progress = $state<Progress>() as Progress;
  locale = $state<Locale>('en');

  mode = $state<GameMode>('bot');
  humanColor = $state<Color>('w');
  level = $state<LevelId>(2);
  view = $state<GameView>(buildView(new GameState()));
  selected = $state<Square | null>(null);
  botThinking = $state(false);
  engineNotice = $state<MessageKey | null>(null);
  hasSavedGame = $state(false);
  suggestion = $state<LevelId | null>(null);
  updateAvailable = $state(false);
  /** How the app can be installed here: the browser's prompt, iOS instructions, or not at all. */
  installMode = $state<'prompt' | 'ios' | null>(null);
  offlineReady = $state(false);
  theme = $state<Theme>('light');

  /** What the board draws. */
  pieces = $state<BoardPiece[]>([]);
  highlights = $state<Highlights>(NO_HIGHLIGHTS);
  effects = $state<CaptureEffect[]>([]);
  pieceFx = $state<Record<number, PieceFx>>({});
  /** The engine's suggestion for the human's move, until a move is played. */
  hint = $state<{ from: Square; to: Square; san: string } | null>(null);
  hintPending = $state(false);
  /** The last move in words, read out by screen readers. */
  announcement = $state('');
  /** Move duration in ms (0 with reduced motion). */
  moveMs = $state(MOVE_MS);
  /** True when the next piece update must not animate (new game, undo, a dropped drag). */
  snap = $state(true);
  /** Table mode: the side whose player opened the current dialog (it faces them). */
  dialogSide = $state<Color>('w');

  /** The current game's time control and clocks; null in an untimed game. */
  timeControl = $state<TimeControl | null>(null);
  clock = $state<ClockState | null>(null);
  /** The time the clocks were last drawn at; ticks move it on so the shown times update. */
  clockNow = $state(0);
  /** Whether the page is on screen: clocks stop while the app is in the background. */
  private visible = $state(true);
  private tickTimer: ReturnType<typeof setTimeout> | undefined;
  private lowTimeWarned: Record<Color, boolean> = { w: false, b: false };

  /** Finished games and their review. */
  readonly history: HistoryController;
  /** Where the review screen goes back to. */
  reviewFrom = $state<Screen>('games');

  private game = new GameState();
  /** The history entry of the game on the board, once it has ended. */
  private archivedId = $state<string | null>(null);
  private readonly board = new BoardModel();
  private effectId = 0;
  /** The next move comes from a drag: the piece is already under the finger, so it must not slide. */
  private dropped = false;
  private readonly sfx = new Sfx();
  private readonly persistence: Persistence;
  private readonly bot: Bot;
  private botToken = 0;
  /** Counts applied moves, so only the latest move's follow-up (bot reply, game end) runs. */
  private moveSeq = 0;
  /** Bumped whenever a hint goes stale, so a late answer is dropped. */
  private hintSeq = 0;
  private pendingPromotion: { from: Square; to: Square } | null = null;
  private applyUpdate: (() => void) | null = null;
  private installPrompt: (() => Promise<boolean>) | null = null;
  private readonly reducedMotion: MediaQueryList;
  private readonly darkScheme: MediaQueryList;
  private readonly browserLanguages: readonly string[];

  constructor(
    store: KeyValueStore,
    languages: readonly string[] = navigator.languages,
    archive: Promise<ArchiveStore> = openArchiveStore(),
  ) {
    this.persistence = new Persistence(store);
    this.settings = this.persistence.loadSettings();
    this.progress = this.persistence.loadProgress();
    this.browserLanguages = languages;
    this.locale = this.resolveLocale();
    this.sfx.enabled = this.settings.sound;
    this.bot = new Bot(startBundledEngine, createRng());
    this.history = new HistoryController(archive, (fen) => this.bot.evaluate(fen, REVIEW_MOVETIME_MS));
    void this.history.load().catch((error: unknown) => console.warn('Could not read the history', error));
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.reducedMotion.addEventListener('change', () => this.applyMotion());
    this.applyMotion();
    this.darkScheme = window.matchMedia('(prefers-color-scheme: dark)');
    this.darkScheme.addEventListener('change', () => this.applyTheme());
    this.applyTheme();

    const session = this.persistence.loadSession();
    if (session) {
      const restored = GameState.deserialize(session.game);
      if (!restored.isOver) {
        this.hasSavedGame = true;
        this.mode = session.mode;
        this.humanColor = session.humanColor;
        this.level = session.level;
        this.game = restored;
        this.view = buildView(restored);
        this.restoreClock(session.clock);
      }
    }
    this.level = this.hasSavedGame ? this.level : this.progress.lastLevel;
    this.resetBoard();

    document.addEventListener('visibilitychange', () => {
      this.visible = document.visibilityState !== 'hidden';
    });
    // Whatever stops or starts play (screens, dialogs, the app going to the background) brings
    // the clocks in step.
    $effect.root(() => {
      $effect(() => {
        void this.screen;
        void this.dialog;
        void this.visible;
        untrack(() => this.syncClock());
      });
    });
  }

  // ------------------------------------------------------------------ i18n

  t = (key: MessageKey, params?: Record<string, string | number>): string =>
    translate(this.locale, key, params);

  levelName(id: LevelId): string {
    return this.t(`level.${id}.name` as MessageKey);
  }

  private resolveLocale(): Locale {
    return this.settings.language === 'auto' ? detectLocale(this.browserLanguages) : this.settings.language;
  }

  // ------------------------------------------------------------ appearance

  private applyMotion(): void {
    this.moveMs = Math.round(MOVE_MS * animFactor(this.settings.animSpeed, this.reducedMotion.matches));
  }

  /** Applies the light/dark theme and the piece style to the page. */
  private applyTheme(): void {
    this.theme = resolveTheme(this.settings.theme, this.darkScheme.matches);
    const root = document.documentElement;
    root.dataset.theme = this.theme;
    root.dataset.style = this.settings.pieceStyle;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', this.theme === 'dark' ? '#161412' : '#f4f0e8');
  }

  /** The side shown at the bottom of the board. */
  get bottomColor(): Color {
    return this.mode === 'bot' ? this.humanColor : 'w';
  }

  /**
   * Whether the board is drawn in perspective: against the bot, unless the player chose the flat
   * view. Table mode is always flat: from above is the only fair view for two people.
   */
  get perspective(): boolean {
    return this.mode === 'bot' && this.settings.view === 'perspective';
  }

  toggleView(): void {
    this.updateSettings({ view: this.settings.view === 'perspective' ? 'flat' : 'perspective' });
  }

  /** Table mode: two players facing each other across the device. */
  get tableMode(): boolean {
    return this.mode === 'local';
  }

  /** Whether the current dialog must be turned to face the top player. */
  get dialogFlipped(): boolean {
    return this.tableMode && this.screen === 'game' && this.dialogSide === 'b';
  }

  // ------------------------------------------------------------ navigation

  /** Unlocks audio; call on the first user gesture. */
  userGesture(): void {
    this.sfx.unlock();
  }

  goToMenu(): void {
    this.cancelBot();
    this.history.close();
    this.dialog = null;
    this.selected = null;
    this.clearHint();
    this.screen = 'menu';
    this.showScreen();
    this.hasSavedGame = !this.game.isOver && this.game.history.length > 0;
    this.refreshHighlights();
  }

  openGames(): void {
    this.history.close();
    this.history.stopSelecting();
    this.screen = 'games';
    this.showScreen();
  }

  /** Opens a finished game for replay and review. */
  openReview(id: string, from: Screen = 'games'): void {
    if (!this.history.open(id)) return;
    this.reviewFrom = from;
    this.dialog = null;
    this.screen = 'review';
    this.showScreen();
  }

  /** Reviews the game that has just ended. */
  reviewLastGame(): void {
    if (this.archivedId) this.openReview(this.archivedId, 'menu');
  }

  get canReviewLastGame(): boolean {
    return this.archivedId !== null && this.game.isOver;
  }

  leaveReview(): void {
    this.history.close();
    if (this.reviewFrom === 'games') this.openGames();
    else this.goToMenu();
  }

  openSetup(): void {
    this.screen = 'setup';
    this.showScreen();
    // Start fetching the engine while the player chooses.
    void this.bot.preload();
  }

  answerOnboarding(experience: Experience): void {
    const level = STARTING_LEVEL[experience];
    this.progress = { ...this.progress, onboardingDone: true, lastLevel: level };
    this.persistence.saveProgress(this.progress);
  }

  /** The time control chosen for new games (remembered), or null for no clock. */
  get clockChoice(): TimeControl | null {
    return timeControl(this.progress.lastClock);
  }

  setClockChoice(id: string | null): void {
    this.progress = { ...this.progress, lastClock: timeControl(id)?.id ?? null };
    this.persistence.saveProgress(this.progress);
  }

  startBotGame(level: LevelId, choice: ColorChoice): void {
    const color: Color = choice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : choice;
    this.progress = { ...this.progress, lastLevel: level, lastColor: choice };
    this.persistence.saveProgress(this.progress);
    this.mode = 'bot';
    this.level = level;
    this.humanColor = color;
    this.beginGame();
  }

  startLocalGame(): void {
    this.mode = 'local';
    this.humanColor = 'w';
    this.beginGame();
  }

  continueGame(): void {
    if (!this.hasSavedGame) return;
    this.enterGameScreen();
    this.resetBoard();
    this.maybeBotTurn();
  }

  private beginGame(): void {
    this.cancelBot();
    this.game = new GameState();
    this.archivedId = null;
    this.setUpClock(this.clockChoice);
    this.suggestion = null;
    this.engineNotice = null;
    this.save();
    this.enterGameScreen();
    this.resetBoard();
    if (this.mode === 'bot') void this.bot.newGame();
    this.maybeBotTurn();
  }

  private enterGameScreen(): void {
    this.screen = 'game';
    this.showScreen();
    this.dialog = null;
    this.selected = null;
    this.view = buildView(this.game);
    this.dialogSide = 'w';
    this.refreshHighlights();
  }

  /**
   * Brings `shownScreen` in step with `screen`. The game logic reads `screen` at once; only the
   * picture waits for the transition (a slide forwards or back, CSS in styles.css).
   */
  private showScreen(): void {
    const from = this.shownScreen;
    if (from === this.screen) return;
    const doc = document as Document & { startViewTransition?: (update: () => void) => unknown };
    if (!doc.startViewTransition || this.reducedMotion.matches) {
      this.shownScreen = this.screen;
      return;
    }
    document.documentElement.dataset.nav =
      SCREEN_ORDER[this.screen] < SCREEN_ORDER[from] ? 'back' : 'forward';
    doc.startViewTransition(() => {
      this.shownScreen = this.screen;
      flushSync();
    });
  }

  // ------------------------------------------------------------------ play

  get isHumanTurn(): boolean {
    return this.mode === 'local' || this.view.turn === this.humanColor;
  }

  /** Whether the board accepts input right now (paused while any dialog is open). */
  get canPlay(): boolean {
    return (
      this.screen === 'game' && !this.dialog && !this.game.isOver && !this.botThinking && this.isHumanTurn
    );
  }

  /** Starts dragging the piece on `square` if it may move; selects it. */
  beginDrag(square: Square): boolean {
    if (!this.canPlay) return false;
    const piece = this.game.pieceAt(square);
    if (!piece || piece.color !== this.game.turn) return false;
    if (this.selected !== square) {
      this.selected = square;
      this.feedback('select', 8);
      this.refreshHighlights();
    }
    return true;
  }

  /** Drops a dragged piece. An illegal or empty drop keeps it selected where it was. */
  drop(from: Square, to: Square | null): void {
    if (!this.canPlay || !to || to === from) return;
    if (this.game.legalTargets(from).includes(to)) {
      this.dropped = true;
      this.tryMove(from, to);
    } else {
      this.feedback('illegal', 0);
    }
  }

  tapSquare(square: Square): void {
    if (!this.canPlay) return;
    const piece = this.game.pieceAt(square);
    if (this.selected) {
      if (square === this.selected) {
        this.selected = null;
        this.refreshHighlights();
        return;
      }
      if (this.game.legalTargets(this.selected).includes(square)) {
        this.tryMove(this.selected, square);
        return;
      }
    }
    if (piece && piece.color === this.game.turn) {
      this.selected = square;
      this.feedback('select', 8);
    } else {
      if (this.selected) this.feedback('illegal', 0);
      this.selected = null;
    }
    this.refreshHighlights();
  }

  private tryMove(from: Square, to: Square): void {
    if (this.game.isPromotion(from, to)) {
      // The dragged piece goes back while the player chooses; it slides in afterwards.
      this.dropped = false;
      this.pendingPromotion = { from, to };
      this.openDialog('promotion', this.game.turn);
      return;
    }
    const record = this.game.move({ from, to });
    if (record) void this.afterMove(record);
  }

  choosePromotion(piece: PromotionPiece): void {
    const pending = this.pendingPromotion;
    this.pendingPromotion = null;
    this.dialog = null;
    if (!pending) return;
    const record = this.game.move({ ...pending, promotion: piece });
    if (record) void this.afterMove(record);
  }

  cancelPromotion(): void {
    this.pendingPromotion = null;
    if (this.dialog === 'promotion') this.dialog = null;
  }

  private async afterMove(record: MoveRecord): Promise<void> {
    const dropped = this.dropped;
    this.dropped = false;
    this.clearHint();
    this.announcement = describeMove(record, this.t);
    this.selected = null;
    this.view = buildView(this.game);
    this.pressClock(record.color);
    this.save();
    const { pieces, captured } = this.board.apply(record);
    if (dropped) this.snapOnce();
    const moverId = pieces.find((p) => p.square === record.to)?.id;
    // A promoting pawn travels as a pawn and is crowned when it lands.
    this.pieces = record.promotion ? pieces.map((p) => (p.id === moverId ? { ...p, type: 'p' } : p)) : pieces;
    const slide = dropped ? 0 : this.moveMs;
    if (moverId !== undefined && slide > 0) this.setFx(moverId, record.piece === 'n' ? 'hop' : 'lift', slide);
    if (captured) {
      // The victim breaks apart as the attacker arrives.
      this.effects = [...this.effects, { ...captured, id: ++this.effectId, delay: Math.round(slide * 0.6) }];
    }
    this.refreshHighlights(record);
    this.feedback(record.captured ? 'capture' : 'move', record.captured ? 25 : 12);
    const token = this.botToken;
    const seq = ++this.moveSeq;
    await new Promise((resolve) => setTimeout(resolve, slide));
    if (record.promotion && moverId !== undefined) this.crown(moverId);
    if (token !== this.botToken || seq !== this.moveSeq) return;
    if (record.givesCheck && !this.game.isOver) this.feedback('check', 0);
    if (this.game.isOver) {
      this.finishGame();
      return;
    }
    this.maybeBotTurn();
  }

  /** Swaps a promoted pawn for its new piece, unless the board has moved on (undo, new game). */
  private crown(id: number): void {
    const shown = this.pieces.find((p) => p.id === id);
    const real = this.board.pieces.find((p) => p.id === id);
    if (!shown || !real || shown.type === real.type) return;
    this.pieces = this.pieces.map((p) => (p.id === id ? { ...p, type: real.type } : p));
    this.setFx(id, 'promote', this.moveMs > 0 ? PROMOTE_MS : 0);
    this.feedback('promote', 20);
  }

  /** Called by the board when a capture effect has finished. */
  endEffect(id: number): void {
    this.effects = this.effects.filter((e) => e.id !== id);
  }

  private maybeBotTurn(): void {
    if (this.mode !== 'bot' || this.game.isOver || this.game.turn === this.humanColor) return;
    void this.playBotMove();
  }

  private async playBotMove(): Promise<void> {
    const token = ++this.botToken;
    this.botThinking = true;
    try {
      const clock = this.clock;
      const botClock = clock
        ? {
            remaining: timeLeft(clock, this.game.turn, performance.now()),
            increment: clock.increment,
            initial: clock.initial,
          }
        : undefined;
      const move = await this.bot.chooseMove(this.game, this.level, botClock);
      if (token !== this.botToken || this.screen !== 'game') return;
      if (move?.fallback) this.engineNotice = 'engine.failed';
      const record = move ? this.game.moveUci(move.uci) : null;
      this.botThinking = false;
      if (record) await this.afterMove(record);
    } finally {
      if (token === this.botToken) this.botThinking = false;
    }
  }

  private cancelBot(): void {
    this.botToken++;
    this.botThinking = false;
  }

  get canHint(): boolean {
    return this.mode === 'bot' && !this.timed && this.canPlay && !this.hintPending;
  }

  /** A game with a clock. Against the bot it has no hint and no undo. */
  get timed(): boolean {
    return this.clock !== null;
  }

  /** Asks the engine for the best move and points it out: the piece is selected, its target ringed. */
  async showHint(): Promise<void> {
    if (!this.canHint) return;
    const seq = ++this.hintSeq;
    this.hintPending = true;
    const uci = await this.bot.hint(this.game);
    if (seq !== this.hintSeq) return;
    this.hintPending = false;
    const san = uci ? this.game.sanOf(uci) : null;
    if (!uci || !san) {
      this.engineNotice = 'hint.unavailable';
      return;
    }
    const from = uci.slice(0, 2) as Square;
    this.hint = { from, to: uci.slice(2, 4) as Square, san };
    this.selected = from;
    this.feedback('select', 8);
    this.refreshHighlights();
  }

  private clearHint(): void {
    this.hintSeq++;
    this.hintPending = false;
    this.hint = null;
  }

  get canUndo(): boolean {
    if (this.view.plies === 0) return false;
    if (this.mode === 'local') return true;
    if (this.timed) return false;
    // Against the bot there must be a human move to take back.
    return this.game.history.some((m) => m.color === this.humanColor);
  }

  undo(): void {
    if (!this.canUndo) return;
    this.cancelBot();
    this.dialog = null;
    if (this.archivedId) {
      // The game was over and is being played on: it is no longer a finished game.
      void this.history.discard(this.archivedId);
      this.archivedId = null;
    }
    if (this.mode === 'local') {
      this.game.undo();
    } else {
      // Take back moves until it is the human's turn again, with at least one human move undone.
      let undoneHuman = false;
      while (this.game.history.length > 0 && (!undoneHuman || this.game.turn !== this.humanColor)) {
        const m = this.game.undo();
        if (m?.color === this.humanColor) undoneHuman = true;
      }
    }
    this.selected = null;
    this.view = buildView(this.game);
    this.save();
    this.resetBoard();
    this.refreshHighlights();
    this.feedback('tap', 0);
    this.syncClock();
    this.maybeBotTurn();
  }

  restart(): void {
    if (this.mode === 'bot') this.startBotGame(this.level, this.progress.lastColor);
    else this.startLocalGame();
  }

  /** Who resigns: the human against the bot; in table mode, whoever opened the menu. */
  get resigningSide(): Color {
    return this.mode === 'bot' ? this.humanColor : this.dialogSide;
  }

  /** Opens a dialog facing `side` (matters in table mode only). */
  openDialog(dialog: Exclude<Dialog, null>, side: Color = this.dialogSide): void {
    this.dialogSide = side;
    this.dialog = dialog;
  }

  /** The last move, for "take back" labels. */
  get lastSan(): string | null {
    const last = this.view.history.at(-1);
    return last?.black ?? last?.white ?? null;
  }

  resign(): void {
    this.cancelBot();
    this.dialog = null;
    const loser = this.resigningSide;
    this.game.resign(loser);
    this.view = buildView(this.game);
    this.finishGame();
  }

  private finishGame(): void {
    const outcome = this.game.outcome;
    if (!outcome) return;
    this.syncClock();
    this.persistence.clearSession();
    this.hasSavedGame = false;
    this.archiveGame(outcome);
    this.selected = null;
    this.refreshHighlights();
    this.view = buildView(this.game);
    if (this.mode === 'bot') {
      const result = outcome.winner === null ? 'draw' : outcome.winner === this.humanColor ? 'win' : 'loss';
      this.progress = recordResult(this.progress, this.level, result);
      this.persistence.saveProgress(this.progress);
      this.suggestion = suggestLevel(this.progress, this.level);
      this.feedback(
        result === 'win' ? 'win' : result === 'loss' ? 'lose' : 'draw',
        result === 'win' ? 40 : 0,
      );
    } else {
      this.suggestion = null;
      this.feedback(outcome.winner ? 'win' : 'draw', 0);
    }
    if (outcome.winner) {
      // The beaten king falls and the winner's glows before the result is shown.
      const king = (color: Color) => this.board.pieces.find((p) => p.type === 'k' && p.color === color)?.id;
      const fallen = king(opposite(outcome.winner));
      const victor = king(outcome.winner);
      if (fallen !== undefined) this.setFx(fallen, 'fallen');
      if (victor !== undefined) this.setFx(victor, 'victor');
    }
    const pause = outcome.winner && this.moveMs > 0 ? END_PAUSE_MS : DRAW_PAUSE_MS;
    setTimeout(() => {
      if (this.screen === 'game' && this.game.isOver) this.dialog = 'gameOver';
    }, pause);
  }

  private archiveGame(outcome: Outcome): void {
    const entry: ArchivedGame = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
      endedAt: Date.now(),
      mode: this.mode,
      humanColor: this.mode === 'bot' ? this.humanColor : 'w',
      level: this.level,
      game: this.game.serialize(),
      outcome: { ...outcome },
      finalFen: this.game.fen,
    };
    const clock = this.savedClock();
    if (clock) entry.clock = clock;
    this.archivedId = entry.id;
    void this.history
      .archive(entry)
      .catch((error: unknown) => console.warn('Could not save the game', error));
  }

  playSuggested(): void {
    if (this.suggestion) this.startBotGame(this.suggestion, this.progress.lastColor);
  }

  // ------------------------------------------------------------- settings

  updateSettings(patch: Partial<Settings>): void {
    this.settings = { ...this.settings, ...patch };
    this.persistence.saveSettings(this.settings);
    this.locale = this.resolveLocale();
    document.documentElement.lang = this.locale;
    this.sfx.enabled = this.settings.sound;
    this.applyTheme();
    this.applyMotion();
    this.refreshHighlights();
  }

  // ------------------------------------------------------------------- PWA

  setInstallHandler(mode: 'prompt' | 'ios' | null, prompt: (() => Promise<boolean>) | null): void {
    this.installMode = mode;
    this.installPrompt = prompt;
  }

  async install(): Promise<void> {
    if (this.installMode === 'ios') {
      this.openDialog('installIos', 'w');
      return;
    }
    const prompt = this.installPrompt;
    if (!prompt) return;
    // The browser's prompt can only be shown once.
    this.setInstallHandler(null, null);
    await prompt().catch(() => false);
  }

  setUpdateHandler(apply: () => void): void {
    this.applyUpdate = apply;
    this.updateAvailable = true;
  }

  /** The game is saved after every move, so reloading never loses it. */
  installUpdate(): void {
    this.save();
    this.applyUpdate?.();
  }

  dismissUpdate(): void {
    this.updateAvailable = false;
  }

  // --------------------------------------------------------------- helpers

  private save(): void {
    if (this.game.isOver) return;
    const clock = this.savedClock();
    this.persistence.saveSession({
      mode: this.mode,
      humanColor: this.humanColor,
      level: this.level,
      game: this.game.serialize(),
      ...(clock ? { clock } : {}),
    });
  }

  // ----------------------------------------------------------------- clock

  private setUpClock(control: TimeControl | null): void {
    clearTimeout(this.tickTimer);
    this.timeControl = control;
    this.clock = control ? createClock(control) : null;
    this.lowTimeWarned = { w: false, b: false };
    this.clockNow = performance.now();
  }

  private restoreClock(saved: SavedClock | undefined): void {
    const control = timeControl(saved?.control);
    this.setUpClock(control);
    if (this.clock && saved) {
      this.clock = { ...this.clock, remaining: { ...saved.remaining } };
      this.lowTimeWarned = { w: saved.remaining.w < LOW_TIME_MS, b: saved.remaining.b < LOW_TIME_MS };
    }
  }

  private savedClock(): SavedClock | null {
    const { clock, timeControl: control } = this;
    if (!clock || !control) return null;
    const now = performance.now();
    return { control: control.id, remaining: { w: timeLeft(clock, 'w', now), b: timeLeft(clock, 'b', now) } };
  }

  /**
   * Clocks run on the game screen, in view, while the game is on. Each side's first move is free
   * (the clocks start once both have moved). In a two-player game an open menu pauses them;
   * against the bot they keep running.
   */
  private get clockShouldRun(): boolean {
    if (!this.clock || this.screen !== 'game' || !this.visible || this.game.isOver) return false;
    if (this.game.history.length < 2) return false;
    if (this.mode === 'local' && this.dialog !== null && this.dialog !== 'promotion') return false;
    return true;
  }

  /** Starts or stops the clocks to match the state of play. */
  private syncClock(): void {
    const clock = this.clock;
    if (!clock) return;
    const now = performance.now();
    const want = this.clockShouldRun ? this.game.turn : null;
    if (clock.running !== want) {
      this.clock = want ? startClock(clock, want, now) : pauseClock(clock, now);
      if (!want) this.save();
    }
    this.clockNow = now;
    this.scheduleTick();
  }

  /** The mover's clock stops and gains the increment; then the right clock runs. */
  private pressClock(mover: Color): void {
    const clock = this.clock;
    if (!clock) return;
    if (clock.running === mover) this.clock = pressClock(clock, mover, performance.now(), false);
    this.syncClock();
  }

  /** Wakes up when the shown time next changes (whole seconds, tenths at the end) or the flag falls. */
  private scheduleTick(): void {
    clearTimeout(this.tickTimer);
    const clock = this.clock;
    if (!clock?.running) return;
    const side = clock.running;
    const left = timeLeft(clock, side, performance.now());
    if (left <= 0) {
      this.timeOut(side);
      return;
    }
    if (left < LOW_TIME_MS && !this.lowTimeWarned[side]) {
      this.lowTimeWarned[side] = true;
      if (this.mode === 'local' || side === this.humanColor) this.feedback('lowTime', 30);
    }
    this.tickTimer = setTimeout(
      () => {
        this.clockNow = performance.now();
        this.scheduleTick();
      },
      nextTick(left) + 1,
    );
  }

  private timeOut(side: Color): void {
    if (this.game.isOver) return;
    this.cancelBot();
    this.pendingPromotion = null;
    if (this.dialog === 'promotion') this.dialog = null;
    this.game.flag(side);
    this.view = buildView(this.game);
    this.finishGame();
  }

  /** What a player strip shows of a clock, or null in an untimed game. */
  clockView(color: Color): { ms: number; running: boolean; low: boolean } | null {
    const clock = this.clock;
    if (!clock) return null;
    const ms = timeLeft(clock, color, this.clockNow);
    return { ms, running: clock.running === color, low: ms < LOW_TIME_MS };
  }

  /** Puts the board in sync with the game without animating. */
  private resetBoard(): void {
    this.snapOnce();
    this.effects = [];
    this.pieceFx = {};
    this.announcement = '';
    this.clearHint();
    this.pieces = this.board.reset(this.game.pieces());
  }

  /** Gives a piece a look; with `ms`, only for that long (unless something replaced it). */
  private setFx(id: number, fx: PieceFx, ms?: number): void {
    this.pieceFx = { ...this.pieceFx, [id]: fx };
    if (ms === undefined) return;
    setTimeout(() => {
      if (this.pieceFx[id] !== fx) return;
      const { [id]: _done, ...rest } = this.pieceFx;
      this.pieceFx = rest;
    }, ms);
  }

  /** Turns piece transitions off for the next render only. */
  private snapOnce(): void {
    this.snap = true;
    requestAnimationFrame(() => requestAnimationFrame(() => (this.snap = false)));
  }

  /** "Against Hoplite, move 12" for the main menu's continue button. */
  get continueHint(): string {
    const n = Math.floor(this.view.plies / 2) + 1;
    return this.mode === 'bot'
      ? this.t('menu.continueHint', { name: this.levelName(this.level), n })
      : this.t('menu.continueHintLocal', { n });
  }

  private refreshHighlights(lastOverride?: MoveRecord): void {
    const last = lastOverride ?? this.game.lastMove;
    const inGame = this.screen === 'game';
    const targets =
      inGame && this.selected && this.settings.showLegal
        ? this.game.legalTargets(this.selected).map((square) => ({
            square,
            capture: this.game.pieceAt(square) !== null || this.isEnPassantTarget(square),
          }))
        : [];
    this.highlights = {
      selected: inGame ? this.selected : null,
      targets,
      lastMove: inGame && last ? { from: last.from, to: last.to } : null,
      check: inGame && this.game.inCheck ? this.game.kingSquare(this.game.turn) : null,
      hint: inGame && this.hint ? { from: this.hint.from, to: this.hint.to } : null,
    };
  }

  private isEnPassantTarget(square: Square): boolean {
    if (!this.selected) return false;
    const piece = this.game.pieceAt(this.selected);
    return piece?.type === 'p' && square[0] !== this.selected[0];
  }

  private feedback(sound: SoundName, vibrateMs: number): void {
    this.sfx.play(sound);
    if (vibrateMs > 0 && this.settings.haptics && 'vibrate' in navigator) navigator.vibrate(vibrateMs);
  }

  levelLabel(id: LevelId): string {
    return levelInfo(id).eloLabel;
  }

  sideName(color: Color): string {
    return this.t(color === 'w' ? 'color.w' : 'color.b');
  }

  opponentOf(color: Color): Color {
    return opposite(color);
  }
}
