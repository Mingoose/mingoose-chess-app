"""Stockfish evals for every legal move of a position, cached in evals.json (depth 12).
Several engines run in parallel (one thread each); use prefetch() to evaluate a batch at once.
evaluate_fast() is the cheap version for exploring: only the TOPK best moves plus any moves asked for (cached in
evals_fast.json). Scoring every legal move costs ~3 s a position against ~0.2 s for the best few."""
import atexit, chess, chess.engine, json, os, queue, shutil, threading
from concurrent.futures import ThreadPoolExecutor
CACHE=os.path.join(os.path.dirname(os.path.abspath(__file__)),"evals.json")
key=lambda b:" ".join(b.fen().split()[:4])
cache=json.load(open(CACHE)) if os.path.exists(CACHE) else {}
FAST=os.path.join(os.path.dirname(os.path.abspath(__file__)),"evals_fast.json")
fast=json.load(open(FAST)) if os.path.exists(FAST) else {}
TOPK=6;_fdirty=0
WORKERS=max(1,(os.cpu_count() or 2)-1)
_lock=threading.Lock();_free=queue.Queue();_engines=[];_dirty=0
_pool=ThreadPoolExecutor(WORKERS)
def _save():  # caller holds _lock; write to a temp file so an interrupt can't corrupt the cache
    global _dirty
    json.dump(cache,open(CACHE+".tmp","w"),separators=(",",":"));os.replace(CACHE+".tmp",CACHE);_dirty=0
def _savef():  # caller holds _lock
    global _fdirty
    json.dump(fast,open(FAST+".tmp","w"),separators=(",",":"));os.replace(FAST+".tmp",FAST);_fdirty=0
def _borrow():
    with _lock:
        if _free.empty() and len(_engines)<WORKERS:
            _engines.append(chess.engine.SimpleEngine.popen_uci(shutil.which("stockfish") or "/usr/games/stockfish"))
            return _engines[-1]
    return _free.get()
def _over(b):  # a finished game: no moves to score. Mate counts as a 100-pawn win for the side that gave it.
    return {"legal":{},"eval":(0 if not b.is_checkmate() else (-100 if b.turn else 100))}
def evaluate(b):
    """-> {"legal":{uci:[san,loss in pawns]},"eval":White's view}. Loss is for the side to move."""
    if not b.legal_moves.count(): return _over(b)
    k=key(b)
    with _lock:
        if k in cache: return cache[k]
    b=chess.Board(k+" 0 1");e=_borrow()
    try: info=e.analyse(b,chess.engine.Limit(depth=12),multipv=b.legal_moves.count())
    finally: _free.put(e)
    sc=[(i["pv"][0],i["score"].relative.score(mate_score=10000)) for i in info]
    best=max(s for _,s in sc)
    r={"legal":{m.uci():[b.san(m),round((best-s)/100,2)] for m,s in sc},"eval":round((best if b.turn else -best)/100,2)}
    global _dirty
    with _lock:
        cache[k]=r;_dirty+=1
        if _dirty>=25: _save()
    return r
def evaluate_fast(b,wanted=()):
    """Like evaluate() but "legal" holds only the TOPK best moves plus the moves in `wanted` (SANs). The loss of a move is
    exact for the moves present; absent moves are worse than the TOPK-th. A fully evaluated position is returned as is."""
    global _fdirty
    if not b.legal_moves.count(): return _over(b)
    k=key(b)
    with _lock:
        if k in cache: return cache[k]
        f=fast.get(k)
    bb=chess.Board(k+" 0 1");mvs=[]
    for san in wanted:
        try: mvs.append(bb.parse_san(san))
        except ValueError: pass
    if f is None or any(m.uci() not in f["legal"] for m in mvs):
        e=_borrow()
        try:
            if f is None:
                info=e.analyse(bb,chess.engine.Limit(depth=12),multipv=min(TOPK,bb.legal_moves.count()))
                sc=[(i["pv"][0],i["score"].relative.score(mate_score=10000)) for i in info];best=max(s for _,s in sc)
                f={"eval":round((best if bb.turn else -best)/100,2),"best":best,"legal":{m.uci():[bb.san(m),round((best-s)/100,2)] for m,s in sc}}
            need=[m for m in mvs if m.uci() not in f["legal"]]
            if need:
                # score the asked-for moves together with the best move in ONE search: two separate searches disagree by
                # up to a pawn at depth 12, which made unsound moves look sound
                ref=bb.parse_uci(min(f["legal"],key=lambda u:f["legal"][u][1]))
                info=e.analyse(bb,chess.engine.Limit(depth=12),multipv=len(need)+1,root_moves=need+[ref])
                sc={i["pv"][0]:i["score"].relative.score(mate_score=10000) for i in info}
                for m in need:
                    if m in sc and ref in sc: f["legal"][m.uci()]=[bb.san(m),max(0,round((sc[ref]-sc[m])/100,2))]
        finally: _free.put(e)
        with _lock:
            fast[k]=f;_fdirty+=1
            if _fdirty>=25: _savef()
    return f
def prefetch_fast(items):
    """Evaluate (board, wanted SANs) pairs in parallel."""
    list(_pool.map(lambda x:evaluate_fast(*x),items))
def prefetch(boards):
    """Evaluate every uncached position in parallel."""
    todo={}
    with _lock:
        for b in boards:
            if key(b) not in cache: todo[key(b)]=b
    list(_pool.map(evaluate,todo.values()))
def best_san(e): return min(e["legal"].values(),key=lambda v:v[1])[0]
def close():
    with _lock:
        if _dirty: _save()
        if _fdirty: _savef()
    for e in _engines:
        try: e.close()  # terminates the process directly; quit() can hang when this runs from the exit hook
        except Exception: pass
    _engines.clear()
# threading's own exit hook runs before the interpreter waits on the engines' non-daemon threads; atexit would be too late
try: threading._register_atexit(close)
except AttributeError: atexit.register(close)
