"""Assembles the static site in dist/ from src/ (index.html, style.css, app.js), the per-opening data files that build.py
wrote to dist/data/, the Stockfish and chess.js files from node_modules and the piece art. Every file gets a content hash
(?v=...) so a browser re-downloads only what changed. UI-only rebuild (no engine work): python3 bundle.py"""
import hashlib, json, os, re, shutil
HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE)
D = "dist"
BASE = os.environ.get("BASE", "").rstrip("/")  # "" at a domain root; "/mingoose-chess-app" for a GitHub project site
def h(path): return hashlib.sha1(open(path, "rb").read()).hexdigest()[:8]
def main():
    os.makedirs(f"{D}/data", exist_ok=True); os.makedirs(f"{D}/engine", exist_ok=True)
    for f in ("style.css", "app.js", "mine.js", "cloud.js", "favicon.svg", "favicon-32.png", "apple-touch-icon.png"):
        if os.path.exists(f"src/{f}"): shutil.copy(f"src/{f}", f"{D}/{f}")
    cfg = json.load(open("config.json")) if os.path.exists("config.json") else None  # {"url","key"}: the public Supabase URL and publishable key; absent = no accounts
    if cfg: shutil.copy("node_modules/@supabase/supabase-js/dist/umd/supabase.js", f"{D}/supabase.js")
    elif os.path.exists(f"{D}/supabase.js"): os.remove(f"{D}/supabase.js")
    shutil.copy("node_modules/chessground/assets/chessground.cburnett.css", f"{D}/pieces.css")
    for f in ("node_modules/stockfish/bin/stockfish-19-lite-single.js", "node_modules/stockfish/bin/stockfish-19-lite-single.wasm", "node_modules/chess.js/dist/esm/chess.js"):
        shutil.copy(f, f"{D}/engine/" + os.path.basename(f))
    os.makedirs(f"{D}/licenses", exist_ok=True)  # licence texts and notices, linked from the footer (GPL asks for them to travel with the files)
    for src, name in (("LICENSE", "LICENSE.txt"), ("THIRD_PARTY_NOTICES.md", "THIRD_PARTY_NOTICES.txt"), ("node_modules/stockfish/Copying.txt", "stockfish-COPYING.txt"), ("node_modules/chess.js/LICENSE", "chess.js-LICENSE.txt"), ("node_modules/@supabase/supabase-js/LICENSE", "supabase-js-LICENSE.txt")):
        shutil.copy(src, f"{D}/licenses/{name}")
    order = json.load(open(f"{D}/data/order.json"))
    tags = "\n".join(f'<script src="{BASE}/data/{i}.js?v={h(f"{D}/data/{i}.js")}"></script>' for i in order)
    pre = (f'<script>window.MG_BASE="{BASE}"</script>\n' if BASE else "") + (f'<script>window.MG_SB={json.dumps(cfg)}</script>\n' if cfg else "")
    tags = pre + tags
    html = open("src/index.html").read().replace("<!--DATA-->", tags)
    html = re.sub(r'href="(pieces|style)\.css\?v=__[\w.]+__"', lambda m: f'href="{BASE}/{m[1]}.css?v={h(f"{D}/{m[1]}.css")}"', html)
    for f in ("app.js", "mine.js", "cloud.js"): html = html.replace(f'src="{f}?v=__{f}__"', f'src="{BASE}/{f}?v={h(f"{D}/{f}")}"')
    for f in ("favicon.svg", "favicon-32.png", "apple-touch-icon.png"):
        html = html.replace(f'href="{f}?v=__{f}__"', f'href="{BASE}/{f}?v={h(f"{D}/{f}")}"' if os.path.exists(f"{D}/{f}") else 'data-none')
    html = html.replace("<!--SB-->", f'<script src="{BASE}/supabase.js?v={h(f"{D}/supabase.js")}"></script>' if cfg else "")
    html = html.replace("__BASE__", BASE)
    open(f"{D}/index.html", "w").write(html)
    shutil.copy(f"{D}/index.html", f"{D}/404.html")  # static hosts (GitHub Pages) serve this for /practice etc.; Netlify/Cloudflare use _redirects
    open(f"{D}/_redirects", "w").write("/*  /index.html  200\n"); open(f"{D}/.nojekyll", "w").write("")
    print("dist/ ready:", ", ".join(order), "|", sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(D) for f in fs) // 1024, "KB")
if __name__ == "__main__": main()
