# Xakolimpo

**Chess on Mount Olympus.** A mobile-first chess game you can install on your phone and play offline: against a bot with ten clearly labelled levels, or against a friend, on one phone or on two.

**Play it at [xakolimpo.fasl.dev](https://xakolimpo.fasl.dev)**, and add it to your home screen to install it.

<p align="center">
  <img src="docs/screenshots/menu.png" width="240" alt="Main menu with a Doric temple on Mount Olympus">
  <img src="docs/screenshots/levels.png" width="240" alt="Opponent ladder, from Mortal to Zeus, with a short description of each level">
  <img src="docs/screenshots/game.png" width="240" alt="A game in perspective below the summit of Olympus, with the legal moves of a bishop marked">
  <img src="docs/screenshots/dark.png" width="240" alt="The same game with the dark interface and the pottery style, in a potter's courtyard painted like a Greek vase">
</p>

## Features

- **Complete rules**: castling, en passant, promotion with a piece picker, check, checkmate, stalemate, threefold repetition, the fifty-move rule and insufficient material.
- **Ten opponents, each a little smarter than the last**, from _Mortal_ to _Zeus_. They play the same on any device, just slower on a slow one. The weak levels make human-like mistakes instead of random blunders. A short question on first launch suggests where to start, and the game suggests moving up or down as you win or lose.
- **Two players on one device, face to face**: the phone lies flat between you, Black's pieces and strip face the top player, and each side has its own menu that opens towards them and pauses the game.
- **Two players on two devices**, each on their own phone, over the local Wi-Fi with no server and no internet: pair by scanning each other's QR code, then propose games, offer draws and ask for take-backs. The connection lasts between games while both apps stay open, and the friends you play with are remembered (and can be renamed or deleted): pair again and an unfinished game carries on where it was.
- **Free board**: set up any position, piece by piece or from a FEN, to study one from a book. The board checks that it can be played (one king each, no pawns on the back ranks, the side not to move not in check…) and lets you set castling and en passant. Then move both sides yourself, with free take-backs, play it against the bot at any level, or on one or two devices. "Edit position" takes a game back to the free board as it stands. Games from a set-up position don't count towards the level records.
- **Tap or drag**: tap a piece and its square, or drag it with your finger. Captured pieces shatter.
- **Perspective view** against the bot and on two devices: the board leans back as seen from your chair, with the pieces standing on it (a flat view is one tap away).
- **Optional clock** with the standard Fischer controls (bullet 1+0 to classical 30+20), against the bot or between two players, chosen right where the game starts. Weaker bots manage their time like weaker players: they can lose on time in a fast game and play worse in time trouble.
- **Undo, restart, resign, move list.** Games are saved after every move, so closing the app never loses one.
- **Game history and review**: every finished game is kept on your device. Step through it move by move, or let the engine review it: each move is rated (best, good, inaccuracy, mistake, blunder) with an accuracy score, an advantage graph, the key moments and a short explanation of what went wrong ("leaves the knight undefended", "allows mate in two"). Delete one game, a selection or all of them, with undo.
- **Athena's owl** asks how much chess you know to suggest a level, and has a word for you when a game against the bot ends. It can be switched off in Settings.
- **Game feel**: pieces lift as they slide and knights jump, check throbs, a promoted pawn pops into its new piece, and a beaten king topples over.
- **Your opponent across the table**: against the bot, its figure from the ladder stands behind its pieces over the Olympus scene. It winces with a cry when it loses a piece and starts back with an "uh-oh" at a check; when mated it jumps, trembles, drops what it holds (the Shepherd his crook, Zeus his thunderbolt…) and slumps, each bot in its own voice (Zeus with thunder). Where the screen has no room for it, its portrait reacts instead.
- **Works offline** and installs as an app on Android and iOS. Updates are only applied when you choose, and never interrupt a game. On a phone it is played upright: turned on its side, it asks to be turned back.
- **Private by design**: no accounts and no network requests while you play. Everything runs on your device; a game on two devices goes straight from one phone to the other on the local network, with signed messages and no servers in between. The only thing sent is an anonymous count of visits (Vercel Web Analytics) when the app opens: no cookies, no personal data, nothing about your games. It respects Global Privacy Control and Do Not Track, and can be switched off in Settings › Privacy.
- **Spanish and English**, picked from your browser language, with a manual override.
- **Four piece styles**: marble and bronze, Attic pottery, ivory and lapis lazuli, and a bright one for kids. Light and dark interface, by default following the sun: the sun and the moon cross the sky with the clock, with sunrise and sunset colours.
- **An Olympus scene behind the board**, one for each style, by day or by night: the board stands on a floor drawn in the same perspective — a marble terrace on the summit of Olympus above a sea of cloud, a potter's courtyard painted like a black-figure vase, a Cycladic terrace over the Aegean, a garden lawn below a little Olympus. It can be switched to a plain background in Settings.
- **Original flat art**: Staunton silhouettes with small Greek details (hoplite helmet, Doric column, winged horse), drawn in SVG, like every illustration in the game.
- Settings for sound, haptics, animation speed and legal-move hints. Respects `prefers-reduced-motion`.

## How it works

| Part | Technology |
| --- | --- |
| App | [SvelteKit 3](https://svelte.dev/docs/kit) (static adapter, one route per screen) + [Svelte 5](https://svelte.dev) + TypeScript, native `<dialog>` |
| Board | Plain HTML buttons and SVG pieces, animated with CSS |
| Rules | [chess.js](https://github.com/jhlywa/chess.js), wrapped in `src/lib/core/game.ts` and checked with perft tests |
| Bot | [Stockfish 19](https://stockfishchess.org) (WebAssembly, single-threaded lite build) in a Web Worker |
| Offline | SvelteKit's own service worker (`src/service-worker`): the whole app is cached on first visit; updates wait for the player |
| Sound | Synthesised with the Web Audio API (no audio files) |
| Two devices | WebRTC data channel on the local network (no STUN/TURN), ECDSA-signed messages; QR codes with [uqr](https://github.com/unjs/uqr) and [jsQR](https://github.com/cozmo/jsQR) |

The review runs the same engine on every position of a finished game (about 150 ms each), rates moves by how much they change the winning chances, and builds its explanations from the engine's lines and the rules, with no AI text generation. Games are stored in IndexedDB.

The weak levels ask Stockfish for several candidate moves and pick among them, with worse moves less likely, so the bot plays plausible but imperfect chess. The upper levels use Stockfish's skill setting over a fixed amount of search, and the top level plays at full strength. No level is tied to a rating: they are measured against each other, so each one beats the one below. Every level is limited by search depth or nodes, never by time, so it plays the same chess on any device; a level that would take too long on a slow device is not offered there.

## Development

Requires Node.js 22 or newer.

```sh
npm install
npm run dev          # local dev server
npm run build        # production build in dist/
npm run preview      # serve the build on http://localhost:4173
```

Checks (run locally before every commit; there is no CI):

```sh
npx playwright install chromium   # once
npm run check                     # licences, lint, typecheck, unit tests, build and mobile e2e tests
```

`dist/` is a plain static site, with no special headers or server rules: every screen is prerendered as `screen/index.html`, and `404.html` boots the app for any other address. It is built for the root of a domain; for a sub-path, build with `BASE_PATH=/sub-path npm run build`. Canonical links, the sitemap and link previews name `https://xakolimpo.fasl.dev`; for another address, build with `SITE_URL=https://example.org npm run build`.

The code lives in `src/lib` (`core` holds the rules and data, with no DOM; `engine` the bot; `net` play between devices; `app` the state and navigation; `ui` the components) and `src/routes` (one page per screen).

See [CONTRIBUTING.md](CONTRIBUTING.md) for conventions.

## Licence

- Code: [GPL-3.0-or-later](LICENSE).
- Original art (pieces, icons and illustrations): [CC BY-SA 4.0](assets/LICENSE). See [ASSETS.md](ASSETS.md).
- Third-party components: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## En español

**Ajedrez en el Olimpo.** Un juego de ajedrez pensado para el móvil: se instala como una app y funciona sin conexión. Puedes jugar contra un bot con diez niveles, cada uno algo más listo que el anterior, o contra otra persona, en el mismo dispositivo o cada una en el suyo.

**Juega en [xakolimpo.fasl.dev](https://xakolimpo.fasl.dev)** y añádelo a la pantalla de inicio para instalarlo.

- Reglas completas: enroque, captura al paso, coronación con selector, jaque, mate, ahogado, triple repetición, regla de los 50 movimientos y material insuficiente.
- Diez rivales, de _Mortal_ a _Zeus_, cada uno algo más listo que el anterior y con el mismo nivel en cualquier dispositivo. Los niveles bajos cometen errores humanos, no jugadas absurdas. Al empezar te pregunta cuánto sabes de ajedrez para recomendarte un nivel.
- Dos jugadores cara a cara con el móvil sobre la mesa; cada uno tiene su menú. Arrastra las piezas con el dedo; las capturadas estallan.
- Partida entre dos móviles por la wifi, sin servidor ni internet: os emparejáis escaneando el código QR del otro, y la conexión se mantiene entre partidas mientras las dos apps sigan abiertas. Los amigos se recuerdan (se pueden renombrar y borrar); al volver a emparejar, la partida a medias sigue donde estaba.
- Tablero libre: coloca cualquier posición, pieza a pieza o desde un FEN, para estudiar la de un libro. Comprueba que se pueda jugar y deja elegir enroques y captura al paso. Luego mueves tú los dos bandos (con deshacer libre), juegas contra el bot o con otra persona en uno o dos móviles. «Editar posición» devuelve una partida al tablero libre tal como está. Las partidas desde una posición no cuentan para el récord de cada nivel.
- Cuatro estilos de piezas (mármol, cerámica, lapislázuli e infantil) y tema claro u oscuro; por defecto sigue al sol: el sol y la luna cruzan el cielo con la hora, con los colores del amanecer y del atardecer.
- Una escena del Olimpo detrás del tablero, distinta para cada estilo y con versión de día y de noche: el tablero se apoya en un suelo dibujado con su misma perspectiva: una terraza de mármol en la cumbre del Olimpo sobre un mar de nubes, el patio de un alfarero pintado como un vaso de figuras negras, una terraza cicládica sobre el Egeo y un jardín al pie de un Olimpo pequeño. En Ajustes se puede dejar el fondo liso.
- Vista en perspectiva contra el bot y entre dos móviles: el tablero se ve desde tu silla, con las piezas de pie (la vista plana sigue a un toque).
- Reloj opcional con los controles estándar (de bala 1+0 a clásica 30+20), contra el bot o entre dos personas. Los bots flojos administran mal el tiempo, como una persona: pueden perder por tiempo y juegan peor en apuros.
- Deshacer, reiniciar, rendirse e historial de jugadas. La partida se guarda tras cada jugada.
- Historial de partidas y revisión automática: cada jugada se califica (mejor, buena, imprecisión, error, error grave), con precisión, gráfica de ventaja, momentos clave y una explicación breve. Se puede borrar una partida, una selección o todas, con opción de deshacer.
- El búho de Atenea te pregunta cuánto sabes para recomendarte un nivel y comenta el resultado contra el bot. Se puede desactivar en Ajustes.
- Animaciones cuidadas: el caballo salta, el jaque late, el peón coronado se transforma y el rey vencido cae.
- Tu rival al otro lado de la mesa: contra el bot, su figura aparece detrás de sus piezas, sobre el Olimpo. Se queja cuando le comes una pieza y se asusta con un «¡uh-oh!» si le das jaque; con el mate salta, tiembla, suelta lo que lleva (el Pastor su cayado, Zeus su rayo…) y se hunde, cada bot con su voz (Zeus, con trueno). Si no cabe en la pantalla, reacciona su retrato.
- Sin cuentas y sin peticiones de red mientras juegas. Lo único que se envía es un recuento anónimo de visitas (Vercel Web Analytics) al abrir la app: sin cookies, sin datos personales y nada de tus partidas. Respeta Global Privacy Control y Do Not Track, y se desactiva en Ajustes › Privacidad.
- En el móvil se juega en vertical: si lo giras, te pide que lo vuelvas a poner derecho.
- Interfaz en español e inglés (automática según el navegador, con opción de cambiarla).

Para desarrollar: `npm install` y `npm run dev`. El código es GPL-3.0 y el arte original es CC BY-SA 4.0.
