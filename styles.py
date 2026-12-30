"""Style tags for openings and for the choices inside them (main lines only).

For a position, the lines that continue from it (main lines: no mistake-tagged opponent reply) are replayed and measured:
captures/checks, eval swings, only-moves, pawn storms, material given up, and how much the user's own moves concede.
Lines are weighted by how likely the opponent's replies are (Lichess play counts, `f`/`ft`, where known).

  opening["style"]  = {"sh", "th", "sd", "b": [badges]}      sharpness, theory load, soundness (0-100), badges
  move["st"]        = {"sh", "sd", "n", "g"}                 only at the user's choice points: positions where the user has two or more
                                                             main-line moves, within CHOICE_PLIES of the opening's start

build.py calls annotate(out) after the position graphs are complete. Anchors below were fitted on the first six openings; re-check them
when openings are added (see AGENTS.md, Style tags).
"""
import chess

V = {chess.PAWN: 1, chess.KNIGHT: 3, chess.BISHOP: 3, chess.ROOK: 5, chess.QUEEN: 9}
CHOICE_PLIES = 12   # branch labels only this deep (plies from the opening's start): "not too deep into the tree"
MAX_LINES = 400
L = lambda v, a, b: max(0.0, min(1.0, (v - a) / (b - a)))


def _mat(b, c): return sum(V[p.piece_type] for p in b.piece_map().values() if p.color == c and p.piece_type in V)


def _zone(b, user):
    ok = b.king(not user)
    if ok is None: return 0
    att = set()
    for s in chess.SQUARES:
        if chess.square_distance(s, ok) <= 1:
            att |= {a for a in b.attackers(user, s) if b.piece_type_at(a) != chess.KING}
    n = len(att)
    for s, p in b.piece_map().items():  # pawn storm: pawns on/next to the enemy king's file, advanced to the 5th rank or beyond
        if p.color == user and p.piece_type == chess.PAWN and abs(chess.square_file(s) - chess.square_file(ok)) <= 1:
            if (chess.square_rank(s) if user else 7 - chess.square_rank(s)) >= 4: n += 1
    return n


def _structure(b, user):
    cnt = {f: [0, 0] for f in range(8)}
    for s, p in b.piece_map().items():
        if p.piece_type == chess.PAWN: cnt[chess.square_file(s)][0 if p.color == chess.WHITE else 1] += 1
    locked = sum(1 for s, p in b.piece_map().items() if p.piece_type == chess.PAWN and p.color == chess.WHITE and s + 8 < 64
                 and b.piece_type_at(s + 8) == chess.PAWN and b.color_at(s + 8) == chess.BLACK)
    return locked, sum(1 for f in (3, 4) if sum(cnt[f]) == 0)


def _lines(P, k0, first=None):
    """Main lines from position k0: [(moves [(san, uci, key_before)], leaf key)], following non-mistake moves; bounded."""
    out = []
    def walk(k, path, seen):
        if len(out) >= MAX_LINES: return
        mv = [(s, m) for s, m in P[k]["moves"].items() if not m.get("t") or m.get("main")]
        mv = [(s, m) for s, m in mv if m["next"] not in seen and (first is None or path or s == first)]
        if not mv:
            if path: out.append(path)
            return
        for s, m in mv: walk(m["next"], path + [(k, s, m)], seen | {m["next"]})
    walk(k0, [], frozenset([k0]))
    return out


