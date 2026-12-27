"""Lichess opening explorer: how often each move is played at club level. Needs a free token (no scopes) in
LICHESS_TOKEN or in .env as LICHESS_TOKEN=...  Responses are cached in explorer.json."""
import json, os, threading, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from evals import key
ROOT=os.path.dirname(os.path.abspath(__file__))
CACHE=os.path.join(ROOT,"explorer.json")
RATINGS="1600,1800,2000,2200"
cache=json.load(open(CACHE)) if os.path.exists(CACHE) else {}
def token():
    t=os.environ.get("LICHESS_TOKEN")
    p=os.path.join(ROOT,".env")
    if not t and os.path.exists(p):
        for l in open(p):
            if l.startswith("LICHESS_TOKEN="): t=l.split("=",1)[1].strip()
    if not t: raise SystemExit("No Lichess token. Create one at https://lichess.org/account/oauth/token (no scopes) and put LICHESS_TOKEN=... in .env, or pass --no-db.")
    return t
_lock=threading.Lock();_pool=ThreadPoolExecutor(1)  # one request at a time, so lookups can run ahead of the engine without hammering Lichess
def _get(b):
    k=key(b)
    with _lock:
        if k in cache: return cache[k]
    q=urllib.parse.urlencode({"variant":"standard","fen":b.fen(),"moves":30,"topGames":0,"recentGames":0,"ratings":RATINGS})
    req=urllib.request.Request("https://explorer.lichess.ovh/lichess?"+q,headers={"Authorization":"Bearer "+token(),"User-Agent":"mingoose-chess-app"})
    for attempt in range(4):
        try: d=json.load(urllib.request.urlopen(req,timeout=30));break
        except urllib.error.HTTPError as e:
            if e.code==429 and attempt<3: time.sleep(65);continue
            raise SystemExit(f"Lichess explorer error {e.code}"+(" (bad or missing token)" if e.code==401 else ""))
    r={m["san"]:m["white"]+m["draws"]+m["black"] for m in d["moves"]}
    with _lock:
        cache[k]=r;json.dump(cache,open(CACHE+".tmp","w"),separators=(",",":"));os.replace(CACHE+".tmp",CACHE)
    time.sleep(1)
    return r
def explore(b):
    """-> {san: games} for the position, at 1600+ rated games."""
    k=key(b)
    with _lock:
        if k in cache: return cache[k]
    return _pool.submit(_get,b).result()
def prefetch(boards):
    """Queue lookups for uncached positions in the background (returns at once)."""
    with _lock: todo={key(b):b for b in boards if key(b) not in cache}
    for b in todo.values(): _pool.submit(_get,b)
