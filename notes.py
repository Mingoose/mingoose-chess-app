"""Plan notes for the end position of each line: what to aim for and what to watch out for.
  python3 notes.py <opening id> [--pick 0,3,12] [--model sonnet] [--out notes/<id>.json]
Pipeline per end position (each step is timed): 1 facts (python-chess: pawn structure, files, king, pieces),
2 engine (Stockfish depth 18: best line for the side to move, the other side's idea if it were their turn,
only-move check), 3 explorer (what players actually do next), 4 write-up (`claude -p`, no tools, from the facts only),
5 check (moves and file claims in the text are tested against the position; anything unverified is flagged).
Notes are stored as notes/<id>.json {position key: {...}}; build.py attaches them to the position as `note`."""
import chess, chess.engine, json, os, re, shutil, subprocess, sys, time, argparse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from explorer import explore

ap = argparse.ArgumentParser()
ap.add_argument("id"); ap.add_argument("--pick", default=""); ap.add_argument("--model", default="sonnet")
ap.add_argument("--out"); ap.add_argument("--depth", type=int, default=18); ap.add_argument("--jobs", type=int, default=1); ap.add_argument("--critic", action="store_true"); ap.add_argument("--main", action="store_true"); ap.add_argument("--force", action="store_true")
a = ap.parse_args()
HERE = os.path.dirname(os.path.abspath(__file__))
key = lambda b: " ".join(b.fen().split()[:4])
head, _, body = open(f"{HERE}/openings/{a.id}.txt").read().partition("\n---\n")
H = dict(l.split(": ", 1) for l in head.split("\n") if ": " in l)
USER = chess.BLACK if H.get("side") == "black" else chess.WHITE
BASE = H["base"].split()
ROWS = [l.split() for l in body.split("\n") if l.strip()]
NAMES = json.load(open(f"{HERE}/names.json")) if os.path.exists(f"{HERE}/names.json") else {}
CN = {chess.WHITE: "White", chess.BLACK: "Black"}
PV = {1: 100, 2: 320, 3: 330, 4: 500, 5: 900, 6: 0}

def line_board(row):
    b = chess.Board()
    for m in BASE: b.push_san(m)
    names = []
    for t in row:
        b.push_san(t.split(":")[0].rstrip("*")); n = NAMES.get(key(b))
        if n: names.append(n)
    return b, (names[-1] if names else "")

