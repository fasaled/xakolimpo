/**
 * Minimal typed i18n. `es` is the reference dictionary: `en` must define every
 * key (enforced by the type checker). Placeholders use {name} syntax.
 */
const es = {
  'app.tagline': 'Ajedrez en el Olimpo',
  'menu.continue': 'Continuar partida',
  'menu.vsBot': 'Jugar contra el bot',
  'menu.vsHuman': 'Dos jugadores',
  'menu.vsHumanHint': 'En este dispositivo, por turnos',
  'menu.settings': 'Ajustes',

  'setup.title': 'Elige rival',
  'setup.color': 'Juegas con',
  'setup.start': 'Empezar partida',
  'setup.back': 'Volver',
  'setup.eloInfo':
    'El Elo es aproximado: una estimación frente a motores de ajedrez, no un Elo FIDE ni de ninguna web.',
  'setup.eloInfoLabel': '¿Qué es el Elo?',
  'setup.record': '{wins} ganadas, {losses} perdidas, {draws} tablas',
  'setup.recommended': 'Recomendado',

  'onboarding.question': '¿Cuánto sabes de ajedrez?',
  'onboarding.learning': 'Estoy aprendiendo',
  'onboarding.sometimes': 'Juego a veces',
  'onboarding.often': 'Juego mucho',

  'color.w': 'Blancas',
  'color.b': 'Negras',
  'color.random': 'Al azar',

  'level.1.name': 'Mortal',
  'level.1.desc': 'Acaba de aprender a mover. Se deja piezas sin defender.',
  'level.2.name': 'Pastor',
  'level.2.desc': 'Ve las capturas fáciles, pero no se defiende.',
  'level.3.name': 'Hoplita',
  'level.3.desc': 'Defiende a veces y no ve las trampas.',
  'level.4.name': 'Atleta',
  'level.4.desc': 'Conoce lo básico y castiga los errores gordos.',
  'level.5.name': 'Héroe',
  'level.5.desc': 'Jugador de club que empieza. Táctica sencilla.',
  'level.6.name': 'Semidiós',
  'level.6.desc': 'Piensa un par de jugadas por delante.',
  'level.7.name': 'Titán',
  'level.7.desc': 'Sólido. Hay que ganarle con un plan.',
  'level.8.name': 'Oráculo',
  'level.8.desc': 'Nivel de experto.',
  'level.9.name': 'Olímpico',
  'level.9.desc': 'Nivel de maestro.',
  'level.10.name': 'Zeus',
  'level.10.desc': 'Toda la fuerza del motor.',

  'game.you': 'Tú',
  'game.yourTurn': 'Te toca',
  'game.thinking': 'Pensando…',
  'game.check': 'Jaque',
  'game.undo': 'Deshacer',
  'game.moves': 'Jugadas',
  'game.menu': 'Menú',
  'game.restart': 'Reiniciar partida',
  'game.resign': 'Abandonar partida',
  'game.exit': 'Salir al menú',
  'game.flip': 'Girar tablero',
  'game.captured': 'Piezas capturadas',
  'game.close': 'Cerrar',

  'confirm.resign.title': '¿Abandonar la partida?',
  'confirm.resign.body': 'Contará como derrota.',
  'confirm.resign.ok': 'Abandonar',
  'confirm.restart.title': '¿Reiniciar la partida?',
  'confirm.restart.body': 'La partida actual se perderá.',
  'confirm.restart.ok': 'Reiniciar',
  'confirm.cancel': 'Seguir jugando',

  'promotion.title': 'Elige la pieza para coronar',
  'piece.q': 'Dama',
  'piece.r': 'Torre',
  'piece.b': 'Alfil',
  'piece.n': 'Caballo',

  'over.youWin': '¡Has ganado!',
  'over.youLose': 'Has perdido',
  'over.draw': 'Tablas',
  'over.whiteWins': 'Ganan las blancas',
  'over.blackWins': 'Ganan las negras',
  'over.reason.checkmate': 'Jaque mate.',
  'over.reason.stalemate': 'Ahogado: el rey no está en jaque y no hay jugadas legales.',
  'over.reason.threefold': 'La misma posición se ha repetido tres veces.',
  'over.reason.fifty-move': 'Cincuenta jugadas sin capturas ni movimientos de peón.',
  'over.reason.insufficient-material': 'No queda material suficiente para dar mate.',
  'over.reason.resignation': 'Partida abandonada.',
  'over.again': 'Jugar otra',
  'over.menu': 'Volver al menú',
  'over.viewBoard': 'Ver el tablero',
  'over.suggestUp': '¿Pruebas con {name} (≈ {elo})?',
  'over.suggestDown': '¿Pruebas con {name} (≈ {elo})? Para coger ritmo.',
  'over.tryLevel': 'Jugar contra {name}',

  'history.title': 'Jugadas',
  'history.empty': 'Aún no hay jugadas.',

  'settings.title': 'Ajustes',
  'settings.sound': 'Sonido',
  'settings.haptics': 'Vibración',
  'settings.quality': 'Calidad gráfica',
  'settings.quality.low': 'Baja',
  'settings.quality.medium': 'Media',
  'settings.quality.high': 'Alta',
  'settings.animSpeed': 'Velocidad de animación',
  'settings.animSpeed.slow': 'Lenta',
  'settings.animSpeed.normal': 'Normal',
  'settings.animSpeed.fast': 'Rápida',
  'settings.showLegal': 'Mostrar jugadas legales',
  'settings.language': 'Idioma',
  'settings.language.auto': 'Automático',
  'settings.hotseatCamera': 'Dos jugadores: girar el tablero en cada turno',
  'settings.on': 'Sí',
  'settings.off': 'No',
  'settings.close': 'Cerrar',
  'settings.about': 'Xakolimpo es software libre (GPL-3.0). Motor: Stockfish (GPL-3.0).',
  'settings.version': 'Versión {version}',

  'update.available': 'Hay una versión nueva de Xakolimpo.',
  'update.saved': 'Tu partida está guardada y seguirá donde la dejaste.',
  'update.apply': 'Actualizar',
  'update.later': 'Ahora no',
  'offline.ready': 'Listo para jugar sin conexión.',

  'engine.loading': 'Preparando al rival…',
  'engine.failed': 'El motor no ha cargado. Este rival jugará como Mortal.',
} as const;

