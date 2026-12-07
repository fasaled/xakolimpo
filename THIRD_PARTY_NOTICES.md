# Third-party notices

Xakolimpo ships the following third-party components in its build (`dist/`). Build-time tools are not listed. `npm run licenses:check` verifies that every locked package has a GPL-3.0-compatible licence.

| Component | Version | Licence | Use |
| --- | --- | --- | --- |
| [Stockfish](https://stockfishchess.org) via [`stockfish`](https://github.com/nmrugg/stockfish.js) (WebAssembly port by Nathan Rugg) | 19.0.1 | GPL-3.0 | Chess engine (`engine/stockfish.js`, `engine/stockfish.wasm`). Licence text: `engine/COPYING.txt`. Source: https://github.com/official-stockfish/Stockfish and https://github.com/nmrugg/stockfish.js |
| [chess.js](https://github.com/jhlywa/chess.js) | 1.4.0 | BSD-2-Clause | Move generation and rules |
| [three.js](https://github.com/mrdoob/three.js) | 0.187.0 | MIT | 3D rendering |
| [Svelte](https://github.com/sveltejs/svelte) | 5.60.2 | MIT | UI framework (compiled runtime) |
| [workbox-window](https://github.com/GoogleChrome/workbox) and Workbox service worker modules | 7.4.1 | MIT | Offline support and updates |
| [Atkinson Hyperlegible Next](https://www.brailleinstitute.org/freefont/) via `@fontsource/atkinson-hyperlegible-next` | — | SIL OFL 1.1 | Body text font (Braille Institute of America) |
| [Pixelify Sans](https://github.com/eifetx/Pixelify-Sans) via `@fontsource/pixelify-sans` | — | SIL OFL 1.1 | Display font (Stefie Justprince) |

## Licence summaries

- **GPL-3.0**: full text in [`LICENSE`](LICENSE). Xakolimpo itself is GPL-3.0-or-later, so the complete corresponding source is this repository.
- **BSD-2-Clause** (chess.js): Copyright (c) Jeff Hlywa. Redistribution and use in source and binary forms, with or without modification, are permitted provided that the copyright notice, this list of conditions and the disclaimer are retained.
- **MIT** (three.js, Svelte, Workbox): Copyright (c) their respective authors. Permission is granted free of charge to deal in the software without restriction, provided the copyright and permission notice are included.
- **SIL Open Font License 1.1**: the fonts may be used, embedded and redistributed freely; they may not be sold on their own. https://openfontlicense.org
