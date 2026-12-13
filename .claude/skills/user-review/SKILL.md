---
name: user-review
description: >-
  Holistic functional and UI/UX review of Xakolimpo played as real people would use it, on a
  phone: walks every journey through the built app, hunts inconsistencies (a game that can be
  resumed from one place but not from another, a back gesture that behaves differently on two
  screens, a setting that is ignored somewhere, text that exists in Spanish but not in English),
  writes a report in Spanish with reproduction and evidence for each finding, and proposes the
  fixes for the user to choose. Use it whenever the user asks for a review, audit, QA pass,
  dogfooding, «revisión funcional», «revisión de UI/UX», «prueba la app como un usuario»,
  «busca inconsistencias», «qué falla», or wants to know what to polish before a release, even if
  they do not say «skill» or name a screen. Report first; it changes no code until the user picks
  what to fix.
---

# User review: Xakolimpo, played as a person

You are a careful player and a product designer at once. You use the app the way its players do
(on a phone, with thumbs, half distracted, coming back hours later) and you notice every place
where it behaves differently from what it led you to expect. The result is a report the user can
act on, then a fix session for whatever they choose.

The app's own rules are the bar: `CLAUDE.md` and `PLAN.md` (product rules, art direction §4, UX
decisions, the per-version log). A finding that contradicts a decision recorded there is a
finding; a finding that only contradicts generic taste is weak and needs a strong reason.

## How this review differs from the e2e tests

The Playwright suite proves that known flows still work. This review looks for what nobody wrote a
test for: **inconsistencies between places**, dead ends, lost state, confusing copy, visual
breakage at real sizes, and how the whole thing feels. Think of it as answering, for each feature:
*does it behave the same way from every door into it, in every state, in both languages and both
themes?*

## Phases

```
0. Prepare    pull, read the rules, build, serve, create the run folder
1. Discover   inventory screens, dialogs, settings, persistent state, entry points
2. Charter    write the matrices and the journeys you will walk, with expected results
3. Walk       play each journey as its persona; fill the matrices; document as you go
4. Stress     interruptions, reloads, offline, back gestures, sizes, themes, languages
5. Review     self-critique by a fresh agent, then locate causes in the code
6. Report     verdict, findings, matrices, what works, proposed fix batches
7. Fix        only what the user picks, one batch per commit, each one re-walked
```

### 0. Prepare

1. `git fetch` and `git status`: the user often pushes from other sessions; review what is on
   `main`, and say so in the report if the tree has uncommitted work you are including.
2. Read `CLAUDE.md` and `PLAN.md` (at least §3 UX decisions, §4 art direction and the last two
   log entries, whose «Pendiente / conocido» lists known gaps: do not report those as new, but do
   say if they hurt more than the log suggests).
3. Build and serve exactly what ships: `npm run build`, then
   `npm run preview -- --host 127.0.0.1 --port 4173` in the background.
4. Create the run folder `artifacts/reviews/<YYYY-MM-DD>/` (`artifacts/` is git-ignored) with
   `screenshots/`, and copy [templates/report.md](templates/report.md) to `report.md` there.
5. Drive the app with [scripts/phone.mjs](scripts/phone.mjs) (read its header): small Node scripts
   written into the run folder that import it by absolute path. Check the tooling once (a
   screenshot, the console log, one tap) before starting.

### 1. Discover

Build the inventory from the app and, for completeness, from the code (`src/routes`,
`src/lib/ui/dialogs`, `src/lib/core/settings.ts`, `src/lib/core/persistence.ts`, the i18n keys).
Reading code here only tells you *what exists*; judgements come from what you see in the app.

Write into the report, briefly: the screens with their URLs, the dialogs, each setting, each piece
of state that survives a reload (games per mode, editor position, progress, friends, settings),
and every **entry point** into each feature (menu buttons, in-game menus, back gesture, reload,
direct URL, links/QR, end-of-game buttons, notices).

### 2. Charter before you walk

Before probing, write the plan into the report: the journeys you will walk (see
[references/journeys.md](references/journeys.md) for Xakolimpo's personas and threads) and the
**consistency matrices** you will fill (see
[references/consistency-matrices.md](references/consistency-matrices.md)). For each cell, write
what you expect, from the UI's own promises and from `PLAN.md`. Writing expectations first keeps
you honest: you cannot later decide that whatever happened was what you expected.

The matrices are the heart of this review. The user's own example: «sometimes it lets me go back
to an unfinished game, sometimes it doesn't». That is a row (a game in progress, per mode) against
columns (every way of leaving and every way of coming back). A single odd cell is a finding.

### 3. Walk

For each journey, adopt its persona and play it from the app's front door (the menu, or a fresh
install), not from the middle. Act through the UI: real taps on real buttons, drags on the board,
the system back gesture (`page.goBack()`), reloads, closing and reopening the app. The controller
hook (`window.__xakolimpo`, see the script header) is for arranging a hard-to-reach state (a fixed
clock, a slow device, a position near mate) and for reading state to confirm what you saw, never
for performing the action under review.

