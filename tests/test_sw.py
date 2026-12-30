"""Service worker: abre sem internet, não espera rede lenta, guarda as fontes e apaga versões velhas. Requer playwright."""
import functools, http.server, pathlib, threading, time
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).parent.parent; rede = {"espera": 0, "caiu": False}
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        time.sleep(rede["espera"])
        if rede["caiu"]: return self.connection.close()
        try: super().do_GET()
        except (BrokenPipeError, ConnectionResetError): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
U = f"http://127.0.0.1:{srv.server_port}/"; fontes = []
def fora(r):
    if "fonts.googleapis" not in r.request.url: return r.abort()
    fontes.append(r.request.url); r.fulfill(body="/* fonte */", headers={"access-control-allow-origin": "*", "content-type": "text/css"})
with sync_playwright() as p:
    c = p.chromium.launch(args=["--no-proxy-server"]).new_context(locale="pt-BR"); c.route(lambda u: "127.0.0.1" not in u, fora); g = c.new_page()
    g.goto(U + "manifest.webmanifest"); g.evaluate("caches.open('app-0')")
    g.goto(U); g.wait_for_selector("#hi:visible"); g.evaluate("navigator.serviceWorker.ready.then(() => navigator.serviceWorker.controller || new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r))).then(() => 0)"); g.wait_for_timeout(500)
    assert "app-0" not in g.evaluate("caches.keys()"), "versão velha ficou"
    g.goto(U + "?p=YP9GLURRP"); g.wait_for_timeout(800); n = len(fontes); g.reload(); g.wait_for_timeout(500); assert len(fontes) == n and n, ("a folha de fontes não ficou guardada", fontes)
    assert g.evaluate("document.getElementById('fontes').media") == "all"
    rede["espera"] = 8; t = time.time(); g.goto(U, wait_until="commit"); t = time.time() - t; assert 2.5 < t < 6, f"rede lenta: abriu em {t:.1f} s"; rede["espera"] = 0
    rede["caiu"] = True; g.goto(U + "?p=2PP"); g.wait_for_selector("#hi:visible")
print(f"OK, rede lenta abre em {t:.1f} s")