def facts(b):
    """Concrete, checkable facts about the position (the write-up may only rely on these and the engine lines)."""
    f = {}
    pawns = {c: b.pieces(chess.PAWN, c) for c in (chess.WHITE, chess.BLACK)}
    files = {c: sorted({chess.square_file(s) for s in pawns[c]}) for c in pawns}
    fl = lambda i: "abcdefgh"[i]
    f["open_files"] = [fl(i) for i in range(8) if not any(chess.square_file(s) == i for c in pawns for s in pawns[c])]
    for c in (chess.WHITE, chess.BLACK):
        o = not c; me = CN[c]
        f[f"{me}_half_open_files"] = [fl(i) for i in range(8) if i not in files[c] and i in files[o]]
        iso, dbl, pas = [], [], []
        for s in pawns[c]:
            i = chess.square_file(s)
            if not any(j in files[c] for j in (i - 1, i + 1)): iso.append(chess.square_name(s))
            if sum(1 for t in pawns[c] if chess.square_file(t) == i) > 1: dbl.append(chess.square_name(s))
            ahead = lambda t: (chess.square_rank(t) > chess.square_rank(s)) if c == chess.WHITE else (chess.square_rank(t) < chess.square_rank(s))
            if not any(abs(chess.square_file(t) - i) <= 1 and ahead(t) for t in pawns[o]): pas.append(chess.square_name(s))
        f[f"{me}_isolated_pawns"] = sorted(iso); f[f"{me}_doubled_pawns"] = sorted(dbl); f[f"{me}_passed_pawns"] = sorted(pas)
        f[f"{me}_pawns"] = sorted(chess.square_name(s) for s in pawns[c])
        f[f"{me}_pawn_count_queenside_abcd"] = sum(1 for s in pawns[c] if chess.square_file(s) < 4)
        f[f"{me}_pawn_count_kingside_efgh"] = sum(1 for s in pawns[c] if chess.square_file(s) >= 4)
        f[f"{me}_bishop_pair"] = len(b.pieces(chess.BISHOP, c)) >= 2
        f[f"{me}_pieces"] = {chess.piece_name(t): sorted(chess.square_name(s) for s in b.pieces(t, c)) for t in (chess.KNIGHT, chess.BISHOP, chess.ROOK, chess.QUEEN) if b.pieces(t, c)}
        k = b.king(c); home = 0 if c == chess.WHITE else 7
        f[f"{me}_king"] = chess.square_name(k) + (" (castled)" if chess.square_rank(k) == home and chess.square_file(k) in (1, 2, 6) else " (can still castle)" if b.has_castling_rights(c) else " (cannot castle)")
        f[f"{me}_rooks_on_open_or_half_open_files"] = [chess.square_name(s) for s in b.pieces(chess.ROOK, c) if chess.square_file(s) not in files[c]]
        f[f"{me}_undeveloped_minor_pieces"] = [chess.square_name(s) for t in (chess.KNIGHT, chess.BISHOP) for s in b.pieces(t, c) if chess.square_rank(s) == home]
    mat = lambda c: sum(PV[t] * len(b.pieces(t, c)) for t in PV)
    f["material_pawns_white_minus_black"] = round((mat(chess.WHITE) - mat(chess.BLACK)) / 100, 1)
    return f

def pv_san(b, pv, n):
    out = []; c = b.copy()
    for m in pv[:n]:
        out.append(c.san(m)); c.push(m)
    return out

def engine_part(eng, b):
    """-> (white-view eval of the position, best line for the side to move, other side's idea (null move), only-move)."""
    t = {}
    t0 = time.time()
    info = eng.analyse(b, chess.engine.Limit(depth=a.depth), multipv=3)
    ev = info[0]["score"].white().score(mate_score=10000) / 100
    mover = CN[b.turn]
    best = pv_san(b, info[0]["pv"], 10)
    second = None
    if len(info) > 1:
        gap = (info[0]["score"].relative.score(mate_score=10000) - info[1]["score"].relative.score(mate_score=10000)) / 100
        second = {"move": b.san(info[1]["pv"][0]), "worse_by_pawns": round(gap, 1)}
    idea = None
    if not b.is_check():
        nb = b.copy(); nb.push(chess.Move.null())
        ni = eng.analyse(nb, chess.engine.Limit(depth=max(12, a.depth - 4)))
        idea = {"side": CN[nb.turn], "line": pv_san(nb, ni["pv"], 8)}
    t["engine"] = round(time.time() - t0, 1)
    return ev, {"side": mover, "line": best, "second_best": second}, idea, t

def explorer_part(b):
    g = explore(b); tot = sum(g.values()) or 1
    return {"games": tot, "top": [(s, round(g[s] / tot * 100)) for s in sorted(g, key=g.get, reverse=True)[:4]]}