export type MessageKey = keyof typeof es;
export type Locale = 'es' | 'en';

const en: Record<MessageKey, string> = {
  'app.tagline': 'Chess on Olympus',
  'menu.continue': 'Continue game',
  'menu.vsBot': 'Play the bot',
  'menu.vsHuman': 'Two players',
  'menu.vsHumanHint': 'On this device, taking turns',
  'menu.settings': 'Settings',

  'setup.title': 'Choose your opponent',
  'setup.color': 'You play',
  'setup.start': 'Start game',
  'setup.back': 'Back',
  'setup.eloInfo':
    'Elo is approximate: an estimate against chess engines, not a FIDE rating or a rating from any website.',
  'setup.eloInfoLabel': 'What is Elo?',
  'setup.record': '{wins} won, {losses} lost, {draws} drawn',
  'setup.recommended': 'Recommended',

  'onboarding.question': 'How much chess do you know?',
  'onboarding.learning': "I'm learning",
  'onboarding.sometimes': 'I play sometimes',
  'onboarding.often': 'I play a lot',

  'color.w': 'White',
  'color.b': 'Black',
  'color.random': 'Random',

  'level.1.name': 'Mortal',
  'level.1.desc': 'Just learned how the pieces move. Leaves pieces hanging.',
  'level.2.name': 'Shepherd',
  'level.2.desc': 'Spots easy captures but does not defend.',
  'level.3.name': 'Hoplite',
  'level.3.desc': 'Defends sometimes and falls for traps.',
  'level.4.name': 'Athlete',
  'level.4.desc': 'Knows the basics and punishes big mistakes.',
  'level.5.name': 'Hero',
  'level.5.desc': 'A new club player. Simple tactics.',
  'level.6.name': 'Demigod',
  'level.6.desc': 'Thinks a couple of moves ahead.',
  'level.7.name': 'Titan',
  'level.7.desc': 'Solid. You need a plan to beat it.',
  'level.8.name': 'Oracle',
  'level.8.desc': 'Expert level.',
  'level.9.name': 'Olympian',
  'level.9.desc': 'Master level.',
  'level.10.name': 'Zeus',
  'level.10.desc': 'The engine at full strength.',

  'game.you': 'You',
  'game.yourTurn': 'Your move',
  'game.thinking': 'Thinking…',
  'game.check': 'Check',
  'game.undo': 'Undo',
  'game.moves': 'Moves',
  'game.menu': 'Menu',
  'game.restart': 'Restart game',
  'game.resign': 'Resign game',
  'game.exit': 'Back to menu',
  'game.flip': 'Flip board',
  'game.captured': 'Captured pieces',
  'game.close': 'Close',

  'confirm.resign.title': 'Resign this game?',
  'confirm.resign.body': 'It will count as a loss.',
  'confirm.resign.ok': 'Resign',
  'confirm.restart.title': 'Restart this game?',
  'confirm.restart.body': 'The current game will be lost.',
  'confirm.restart.ok': 'Restart',
  'confirm.cancel': 'Keep playing',

  'promotion.title': 'Choose a piece to promote to',
  'piece.q': 'Queen',
  'piece.r': 'Rook',
  'piece.b': 'Bishop',
  'piece.n': 'Knight',

  'over.youWin': 'You won!',
  'over.youLose': 'You lost',
  'over.draw': 'Draw',
  'over.whiteWins': 'White wins',
  'over.blackWins': 'Black wins',
  'over.reason.checkmate': 'Checkmate.',
  'over.reason.stalemate': 'Stalemate: the king is not in check and there are no legal moves.',
  'over.reason.threefold': 'The same position was repeated three times.',
  'over.reason.fifty-move': 'Fifty moves without a capture or a pawn move.',
  'over.reason.insufficient-material': 'Not enough material left to checkmate.',
  'over.reason.resignation': 'Game resigned.',
  'over.again': 'Play again',
  'over.menu': 'Back to menu',
  'over.viewBoard': 'View the board',
  'over.suggestUp': 'Try {name} (≈ {elo})?',
  'over.suggestDown': 'Try {name} (≈ {elo})? To get into the rhythm.',
  'over.tryLevel': 'Play {name}',

  'history.title': 'Moves',
  'history.empty': 'No moves yet.',

  'settings.title': 'Settings',
  'settings.sound': 'Sound',
  'settings.haptics': 'Vibration',
  'settings.quality': 'Graphics quality',
  'settings.quality.low': 'Low',
  'settings.quality.medium': 'Medium',
  'settings.quality.high': 'High',
  'settings.animSpeed': 'Animation speed',
  'settings.animSpeed.slow': 'Slow',
  'settings.animSpeed.normal': 'Normal',
  'settings.animSpeed.fast': 'Fast',
  'settings.showLegal': 'Show legal moves',
  'settings.language': 'Language',
  'settings.language.auto': 'Automatic',
  'settings.hotseatCamera': 'Two players: turn the board each move',
  'settings.on': 'On',
  'settings.off': 'Off',
  'settings.close': 'Close',
  'settings.about': 'Xakolimpo is free software (GPL-3.0). Engine: Stockfish (GPL-3.0).',
  'settings.version': 'Version {version}',

  'update.available': 'A new version of Xakolimpo is available.',
  'update.saved': 'Your game is saved and will continue where you left it.',
  'update.apply': 'Update',
  'update.later': 'Not now',
  'offline.ready': 'Ready to play offline.',

  'engine.loading': 'Getting your opponent ready…',
  'engine.failed': 'The engine did not load. This opponent will play as Mortal.',
};

export const dictionaries: Record<Locale, Record<MessageKey, string>> = { es, en };

/** Picks the first supported language from the browser's preference list. */
export function detectLocale(languages: readonly string[]): Locale {
  for (const lang of languages) {
    const base = lang.toLowerCase().split('-')[0];
    if (base === 'es' || base === 'en') return base;
  }
  return 'en';
}

export function translate(locale: Locale, key: MessageKey, params?: Record<string, string | number>): string {
  const template = dictionaries[locale][key];
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
}
