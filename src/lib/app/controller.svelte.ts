import { untrack } from 'svelte';
import { Sfx, type DropSound, type SoundName } from '../audio/sfx';
import { botReaction, REACTION_MS, type BotReaction } from './reaction';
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
import { GameState, START_FEN } from '../core/game';
import { detectLocale, translate, type Locale, type MessageKey } from '../core/i18n';
import { STARTING_LEVEL, type Experience, type LevelId } from '../core/levels';
import {
  Persistence,
  recordResult,
  suggestLevel,
  type ColorChoice,
  type GameMode,
  type KeyValueStore,
  type Progress,
  type SavedClock,
  type SavedRemote,
} from '../core/persistence';
import {
  isStandardStart,
  normalize,
  playableFen,
  setupFromFen,
  setupToFen,
  startSetup,
  type Setup,
} from '../core/position';
import { animFactor, resolveTheme, type Settings, type Theme } from '../core/settings';
import { skyNow, type Sky } from '../core/sky';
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
import { levelPlayable, playableLevel } from '../engine/speed';
import { createRng } from '../engine/rng';
import { startBundledEngine } from '../engine/stockfish';
import { setAnalytics } from './analytics';
import { describeMove } from './announce';
import { openArchiveStore, type ArchiveStore } from './archive-store';
import { HistoryController } from './history.svelte';
import { REVIEW_PARAM, type Screen } from './navigation';
import type { Navigator } from './router.svelte';
import { BoardModel, type BoardPiece } from './board-model';
import { RemoteSession, type RemotePeer } from './remote.svelte';
import {
  linkHasInvite,
  movesHash,
  newId,
  PROTOCOL_VERSION,
  type Body,
  type GameSync,
  type Proposal,
  type Remaining,
} from '../net/protocol';
import {
  cleanName,
  friendName,
  meetFriend,
  removeFriends,
  renameFriend,
  setPendingGame,
  type Friend,
  type PendingGame,
} from '../core/friends';

export type { Screen } from './navigation';
export type Dialog =
  | 'settings'
  | 'history'
  | 'gameMenu'
  | 'confirmResign'
  | 'confirmRestart'
  | 'confirmUndoFinished'
  | 'promotion'
  | 'gameOver'
  | 'installIos'
  | 'confirmClearHistory'
  | 'confirmResetRecords'
  | 'clock'
  | 'localStart'
  | 'twoPlayers'
  | 'remoteOffer'
  | 'licenses'
  | 'editorPlay'
  | 'editorRights'
  | 'fen'
  | null;

/** What one player can propose to the other in a game between two devices. */
export type RemoteOffer = Proposal;

