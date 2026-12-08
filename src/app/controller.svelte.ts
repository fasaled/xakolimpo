import { Sfx, type SoundName } from '../audio/sfx';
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
import { Bot } from '../engine/bot';
import { createRng } from '../engine/rng';
import { startBundledEngine } from '../engine/stockfish';
import { BoardModel, type BoardPiece } from './board-model';

export type Screen = 'menu' | 'setup' | 'game';
export type Dialog =
  'settings' | 'history' | 'gameMenu' | 'confirmResign' | 'confirmRestart' | 'promotion' | 'gameOver' | null;

export interface Highlights {
  selected: Square | null;
  targets: { square: Square; capture: boolean }[];
  lastMove: { from: Square; to: Square } | null;
  check: Square | null;
}

/** A captured piece breaking apart where it stood, after `delay` ms (when the attacker lands). */
export interface CaptureEffect {
  id: number;
  square: Square;
  type: PieceType;
  color: Color;
  delay: number;
}

const NO_HIGHLIGHTS: Highlights = { selected: null, targets: [], lastMove: null, check: null };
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
  offlineReady = $state(false);
  theme = $state<Theme>('light');

  /** What the board draws. */
  pieces = $state<BoardPiece[]>([]);
  highlights = $state<Highlights>(NO_HIGHLIGHTS);
  effects = $state<CaptureEffect[]>([]);
  /** Move duration in ms (0 with reduced motion). */
  moveMs = $state(MOVE_MS);
  /** True when the next piece update must not animate (new game, undo, a dropped drag). */
  snap = $state(true);
  /** Table mode: the side whose player opened the current dialog (it faces them). */
  dialogSide = $state<Color>('w');

  private game = new GameState();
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
  private pendingPromotion: { from: Square; to: Square } | null = null;
  private applyUpdate: (() => void) | null = null;
  private readonly reducedMotion: MediaQueryList;
  private readonly darkScheme: MediaQueryList;
  private readonly browserLanguages: readonly string[];

  constructor(store: KeyValueStore, languages: readonly string[] = navigator.languages) {
    this.persistence = new Persistence(store);
    this.settings = this.persistence.loadSettings();
    this.progress = this.persistence.loadProgress();
    this.browserLanguages = languages;
    this.locale = this.resolveLocale();
    this.sfx.enabled = this.settings.sound;
    this.bot = new Bot(startBundledEngine, createRng());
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
      }
    }
    this.level = this.hasSavedGame ? this.level : this.progress.lastLevel;
    this.resetBoard();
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
      ?.setAttribute('content', this.theme === 'dark' ? '#0f1a1f' : '#eef2f2');
  }

  /** The side shown at the bottom of the board. */
  get bottomColor(): Color {
    return this.mode === 'bot' ? this.humanColor : 'w';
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
    this.dialog = null;
    this.selected = null;
    this.screen = 'menu';
    this.hasSavedGame = !this.game.isOver && this.game.history.length > 0;
    this.refreshHighlights();
  }

  openSetup(): void {
    this.screen = 'setup';
    // Start fetching the engine while the player chooses.
    void this.bot.preload();
  }

  answerOnboarding(experience: Experience): void {
    const level = STARTING_LEVEL[experience];
    this.progress = { ...this.progress, onboardingDone: true, lastLevel: level };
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
    this.dialog = null;
    this.selected = null;
    this.view = buildView(this.game);
    this.dialogSide = 'w';
    this.refreshHighlights();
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
    this.selected = null;
    this.view = buildView(this.game);
    this.save();
    const { pieces, captured } = this.board.apply(record);
    if (dropped) this.snapOnce();
    this.pieces = pieces;
    const slide = dropped ? 0 : this.moveMs;
    if (captured) {
      // The victim breaks apart as the attacker arrives.
      this.effects = [...this.effects, { ...captured, id: ++this.effectId, delay: Math.round(slide * 0.6) }];
    }
    this.refreshHighlights(record);
    this.feedback(record.captured ? 'capture' : 'move', record.captured ? 25 : 12);
    const token = this.botToken;
    const seq = ++this.moveSeq;
    await new Promise((resolve) => setTimeout(resolve, slide));
    if (token !== this.botToken || seq !== this.moveSeq) return;
    if (record.givesCheck && !this.game.isOver) this.feedback('check', 0);
    if (this.game.isOver) {
      this.finishGame();
      return;
    }
    this.maybeBotTurn();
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
      const move = await this.bot.chooseMove(this.game, this.level);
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

  get canUndo(): boolean {
    if (this.view.plies === 0) return false;
    if (this.mode === 'local') return true;
    // Against the bot there must be a human move to take back.
    return this.game.history.some((m) => m.color === this.humanColor);
  }

  undo(): void {
    if (!this.canUndo) return;
    this.cancelBot();
    this.dialog = null;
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
    this.persistence.clearSession();
    this.hasSavedGame = false;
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
    setTimeout(() => {
      if (this.screen === 'game' && this.game.isOver) this.dialog = 'gameOver';
    }, 650);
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
    this.persistence.saveSession({
      mode: this.mode,
      humanColor: this.humanColor,
      level: this.level,
      game: this.game.serialize(),
    });
  }

  /** Puts the board in sync with the game without animating. */
  private resetBoard(): void {
    this.snapOnce();
    this.effects = [];
    this.pieces = this.board.reset(this.game.pieces());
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
