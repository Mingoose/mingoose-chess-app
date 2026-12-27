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
    for f in ("style.css", "app.js"): shutil.copy(f"src/{f}", f"{D}/{f}")
    shutil.copy("node_modules/chessground/assets/chessground.cburnett.css", f"{D}/pieces.css")
    for f in ("node_modules/stockfish/bin/stockfish-19-lite-single.js", "node_modules/stockfish/bin/stockfish-19-lite-single.wasm", "node_modules/chess.js/dist/esm/chess.js"):
        shutil.copy(f, f"{D}/engine/" + os.path.basename(f))
    os.makedirs(f"{D}/licenses", exist_ok=True)  # licence texts and notices, linked from the footer (GPL asks for them to travel with the files)
    for src, name in (("LICENSE", "LICENSE.txt"), ("THIRD_PARTY_NOTICES.md", "THIRD_PARTY_NOTICES.txt"), ("node_modules/stockfish/Copying.txt", "stockfish-COPYING.txt"), ("node_modules/chess.js/LICENSE", "chess.js-LICENSE.txt")):
        shutil.copy(src, f"{D}/licenses/{name}")
    order = json.load(open(f"{D}/data/order.json"))
    tags = "\n".join(f'<script src="{BASE}/data/{i}.js?v={h(f"{D}/data/{i}.js")}"></script>' for i in order)
    if BASE: tags = f'<script>window.MG_BASE="{BASE}"</script>\n' + tags
    html = open("src/index.html").read().replace("<!--DATA-->", tags)
    html = re.sub(r'href="(pieces|style)\.css\?v=__[\w.]+__"', lambda m: f'href="{BASE}/{m[1]}.css?v={h(f"{D}/{m[1]}.css")}"', html)
    html = html.replace('src="app.js?v=__app.js__"', f'src="{BASE}/app.js?v={h(f"{D}/app.js")}"')
    html = html.replace("__BASE__", BASE)
    open(f"{D}/index.html", "w").write(html)
    shutil.copy(f"{D}/index.html", f"{D}/404.html")  # static hosts (GitHub Pages) serve this for /practice etc.; Netlify/Cloudflare use _redirects
    open(f"{D}/_redirects", "w").write("/*  /index.html  200\n"); open(f"{D}/.nojekyll", "w").write("")
    print("dist/ ready:", ", ".join(order), "|", sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(D) for f in fs) // 1024, "KB")
if __name__ == "__main__": main()