PROMPT = """You are a strong chess coach writing a short note for a student who has just finished learning an opening line. They play {user}. The line ends in the position below. Your job: tell them, in plain language, what to aim for and what to watch out for in the rest of the game.

Opening: {name} (line: {line})
Position (FEN): {fen}   {mover} is to move. Last moves played: {last}
{board}
Evaluation (from {user}'s point of view, in pawns): {ev:+.2f}  -> {mode}

FACTS computed from the position (reliable):
{facts}

ENGINE (reliable, depth {depth}):
- Best line for {mover} (to move): {best}{second}
- {idea}
EXPLORER (what players rated 1600+ do next, % of {games} games): {top}

Write a JSON object with exactly these keys:
  "headline": one sentence, who is better or how the position feels and why (no numbers needed),
  "plan": list of 2 objects {{"text": ..., "about": "now"|"future"}}: what {user} should try to achieve next (plans, pawn breaks, piece placement, trades), most important first,
  "watch": list of 2 objects {{"text": ..., "about": "now"|"future"}}: the opponent's most dangerous ideas, and tactical motifs or traps to look out for, most important first,
  "tip": one sentence the student can remember (a rule of thumb for this structure).
"about" is "now" when the sentence mainly describes where pieces or pawns stand in this exact position, and "future" when it mainly describes moves or placements still to be played. {retry}
Rules: every bullet is at most 25 words; name concrete squares, files, pieces or moves (standard algebraic notation); only state things supported by the FACTS or the ENGINE lines above, otherwise leave them out; do not mention the engine, depth or numbers; do not repeat the line's moves; write advice, not engine variations (at most one short move sequence in the whole note, and only moves that are possible in this exact position); refer to pieces by the squares shown on the board above and check each square before you mention it; do not describe a move that was already played as still to come; if the position is clearly winning for {user}, say how to convert it instead of long-term plans. Output only the JSON object."""

def writeup(ctx, retry=""):
    mode = ("clearly winning: explain how to convert and what to avoid" if ctx["ev_user"] >= 2 else
            "roughly balanced or slightly better: give long-term plans" if abs(ctx["ev_user"]) < 1 else
            "an edge for " + (CN[USER] if ctx["ev_user"] > 0 else CN[not USER]) + ": give plans and dangers")
    fx = "\n".join(f"- {k}: {v}" for k, v in ctx["facts"].items() if v not in ([], 0, "", False) or "count" in k)
    sb = ctx["best"]["second_best"]
    prompt = PROMPT.format(retry=retry, user=CN[USER], mover=ctx["best"]["side"], name=ctx["name"] or "unnamed", line=ctx["line"], fen=ctx["fen"],
        last=ctx["last"], board=ctx["board"], ev=ctx["ev_user"], mode=mode, facts=fx, depth=a.depth, best=" ".join(ctx["best"]["line"]),
        second=(f"  (the next best move is {sb['move']}, worse by {sb['worse_by_pawns']} pawns)" if sb else ""),
        idea=(f"If it were {ctx['idea']['side']}'s turn instead, the engine's idea would be: {' '.join(ctx['idea']['line'])}" if ctx["idea"] else "(the side to move is in check)"),
        games=ctx["explorer"]["games"], top=", ".join(f"{s} {p}%" for s, p in ctx["explorer"]["top"]))
    t0 = time.time(); cost = 0; note = None
    for attempt in range(3):  # a reply that is not valid JSON is asked for again
        r = subprocess.run(["claude", "-p", "--model", a.model, "--tools", "", "--no-session-persistence", "--output-format", "json", "--disable-slash-commands"],
                           input=prompt, capture_output=True, text=True, cwd="/private/tmp", timeout=300)
        j = json.loads(r.stdout); cost += j.get("total_cost_usd") or 0
        txt = j["result"]; i = txt.find("{")
        try: note, _ = json.JSONDecoder().raw_decode(txt[i:]); break
        except Exception: continue
    if note is None: raise ValueError("no valid JSON after 3 tries")
    return note, round(time.time() - t0, 1), cost, prompt