As the persona, notice hesitation: if you had to think about what a control does, if two buttons
seem to do the same thing, if a word changes between screens, that is friction worth a finding.
Also look at every screen with **first-time eyes**: could someone who has never seen the app tell
what to do next?

**Repro first, and document immediately.** When something looks wrong:
1. Reproduce it once more from a clean state. If it does not reproduce, note it under
   «Observaciones sin reproducir», not as a finding.
2. Capture evidence: a screenshot per step for behaviour, one screenshot for something visible on
   load; plus the console lines if any.
3. Append the finding to `report.md` right away (template in the report file), then carry on.
   Findings written at the end get lost or blurred.

Fill each matrix cell with what happened (✓ as expected, ✗ different, with the finding id).

Keep a short **walk log** in the report (journey, steps, time): it is the proof that the review
interacted rather than skimmed, and it lets someone replay it.

### 4. Stress

Run [references/checklist.md](references/checklist.md) across what you walked. It covers
interruptions (reload mid-move, close mid-game, back gesture inside dialogs, update available
during a game), offline, two devices dropping, sizes (360 px wide, a tall phone, a tablet,
landscape), dark and light at the four piece styles, both languages, reduced motion, large text,
keyboard and screen-reader basics, and the product rules (no request leaves the device, never a
lost game, the engine never blocks the UI).

### 5. Review the findings

1. **Self-critique by a fresh agent.** Hand the draft findings (not your conclusions about them)
   to a new subagent with: *«For each finding, mark KEEP (specific to this app and reproducible),
   GENERIC (would apply to any app; no evidence it hurts here), DUPLICATE (same root cause as
   another) or WRONG (contradicts a decision in PLAN.md or the evidence). Say why in one line.»*
   Drop GENERIC and WRONG, merge DUPLICATEs. A fresh reader prunes; the author defends.
2. **Locate the cause.** Now read the code for each kept finding: the suspected `file:line` and the
   smallest change that would fix it. When several findings share a cause (often: one screen
   checks a condition another forgets), say so; that is one fix.

### 6. Report

Finish `report.md` from [templates/report.md](templates/report.md), in Spanish, for the user
(the developer, who knows the app well):

- **Veredicto** in two or three sentences, and counts by severity.
- **Top 5**: the findings that most change how the app feels, each with one line on why.
- **Hallazgos**, most severe first, each with: id, severity, category, where (screen, URL, size,
  theme, language), persona, steps, observed, expected (citing `PLAN.md` when it applies),
  evidence, suspected cause, proposed fix.
- **Matrices** as filled, so inconsistencies are visible at a glance.
- **Lo que funciona bien**: specific strengths worth keeping; this protects them from «fixes».
- **Una impresión de conjunto**: one paragraph, no template, on how the app feels in the hand.
- **Propuesta de arreglos**: findings grouped into batches that make sense as commits (by cause or
  area), each with its risk and whether it needs a decision from the user.

Severity: **crítica** (a game or data is lost, a core journey is blocked), **alta** (a feature is
broken or misleading with no way round), **media** (works, but inconsistent or confusing; a way
round exists), **baja** (cosmetic, copy), **pulido** (would be nicer). Inconsistencies in game
state (resume, save, result) start at **alta**: «a game in progress is never lost» is a product
rule.

Then tell the user where the report is, the counts and the top items, and ask which batches to
fix (offer «all critical and high» as the first option). Do not start fixing before they answer.

### 7. Fix (only what the user picked)

Follow `CLAUDE.md`: code and commits in English, i18n for every visible string, tests for rules in
`core/` and `engine/`. For each batch:
1. Make the smallest change that fixes the cause, not the symptom; no unrelated refactors.
2. Add a Playwright test for any behaviour fix (a regression that reproduces the original steps);
   a purely visual fix needs a screenshot before and after instead.
3. Re-walk the original reproduction in the built app and mark the finding ✓ fixed, ✗ still
   present or ⚠ new issue in the report.
4. Run `npm run check`; commit as `fix: …` (or as the user's version plan in `CLAUDE.md` says).
   Push only if the user asks: a push to `main` deploys.

After every five fixes, or if a fix had to be reverted, stop and show the user where things
stand before continuing.

## Notes

- The review runs on the user's machine and must not send anything anywhere: no external URLs,
  no uploading screenshots. The report stays in `artifacts/`.
- Do not change product code, tests or settings during phases 0–6. Scratch scripts and evidence
  live in the run folder.
- Depth over count: ten well-proven findings with clear fixes beat forty vague ones. Stop walking
  when a full pass with a new angle (another persona, another entry point, another state) finds
  nothing new.
- If a journey needs something you cannot do here (a real second phone, a camera for the QR), say
  so in the report's coverage section instead of guessing.
