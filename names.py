"""Opening names from the Lichess explorer for the early positions of each openings/*.txt file.
Cached in names.json ({position key: name, "" when the position has no name}); build.py adds them to the page.
Only the first DEPTH plies after the base position are looked up (names live early). Needs the token like explorer.py."""
import chess, glob, json, os, sys, time, urllib.error, urllib.parse, urllib.request
from explorer import token
ROOT=os.path.dirname(os.path.abspath(__file__))
CACHE=os.path.join(ROOT,"names.json")
DEPTH=int(sys.argv[1]) if len(sys.argv)>1 else 10
key=lambda b:" ".join(b.fen().split()[:4])
cache=json.load(open(CACHE)) if os.path.exists(CACHE) else {}
def positions(path):
    head,_,body=open(path).read().partition("\n---\n")
    base=dict(l.split(": ",1) for l in head.split("\n") if ": " in l)["base"].split()
    b0=chess.Board()
    for m in base: b0.push_san(m)
    out={}
    for line in body.split("\n"):
        b=b0.copy();out.setdefault(key(b),(b.copy(),0))
        for i,t in enumerate(line.split()[:DEPTH],1):
            b.push_san(t.partition(":")[0].rstrip("*"));out.setdefault(key(b),(b.copy(),i))
    return out
def lookup(b):
    q=urllib.parse.urlencode({"variant":"standard","fen":b.fen(),"moves":0,"topGames":0,"recentGames":0,"ratings":"1600,1800,2000,2200"})
    req=urllib.request.Request("https://explorer.lichess.ovh/lichess?"+q,headers={"Authorization":"Bearer "+token(),"User-Agent":"mingoose-chess-app"})
    for attempt in range(4):
        try: return (json.load(urllib.request.urlopen(req,timeout=30)).get("opening") or {}).get("name","")
        except urllib.error.HTTPError as e:
            if e.code==429 and attempt<3: time.sleep(65);continue
            raise SystemExit(f"Lichess explorer error {e.code}")
if __name__=="__main__":
    todo={}
    for f in sorted(glob.glob(os.path.join(ROOT,"openings","*.txt"))): todo.update(positions(f))
    todo={k:v for k,v in todo.items() if k not in cache}
    print(len(todo),"positions to look up",flush=True)
    for n,(k,(b,_)) in enumerate(sorted(todo.items(),key=lambda kv:kv[1][1]),1):
        cache[k]=lookup(b)
        if n%20==0 or n==len(todo):
            json.dump(cache,open(CACHE+".tmp","w"),separators=(",",":"));os.replace(CACHE+".tmp",CACHE);print(n,"/",len(todo),flush=True)
        time.sleep(1)
