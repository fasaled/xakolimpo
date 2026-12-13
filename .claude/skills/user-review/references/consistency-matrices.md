# Consistency matrices

An inconsistency is the same thing behaving differently depending on where you come from, what
state you are in, or which language, theme or size you use. Matrices make those visible: rows are
the things that should behave alike, columns are the doors and states. Write the expected value in
each cell before walking (phase 2), then the observed one with ✓ or ✗ and the finding id.

Add rows and columns as discovery turns up more doors. Keep only the matrices that apply; a
matrix you could not fill goes in the report's coverage section with the reason.

## A. A game in progress (the user's own example)

Rows: game modes, each in progress with at least one move made:
bot · bot with clock · two players here · table mode · two devices · practice (from the editor).

Columns, leaving the game: menu button in the game · system back · reload · close the app and
reopen · start another game of another mode · open the editor · open history · change a setting.

Columns, coming back: «Continuar» on the menu (is it shown? does it say which game?) · direct
`/play/` · forward after back · reopening the app · the end-of-game and rematch buttons.

Per cell, record: is the game offered, does it reopen exactly where it was (position, clock, side,
view, opponent level), is anything asked before an existing game is replaced, and is the answer the
same in every row? `PLAN.md`: «Una partida en curso nunca se pierde».

## B. Navigation

Rows: every screen and every dialog. Columns: system back · the on-screen back · Escape (dialogs)
· reload · direct URL · forward. Expected: back always goes one step back, a dialog closes before
the screen changes, reload stays on the same screen (or goes to the menu when the screen has
nothing to show), and an unknown URL ends in the menu. Note any screen whose back goes somewhere
surprising.

## C. The same action in different places

Rows: actions that appear in more than one place: start a bot game (menu, setup, editor, end of
game, suggestion), undo, offer a draw, resign, flip the board, hint, open settings, open history,
rematch, play a friend. Columns: label, icon, confirmation asked, result, availability (enabled or
hidden, and why). Expected: the same words and icon, the same confirmation for the same risk, the
same result.

## D. Settings everywhere

Rows: each setting. Columns: applies in menu · setup · game (bot) · game (two players) · editor ·
review · after reload · in the other language. Expected: it applies wherever it makes sense and is
remembered; if it does not apply somewhere on purpose (e.g. table mode is always flat), the UI
says so or makes it obvious.

## E. Language and copy

Rows: each screen and dialog. Columns: Spanish · English. Look for untranslated strings, text that
overflows in one language, the same concept named differently (e.g. «nivel» vs «rival», «partida»
vs «juego»), tone changes, and words that promise something the app does not do (ratings,
«guardado», «sin conexión»).

## F. Look and size

Rows: each screen with a board, the menu, the setup ladder, the editor, dialogs. Columns: 360×740
· Pixel 7 · iPhone 14 · tablet portrait · landscape phone · light · dark · each piece style ·
perspective and flat board · reduced motion. Look for clipping, overlap with the notch or the
home bar, text over busy backgrounds, controls under the thumb's reach, unreadable pieces.

## G. Results and records

Rows: each way a game ends (mate, stalemate, resignation from either side, draw agreed,
repetition, fifty moves, insufficient material, time, the other device leaving). Columns:
end-of-game dialog text · owl line · history entry · level progress (wins/losses/draws) ·
suggestion · rematch. Expected: the same outcome recorded the same way everywhere.
