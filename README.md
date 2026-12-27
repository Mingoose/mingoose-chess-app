# Mingoose Chess

Live site: https://mingoose.github.io/mingoose-chess-app/

Mingoose Chess is a static site in `dist/` (generated; GitHub Actions builds and publishes it on every push to `main`). Run it locally with `python3 serve.py` and open http://localhost:8000.

Edit the UI in `src/` and rebuild with `python3 bundle.py`; after editing lines (`openings/`), install Stockfish, then:

    pip install chess
    npm install
    python3 build.py
    python3 serve.py

## Licence

Mingoose Chess is free software under the GNU General Public License v3.0 or later (`LICENSE`). It ships Stockfish (GPL-3.0), chess.js (BSD-2-Clause) and piece art from chessground; see `THIRD_PARTY_NOTICES.md`. `bundle.py` copies the licence texts into `dist/licenses/`, which the footer links to.
