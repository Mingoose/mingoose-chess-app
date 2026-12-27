# Mingoose Chess

Mingoose Chess is a static site in `dist/` (generated). Run it locally with `python3 serve.py` and open http://localhost:8000.

Edit the UI in `src/` and rebuild with `python3 bundle.py`; after editing lines (`openings/`), install Stockfish, then:

    pip install chess
    npm install
    python3 build.py
    python3 serve.py

Piece art and Stockfish have their own open-source licenses (chessground is GPL-3.0); check them before distributing.
