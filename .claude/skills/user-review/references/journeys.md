# Personas and journeys

Walk each journey as its persona, from the front door. Write the persona at the top of each walk
log entry and judge findings from their side: if you catch yourself thinking «a developer would
know…», the persona does not.

Check `PLAN.md` for features added since this file was written and add journeys for them.

## Personas

| Persona | Who | Device and mood | What they would miss |
|---|---|---|---|
| **Lucía, aprendiendo** | Knows how the pieces move, little more. First time in the app. | Mid-range Android, Spanish, light theme, curious but easily discouraged. | Anything below the fold, settings, icons without words. Needs to know what to tap next. |
| **Marco, vuelve** | Plays a few games a week against the bot, often stops halfway. | iPhone, English, dark at night, short sessions on the bus. | Whether his game was saved; he expects «Continue» wherever he left it. |
| **Ana y Pablo, una mesa** | Two people, one phone flat on a table. | Phone between them, one reads it upside down. | Whose turn it is, how to offer a draw or undo fairly. |
| **Dos móviles** | Two friends, each on their phone, same Wi‑Fi. | Two devices, one may lock its screen or lose the connection. | What happens when the other leaves; how to play again. |
| **Profe** | Sets positions from a book to practise. | Tablet or phone, edits, plays both sides, comes back to the editor. | Whether the position is kept, FEN, why a position is refused. |
| **Ajustes** | Tries every setting, uses reduced motion and large text. | Any device, system accessibility settings on. | Settings that do not apply everywhere or are not remembered. |
| **Sin conexión** | Installed the app, opens it on a plane. | Offline, maybe with an update waiting. | Anything that needs the network, or an update that interrupts a game. |

## Journeys

Each journey lists the steps and the questions it must answer. The matrices in
`consistency-matrices.md` collect the answers that must agree across journeys.

1. **First launch to first win (Lucía).** Fresh storage → menu → «Jugar contra el bot» → the
   question about experience → recommended level → colour → clock → play a few moves with hints
   and undo → resign or finish → end-of-game dialog → suggestion of another level → back to menu.
   Is every next step obvious? Is the owl helpful or in the way? Does the menu now offer
   «Continuar» or the history correctly?
2. **Interrupted game (Marco).** Start a bot game, move, then leave it every possible way (menu
   button in the game, system back, reload, close the tab and reopen, start another mode, open
   the editor, open history, change a setting) and come back every possible way (menu
   «Continuar», direct `/play/`, back/forward, reopening the app). Repeat for each game mode
   (bot, two players here, two devices, practice from the editor) and with and without a clock.
   This fills the «partida en curso» matrix.
3. **Table game (Ana y Pablo).** Two players on one device → table mode → moves from both sides →
   undo, draw offer, resign from each side → end → rematch → history shows it right.
4. **Two devices.** Pair (codes as text; the QR needs a camera, note it as not covered) → play →
   one side reloads, locks or loses the connection → reconnect → draw offer, resign → rematch →
   the friend appears in «Amigos» with the right name → play again from there.
5. **Free board (Profe).** Editor → place pieces, drag, remove → side to move, castling, en
   passant → FEN copy and paste (valid and invalid) → «Jugar desde aquí» each way (both sides,
   bot, two players, friend) → «Editar posición» from the game → is the editor where they left
   it? → leave and come back to the editor from the menu.
6. **History and review.** Play and finish games in each mode → history lists them with the
   right result, names and dates → open a review → step through moves, evaluation → back to the
   list → back to the menu. Does an unfinished game appear, and is that consistent with resume?
7. **Settings sweep (Ajustes).** Change each setting in the menu and from inside a game (if
   reachable there) → does it apply immediately, in every screen, and survive a reload? Language
   switch mid-game; theme «Automática» at day and night; each piece style with each board view and
   backdrop; sound and haptics; legal moves; owl; animated scenery with reduced motion on and off;
   name; analytics.
8. **Offline and update (Sin conexión).** Load once, go offline (`context.setOffline(true)`) →
   reload → every screen still works, the bot plays → simulate a new version waiting (build twice
   with a changed version, or read how `src/lib/pwa` offers the update) during a game: is the game
   safe and the update only applied when asked?
9. **Slow device.** Make the device slow (the engine speed in storage, see the script header) →
   which levels are offered, what the player is told, whether the last level played or the
   suggestion still points at a level that is not offered.
