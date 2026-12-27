"""Generate lines for a new opening: sound replies (mainlines) plus common mistakes with the user's punishment.
--side black makes the repertoire for Black (the user plays Black, White is the opponent); the docs below speak of White as the user.
What counts as common comes from the Lichess explorer (needs a token, see explorer.py); --no-db falls back to engine ranking.
  python3 discover.py halloween "Halloween Gambit" "e4 e5 Nf3 Nc6 Nc3 Nf6" --pin "Nxe5"
White's moves: at each White position (in the first --white-depth White moves of a line) the repertoire gets the
--white-moves best engine moves within --sound pawns of the best one, plus ALWAYS the most played move in the Lichess
explorer (even if the engine likes it less). Deeper in a line, or after a Black mistake, White follows one move: the most
played one if it is sound, else the engine's best. A --pin overrides all of this at one position: the moves from the base
position up to and including the White move to force (repeatable). Black's most played reply is likewise always kept. Lines run until --depth Black moves. A line that follows a Black
mistake stops early once the engine eval for White has risen by --win pawns (material won).
  python3 discover.py italian --deepen
extends the lines already in openings/<id>.txt (kept as <id>.txt.bak) to the same depth, keeping weights and * marks.
Writes openings/<id>.txt; edit it by hand afterwards."""
import argparse, chess, os, shutil
from evals import evaluate, evaluate_fast, prefetch, prefetch_fast, key, best_san, close
ap=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("id");ap.add_argument("name",nargs="?");ap.add_argument("base",nargs="?",help="moves before the first repertoire move; Black may be to move (e.g. after 3.Bc4)")
ap.add_argument("--pin",action="append",default=[],help='e.g. "Nxe5" or "Nxe5 Nxe5 d4"')
ap.add_argument("--width",help="sound Black replies kept at successive Black moves, last value repeats (default 3,2,2,1; 1 with --deepen)")
ap.add_argument("--depth",type=int,default=8,help="Black moves per line")
ap.add_argument("--win",type=float,default=2.0,help="stop a mistake line once White's eval is this many pawns above where it was before the mistake")
ap.add_argument("--sound",type=float,default=.3,help="max loss (pawns) for a sound reply")
ap.add_argument("--white-moves",type=int,default=2,help="White moves kept per position: the best engine moves within --sound of the best (the most played one is added on top)")
ap.add_argument("--white-depth",type=int,default=1,help="White alternatives are offered only at the first N White moves of a line; after that White follows one move")
ap.add_argument("--major",type=float,default=.15,help="a Black reply played in at least this share of games is a full main line (marked *), even if the engine calls it a mistake")
ap.add_argument("--traps",type=int,default=4,help="mistakes kept per Black position (most played first)")
ap.add_argument("--min-share",type=float,default=.02,help="a Black reply must be at least this share of games at its position")
ap.add_argument("--no-db",action="store_true",help="skip the Lichess explorer; rank by engine loss only")
ap.add_argument("--trap-min",type=float,default=.5);ap.add_argument("--trap-max",type=float,default=None,help="default: unlimited, or 4 with --no-db")
ap.add_argument("--deepen",action="store_true",help="extend the existing openings/<id>.txt instead of starting fresh")
ap.add_argument("--force",action="store_true")
ap.add_argument("--side",choices=["white","black"],default=None,help="the side the repertoire is for (default white; with --deepen, the file's side)")
ap.add_argument("--out",help="write here instead of openings/<id>.txt")
a=ap.parse_args()
if a.trap_max is None: a.trap_max=4 if a.no_db else 1e9
if not a.no_db: from explorer import explore, prefetch as explore_prefetch
out=a.out or f"openings/{a.id}.txt"
width=[int(x) for x in (a.width or ("1" if a.deepen else "3,2,2,1")).split(",")]
pins={tuple(p.split()[:-1]):p.split()[-1] for p in a.pin}
rows=[]
if a.deepen:
    head,_,body=open(out).read().partition("\n---\n")
    h=dict(l.split(": ",1) for l in head.split("\n") if ": " in l);a.name,a.base=h["name"],h["base"];a.side=a.side or h.get("side","white")
    old=[l.split() for l in body.split("\n") if l.strip()]
