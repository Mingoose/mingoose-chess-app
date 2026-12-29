#!/usr/bin/env python3
"""Local server for Mingoose Chess:  python3 serve.py [port]   (default 8000), then open http://localhost:8000
Serves the static site in dist/ only (the app on /, /practice, /repertoire, /explore, /review, its css/js/data files and engine/; never .env, the caches or the scripts) and listens on 127.0.0.1 only.
Also runs "add this line to my repertoire" jobs for Game review (one at a time):
  1. pick the opening file whose start position the line passes through (same side), or create a new opening from the first moves;
  2. run discover.py from the end of the line (the Lichess explorer + Stockfish) to expand it;
  3. merge the rows into openings/<id>.txt (backup of the previous file in jobs/), run names.py, run build.py.
API (needs the header X-Mingoose: 1, which a cross-site page cannot send without a CORS preflight we never answer):
  GET /api/ping   POST /api/extend {side, moves:[SAN], opening|null}   GET /api/job?id=<id>"""
import chess, glob, http.server, json, os, re, shutil, subprocess, sys, threading, time, urllib.parse, uuid

ROOT = os.path.dirname(os.path.abspath(__file__))
os.chdir(ROOT)
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
HOSTS = {f"localhost:{PORT}", f"127.0.0.1:{PORT}"}
SAN = re.compile(r"^[A-Za-z0-9=+#\-]{2,10}$")
k4 = lambda b: " ".join(b.fen().split()[:4])
JOBS, QUEUE, CV = {}, [], threading.Condition()


# ---------- opening files
def read_opening(path):
    head, _, body = open(path).read().partition("\n---\n")
    h = dict(l.split(": ", 1) for l in head.split("\n") if ": " in l)
    return h, [l for l in body.split("\n") if l.strip()]

def write_opening(path, h, rows):
    head = "".join(f"{k}: {h[k]}\n" for k in ("name", "base", "side") if k in h)
    tmp = path + ".tmp"
    open(tmp, "w").write(head + "---\n" + "\n".join(rows) + "\n")
    os.replace(tmp, path)

def board_after(moves):
    b = chess.Board()
    for m in moves: b.push_san(m)
    return b


# ---------- request validation
def validate(d):
    side, moves, want = d.get("side"), d.get("moves"), d.get("opening")
    if not isinstance(d.get("depth", 4), int) or not 1 <= d.get("depth", 4) <= 6: raise ValueError("bad depth")
    if side not in ("white", "black"): raise ValueError("bad side")
    if not isinstance(moves, list) or not 1 <= len(moves) <= 60 or not all(isinstance(m, str) and SAN.match(m) for m in moves):
        raise ValueError("bad moves")
    if want is not None and not (isinstance(want, str) and re.fullmatch(r"[a-z0-9-]{1,60}", want)): raise ValueError("bad opening")
    b, keys = chess.Board(), []
    keys.append(k4(b))
    for m in moves:
        try: b.push_san(m)
        except ValueError: raise ValueError("illegal move " + m)
        keys.append(k4(b))
    return side, moves, want, b, keys


# ---------- the job
def find_opening(side, keys, want):
    """Openings of this side whose start position the line passes through -> (id, header, rows, j) with j = ply where it starts."""
    cands = []
    for f in sorted(glob.glob("openings/*.txt")):
        oid = os.path.basename(f)[:-4]
        h, rows = read_opening(f)
        if h.get("side", "white") != side: continue
        st = k4(board_after(h["base"].split()))
        if st in keys: cands.append((oid, h, rows, keys.index(st)))
    if not cands: return None
    for c in cands:
        if c[0] == want: return c
    return max(cands, key=lambda c: c[3])  # the most specific one

def new_opening(side, moves):
    nb = min(2 if side == "white" else 1, len(moves))
    base, b, mv = moves[:nb], chess.Board(), []
    for m in base:
        x = b.parse_san(m); mv.append(x); b.push(x)
    name = ("White: " if side == "white" else "Black vs ") + chess.Board().variation_san(mv)
    oid = side[0] + "-" + "-".join(re.sub(r"[^a-z0-9]", "", m.lower()) for m in base)
    n, base_id = 1, oid
    while os.path.exists(f"openings/{oid}.txt"):
        n += 1; oid = f"{base_id}-{n}"
    h = {"name": name, "base": " ".join(base)}
    if side == "black": h["side"] = "black"
    return oid, h, [], nb

