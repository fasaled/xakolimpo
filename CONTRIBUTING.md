# Contributing to Xakolimpo

Thanks for your interest! Issues and pull requests are welcome.

## Before you start

- Read [`CLAUDE.md`](CLAUDE.md) (project conventions, in Spanish) and [`PLAN.md`](PLAN.md) (architecture and roadmap). The key rules:
  - **No network requests at runtime**: no CDNs, remote fonts or analytics. Everything ships in the build.
  - The chess engine always runs in a Web Worker.
  - A game in progress must never be lost.
  - Piece legibility comes before atmosphere.
  - All visible text goes through `src/core/i18n.ts`, in Spanish and English.
- For large changes, open an issue first so we can agree on the approach.

## Workflow

```sh
npm install
npm run dev
```

Before opening a pull request, run:

```sh
npm run lint && npm run typecheck && npm test && npm run build && npm run test:e2e
```

- Rule changes in `src/core/` or `src/engine/` need unit tests (Vitest).
- Critical user flows are covered by Playwright tests in mobile viewports (`tests/e2e/`).
- Code, comments and commit messages are in English. Use [Conventional Commits](https://www.conventionalcommits.org) (`feat:`, `fix:`, `docs:`…).
- Format with `npm run format` (Prettier).

## Dependencies and assets

- New dependencies need a GPL-3.0-compatible licence (`npm run licenses:check`) and an entry in `THIRD_PARTY_NOTICES.md` if they ship in the build.
- New assets must be original or compatibly licensed, and documented in `ASSETS.md` (origin, author, licence). No Minecraft/Mojang material of any kind.

## Licence

By contributing you agree that your code is licensed under GPL-3.0-or-later and your original assets under CC BY-SA 4.0.