else:
    if not (a.name and a.base): ap.error("name and base are required unless --deepen")
    if os.path.exists(out) and not a.force: raise SystemExit(f"{out} exists; pass --force to overwrite, or --deepen to extend it")
a.side=a.side or "white"
USER=chess.WHITE if a.side=="white" else chess.BLACK;SG=1 if USER else -1  # SG: +1 when a rising White-view eval is good for the user
base=chess.Board()
for m in a.base.split(): base.push_san(m)
BASE_PLIES=len(base.move_stack)  # a constant: the root search pushes onto `base` itself, so its stack length changes
# Exploring uses the cheap partial evals (top moves + the moves the explorer says people play); --no-db needs every move.
E=lambda b,w=():evaluate(b) if a.no_db else evaluate_fast(b,w)
ev=lambda b:E(b)["eval"]
memo={}  # (position, line length, ...) -> line endings, so a position reached by transposition is expanded once
def share(g):
    tot=sum(g.values()) or 1
    return lambda s:g.get(s,0)/tot
def whites(b,path,nb,tb):
    """White's candidate moves here -> [(san, move)], most played first. nb = Black moves so far, tb set after a Black mistake."""
    path=tuple(x.split(":")[0].rstrip("*") for x in path)
    if path in pins: m=pins[path];return [(m,b.parse_san(m))]
    g=explore(b) if not a.no_db and tb is None else {}
    top=max(g,key=g.get) if g else None
    e=evaluate(b);loss={san:l for san,l in e["legal"].values()};best=best_san(e)  # full evals: build.py judges White's moves with these, and a cheaper search disagrees on tactical positions
    if top not in loss: top=None
    plies=len(b.move_stack)-BASE_PLIES;made=(plies+1)//2 if base.turn==USER else plies//2  # the user's moves already played after the base
    if tb is not None: pick=[best]  # punishing a mistake: the engine's best
    elif made>=a.white_depth: pick=[top if top and loss[top]<=a.sound else best]
    else:
        pick=sorted((x for x in loss if loss[x]<=a.sound),key=lambda x:loss[x])[:a.white_moves]
        if top: pick=[top]+[x for x in pick if x!=top]  # the most played move is always in
    return [(m,b.parse_san(m)) for m in pick]
def cached(kind,b,nb,tb,f):
    """Line endings below this position. Shared between transpositions unless pins make the path matter."""
    if pins: return f()
    k=(kind,key(b),nb,len(b.move_stack),tb)
    if k not in memo: memo[k]=f()
    return memo[k]
def walk(b,path,nb,tb):  # White to move -> line endings; tb = White's eval before the Black mistake this line follows, if any
    if b.is_game_over() or b.is_repetition(2): return [[]]  # a repeated position would make a cycle in the page's position graph
    def f():
        out=[]
        for ws,wm in whites(b,path,nb,tb):
            b.push(wm)
            if tb is not None and SG*(ev(b)-tb)>=a.win: out.append([ws])
            else: out+=[[ws]+r for r in black(b,path+[ws],nb,tb)]
            b.pop()
        return out
    return cached("w",b,nb,tb,f)
def black(b,path,nb,tb):  # Black to move -> line endings
    if b.is_game_over() or b.is_repetition(2) or nb>=a.depth: return [[]]
    return cached("b",b,nb,tb,lambda:black_(b,path,nb,tb))
