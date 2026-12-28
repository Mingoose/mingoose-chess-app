# Third-party notices

Mingoose Chess is free software under the GNU General Public License v3.0 or later (see `LICENSE`).
It includes or uses the following third-party works.

| Component | Used for | Licence | Source |
|---|---|---|---|
| Stockfish 19 (JavaScript/WebAssembly build, `stockfish` npm package 19.0.2 by Nathan Rugg, derived from Stockfish by the Stockfish developers) | Live analysis and Game review, running in the visitor's browser. Shipped unmodified as `engine/stockfish-19-lite-single.{js,wasm}`. | GPL-3.0 (`licenses/stockfish-COPYING.txt`) | https://github.com/nmrugg/stockfish.js and https://github.com/official-stockfish/Stockfish |
| chess.js 1.4.0, Copyright (c) 2025 Jeff Hlywa | Move rules in the browser, shipped as `engine/chess.js` | BSD-2-Clause (`licenses/chess.js-LICENSE.txt`) | https://github.com/jhlywa/chess.js |
| @supabase/supabase-js 2.121.0, Copyright (c) Supabase | Sign-in and sync client, shipped as `supabase.js` only when `config.json` exists | MIT (`licenses/supabase-js-LICENSE.txt`) | https://github.com/supabase/supabase-js |
| Chess piece images ("cburnett" set, by Colin M. L. Burnett), taken from the chessground 9.2.1 package assets (`pieces.css`) | Board pieces | Used here under GPL-2.0-or-later (compatible with this project's GPL-3.0-or-later). The author offers the set under a choice of GFDL 1.2+, CC BY-SA 3.0, GPL-2.0+ and BSD 3-clause (Wikimedia Commons file pages); Lichess lists it as GPLv2+ (`COPYING.md`). Credit: Colin M. L. Burnett. | https://commons.wikimedia.org/wiki/File:Chess_klt45.svg and https://github.com/lichess-org/lila/blob/master/COPYING.md |
| Lichess opening explorer statistics and opening names | Move frequencies and opening names in the data files, fetched at build time (not at runtime) | Lichess database exports are released under CC0 (database.lichess.org); the opening names dataset is CC0 (github.com/lichess-org/chess-openings) | https://database.lichess.org and https://github.com/lichess-org/chess-openings |

Build-time only (not shipped to visitors): python-chess (GPL-3.0-or-later), the Stockfish command-line engine used to compute evaluations.

Opening lines, evaluations and plan notes in `openings/`, `notes/` and the data files are part of this project and covered by the same licence. The plan notes were written with Claude (Anthropic).

Corresponding source for everything above is available from the upstream links in the table; the source of Mingoose Chess itself is in this repository.
