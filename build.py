import chess, glob, json, os, shutil
from evals import evaluate, prefetch, key, best_san, close
from explorer import cache as XC  # Lichess play counts (explorer.py cache; read only here, never fetched at build time)
# openings/<id>.txt: "name:" and "base:" headers, "---", then one line per row.
# Black moves may carry an estimated weight after ':' (unused for now: replies are weighted by line count).
def parse(path):
    head,_,body=open(path).read().partition("\n---\n")
    h=dict(l.split(": ",1) for l in head.split("\n") if ": " in l)
    return {"id":os.path.basename(path)[:-4],"name":h["name"],"base":h["base"],"side":h.get("side","white"),"lines":[l for l in body.split("\n") if l.strip()]}
NAMES=json.load(open("names.json")) if os.path.exists("names.json") else {}
MISTAKE=.5  # a Black reply losing this many pawns is tagged t=1: shown only when the user practises mistakes
out={}
for o in sorted(map(parse,glob.glob("openings/*.txt")),key=lambda o:o["name"]):
    base=chess.Board()
    for m in o["base"].split(): base.push_san(m)
    P={}
    for line in o["lines"]:
        b=base.copy()
        for t in line.split():
            san,_,w=t.partition(":")
            main=san.endswith("*");san=san.rstrip("*")  # "Nc6*": a main-line move even if the engine rates it a mistake
            n=P.setdefault(key(b),{"moves":{}})
            mv=b.parse_san(san); b.push(mv)
            m=n["moves"].setdefault(san,{"w":0,"next":key(b),"uci":mv.uci()})
            if w: m["w"]=int(w)
            if main: m["main"]=1
        P.setdefault(key(b),{"moves":{}})
    for k,nm in NAMES.items():  # opening names from names.py (names.json), where the explorer knows one
        if nm and k in P: P[k]["n"]=nm
    NF="notes/%s.json"%o["id"]  # plan notes for line-end positions, from notes.py
    if os.path.exists(NF):
        for k,v in json.load(open(NF)).items():
            if k in P and not P[k]["moves"]: P[k]["note"]={"h":v["headline"],"p":v["plan"],"w":v["watch"],"t":v["tip"],"m":v.get("model","")}
    prefetch([chess.Board(k+" 0 1") for k in P])
    for k,n in P.items():
        b=chess.Board(k+" 0 1")
        e=evaluate(b)
        n["legal"]=e["legal"]; n["eval"]=e["eval"]
        x=XC.get(k)
        if x and n["moves"]:  # f: games per move (top 8 plus every repertoire move), ft: games at the position; used by Explore's move table
            top=set(sorted(x,key=x.get,reverse=True)[:8])|set(n["moves"])
            n["f"]={m:g for m,g in x.items() if m in top}; n["ft"]=sum(x.values())
        if b.turn==(o["side"]=="white"):  # the user's move: must be sound
            for san,m in n["moves"].items():
                l=n["legal"][m["uci"]][1]
                if l>0.3: print("CHECK",o["id"],k,san,l,"best",best_san(e))
        else:
            for m in n["moves"].values():
                if n["legal"][m["uci"]][1]>=MISTAKE and not m.get("main"): m["t"]=1
    out[o["id"]]={"id":o["id"],"name":o["name"],"side":o["side"],"start":key(base),"base":o["base"].split(),"positions":P}
    print(o["id"],len(P),"positions")
close()
import styles; styles.annotate(out)  # style tags: opening['style'] and move['st'] at choice points
# static site: one data file per opening (loaded by plain <script> tags, so the page keeps its synchronous start-up), then bundle.py
os.makedirs("dist/data",exist_ok=True)
for f in glob.glob("dist/data/*"): os.remove(f)
for oid,o in out.items(): open(f"dist/data/{oid}.js","w").write("(window.MG=window.MG||{})[%s]=%s;"%(json.dumps(oid),json.dumps(o,separators=(",",":"))))
json.dump(list(out),open("dist/data/order.json","w"))
import bundle; bundle.main()