/** A game proposed between two devices: the proposer's colour and clock (or carrying one on). */
export interface GameProposal {
  id: string;
  color: Color;
  control: string | null;
  resume?: boolean;
  /** The starting position, when it is not the standard one. */
  fen?: string;
}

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
/** How long a passing note about the other device (an offer declined) stays up. */
const PASSING_NOTICE_MS = 4500;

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
  /**
   * The screen the app is on. Game logic reads it at once; the router follows it into the address
   * bar, and the screens slide as the route changes (src/routes/+layout.svelte).
   */
  screen = $state<Screen>('menu');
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
  /** How fast the engine runs on this device (nodes per second), once measured; null until then. */
  engineSpeed = $state<number | null>(null);
  updateAvailable = $state(false);
  /** How the app can be installed here: the browser's prompt, iOS instructions, or not at all. */
  installMode = $state<'prompt' | 'ios' | null>(null);
  /** The one-time suggestion to install, shown on the menu after the first finished game. */
  installSuggested = $state(false);
  offlineReady = $state(false);
  theme = $state<Theme>('light');
  /** With the theme by the hour, the sky now (sun or moon, sunrise and sunset glow); else null. */
  sky = $state<Sky | null>(null);
  private skyTimer: ReturnType<typeof setTimeout> | undefined;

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
  /** The bot's figure behind the board reacting to the player's last move; `id` restarts it. */
  botMood = $state<{ kind: BotReaction; id: number } | null>(null);

  /** The current game's time control and clocks; null in an untimed game. */
  timeControl = $state<TimeControl | null>(null);
  clock = $state<ClockState | null>(null);
  /** The time the clocks were last drawn at; ticks move it on so the shown times update. */
  clockNow = $state(0);
  /** Whether the page is on screen: clocks stop while the app is in the background. */
  private visible = $state(true);
  /** A phone held sideways: the app asks to turn it upright and cannot be used until then. */
  sideways = $state(false);
  private tickTimer: ReturnType<typeof setTimeout> | undefined;
  private lowTimeWarned: Record<Color, boolean> = { w: false, b: false };

  /** Play between two devices: pairing and the connection. */
  readonly remote: RemoteSession;
  /** The game with another device: its id, the rival's key and the clock. */
  remoteInfo = $state<SavedRemote | null>(null);
  /** The position on the free board (PLAN.md §7 ter); remembered between visits. */
  editor = $state<Setup>(startSetup());
  /** The message version of the device connected: games from a position need 2. */
  peerVersion = $state(1);
  /** The free board seen from Black's side. */
  editorFlipped = $state(false);
  /** A free-board position to propose to the friend connected, instead of the standard start. */
  roomStart = $state<string | null>(null);
  /** People played with on other devices. */
  friends = $state<Friend[]>([]);
  selectingFriends = $state(false);
  friendSelection = $state<string[]>([]);
  /** Pairing again with a known friend (their key), for the pairing screen's words. */
  pairWith = $state<string | null>(null);
  /** A game the friend proposes, waiting for an answer. */
  incomingGame = $state<GameProposal | null>(null);
  /** Our proposal of a game, waiting for the friend's answer. */
  outgoingGame = $state<GameProposal | null>(null);
  /** Whether the friend is in the game on the board (not paused in their menu). */
  private rivalHere = $state(false);
  /** A proposal from the rival, waiting for an answer. */
  incomingOffer = $state<RemoteOffer | null>(null);
  /** Our proposal, waiting for the rival's answer. */
  outgoingOffer = $state<RemoteOffer | null>(null);
  /** A short note about the other device (connection lost, offer declined…). */
  remoteNotice = $state<MessageKey | null>(null);
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;

  /** Finished games and their review. */
  readonly history: HistoryController;
  /** Settles once the finished games have been read (a review opened by its address waits for it). */
  private readonly historyLoaded: Promise<void>;
  /** Where the review screen goes back to. */
  reviewFrom = $state<Screen>('games');

  private game = new GameState();
  /** Where the next game starts: the standard position or a free-board position. */
  private startFen = START_FEN;
  /** The history entry of the game on the board, once it has ended. */
  private archivedId = $state<string | null>(null);
  private readonly board = new BoardModel();
  private effectId = 0;
  private moodTimer: ReturnType<typeof setTimeout> | undefined;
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
  /**
   * The practice position «Editar posición» took to the free board. Practising again from there,
   * with that practice unchanged, carries it on: it is replaced without going to the history.
   */
  private editedPractice: string | null = null;
  /** The hint selected its piece: the player's own tap on it confirms instead of deselecting. */
  private hintHeld = false;
  private pendingPromotion: { from: Square; to: Square } | null = null;
  private applyUpdate: (() => void) | null = null;
  private installPrompt: (() => Promise<boolean>) | null = null;
  private readonly reducedMotion: MediaQueryList;
  private readonly darkScheme: MediaQueryList;
  private readonly browserLanguages: readonly string[];

  constructor(
    store: KeyValueStore,
    private readonly router: Navigator,
    languages: readonly string[] = navigator.languages,
    archive: Promise<ArchiveStore> = openArchiveStore(),
  ) {
    this.persistence = new Persistence(store);
    this.settings = this.persistence.loadSettings();
    this.progress = this.persistence.loadProgress();
    this.browserLanguages = languages;
    this.locale = this.resolveLocale();
    this.sfx.enabled = this.settings.sound;
    this.engineSpeed = this.persistence.loadEngineSpeed();
    this.bot = new Bot(startBundledEngine, createRng(), undefined, undefined, {
      known: this.engineSpeed,
      changed: (nps) => {
        this.engineSpeed = nps;
        this.persistence.saveEngineSpeed(nps);
      },
    });
    this.history = new HistoryController(archive, (fen) => this.bot.evaluate(fen, REVIEW_MOVETIME_MS));
    this.historyLoaded = this.history
      .load()
      .catch((error: unknown) => console.warn('Could not read the history', error));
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
        this.hasSavedGame = this.resumable(restored);
        this.mode = session.mode;
        this.humanColor = session.humanColor;
        this.level = session.level;
        this.game = restored;
        this.view = buildView(restored);
        this.restoreClock(session.clock);
        this.remoteInfo = session.remote ?? null;
      }
    }
    this.friends = this.persistence.loadFriends();
    this.editor = setupFromFen(this.persistence.loadEditor() ?? '') ?? startSetup();
    this.remote = new RemoteSession({
      connected: (peer) => this.remoteConnected(peer),
      message: (body, hash) => void this.remoteMessage(body, hash),
      lost: () => this.remoteLost(),
    });
    this.level = this.hasSavedGame ? this.level : this.progress.lastLevel;
    this.resetBoard();

    document.addEventListener('visibilitychange', () => {
      this.visible = document.visibilityState !== 'hidden';
      // Timers sleep in the background: back on screen, the sky catches up with the clock.
      if (this.visible) this.applyTheme();
    });
    // Phones only (touch, little height when turned); tablets and computers work either way.
    const sideways = window.matchMedia(
      '(orientation: landscape) and (pointer: coarse) and (max-height: 500px)',
    );
    this.sideways = sideways.matches;
    sideways.addEventListener('change', (e) => (this.sideways = e.matches));
    // Whatever stops or starts play (screens, dialogs, the app going to the background) brings
    // the clocks in step.
    $effect.root(() => {
      $effect(() => {
        void this.screen;
        void this.dialog;
        void this.visible;
        void this.sideways;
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

  /** Applies the light/dark theme, the piece style and the scenery's movement to the page. */
  private applyTheme(): void {
    clearTimeout(this.skyTimer);
    if (this.settings.theme === 'time') {
      // A snapshot read once, never mutated or kept: nothing reactive to track.
      // eslint-disable-next-line svelte/prefer-svelte-reactivity
      const now = new Date();
      this.sky = skyNow(now, Intl.DateTimeFormat().resolvedOptions().timeZone);
      // Once a minute, on the minute: a one-shot timer, so nothing runs while nothing changes.
      this.skyTimer = setTimeout(() => this.applyTheme(), 60_000 - (now.getTime() % 60_000) + 50);
    } else {
      this.sky = null;
    }
    this.theme = resolveTheme(this.settings.theme, this.darkScheme.matches, this.sky?.day ?? true);
    const root = document.documentElement;
    root.dataset.theme = this.theme;
    root.dataset.style = this.settings.pieceStyle;
    // The scenery moves only when the player wants it and the system does not ask for stillness
    // (the CSS checks `prefers-reduced-motion` too).
    root.dataset.scenery = this.settings.liveScenery ? 'live' : 'still';
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', this.theme === 'dark' ? '#161412' : '#f4f0e8');
  }

  /** The side shown at the bottom of the board. */
  get bottomColor(): Color {
    return this.mode === 'local' ? 'w' : this.humanColor;
  }

  /**
   * Whether the board is drawn in perspective: against the bot, unless the player chose the flat
   * view. Table mode is always flat: from above is the only fair view for two people.
   */
  get perspective(): boolean {
    return this.mode !== 'local' && this.settings.view === 'perspective';
  }

  toggleView(): void {
    this.updateSettings({ view: this.settings.view === 'perspective' ? 'flat' : 'perspective' });
  }

  /** Table mode: two players facing each other across the device. */
  get tableMode(): boolean {
    return this.mode === 'local';
  }

  /** Both sides are played here, so the players are named by colour (table mode, practice). */
  get sidesByColor(): boolean {
    return this.mode === 'local' || this.mode === 'practice';
  }

  /** Whether the current dialog must be turned to face the top player. */
  get dialogFlipped(): boolean {
    return this.tableMode && this.screen === 'game' && this.dialogSide === 'b';
  }

  // ------------------------------------------------------------ navigation

  private lastUiSound = 0;

  /**
   * Buttons, switches and choices answer with a soft tick (the board has its own sounds). Back and
   * close sound lower. A label and the input it clicks for it count once.
   */
  uiClick(target: EventTarget | null): void {
    if (!(target instanceof Element)) return;
    const control = target.closest('button, a[href], summary, input[type="checkbox"], input[type="radio"]');
    if (!control || control.closest('.board')) return;
    const now = performance.now();
    if (now - this.lastUiSound < 60) return;
    this.lastUiSound = now;
    const label = control.getAttribute('aria-label');
    const back = label === this.t('setup.back') || label === this.t('game.close');
    this.sfx.play(back ? 'uiBack' : 'ui');
  }

  /** Unlocks audio; call on the first user gesture. */
  userGesture(): void {
    this.sfx.unlock();
  }

  /** Moves to `screen` and has the router show it. */
  private go(screen: Screen, options?: Parameters<Navigator['go']>[1]): Promise<void> {
    this.screen = screen;
    return this.router.go(screen, options);
  }

  /**
   * The router shows `screen`: the app opened there, or the player went there through the history
   * (the back and forward buttons) or a link. Each screen is entered as if its button had been
   * pressed, so leaving a game by the back button tells the rival just as the menu button does.
   * Resolves once any redirect has happened (a game screen with no game goes to the menu).
   */
  async arrive(screen: Screen | null, url: URL, first: boolean): Promise<void> {
    // Opened from a scanned invitation (the phone's own camera): straight to joining it.
    if (first && linkHasInvite(url.href)) {
      await this.openJoin({ replace: true });
      this.remote.readInvite(url.href);
      return;
    }
    const reviewId = url.searchParams.get(REVIEW_PARAM);
    if (screen === this.screen && (screen !== 'review' || reviewId === this.history.current?.id)) return;
    switch (screen) {
      case 'menu':
        return this.goToMenu();
      case 'setup':
        return this.openSetup();
      case 'games':
        return this.openGames();
      case 'review':
        await this.historyLoaded;
        if (reviewId && this.history.open(reviewId)) return this.openReview(reviewId);
        return this.openGames({ replace: true });
      case 'pair':
        return this.remote.connected ? this.openRoom() : this.openPair();
      case 'friends':
        return this.openFriends();
      case 'editor':
        return this.openEditor();
      case 'game':
        if (this.gameOnBoard) return this.continueGame({ replace: first });
        return this.goToMenu({ replace: true });
      case null:
        return this.goToMenu({ replace: true });
    }
  }

  goToMenu(options?: { replace?: boolean }): Promise<void> {
    // Leaving a game with another device tells the rival; both keep it to carry on later.
    this.leaveRemoteGame();
    this.incomingOffer = null;
    this.outgoingOffer = null;
    this.remoteNotice = null;
    this.cancelBot();
    this.history.close();
    this.dialog = null;
    this.selected = null;
    this.clearHint();
    this.roomStart = null;
    const shown = this.go('menu', options);
    this.hasSavedGame = this.resumable(this.game);
    this.refreshHighlights();
    return shown;
  }

  openGames(options?: { replace?: boolean }): Promise<void> {
    this.history.close();
    this.history.stopSelecting();
    return this.go('games', options);
  }

  /** Opens a finished game for replay and review. */
  openReview(id: string, from: Screen = 'games'): Promise<void> {
    if (!this.history.open(id)) return Promise.resolve();
    this.reviewFrom = from;
    this.dialog = null;
    return this.go('review', { query: { [REVIEW_PARAM]: id } });
  }

  /** Reviews the game that has just ended. */
  reviewLastGame(): void {
    if (this.archivedId) void this.openReview(this.archivedId, 'menu');
  }

  get canReviewLastGame(): boolean {
    return this.archivedId !== null && this.game.isOver;
  }

  leaveReview(): void {
    this.history.close();
    if (this.reviewFrom === 'games') void this.openGames();
    else void this.goToMenu();
  }

  openSetup(): Promise<void> {
    // Start fetching the engine while the player chooses.
    void this.bot.preload();
    return this.go('setup');
  }

  answerOnboarding(experience: Experience): void {
    const level = this.playableLevel(STARTING_LEVEL[experience]);
    this.progress = { ...this.progress, onboardingDone: true, lastLevel: level };
    this.persistence.saveProgress(this.progress);
  }

  /** Whether any level has a record of games against the bot. */
  get hasRecords(): boolean {
    return Object.keys(this.progress.levels).length > 0;
  }

  /** Forgets the wins, losses and draws against every bot (Settings); the rest of the progress stays. */
  resetRecords(): void {
    this.progress = { ...this.progress, levels: {} };
    this.persistence.saveProgress(this.progress);
    this.suggestion = null;
  }

  /** The time control chosen for new games (remembered), or null for no clock. */
  get clockChoice(): TimeControl | null {
    return timeControl(this.progress.lastClock);
  }

  setClockChoice(id: string | null): void {
    this.progress = { ...this.progress, lastClock: timeControl(id)?.id ?? null };
    this.persistence.saveProgress(this.progress);
  }

  /** A game against the bot, from the standard start or from `fen`, a free-board position. */
  startBotGame(wanted: LevelId, choice: ColorChoice, fen?: string): void {
    this.shelveSession();
    // A level too slow for this device is never started (the ladder does not offer it).
    const level = this.playableLevel(wanted);
    const color: Color = choice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : choice;
    this.progress = { ...this.progress, lastLevel: level, lastColor: choice };
    this.persistence.saveProgress(this.progress);
    this.mode = 'bot';
    this.level = level;
    this.humanColor = color;
    this.startFen = fen ?? START_FEN;
    this.beginGame();
  }

  /** Two players on this device; the player who sets it up is white. */
  startLocalGame(fen?: string): void {
    this.shelveSession();
    this.mode = 'local';
    this.humanColor = 'w';
    this.startFen = fen ?? START_FEN;
    this.beginGame();
  }

  /** One person moves both sides from a position, `bottom` nearest to them. */
  startPractice(fen: string, bottom: Color): void {
    const carriedOn = this.mode === 'practice' && this.editedPractice === this.game.fen;
    this.editedPractice = null;
    if (!carriedOn) this.shelveSession();
    this.mode = 'practice';
    this.humanColor = bottom;
    this.startFen = fen;
    this.beginGame();
  }

  // ------------------------------------------------------- free board (v1.1)

  /** Opens the free board, with `fen` on it if given (otherwise the position left there). */
  openEditor(fen?: string): Promise<void> {
    this.cancelBot();
    this.clearHint();
    this.dialog = null;
    this.selected = null;
    if (fen) {
      const setup = setupFromFen(fen);
      if (setup) this.setEditor(setup);
    }
    this.hasSavedGame = this.resumable(this.game);
    // Playing the bot from here is likely: fetch the engine meanwhile.
    void this.bot.preload();
    return this.go('editor');
  }

  /**
   * Keeps the castling rights asked for even while the placement does not allow them (as Lichess
   * does): they apply again when king and rook are back home. Only what is possible is saved.
   */
  setEditor(setup: Setup): void {
    this.editor = { ...setup, enPassant: normalize(setup).enPassant };
    this.persistence.saveEditor(setupToFen(this.editor));
  }

  /** Opens the room with the friend connected, to propose a game from a free-board position. */
  openRoomWith(fen: string): void {
    this.roomStart = fen;
    this.dialog = null;
    void this.openRoom();
  }

  /** From a game: back to the free board with the position on the board now. */
  editPosition(): void {
    this.editorFlipped = this.bottomColor === 'b';
    this.editedPractice = this.mode === 'practice' ? this.game.fen : null;
    void this.openEditor(this.game.fen);
  }

  /** Practice: turns the board round. */
  flipBoard(): void {
    if (this.mode !== 'practice') return;
    this.humanColor = opposite(this.humanColor);
    this.dialog = null;
    this.save();
    this.resetBoard();
    this.refreshHighlights();
  }

  continueGame(options?: { replace?: boolean }): void {
    if (!this.gameOnBoard) return;
    // Back to the practice itself: from now on, replacing it archives it again.
    this.editedPractice = null;
    if (this.mode === 'remote') {
      const key = this.remoteInfo?.rivalKey ?? null;
      const pending = key ? this.pendingWith(key) : null;
      if (key && pending && this.connectedFriend?.key === key) {
        this.resumeRemoteGame(key, pending);
        this.sendHello();
      } else {
        // Not reachable now: pair again with them, and the game carries on.
        void this.openPair(key);
      }
      return;
    }
    this.enterGameScreen(options);
    this.resetBoard();
    this.maybeBotTurn();
  }

  private beginGame(): void {
    this.cancelBot();
    this.game = new GameState(this.startFen);
    this.archivedId = null;
    // Practice has no clock: it is for working through a position at one's own pace.
    this.setUpClock(this.mode === 'practice' ? null : this.clockChoice);
    this.suggestion = null;
    this.engineNotice = null;
    this.save();
    this.enterGameScreen();
    this.resetBoard();
    if (this.mode === 'bot') void this.bot.newGame();
    this.maybeBotTurn();
  }

  private enterGameScreen(options?: { replace?: boolean }): void {
    void this.go('game', options);
    this.dialog = null;
    this.selected = null;
    this.view = buildView(this.game);
    this.dialogSide = 'w';
    this.refreshHighlights();
  }

  // ------------------------------------------------------------------ play

  get isHumanTurn(): boolean {
    return this.sidesByColor || this.view.turn === this.humanColor;
  }

  /** Whether the board accepts input right now (paused while any dialog is open). */
  get canPlay(): boolean {
    return (
      this.screen === 'game' &&
      !this.dialog &&
      !this.game.isOver &&
      !this.botThinking &&
      this.isHumanTurn &&
      (this.mode !== 'remote' || this.rivalPresent)
    );
  }

  /** Starts dragging the piece on `square` if it may move; selects it. */
  beginDrag(square: Square): boolean {
    if (!this.canPlay) return false;
    const piece = this.game.pieceAt(square);
    if (!piece || piece.color !== this.game.turn) return false;
    if (this.selected !== square) {
      this.selected = square;
      this.hintHeld = false;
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
        if (this.hintHeld) {
          this.hintHeld = false;
          return;
        }
        this.selected = null;
        this.refreshHighlights();
        return;
      }
      this.hintHeld = false;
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
    if (this.mode === 'remote' && record.color === this.humanColor && this.remoteInfo) {
      this.outgoingOffer = null;
      void this.remote.send(
        {
          t: 'move',
          id: this.remoteInfo.gameId,
          ply: this.game.history.length,
          uci: record.uci,
          clock: this.remaining(),
        },
        this.movesUci,
      );
    }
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
    if (this.mode === 'bot') {
      const mated = this.game.outcome?.reason === 'checkmate';
      const kind = botReaction(record, opposite(this.humanColor), mated);
      if (kind) this.react(kind);
    }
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
    return (
      (this.mode === 'bot' || this.mode === 'practice') && !this.timed && this.canPlay && !this.hintPending
    );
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
    this.hintHeld = true;
    this.feedback('select', 8);
    this.refreshHighlights();
  }

  private clearHint(): void {
    this.hintSeq++;
    this.hintPending = false;
    this.hint = null;
    this.hintHeld = false;
  }

  get canUndo(): boolean {
    if (this.view.plies === 0) return false;
    if (this.sidesByColor) return true;
    if (this.timed) return false;
    if (this.mode === 'remote') {
      // Asks the rival; only once at a time, and not after the game is over.
      if (!this.rivalPresent || this.outgoingOffer || this.view.outcome) return false;
    }
    // Against the bot there must be a human move to take back.
    return this.game.history.some((m) => m.color === this.humanColor);
  }

  undo(): void {
    if (!this.canUndo) return;
    if (this.mode === 'remote') {
      this.offer('undo');
      return;
    }
    // A finished game taken back leaves the history (PLAN.md, history): ask first, since a
    // resignation was just confirmed as a loss.
    if (this.game.isOver && this.archivedId) {
      this.openDialog('confirmUndoFinished');
      return;
    }
    this.takeBack(this.humanColor);
  }

  /** Confirmed: the finished game is taken back and played on. */
  undoFinished(): void {
    if (this.canUndo) this.takeBack(this.humanColor);
  }

  /** Takes moves back; against the bot or another device, until `player` has their move back. */
  private takeBack(player: Color): void {
    this.cancelBot();
    this.dialog = null;
    if (this.archivedId) {
      // The game was over and is being played on: it is no longer a finished game.
      void this.history.discard(this.archivedId);
      this.archivedId = null;
    }
    if (this.sidesByColor) {
      this.game.undo();
    } else {
      // Take back moves until it is the player's turn again, with at least one of theirs undone.
      let undoneHuman = false;
      while (this.game.history.length > 0 && (!undoneHuman || this.game.turn !== player)) {
        const m = this.game.undo();
        if (m?.color === player) undoneHuman = true;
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

  /** Plays again from the same start. */
  restart(): void {
    const fen = this.game.initialFen;
    if (this.mode === 'bot') this.startBotGame(this.level, this.progress.lastColor, fen);
    else if (this.mode === 'remote') this.rematch();
    else if (this.mode === 'practice') this.startPractice(fen, this.humanColor);
    else this.startLocalGame(fen);
  }

  /** Who resigns: the player, except in table mode, where it is whoever opened the menu. */
  get resigningSide(): Color {
    return this.mode === 'local' ? this.dialogSide : this.humanColor;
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
    if (this.mode === 'remote' && this.remoteInfo)
      void this.remote.send({ t: 'resign', id: this.remoteInfo.gameId }, this.movesUci);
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
    if (this.mode === 'remote' && this.remoteInfo)
      this.setFriends(setPendingGame(this.friends, this.remoteInfo.rivalKey, null));
    this.archivedId = this.archiveGame(outcome);
    this.suggestInstall();
    this.selected = null;
    this.refreshHighlights();
    this.view = buildView(this.game);
    this.incomingOffer = null;
    this.outgoingOffer = null;
    if (!this.sidesByColor) {
      const result = outcome.winner === null ? 'draw' : outcome.winner === this.humanColor ? 'win' : 'loss';
      // Only even games from the standard start count for the ladder (PLAN.md §7 ter).
      if (this.mode === 'bot' && isStandardStart(this.game.initialFen)) {
        this.progress = recordResult(this.progress, this.level, result);
        this.persistence.saveProgress(this.progress);
        const suggested = suggestLevel(this.progress, this.level);
        this.suggestion = suggested && this.levelPlayable(suggested) ? suggested : null;
      } else {
        this.suggestion = null;
      }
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

  /**
   * Before another game takes the saved game's place: an unfinished one with moves goes to the
   * history as unfinished, so it is never lost (PLAN.md §2). A game with a friend stays as that
   * friend's pending game instead, to carry on when you meet again.
   */
  private shelveSession(): void {
    if (this.mode === 'remote' || !this.resumable(this.game)) return;
    this.archiveGame(null);
  }

  /** Keeps the game on the board in the history; `outcome` is null for one left unfinished. */
  private archiveGame(outcome: Outcome | null): string {
    const entry: ArchivedGame = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
      endedAt: Date.now(),
      mode: this.mode,
      humanColor: this.mode === 'local' ? 'w' : this.humanColor,
      level: this.level,
      game: this.game.serialize(),
      outcome: outcome ? { ...outcome } : null,
      finalFen: this.game.fen,
    };
    const clock = this.savedClock();
    if (clock) entry.clock = clock;
    if (this.mode === 'remote' && this.rivalFriend) entry.rival = friendName(this.rivalFriend);
    void this.history
      .archive(entry)
      .catch((error: unknown) => console.warn('Could not save the game', error));
    return entry.id;
  }

  playSuggested(): void {
    if (this.suggestion) this.startBotGame(this.suggestion, this.progress.lastColor);
  }

  // ------------------------------------------------- two devices (v0.9)

  /** The moves so far in UCI, as the other device receives them. */
  get movesUci(): string[] {
    return this.game.history.map((m) => m.uci);
  }

  /** The friend connected with now, or null. */
  get connectedFriend(): Friend | null {
    const key = this.remote.connected ? this.remote.peer?.key : undefined;
    return (key && this.friends.find((f) => f.key === key)) || null;
  }

  /** The friend of the game on the board (connected or not). */
  get rivalFriend(): Friend | null {
    const key = this.mode === 'remote' ? this.remoteInfo?.rivalKey : undefined;
    return (key && this.friends.find((f) => f.key === key)) || null;
  }

  /** What the rival is called, for names and notices. */
  get rivalName(): string {
    const friend = this.rivalFriend;
    return (friend && friendName(friend)) || this.t('remote.rival');
  }

  /** The note about the other device, with their name. */
  get remoteNoticeText(): string {
    const friend = this.connectedFriend ?? this.rivalFriend;
    const name = (friend && friendName(friend)) || this.t('remote.rival');
    return this.remoteNotice ? this.t(this.remoteNotice, { name }) : '';
  }

  friendName(friend: Friend): string {
    return friendName(friend) || this.t('remote.rival');
  }

  /** Whether `friend` can be reached right now (connected); otherwise they must pair again. */
  isReachable(friend: Friend): boolean {
    return this.connectedFriend?.key === friend.key;
  }

  /**
   * The pairing screen. With `friend`, pairing again with someone known (to carry on with them);
   * already connected to them, it goes straight to the room.
   */
  openPair(friend: string | null = null, options?: { replace?: boolean }): Promise<void> {
    this.dialog = null;
    this.pairWith = friend;
    if (!(friend && this.connectedFriend?.key === friend)) {
      this.remote.disconnect();
    }
    return this.go('pair', options);
  }

  /** Joining: straight to scanning the other person's code. */
  openJoin(options?: { replace?: boolean }): Promise<void> {
    const shown = this.openPair(null, options);
    this.remote.reset('scanInvite');
    return shown;
  }

  /** The room with the friend connected now: propose a game, carry on, or disconnect. */
  openRoom(): Promise<void> {
    if (!this.remote.connected) return Promise.resolve();
    this.dialog = null;
    return this.go('pair');
  }

  /** Step 1 for whoever invites: their name (kept for next time), then their code. */
  showInvite(name: string): void {
    const clean = cleanName(name);
    if (!clean) return;
    if (clean !== this.settings.name) this.updateSettings({ name: clean });
    void this.remote.createInvite(clean, this.router.home);
  }

  /** The joiner accepts the invitation with their name and shows their reply. */
  acceptInvite(name: string): void {
    const clean = cleanName(name);
    if (!clean) return;
    if (clean !== this.settings.name) this.updateSettings({ name: clean });
    void this.remote.acceptInvite(clean);
  }

  /** Leaves the pairing screen; a connection already made stays open. */
  leavePair(): void {
    if (!this.remote.connected) this.remote.reset('name');
    void this.goToMenu();
  }

  disconnect(): void {
    this.leaveRemoteGame();
    this.remote.disconnect();
    this.incomingGame = null;
    this.outgoingGame = null;
    void this.goToMenu();
  }

  openFriends(): Promise<void> {
    this.dialog = null;
    this.friendSelection = [];
    this.selectingFriends = false;
    return this.go('friends');
  }

  renameFriend(key: string, alias: string): void {
    this.setFriends(renameFriend(this.friends, key, alias));
  }

  /** Deletes friends, with their unfinished games; the one connected now is disconnected. */
  removeFriends(keys: readonly string[]): void {
    if (this.remote.peer && keys.includes(this.remote.peer.key)) {
      this.leaveRemoteGame();
      this.remote.disconnect();
    }
    if (this.mode === 'remote' && this.remoteInfo && keys.includes(this.remoteInfo.rivalKey))
      this.forgetSession();
    this.setFriends(removeFriends(this.friends, keys));
    this.friendSelection = this.friendSelection.filter((k) => !keys.includes(k));
    if (this.friends.length === 0) this.selectingFriends = false;
  }

  toggleFriend(key: string): void {
    this.friendSelection = this.friendSelection.includes(key)
      ? this.friendSelection.filter((k) => k !== key)
      : [...this.friendSelection, key];
  }

  private setFriends(friends: Friend[]): void {
    this.friends = friends;
    this.persistence.saveFriends(friends);
  }

  /** The saved game on the board is no longer to be continued. */
  private forgetSession(): void {
    this.persistence.clearSession();
    this.hasSavedGame = false;
    if (this.mode === 'remote') this.remoteInfo = null;
  }

  /** Connected (a first pairing or again): remember them, then compare unfinished games. */
  private remoteConnected(peer: RemotePeer): void {
    this.setFriends(meetFriend(this.friends, peer.key, peer.name, Date.now()));
    this.pairWith = null;
    this.remoteNotice = null;
    this.incomingGame = null;
    this.outgoingGame = null;
    this.incomingOffer = null;
    this.outgoingOffer = null;
    this.peerVersion = 1;
    this.feedback('tap', 20);
    this.sendHello();
    this.syncClock();
  }

  /** A note that is news, not a state (an offer declined): it shows a while, then goes. */
  private passingNotice(key: MessageKey): void {
    this.remoteNotice = key;
    clearTimeout(this.noticeTimer);
    this.noticeTimer = setTimeout(() => {
      if (this.remoteNotice === key) this.remoteNotice = null;
    }, PASSING_NOTICE_MS);
  }

  private remoteLost(): void {
    this.incomingGame = null;
    this.outgoingGame = null;
    this.incomingOffer = null;
    this.outgoingOffer = null;
    this.rivalHere = false;
    if (this.dialog === 'remoteOffer') this.dialog = null;
    if (this.mode === 'remote' && this.screen === 'game' && !this.game.isOver)
      this.remoteNotice = 'remote.lost';
    this.syncClock();
  }

  /** Whether the remote game on the board is being played right now (not paused in the menu). */
  private get inRemoteGame(): boolean {
    return this.mode === 'remote' && this.screen === 'game' && !!this.remoteInfo;
  }

  /** The unfinished game with the connected friend, as this device has it. */
  private pendingWith(key: string): PendingGame | null {
    return this.friends.find((f) => f.key === key)?.game ?? null;
  }

  /** Tells the friend which game we have with them (and that we are in it, if so). */
  private sendHello(): void {
    const key = this.remote.peer?.key;
    if (!key) return;
    const pending = this.pendingWith(key);
    const current = this.inRemoteGame && this.remoteInfo?.rivalKey === key && !this.game.isOver;
    const game: GameSync | null = pending
      ? {
          id: pending.id,
          moves: pending.game.moves,
          color: pending.myColor,
          control: pending.control,
          clock: current ? this.remaining() : (pending.remaining ?? null),
          ...(isStandardStart(pending.game.initialFen) ? {} : { fen: pending.game.initialFen }),
        }
      : null;
    void this.remote.send({ t: 'hello', game, v: PROTOCOL_VERSION }, pending?.game.moves ?? []);
  }

  /** A message from the other device, already checked (signature, connection, order). */
  private async remoteMessage(body: Body, hash: string): Promise<void> {
    const key = this.remote.peer?.key;
    if (!key) return;
    if (body.t === 'hello') {
      this.peerVersion = body.v ?? 1;
      this.compareGames(key, body.game);
      return;
    }
    if (body.t === 'propose') {
      if (this.inRemoteGame && !this.game.isOver) {
        void this.remote.send({ t: 'reply', id: body.id, accept: false }, this.movesUci);
        return;
      }
      const fen = body.fen === undefined ? undefined : playableFen(body.fen);
      if (fen === null) {
        // A position that cannot be played: say no rather than start a broken game.
        void this.remote.send({ t: 'reply', id: body.id, accept: false }, []);
        return;
      }
      this.incomingGame = { id: body.id, color: body.color, control: body.control, ...(fen ? { fen } : {}) };
      this.openDialog('remoteOffer', 'w');
      this.feedback('tap', 20);
      return;
    }
    if (body.t === 'reply') {
      const mine = this.outgoingGame;
      if (mine?.id !== body.id) return;
      this.outgoingGame = null;
      if (body.accept) this.startRemoteGame(key, mine.id, mine.color, mine.control, mine.fen);
      else this.remoteNotice = 'remote.declined.game';
      return;
    }
    // Everything else is about the game on the board.
    if (!this.inRemoteGame || this.remoteInfo?.gameId !== body.id) return;
    switch (body.t) {
      case 'move': {
        if (this.game.isOver || body.ply <= this.game.history.length) return; // already have it
        const record =
          body.ply === this.game.history.length + 1 && this.game.turn !== this.humanColor
            ? this.game.moveUci(body.uci)
            : null;
        if (!record) {
          this.sendHello(); // out of step: compare whole games
          return;
        }
        if (body.clock) this.setRemaining(body.clock);
        this.incomingOffer = null;
        if (this.dialog === 'remoteOffer') this.dialog = null;
        void this.afterMove(record);
        if ((await movesHash(this.movesUci)) !== hash) this.sendHello();
        return;
      }
      case 'resign':
        this.endByRival(() => this.game.resign(opposite(this.humanColor)));
        return;
      case 'timeout':
        this.endByRival(() => this.game.flag(opposite(this.humanColor)));
        return;
      case 'offer':
        if (this.game.isOver) return;
        this.incomingOffer = body.what;
        this.openDialog('remoteOffer');
        this.feedback('tap', 20);
        return;
      case 'answer':
        if (this.outgoingOffer !== body.what) return;
        this.outgoingOffer = null;
        if (body.accept) this.applyOffer(body.what, this.humanColor);
        else this.passingNotice(`remote.declined.${body.what}`);
        return;
      case 'leave':
        this.rivalHere = false;
        this.incomingOffer = null;
        this.outgoingOffer = null;
        if (this.dialog === 'remoteOffer') this.dialog = null;
        if (!this.game.isOver) this.remoteNotice = 'remote.left';
        this.syncClock();
        return;
    }
  }

  /**
   * Both devices tell each other the game they have together, if any, and apply the same rule:
   * a game only one of them still has is dropped (the other finished or deleted it); two different
   * games keep the newer id; the same game is brought level (see `catchUp`). The game left is then
   * played: on the pairing screens and in the game it starts at once; elsewhere it is offered.
   */
  private compareGames(key: string, theirs: GameSync | null): void {
    let mine = this.pendingWith(key);
    if (mine && (!theirs || theirs.id < mine.id)) {
      if (!theirs) {
        this.dropPending(key, mine.id);
        return;
      }
      return; // they take ours, and will say so
    }
    if (!theirs) return;
    if (!mine || mine.id !== theirs.id) {
      // Theirs is the game to play: take it as it is.
      const initialFen = theirs.fen === undefined ? START_FEN : playableFen(theirs.fen);
      if (!initialFen) return;
      try {
        const game = GameState.deserialize({ initialFen, moves: theirs.moves });
        if (game.isOver) return;
      } catch {
        return;
      }
      mine = {
        id: theirs.id,
        myColor: opposite(theirs.color),
        control: theirs.control,
        game: { initialFen, moves: [...theirs.moves] },
        ...(theirs.clock ? { remaining: { ...theirs.clock } } : {}),
      };
      this.setFriends(setPendingGame(this.friends, key, mine));
    }
    const here = this.inRemoteGame && this.remoteInfo?.gameId === mine.id;
    if (here) {
      this.rivalHere = true;
      this.remoteNotice = null;
      this.catchUp(theirs.moves, theirs.clock);
      this.syncClock();
      return;
    }
    if (this.screen !== 'pair') {
      // Busy with something else: offer it instead of taking the screen.
      this.incomingGame = { id: mine.id, color: theirs.color, control: theirs.control, resume: true };
      this.openDialog('remoteOffer', 'w');
      return;
    }
    this.resumeRemoteGame(key, mine);
    this.catchUp(theirs.moves, theirs.clock);
    this.sendHello();
  }

  /** Forgets the unfinished game `id` with `key` (the other device no longer has it). */
  private dropPending(key: string, id: string): void {
    this.setFriends(setPendingGame(this.friends, key, null));
    if (this.mode === 'remote' && this.remoteInfo?.gameId === id) {
      this.forgetSession();
      if (this.screen === 'game') {
        this.remoteNotice = 'remote.gone';
        void this.openRoom();
      }
    }
  }

  /** Puts a saved game with a friend on the board and plays it. */
  private resumeRemoteGame(key: string, pending: PendingGame): void {
    this.shelveSession();
    this.cancelBot();
    this.mode = 'remote';
    this.humanColor = pending.myColor;
    this.game = GameState.deserialize(pending.game);
    this.archivedId = null;
    this.remoteInfo = { gameId: pending.id, rivalKey: key, clock: pending.control };
    this.setUpClock(timeControl(pending.control));
    if (this.clock && pending.remaining) this.clock = { ...this.clock, remaining: { ...pending.remaining } };
    this.enterRemoteGame();
  }

  /** A new game with the friend connected (both accepted it). */
  private startRemoteGame(
    key: string,
    id: string,
    myColor: Color,
    control: string | null,
    fen: string = START_FEN,
  ): void {
    this.shelveSession();
    this.cancelBot();
    this.mode = 'remote';
    this.humanColor = myColor;
    this.game = new GameState(fen);
    this.archivedId = null;
    this.remoteInfo = { gameId: id, rivalKey: key, clock: control };
    this.setUpClock(timeControl(control));
    this.enterRemoteGame();
  }

  private enterRemoteGame(): void {
    this.roomStart = null;
    this.view = buildView(this.game);
    this.suggestion = null;
    this.engineNotice = null;
    this.remoteNotice = null;
    this.incomingGame = null;
    this.outgoingGame = null;
    this.incomingOffer = null;
    this.outgoingOffer = null;
    this.rivalHere = true;
    this.hasSavedGame = true;
    this.save();
    this.enterGameScreen();
    this.resetBoard();
    this.feedback('tap', 20);
    this.syncClock();
  }

  /** Going back to the menu from a game with another device: it stays saved on both. */
  private leaveRemoteGame(): void {
    if (!this.inRemoteGame || !this.remoteInfo || this.game.isOver) return;
    void this.remote.send({ t: 'leave', id: this.remoteInfo.gameId }, this.movesUci);
    this.rivalHere = false;
  }

  /** Whether the friend connected can play from a position other than the standard one. */
  get peerTakesPositions(): boolean {
    return this.peerVersion >= 2;
  }

  /**
   * Proposes a new game to the friend connected: our colour, the clock, and the start (the
   * standard one, or `fen`, a free-board position).
   */
  proposeGame(color: Color | 'random', control: string | null, fen?: string): void {
    if (!this.remote.connected || this.outgoingGame) return;
    const mine = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
    const start = fen ?? START_FEN;
    // A device that does not take positions would start from the standard one: never send it one.
    if (!isStandardStart(start) && !this.peerTakesPositions) return;
    this.outgoingGame = {
      id: newId(),
      color: mine,
      control,
      ...(isStandardStart(start) ? {} : { fen: start }),
    };
    this.remoteNotice = null;
    this.dialog = null;
    void this.remote.send({ t: 'propose', ...this.outgoingGame }, []);
  }

  cancelProposal(): void {
    this.outgoingGame = null;
  }

  /** Answers the friend's proposal of a game (new, or carrying on the unfinished one). */
  answerGame(accept: boolean): void {
    const proposal = this.incomingGame;
    const key = this.remote.peer?.key;
    this.incomingGame = null;
    if (this.dialog === 'remoteOffer') this.dialog = null;
    if (!proposal || !key || !this.remote.connected) return;
    if (proposal.resume) {
      const pending = this.pendingWith(key);
      if (accept && pending?.id === proposal.id) {
        this.resumeRemoteGame(key, pending);
        this.sendHello();
      }
      return;
    }
    void this.remote.send({ t: 'reply', id: proposal.id, accept }, []);
    if (accept)
      this.startRemoteGame(key, proposal.id, opposite(proposal.color), proposal.control, proposal.fen);
  }

  private endByRival(end: () => void): void {
    if (this.game.isOver) return;
    this.cancelBot();
    this.pendingPromotion = null;
    this.dialog = null;
    end();
    this.view = buildView(this.game);
    this.finishGame();
  }

  /** Whether the friend is connected and in this game (moves and offers can reach them). */
  get rivalPresent(): boolean {
    return this.remote.connected && this.rivalHere && this.remoteInfo?.rivalKey === this.remote.peer?.key;
  }

  /** Proposes a draw or taking back our last move; the rival must accept. */
  offer(what: RemoteOffer): void {
    if (this.mode !== 'remote' || !this.rivalPresent || this.outgoingOffer || !this.remoteInfo) return;
    this.outgoingOffer = what;
    this.remoteNotice = null;
    this.dialog = null;
    void this.remote.send({ t: 'offer', id: this.remoteInfo.gameId, what }, this.movesUci);
  }

  get canOfferDraw(): boolean {
    return (
      this.mode === 'remote' &&
      this.rivalPresent &&
      !this.outgoingOffer &&
      !this.view.outcome &&
      this.view.plies >= 2
    );
  }

  /** A rematch: the same clock, colours swapped; the friend must accept. */
  get canRematch(): boolean {
    return this.mode === 'remote' && this.remote.connected && !this.outgoingGame && !!this.remoteInfo;
  }

  rematch(): void {
    if (!this.canRematch || !this.remoteInfo) return;
    this.dialog = null;
    // Colours swap; the start stays as it was.
    this.proposeGame(opposite(this.humanColor), this.remoteInfo.clock, this.game.initialFen);
  }

  /** Answers the rival's proposal within the game. */
  answerOffer(accept: boolean): void {
    if (this.incomingGame) {
      this.answerGame(accept);
      return;
    }
    const what = this.incomingOffer;
    this.incomingOffer = null;
    if (this.dialog === 'remoteOffer') this.dialog = null;
    if (!what || !this.remoteInfo) return;
    void this.remote.send({ t: 'answer', id: this.remoteInfo.gameId, what, accept }, this.movesUci);
    if (accept) this.applyOffer(what, opposite(this.humanColor));
  }

  /** Both devices carry out an accepted proposal the same way; `from` made it. */
  private applyOffer(what: RemoteOffer, from: Color): void {
    if (what === 'draw') this.endByRival(() => this.game.agreeDraw());
    else this.takeBack(from);
  }

  /**
   * Compares whole games after a (re)connection or a doubt. The longer game wins when the other is
   * its beginning; if they differ, both go back to the last move they share. Both devices reach
   * the same game, since each applies the same rule to the same two lists.
   */
  private catchUp(theirs: readonly string[], clock: Remaining | null): void {
    const mine = this.movesUci;
    let common = 0;
    while (common < mine.length && common < theirs.length && mine[common] === theirs[common]) common++;
    if (common === mine.length && common === theirs.length) return;
    let changed = false;
    while (this.game.history.length > common) {
      this.game.undo();
      changed = true;
    }
    if (common === mine.length) {
      for (const uci of theirs.slice(common)) {
        if (!this.game.moveUci(uci)) break;
        changed = true;
      }
      if (clock) this.setRemaining(clock);
    }
    if (!changed) return;
    this.selected = null;
    this.view = buildView(this.game);
    this.save();
    this.resetBoard();
    this.refreshHighlights();
    this.syncClock();
    if (this.game.isOver) this.finishGame();
  }

  /** Each side's time left now, for the other device. */
  private remaining(): Remaining | null {
    const clock = this.clock;
    if (!clock) return null;
    const now = performance.now();
    return { w: Math.round(timeLeft(clock, 'w', now)), b: Math.round(timeLeft(clock, 'b', now)) };
  }

  /** Takes the times the other device sent with its move. */
  private setRemaining(r: Remaining): void {
    const clock = this.clock;
    if (!clock) return;
    const now = performance.now();
    const paused = pauseClock(clock, now);
    this.clock = { ...paused, remaining: { w: r.w, b: r.b } };
    this.lowTimeWarned = { w: r.w < LOW_TIME_MS, b: r.b < LOW_TIME_MS };
    this.syncClock();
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
    setAnalytics(this.settings.analytics);
  }

  // ------------------------------------------------------------------- PWA

  setInstallHandler(mode: 'prompt' | 'ios' | null, prompt: (() => Promise<boolean>) | null): void {
    this.installMode = mode;
    this.installPrompt = prompt;
  }

  /**
   * After the first finished game the player knows whether they like it: that is when installing
   * is worth suggesting (it keeps Safari from erasing the games after a week away). Only once.
   */
  private suggestInstall(): void {
    if (!this.installMode || this.progress.installOffered) return;
    this.installSuggested = true;
    this.progress = { ...this.progress, installOffered: true };
    this.persistence.saveProgress(this.progress);
  }

  dismissInstall(): void {
    this.installSuggested = false;
  }

  async install(): Promise<void> {
    this.installSuggested = false;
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

  /**
   * Whether a game is worth carrying on: unfinished, with at least one move. The menu offers it
   * as «Continue» and another game never replaces it without keeping it (PLAN.md §2).
   */
  private resumable(game: GameState): boolean {
    return !game.isOver && game.history.length > 0;
  }

  /**
   * Whether the game screen still has a game to show: one worth continuing, or one just begun and
   * saved without moves yet (reloading right after starting stays on the board, PLAN.md §3).
   */
  private get gameOnBoard(): boolean {
    return this.hasSavedGame || (!this.game.isOver && this.persistence.loadSession() !== null);
  }

  private save(): void {
    if (this.game.isOver) return;
    const clock = this.savedClock();
    this.persistence.saveSession({
      mode: this.mode,
      humanColor: this.humanColor,
      level: this.level,
      game: this.game.serialize(),
      ...(clock ? { clock } : {}),
      ...(this.mode === 'remote' && this.remoteInfo ? { remote: { ...this.remoteInfo } } : {}),
    });
    const info = this.mode === 'remote' ? this.remoteInfo : null;
    if (info) {
      this.setFriends(
        setPendingGame(this.friends, info.rivalKey, {
          id: info.gameId,
          myColor: this.humanColor,
          control: info.clock,
          game: this.game.serialize(),
          ...(clock ? { remaining: { ...clock.remaining } } : {}),
        }),
      );
    }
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
    // Held sideways the board is hidden; between two devices the other clock cannot be stopped.
    if (this.sideways && this.mode !== 'remote') return false;
    // Between two devices both clocks stop while the connection is down.
    if (this.mode === 'remote' && !this.rivalPresent) return false;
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
      // Between two devices each one only flags its own player, so they never disagree.
      if (this.mode === 'remote' && side !== this.humanColor) return;
      if (this.mode === 'remote' && this.remoteInfo)
        void this.remote.send({ t: 'timeout', id: this.remoteInfo.gameId }, this.movesUci);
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

  /** The bot's figure takes the player's move: a gesture and a voice. */
  private react(kind: BotReaction): void {
    clearTimeout(this.moodTimer);
    this.botMood = { kind, id: (this.botMood?.id ?? 0) + 1 };
    this.sfx.voice(kind, this.level);
    if (kind !== 'defeat') this.moodTimer = setTimeout(() => (this.botMood = null), REACTION_MS[kind]);
  }

  /** The mated bot's figure lets fall what it holds (BotFigure): the sound of it landing. */
  botDropped(sound: DropSound): void {
    if (this.botMood?.kind === 'defeat') this.sfx.drop(sound);
  }

  /** Puts the board in sync with the game without animating. */
  private resetBoard(): void {
    this.snapOnce();
    clearTimeout(this.moodTimer);
    this.botMood = null;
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
    if (this.mode === 'remote') return this.t('menu.continueHintRemote', { name: this.rivalName, n });
    if (this.mode === 'practice') return this.t('menu.continueHintPractice', { n });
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

  /**
   * Whether this device can play `level` at a bearable pace. Levels are limited by work, not time:
   * a slow device plays them just as well, only slower, and the slowest are not offered there.
   */
  levelPlayable(id: LevelId): boolean {
    return levelPlayable(id, this.engineSpeed);
  }

  /** The strongest level this device can play, at most `id`. */
  playableLevel(id: LevelId): LevelId {
    return playableLevel(id, this.engineSpeed);
  }

  sideName(color: Color): string {
    return this.t(color === 'w' ? 'color.w' : 'color.b');
  }

  opponentOf(color: Color): Color {
    return opposite(color);
  }
}
