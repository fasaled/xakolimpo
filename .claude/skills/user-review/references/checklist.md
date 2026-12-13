# Checklist

Run across what you walked. Each line is a question; a «no» with evidence is a finding. Skip
lines that do not apply and say so in the coverage section.

## Product rules (from CLAUDE.md; a breach is at least «alta»)

- A game in progress survives every interruption: reload, closing the app, the back gesture, a
  setting change, an update waiting, going offline.
- No request leaves the device while playing (watch the `[network]` lines from the script; the
  only allowed exceptions are local WebRTC between two devices and, in Vercel builds only, one
  analytics visit at start).
- Works offline after the first load, every screen and the bot.
- The engine never freezes the interface: taps answer while the bot thinks.
- Pieces readable before atmosphere: at 360 px, in every style and theme.
- Every visible text exists in Spanish and English.
- Updates apply only when the player asks.
- Reduced motion stills animations, including the scenery.

## Interaction

- Every control does something visible when tapped, or is visibly disabled with a reason.
- Taps land where a thumb expects; targets at least 44×44 px; nothing important hides under the
  home bar or notch.
- Destructive actions (resign, new game over an unfinished one, delete) ask once, with specific
  words, and can be cancelled. Nothing harmless asks.
- Feedback within a moment: a move, a hint, a draw offer, a copied FEN.
- Waiting states say what is happening (engine loading, opponent thinking, pairing).
- No dead ends: from every screen there is a clear way forward and back.
- Errors say what went wrong and what to do, in one sentence (invalid FEN, refused position,
  lost connection).
- Defaults are sensible enough to keep.

## Interruptions and edges

- Reload in the middle of a move, a drag, a promotion choice, an open dialog.
- Double tap on buttons that start something (start game, rematch, offer draw).
- Rotate to landscape and back during a game.
- Lock the screen (or hide the page) during the bot's move and during a clock game.
- Storage full or cleared between visits; a value from an older version (check
  `sanitizeSettings` and the stored envelopes).
- The other device closes the tab, reloads, or never answers.
- Clock: time running out on each side, low-time warnings, pause on hide.

## Visual

- Nothing clipped, overlapping or overflowing at 360 px or with large text (200 %).
- Light and dark both readable; contrast of text on the scenery.
- Consistent spacing, radii, icon style and type scale with the rest of the app (`PLAN.md` §4).
- Animations smooth and not distracting near the board; no layout shift when the board appears.

## Accessibility basics

- Every control has an accessible name in the current language; the board squares announce piece
  and square.
- Focus is visible, follows dialogs in and out, and Escape closes them.
- The app is usable with the keyboard on a tablet with a keyboard.

## Console

- No errors or warnings in the console during any journey (`log` from the script). Each one is a
  finding unless it is clearly from the test harness itself.