def measure(P, k0, user_white, first=None):
    """Weighted averages over the main lines that continue from k0, or None if there are none."""
    lines = _lines(P, k0, first)
    if not lines: return None
    res = []
    for path in lines:
        b = chess.Board(path[0][0] + " 0 1")
        user = chess.WHITE if user_white else chess.BLACK
        sign = 1 if user_white else -1
        ev = lambda k: max(-5.0, min(5.0, sign * P[k]["eval"])) if k in P and P[k].get("eval") is not None else None
        w, caps, chk, only, npos, uloss, errs, erro = 1.0, 0, 0, 0, 0, 0.0, 0.0, 0
        evs, settled = [], []
        e0 = ev(path[0][0])
        if e0 is not None: evs.append(e0)
        for k, san, m in path:
            p = P[k]; mover = b.turn
            if mover != user:
                ft = p.get("ft"); f = p.get("f", {})
                if ft:
                    w *= f[san] / ft if san in f else .005
                    errs += sum(f.get(s2, 0) for s2, m2 in p["moves"].items() if m2.get("t")) / ft; erro += 1
                else: w *= .05
            lg = p["legal"]
            if sum(1 for v in lg.values() if v[1] <= .3) == 1: only += 1
            npos += 1
            if mover == user and m["uci"] in lg: uloss += lg[m["uci"]][1]
            mv = b.parse_san(san); cap = b.is_capture(mv)
            settled.append((_mat(b, user) - _mat(b, not user), cap))
            caps += cap; b.push(mv); chk += b.is_check()
            e = ev(m["next"])
            if e is not None: evs.append(e)
        pl = len(path)
        sw = sum(abs(evs[i + 1] - evs[i]) for i in range(len(evs) - 1)) / max(1, len(evs) - 1)
        lk, de = _structure(b, user)
        res.append(dict(w=w, pl=pl, cap=caps / pl, chk=chk / pl, swing=sw, only=only / max(1, npos), uloss=uloss,
                        worst=min(evs) if evs else 0, gam=sum(1 for d, c in settled if not c and d <= -1), att=_zone(b, user),
                        locked=lk, deopen=de, err=errs / erro if erro else 0))
    tot = sum(x["w"] for x in res) or 1
    A = lambda key: sum(x["w"] * x[key] for x in res) / tot
    ws = sorted((x["w"] / tot for x in res), reverse=True); acc = 0; n80 = 0
    for x in ws:
        acc += x; n80 += 1
        if acc >= .8: break
    brn = []
    seen = set()
    for path in lines:
        for k, san, m in path:
            if k in seen: continue
            seen.add(k)
            if chess.Board(k + " 0 1").turn != (chess.WHITE if user_white else chess.BLACK): brn.append(len([1 for m2 in P[k]["moves"].values() if not m2.get("t") or m2.get("main")]))
    return dict(n=len(lines), n80=n80, brn=sum(brn) / max(1, len(brn)), **{key: A(key) for key in ("cap", "chk", "swing", "only", "uloss", "worst", "gam", "att", "locked", "deopen", "err")})


def sharp(o): return .35 * L(o["only"], .15, .70) + .25 * L(o["swing"], .15, .90) + .20 * L(o["cap"], .22, .44) + .10 * L(o["chk"], 0, .10) + .10 * L(o["att"], .04, 1.82)
def theory(o): return .45 * L(o["only"], .15, .70) + .35 * L(o["n80"], 5, 33) + .20 * L(o["brn"], 1.2, 2.1)
def sound(o): return 1 - (.5 * L(o["uloss"], 0, 1.8) + .5 * L(max(0, -o["worst"]), 0, 2.0))


def opening_style(o):
    sh, th, sd = sharp(o), theory(o), sound(o)
    b = []
    if o["gam"] >= 3: b.append("Gambit")
    if o["err"] >= .10: b.append("Trappy")
    if o["att"] >= 1.4 and sh >= .45: b.append("Attacking")
    elif sh < .40: b.append("Positional")
    b.append("Closed" if o["locked"] >= .8 and o["deopen"] < .1 else "Open" if o["deopen"] >= .3 else "Semi-open")
    return {"sh": round(sh * 100), "th": round(th * 100), "sd": round(sd * 100), "b": b}


def annotate(out):
    """Adds opening["style"] and move["st"] to the built data (mutates `out`, {id: opening})."""
    for o in out.values():
        P, uw = o["positions"], o["side"] == "white"
        m = measure(P, o["start"], uw)
        if m: o["style"] = opening_style(m)
        # choice points: the user to move with two or more main-line moves, close to the start
        seen = set()
        def walk(k, ply, path):
            if k in seen or ply > CHOICE_PLIES: return
            seen.add(k)
            mv = {s: x for s, x in P[k]["moves"].items() if not x.get("t") or x.get("main")}
            if chess.Board(k + " 0 1").turn == (chess.WHITE if uw else chess.BLACK) and len(mv) >= 2:
                for s, x in mv.items():
                    mm = measure(P, k, uw, first=s)
                    if mm: x["st"] = {"sh": round(sharp(mm) * 100), "sd": round(sound(mm) * 100), "n": mm["n"], "g": int(mm["gam"] >= 3)}
            for s, x in mv.items(): walk(x["next"], ply + 1, path)
        walk(o["start"], 0, [])
