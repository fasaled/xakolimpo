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
import type { BoardScene } from '../render/scene';

export type Screen = 'menu' | 'setup' | 'game';
export type Dialog =
  'settings' | 'history' | 'gameMenu' | 'confirmResign' | 'confirmRestart' | 'promotion' | 'gameOver' | null;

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

  private game = new GameState();
  private scene: BoardScene | null = null;
  private readonly sfx = new Sfx();
  private readonly persistence: Persistence;
  private readonly bot: Bot;
  private botToken = 0;
  private animating = false;
  private pendingPromotion: { from: Square; to: Square } | null = null;
  private applyUpdate: (() => void) | null = null;
  private readonly reducedMotion: MediaQueryList;
  private readonly darkScheme: MediaQueryList;
  theme = $state<Theme>('day');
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
    this.reducedMotion.addEventListener('change', () => this.applySettingsToScene());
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

  // ----------------------------------------------------------------- scene

  attachScene(scene: BoardScene): void {
    this.scene = scene;
    scene.onSquareTap = (sq) => this.tapSquare(sq);
    this.applySettingsToScene();
    scene.setPieces(this.game.pieces());
    scene.setOrientation(this.viewerColor(), false);
    scene.setIdleOrbit(this.screen !== 'game');
    this.refreshHighlights();
  }

  /** The menu heading's box, so the 3D wordmark can sit exactly over it. */
  placeLogo(rect: { top: number; bottom: number; width: number } | null): void {
    this.scene?.setLogoAnchor(rect);
  }

  detachScene(): void {
    this.scene = null;
  }

  private applySettingsToScene(): void {
    if (!this.scene) return;
    this.scene.setQuality(this.settings.quality);
    this.scene.setAnimFactor(animFactor(this.settings.animSpeed, this.reducedMotion.matches));
    this.scene.setTheme(this.theme);
  }

  /** Applies day or night to the page (CSS, browser chrome colour) and the scene. */
  private applyTheme(): void {
    this.theme = resolveTheme(this.settings.theme, this.darkScheme.matches);
    document.documentElement.dataset.theme = this.theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', this.theme === 'night' ? '#1b1547' : '#0B6E7F');
    this.scene?.setTheme(this.theme);
  }

  /** The side the camera looks from. */
  private viewerColor(): Color {
    if (this.mode === 'bot') return this.humanColor;
    return this.settings.hotseatRotate ? this.game.turn : 'w';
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
    this.scene?.setIdleOrbit(true);
    this.refreshHighlights();
  }

  openSetup(): void {
    this.screen = 'setup';
    this.refreshHighlights();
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
    this.scene?.setPieces(this.game.pieces());
    this.maybeBotTurn();
  }

  private beginGame(): void {
    this.cancelBot();
    this.game = new GameState();
    this.suggestion = null;
    this.engineNotice = null;
    this.save();
    this.enterGameScreen();
    this.scene?.setPieces(this.game.pieces());
    if (this.mode === 'bot') void this.bot.newGame();
    this.maybeBotTurn();
  }

  private enterGameScreen(): void {
    this.screen = 'game';
    this.dialog = null;
    this.selected = null;
    this.view = buildView(this.game);
    this.scene?.setIdleOrbit(false);
    void this.scene?.setOrientation(this.viewerColor(), true);
    this.refreshHighlights();
  }

  // ------------------------------------------------------------------ play

  get isHumanTurn(): boolean {
    return this.mode === 'local' || this.view.turn === this.humanColor;
  }

  tapSquare(square: Square): void {
    if (
      this.screen !== 'game' ||
      this.dialog ||
      this.animating ||
      this.game.isOver ||
      this.botThinking ||
      !this.isHumanTurn
    )
      return;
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
      this.pendingPromotion = { from, to };
      this.dialog = 'promotion';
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
    this.selected = null;
    this.view = buildView(this.game);
    this.save();
    this.refreshHighlights(record);
    this.feedback(record.captured ? 'capture' : 'move', record.captured ? 25 : 12);
    const pieces = this.game.pieces();
    const token = this.botToken;
    this.animating = true;
    try {
      await this.scene?.playMove(record, pieces);
    } finally {
      this.animating = false;
    }
    if (token !== this.botToken) return;
    if (record.givesCheck && !this.game.isOver) this.feedback('check', 0);
    if (this.game.isOver) {
      this.finishGame();
      return;
    }
    if (this.mode === 'local' && this.settings.hotseatRotate) {
      await this.scene?.setOrientation(this.game.turn, true);
    }
    this.maybeBotTurn();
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
    this.scene?.setPieces(this.game.pieces());
    if (this.mode === 'local') void this.scene?.setOrientation(this.viewerColor(), true);
    this.refreshHighlights();
    this.feedback('tap', 0);
    this.maybeBotTurn();
  }

  restart(): void {
    if (this.mode === 'bot') this.startBotGame(this.level, this.progress.lastColor);
    else this.startLocalGame();
  }

  resign(): void {
    this.cancelBot();
    const loser = this.mode === 'bot' ? this.humanColor : this.game.turn;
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
    this.applySettingsToScene();
    if ('hotseatRotate' in patch && this.mode === 'local' && this.screen === 'game') {
      void this.scene?.setOrientation(this.viewerColor(), true);
    }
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

  private refreshHighlights(lastOverride?: MoveRecord): void {
    if (!this.scene) return;
    const last = lastOverride ?? this.game.lastMove;
    const inGame = this.screen === 'game';
    this.scene.setLogoVisible(this.screen === 'menu');
    this.scene.setTurn(inGame && !this.game.isOver ? this.game.turn : null);
    const targets =
      inGame && this.selected && this.settings.showLegal
        ? this.game.legalTargets(this.selected).map((square) => ({
            square,
            capture: this.game.pieceAt(square) !== null || this.isEnPassantTarget(square),
          }))
        : [];
    this.scene.setHighlights({
      selected: inGame ? this.selected : null,
      targets,
      lastMove: inGame && last ? { from: last.from, to: last.to } : null,
      check: inGame && this.game.inCheck ? this.game.kingSquare(this.game.turn) : null,
    });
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

  /** Test hook: screen position of a square (only exposed with ?e2e). */
  squareOnScreen(square: Square): { x: number; y: number } | null {
    return this.scene?.projectSquare(square) ?? null;
  }
}