def run_job(job):
    times = job.setdefault("times", [])
    def stage(s):
        now = time.time()
        if times: times[-1].append(round(now - times[-1][2]))  # [stage, start, start, secs]
        job["stage"] = s; times.append([s, round(now - job["t0"]), now])
    side, moves, want, board, keys = validate(job["req"])
    stage("Choosing an opening")
    c = find_opening(side, keys, want)
    oid, h, rows, j = c if c else new_opening(side, moves)
    rel = moves[j:]
    conts = [""]
    if not board.is_game_over():
        stage("Expanding the line with Stockfish and the Lichess explorer")
        os.makedirs("jobs", exist_ok=True)
        tmp = f"jobs/{job['id']}.txt"
        r = subprocess.run([sys.executable, "discover.py", "job-" + job["id"], "x", " ".join(moves), "--side", side, "--depth", str(job["req"].get("depth", 4)),
                            "--white-depth", "0", "--out", tmp, "--force"], capture_output=True, text=True, timeout=3600)
        if r.returncode: raise RuntimeError("discover.py failed: " + (r.stderr.strip().splitlines() or ["?"])[-1])
        conts = open(tmp).read().partition("\n---\n")[2].split("\n")[:-1] or [""]
    stage("Merging into " + h["name"])
    path = f"openings/{oid}.txt"
    if os.path.exists(path): shutil.copy(path, f"jobs/{job['id']}-{oid}.bak")
    have, added = set(rows), 0
    for cont in conts:
        row = " ".join(rel + cont.split())
        if row and row not in have: have.add(row); rows.append(row); added += 1
    if not rel and not added: raise RuntimeError("nothing to add: the line ends at the opening's start")
    write_opening(path, h, rows)
    stage("Looking up opening names")
    subprocess.run([sys.executable, "names.py", "6"], capture_output=True, text=True, timeout=1200)  # optional: fine if it fails
    stage("Rebuilding the page (engine checks on the new positions)")
    r = subprocess.run([sys.executable, "build.py"], capture_output=True, text=True, timeout=3600)
    if r.returncode: raise RuntimeError("build.py failed: " + (r.stderr.strip().splitlines() or ["?"])[-1])
    checks = [l for l in r.stdout.splitlines() if l.startswith(f"CHECK {oid} ")]
    stage("done")
    job["result"] = {"opening": oid, "name": h["name"], "rel": rel, "added": added, "checks": checks, "times": [[t[0], t[3]] for t in times[:-1]]}
    print("job", job["id"], oid, added, "rows", job["result"]["times"], flush=True)

def worker():
    while True:
        with CV:
            while not QUEUE: CV.wait()
            job = QUEUE.pop(0)
        job["state"], job["t0"] = "running", time.time()
        try: run_job(job); job["state"] = "done"
        except Exception as e: job["state"], job["error"] = "error", str(e)


# ---------- HTTP
PAGES = {"/", "/practice", "/repertoire", "/explore", "/review"}  # all answered with index.html; app.js routes on the path
STATIC = re.compile(r"/(?:style\.css|pieces\.css|app\.js|mine\.js|cloud\.js|supabase\.js|favicon\.svg|favicon-32\.png|apple-touch-icon\.png)|/data/[\w\-]+\.js|/engine/[\w.\-]+|/licenses/[\w.\-]+")
class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=os.path.join(ROOT, "dist"), **k)
    def end_headers(self): self.send_header("Cache-Control", "no-cache"); super().end_headers()
    def log_message(self, *a): pass
    def _host_ok(self): return self.headers.get("Host", "") in HOSTS
    def _api_ok(self):
        o = self.headers.get("Origin")
        return self._host_ok() and self.headers.get("X-Mingoose") == "1" and (not o or o.split("//", 1)[-1] in HOSTS)
    def _json(self, code, obj):
        b = json.dumps(obj).encode()
        self.send_response(code); self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(b)))
        self.send_header("Cache-Control", "no-store"); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        if u.path.startswith("/api/"):
            if not self._api_ok(): return self._json(403, {"error": "forbidden"})
            if u.path == "/api/ping": return self._json(200, {"ok": True})
            if u.path == "/api/job":
                j = JOBS.get(urllib.parse.parse_qs(u.query).get("id", [""])[0])
                if not j: return self._json(404, {"error": "no such job"})
                t = j.get("t0")
                return self._json(200, {"state": j["state"], "stage": j.get("stage", "Waiting in the queue"), "secs": int(time.time() - t) if t else 0,
                                        "result": j.get("result"), "error": j.get("error")})
            return self._json(404, {"error": "unknown"})
        if not self._host_ok(): return self.send_error(403)
        p = u.path.rstrip("/") or "/"
        if p in PAGES or p == "/index.html": self.path = "/index.html"
        elif STATIC.fullmatch(p): self.path = p
        else: return self.send_error(404)
        super().do_GET()
    def do_POST(self):
        if self.path != "/api/extend": return self._json(404, {"error": "unknown"})
        if not self._api_ok(): return self._json(403, {"error": "forbidden"})
        n = int(self.headers.get("Content-Length") or 0)
        if not 0 < n < 20000: return self._json(400, {"error": "bad size"})
        try:
            req = json.loads(self.rfile.read(n)); validate(req)
        except (ValueError, TypeError, AttributeError) as e: return self._json(400, {"error": str(e)})
        job = {"id": uuid.uuid4().hex[:12], "state": "queued", "req": req}
        JOBS[job["id"]] = job
        with CV: QUEUE.append(job); CV.notify()
        self._json(200, {"id": job["id"]})

if __name__ == "__main__":
    threading.Thread(target=worker, daemon=True).start()
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print(f"Mingoose Chess on http://localhost:{PORT}  (Ctrl-C to stop)")
    try: srv.serve_forever()
    except KeyboardInterrupt: pass