def black_(b,path,nb,tb):
    top=None
    if not a.no_db:
        g=explore(b);common=lambda s:share(g)(s)>=a.min_share;top=max(g,key=g.get) if g else None
        e=E(b,[s for s in g if common(s)])
    else: e=E(b)
    L=sorted(e["legal"].values(),key=lambda v:v[1]);loss={s:l for s,l in L}
    sound=[s for s,l in L if l<=a.sound]
    traps=[] if tb is not None or a.deepen else [s for s,l in L if a.trap_min<=l<=a.trap_max]
    if not a.no_db:
        sound=sorted([s for s in sound if common(s)],key=lambda s:-g[s]) or sound[:1]
        traps=sorted([s for s in traps if common(s)],key=lambda s:-g[s])
        # the most played reply is always kept: as a main line if it is not a clear mistake (this also rescues replies
        # losing between --sound and --trap-min), else as a mistake line
        if top in loss and common(top):
            if loss[top]<a.trap_min: sound=[top]+[s for s in sound if s!=top]
            elif tb is None and not a.deepen: traps=[top]+[s for s in traps if s!=top]
    sound=sound[:1 if tb is not None else width[min(nb,len(width)-1)]]
    # a heavily played reply is part of the main repertoire even when the engine rates it a mistake: full-width lines, no early stop
    major=[] if a.no_db or tb is not None or a.deepen else [s for s in sorted(g,key=lambda x:-g[x]) if s in loss and loss[s]>=a.trap_min and share(g)(s)>=a.major]
    sound+=[s for s in major if s not in sound];traps=[s for s in traps if s not in major][:a.traps]
    if not a.no_db and top in loss and common(top) and tb is None and loss[top]>=a.trap_min and top not in traps and top not in major: traps=[top]+traps[:a.traps-1]  # trap cap never drops the top move
    # Look ahead: queue the explorer lookups (one at a time, in the background) and engine evals for every position we are
    # about to visit, so they are ready by the time the recursion gets there. Each reply, then White's answer to it.
    kids=[]
    tok=lambda s:s+("*" if s in major else "")
    for s,t,tk in [(s,":10",tb) for s in sound]+[(s,":3",e["eval"]) for s in traps]:
        b.push(b.parse_san(s));c=b.copy();b.pop()
        if not c.is_game_over(): kids.append((c,path+[tok(s)+t],tk))
    if not a.no_db: explore_prefetch([c for c,_,tk in kids if tk is None])
    prefetch([c for c,_,_ in kids])  # White to move there: full evals (see whites())
    grand=[]
    for c,p,tk in kids:
        for ws,wm in whites(c,p,nb+1,tk):
            g2=c.copy();g2.push(wm)
            if not g2.is_game_over(): grand.append(g2)
    if not a.no_db: explore_prefetch(grand)
    prefetch_fast([(g2,[]) for g2 in grand]) if not a.no_db else prefetch(grand)
    out=[]
    for s in sound:
        b.push(b.parse_san(s));out+=[[tok(s)+":10"]+r for r in walk(b,path+[tok(s)+":10"],nb+1,tb)];b.pop()
    for s in traps:
        b.push(b.parse_san(s))
        if not b.is_game_over(): out+=[[s+":3"]+r for r in walk(b,path+[s+":3"],nb+1,e["eval"])]
        b.pop()
    return out
def deepen(tokens):
    b=base.copy();tb=None;nb=0
    for t in tokens:
        san=t.split(":")[0];main=san.endswith("*");m=b.parse_san(san.rstrip("*"));white_move=b.turn==USER
        if not white_move:
            e=E(b,[san.rstrip("*")])
            if tb is None and not main and e["legal"][m.uci()][1]>=a.trap_min: tb=e["eval"]
            nb+=1
        b.push(m)
        if white_move and tb is not None and SG*(ev(b)-tb)>=a.win: rows.append(tokens);return  # material already won
    if nb>=a.depth or b.is_game_over(): rows.append(tokens);return
    rows.extend(list(tokens)+r for r in (walk if b.turn==USER else black)(b,list(tokens),nb,tb))
if a.deepen:
    for l in old: deepen(l)
else: rows.extend((walk if base.turn==USER else black)(base,[],0,None))
seen=set();lines=[]
for l in rows:
    r=" ".join(l)
    if r not in seen: seen.add(r);lines.append(r)
os.makedirs("openings",exist_ok=True)
if a.deepen: shutil.copy(out,out+".bak")
os.makedirs(os.path.dirname(out) or ".",exist_ok=True)
open(out,"w").write(f"name: {a.name}\nbase: {a.base}\n"+("side: black\n" if a.side=="black" else "")+"---\n"+"\n".join(lines)+"\n")
print(len(lines),"lines ->",out);close()