SAN_RE = re.compile(r"\b(?:O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8])(?:=[QRBN])?[+#]?")
PN = {"king": chess.KING, "queen": chess.QUEEN, "rook": chess.ROOK, "bishop": chess.BISHOP, "knight": chess.KNIGHT, "pawn": chess.PAWN}
def check_text(text, b, ctx):
    """Claims about the position as it stands now: piece-on-square, open/half-open files, bishop pair."""
    flags = []
    for p, sq in re.findall(r"\b(king|queen|rook|bishop|knight|pawn)s?\s+(?:on|at)\s+([a-h][1-8])\b", text, re.I) + [(p, sq) for sq, p in re.findall(r"\b([a-h][1-8])[- ](king|queen|rook|bishop|knight|pawn)\b", text, re.I)]:
        pc = b.piece_at(chess.parse_square(sq))
        if not pc or pc.piece_type != PN[p.lower()]: flags.append(f"no {p.lower()} on {sq}")
    f = ctx["facts"]
    for kind, fi in re.findall(r"\b(open|half-open|semi-open)\s+([a-h])[- ]?file", text):
        ok = fi in f["open_files"] if kind == "open" else any(fi in f[f"{c}_half_open_files"] for c in ("White", "Black"))
        if not ok: flags.append(f"{kind} {fi}-file claim contradicts the position")
    if re.search(r"bishop pair", text, re.I) and f["White_bishop_pair"] and f["Black_bishop_pair"] and not re.search(r"both|trade|exchange|win|keep|give|lose|lost|ahead|if ", text, re.I):
        flags.append("bishop pair claimed for one side but both have it")
    return flags

def check(note, b, ctx):
    """Only text that says it describes the position now is tested (plans for later moves can't be checked this way)."""
    fl = check_text(note.get("headline", ""), b, ctx)
    for k in ("plan", "watch"):
        for x in note.get(k, []):
            if x.get("about") == "now": fl += check_text(x["text"], b, ctx)
    return sorted(set(fl))

CRITIC = """You are checking a chess coaching note against the position before it is shown to a student. Be strict.

{board}
{mover} is to move. FEN: {fen}
Last moves played: {last}
Facts: {facts}
Engine line for {mover}: {best}
If it were the other side's turn: {idea}

DRAFT NOTE (JSON):
{draft}

Check every statement. Delete or rewrite any statement that is false in this exact position, refers to a piece that is not on that square, proposes a move that is not possible in this position, treats a move that was already played as still to come, mixes up the two sides, or is vague filler. Do not add new chess ideas that the facts and engine lines do not support. Keep the same JSON keys (headline, plan, watch, tip), at most 2 bullets each in plan and watch (fewer is fine), each bullet at most 25 words. Output only the corrected JSON object."""

def critic(note, ctx, prompt_facts):
    sb = ctx
    p = CRITIC.format(board=ctx["board"], mover=ctx["best"]["side"], fen=ctx["fen"], last=ctx["last"], facts=prompt_facts,
        best=" ".join(ctx["best"]["line"]), idea=(" ".join(ctx["idea"]["line"]) if ctx["idea"] else "(in check)"),
        draft=json.dumps({k: note[k] for k in ("headline", "plan", "watch", "tip")}, indent=1))
    t0 = time.time()
    r = subprocess.run(["claude", "-p", "--model", a.model, "--tools", "", "--no-session-persistence", "--output-format", "json", "--disable-slash-commands"],
                       input=p, capture_output=True, text=True, cwd="/private/tmp", timeout=300)
    j = json.loads(r.stdout); m = re.search(r"\{.*\}", j["result"], re.S)
    return json.loads(m.group(0)), round(time.time() - t0, 1), j.get("total_cost_usd")

