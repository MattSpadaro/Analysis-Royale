"""Mede o tempo de cada tela com muitas partidas e a abertura em rede lenta. Requer playwright."""
import functools, http.server, json, pathlib, sys, threading, time
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else pathlib.Path(__file__).parent.parent); N = int(sys.argv[1]) if len(sys.argv) > 1 else 3000
src = [b for b in json.loads((ROOT / "data/tops.json").read_text("utf8"))["battles"]]
def fake(n):
    out = []
    for i in range(n):
        b = {k: v for k, v in src[i % len(src)].items() if k not in "pg"}; day = i // 12; m = (i % 12) * 5
        b["t"] = time.strftime("%Y%m%dT%H%M%S.000Z", time.gmtime(1798560000 - day * 86400 - m * 60)); b["o"] += str(i); b["m"] = "Ranqueada" if i % 3 else "Troféus"; out.append(b)
        b["md"] = src[(i % 40) * 7]["md"]
    return out
DATA = dict(tag="2PP", nome="Teste", at="2026-12-29T18:00:00Z", battles=fake(N))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
U = f"http://127.0.0.1:{srv.server_port}/"; api = []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-proxy-server"]); c = b.new_context(viewport=dict(width=390, height=800), locale="pt-BR", timezone_id="America/Sao_Paulo"); g = c.new_page()
    g.on("pageerror", lambda e: print("ERRO", e)); g.route("**fonts.g*/**", lambda r: r.abort()); g.route("**api-assets**", lambda r: r.abort())
    def rep(r):
        time.sleep(1); body = DATA; api.append(r.request.url)
        if "depois=" in r.request.url:
            t = r.request.url.split("depois=")[1]; body = {**DATA, "battles": [x for x in DATA["battles"] if x["t"] >= t]}
        r.fulfill(json=body if "/p/" in r.request.url else dict(contas=[]), headers={"access-control-allow-origin": "*"})
    g.route("https://api.analysis-royale.workers.dev/**", rep)
    g.add_init_script("""new MutationObserver((_,o)=>{const m=document.getElementById('wr');if(m&&m.textContent){window.aberta=Math.round(performance.now());o.disconnect()}}).observe(document,{subtree:true,childList:true,attributes:true})""")
    cd = c.new_cdp_session(g); cd.send("Emulation.setCPUThrottlingRate", {"rate": 4})
    cd.send("Network.enable"); cd.send("Network.emulateNetworkConditions", {"offline": False, "latency": 150, "downloadThroughput": 1.6e6 / 8 * 5, "uploadThroughput": 1e6})
    for n in ("primeira abertura", "segunda abertura"):
        g.goto(U + "?p=2PP", wait_until="commit"); g.wait_for_selector("#wr:visible", timeout=120000); print(n, g.evaluate("window.aberta"), "ms")
        g.wait_for_selector("#ntop:visible", timeout=120000); g.wait_for_timeout(2500)
    for h in ("partidas", "cartas", "decks", "tops", "resumo"):
        print(h, g.evaluate("""h=>new Promise(r=>{const t=performance.now();location.hash=h;addEventListener('hashchange',()=>{document.body.offsetHeight;setTimeout(()=>r(Math.round(performance.now()-t)+' ms'))},{once:true})})""", h))
    g.unroute_all(behavior="ignoreErrors"); print("pedidos ao servidor:", [u.split("/p/")[-1] for u in api])
