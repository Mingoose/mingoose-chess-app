# Third-party notices

Mingoose Chess is free software under the GNU General Public License v3.0 or later (see `LICENSE`).
It includes or uses the following third-party works.

| Component | Used for | Licence | Source |
|---|---|---|---|
| Stockfish 19 (JavaScript/WebAssembly build, `stockfish` npm package 19.0.2 by Nathan Rugg, derived from Stockfish by the Stockfish developers) | Live analysis and Game review, running in the visitor's browser. Shipped unmodified as `engine/stockfish-19-lite-single.{js,wasm}`. | GPL-3.0 (`licenses/stockfish-COPYING.txt`) | https://github.com/nmrugg/stockfish.js and https://github.com/official-stockfish/Stockfish |
| chess.js 1.4.0, Copyright (c) 2025 Jeff Hlywa | Move rules in the browser, shipped as `engine/chess.js` | BSD-2-Clause (`licenses/chess.js-LICENSE.txt`) | https://github.com/jhlywa/chess.js |
| Chess piece images ("cburnett" set by Colin M. L. Burnett), taken from the chessground 9.2.1 package assets (`pieces.css`) | Board pieces | Distributed with chessground under GPL-3.0 or later; the set is credited to Colin M. L. Burnett (to verify: the original licence terms are GPL-2.0 or later / BSD / GFDL) | https://github.com/lichess-org/chessground |
| Lichess opening explorer and opening names | Move frequencies and opening names in the data files, fetched at build time | Lichess database: CC0 (to verify against https://database.lichess.org) | https://lichess.org |

Build-time only (not shipped to visitors): python-chess (GPL-3.0-or-later), the Stockfish command-line engine used to compute evaluations.

Opening lines, evaluations and plan notes in `openings/`, `notes/` and the data files are part of this project and covered by the same licence. The plan notes were written with Claude (Anthropic).

Corresponding source for everything above is available from the upstream links in the table; the source of Mingoose Chess itself is in this repository.