def one(eng, i):
    row = ROWS[i]; b, nm = line_board(row)
    if b.is_game_over(): raise ValueError("game is over at the end of this line")
    T = {}; t0 = time.time()
    fx = facts(b); T["facts"] = round(time.time() - t0, 2)
    ev, best, idea, te = engine_part(eng, b); T.update(te)
    t0 = time.time(); ex = explorer_part(b); T["explorer"] = round(time.time() - t0, 1)
    ctx = {"last": " ".join(f"{(len(BASE)+j)//2+1}{'.' if (len(BASE)+j)%2==0 else '...'}{t.split(':')[0].rstrip('*')}" for j,t in enumerate(row[-3:], len(row)-3)),
           "board": "\n".join(("  " + l.replace(" ", " ")) for l in str(b).split("\n")) + "\n  (uppercase = White, lowercase = Black; rank 8 at the top, file a on the left)",
           "i": i, "line": " ".join(t.split(":")[0].rstrip("*") for t in row),
           "fen": b.fen(), "name": nm, "facts": fx, "ev_white": ev, "ev_user": ev if USER == chess.WHITE else -ev, "best": best, "idea": idea, "explorer": ex}
    note, T["writeup"], cost, prompt = writeup(ctx)
    draft_flags = check(note, b, ctx); retried = False
    if draft_flags:  # one retry, telling the writer what was wrong
        retried = True
        note, t2, c2, prompt = writeup(ctx, "A previous attempt contained false claims about this position: " + "; ".join(draft_flags) + ". Do not repeat them; double-check every square against the board.")
        T["writeup"] = round(T["writeup"] + t2, 1); cost = (cost or 0) + (c2 or 0)
    dropped = []
    for k in ("plan", "watch"):  # drop any bullet that still fails; keep at least one
        keep = [x for x in note[k] if not (x.get("about") == "now" and check_text(x["text"], b, ctx))]
        dropped += [x["text"] for x in note[k] if x not in keep]
        note[k] = keep or note[k][:1]
    flags = check(note, b, ctx)
    note["plan_about"] = [x.get("about", "future") for x in note["plan"]]; note["watch_about"] = [x.get("about", "future") for x in note["watch"]]
    note["plan"] = [x["text"] for x in note["plan"]]; note["watch"] = [x["text"] for x in note["watch"]]
    return key(b), {"line": ctx["line"], "name": nm, "eval": ev, **note, "flags": flags, "draft_flags": draft_flags, "retried": retried, "dropped": dropped, "best_line": best, "idea_line": idea, "time": T, "cost_usd": cost, "model": a.model}, prompt

def is_main(row): return not any(t.split(":")[1:2] == ["3"] for t in row)

if __name__ == "__main__":
    from concurrent.futures import ThreadPoolExecutor
    import threading
    out = a.out or f"{HERE}/notes/{a.id}.json"; os.makedirs(os.path.dirname(out), exist_ok=True)
    notes = json.load(open(out)) if os.path.exists(out) else {}
    picks = [int(x) for x in a.pick.split(",")] if a.pick else [i for i in range(len(ROWS)) if (is_main(ROWS[i]) or not a.main)]
    if a.main and not a.pick: picks = [i for i in picks if is_main(ROWS[i])]
    seen = set(); todo = []
    for i in picks:  # one note per end position; skip those already written unless --force
        k = key(line_board(ROWS[i])[0])
        if k in seen or (k in notes and not a.force): continue
        seen.add(k); todo.append(i)
    print(len(todo), "notes to write (of", len(picks), "lines)", flush=True)
    lock = threading.Lock(); engines = []; local = threading.local(); T0 = time.time(); cnt = [0]
    def work(i):
        if not hasattr(local, "e"):
            e = chess.engine.SimpleEngine.popen_uci(shutil.which("stockfish")); e.configure({"Threads": 2, "Hash": 128}); local.e = e; engines.append(e)
        try: k, n, _ = one(local.e, i)
        except Exception as ex:
            print(i, "FAILED", repr(ex)[:150], flush=True); return
        with lock:
            notes[k] = n; json.dump(notes, open(out + ".tmp", "w"), indent=1); os.replace(out + ".tmp", out); cnt[0] += 1
            print(cnt[0], "/", len(todo), "line", i, "flags", n["flags"], "retried" if n["retried"] else "", "dropped", len(n["dropped"]), f"{time.time()-T0:.0f}s", flush=True)
    with ThreadPoolExecutor(a.jobs) as ex: list(ex.map(work, todo))
    for e in engines: e.quit()
    print("DONE", cnt[0], "notes in", round(time.time() - T0), "s", flush=True)
