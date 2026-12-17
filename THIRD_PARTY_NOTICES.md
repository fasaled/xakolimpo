# Third-party notices

Xakolimpo ships the following third-party components in its build (`dist/`). Build-time tools are not listed. `npm run licenses:check` verifies that every locked package has a GPL-3.0-compatible licence.

The build also ships the full licence text of each component: `licenses.txt`, generated from `node_modules` by `scripts/sync-notices.mjs` and shown in the app under Settings › About › Licences, and Stockfish's own `engine/COPYING.txt`.

| Component | Version | Licence | Use |
| --- | --- | --- | --- |
| [Stockfish](https://stockfishchess.org) via [`stockfish`](https://github.com/nmrugg/stockfish.js) (WebAssembly port by Nathan Rugg) | 19.0.1 | GPL-3.0 | Chess engine (`engine/stockfish.js`, `engine/stockfish.wasm`). Licence text: `engine/COPYING.txt`. Source: https://github.com/official-stockfish/Stockfish and https://github.com/nmrugg/stockfish.js |
| [chess.js](https://github.com/jhlywa/chess.js) | 1.4.0 | BSD-2-Clause | Move generation and rules |
| [Svelte](https://github.com/sveltejs/svelte) | 5.60.2 | MIT | UI framework (compiled runtime) |
| [SvelteKit](https://github.com/sveltejs/kit) (`@sveltejs/kit`) | 3.5.2 | MIT | App framework: screens and navigation, and the service worker's build manifest (client runtime) |
| [Nunito](https://github.com/googlefonts/nunito) via `@fontsource/nunito` | 5.3.1 | SIL OFL 1.1 | Interface text (The Nunito Project Authors) |
| [Cinzel](https://github.com/NDISCOVER/Cinzel) via `@fontsource/cinzel` | 5.3.1 | SIL OFL 1.1 | The app's name on the main menu (The Cinzel Project Authors) |
| [uqr](https://github.com/unjs/uqr) | 0.1.3 | MIT | Draws the pairing QR codes for play between two devices (Project Nayuki, Anthony Fu) |
| [jsQR](https://github.com/cozmo/jsQR) | 1.4.0 | Apache-2.0 | Reads the pairing QR codes where the browser has no `BarcodeDetector` (Cosmo Wolfe, Jefff Nelson); loaded only when scanning |
| [Vercel Web Analytics](https://github.com/vercel/analytics) (`@vercel/analytics`) | 2.0.1 | MIT | Anonymous counts of the screens opened (Vercel, Inc.); only in builds made on Vercel, loaded once when the app opens and only if statistics are allowed |

## Licence summaries

- **GPL-3.0**: full text in [`LICENSE`](LICENSE). Xakolimpo itself is GPL-3.0-or-later, so the complete corresponding source is this repository.
- **BSD-2-Clause** (chess.js): Copyright (c) Jeff Hlywa. Redistribution and use in source and binary forms, with or without modification, are permitted provided that the copyright notice, this list of conditions and the disclaimer are retained.
- **MIT** (Svelte, SvelteKit, uqr, Vercel Web Analytics): Copyright (c) their respective authors. Permission is granted free of charge to deal in the software without restriction, provided the copyright and permission notice are included.
- **Apache-2.0** (jsQR): may be used, modified and redistributed, keeping its licence and notices; compatible with GPL-3.0. https://www.apache.org/licenses/LICENSE-2.0
- **SIL Open Font License 1.1**: the fonts may be used, embedded and redistributed freely; they may not be sold on their own. https://openfontlicense.org
