"""Fluxo de colar a tag, com o servidor simulado e partidas reais. Requer playwright."""
import functools, http.server, json, pathlib, shutil, sys, tempfile, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).parent.parent; OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
D = pathlib.Path(tempfile.mkdtemp()); shutil.copytree(ROOT, D / "s", ignore=shutil.ignore_patterns(".git", "node_modules", "server"))
API = json.loads((ROOT / "data/config.json").read_text("utf8"))["api"]
(D / "s/data/indice.json").write_text('[{"tag":"YP9GLURRP","nome":"DanDrimmic","n":1}]')
top = json.loads((ROOT / "data/tops.json").read_text("utf8"))["battles"]; p1 = top[0]["p"]; mine = [{k: v for k, v in b.items() if k not in "pg"} for b in top if b["p"] == p1]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(D / "s"))); threading.Thread(target=srv.serve_forever, daemon=True).start()
U = f"http://127.0.0.1:{srv.server_port}/"; mode = {"down": False}
def api(r):
    t = r.request.url.rsplit("/", 1)[1].split("?")[0]; h = {"access-control-allow-origin": "*"}
    if mode["down"]: return r.abort()
    if t == "contas": return r.fulfill(json=dict(contas=[dict(tag="2PP", nome="Amigo <b>x</b>"), dict(tag="YP9GLURRP", nome="DanDrimmic")]), headers=h)
    if t == "2PP": return r.fulfill(json=dict(tag=t, nome='Amigo <b>x</b>', at="2026-12-29T15:00:00Z", battles=mine), headers=h)
    if t == "YP9GLURRP": return r.fulfill(json=dict(tag=t, nome="DanDrimmic", at="2026-12-29T15:00:00Z", battles=[]), headers=h)
    if t == "888": return r.fulfill(json=dict(tag=t, nome="Vazio", at="2026-12-29T15:00:00Z", battles=[]), headers=h)
    r.fulfill(status=404, json=dict(erro="Não existe jogador com essa tag."), headers=h)
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-proxy-server"]); g = b.new_context(viewport=dict(width=390, height=800), color_scheme="dark", timezone_id="America/Sao_Paulo", locale="pt-BR").new_page()
    err = []; g.on("pageerror", lambda e: err.append(str(e))); g.route("**fonts.g*/**", lambda r: r.abort()); g.route(API + "/**", api)
    g.goto(U); g.wait_for_selector("#hi:visible"); assert not g.is_visible("nav"); g.wait_for_selector("#hil .op"); assert g.locator("#hil .op").count() == 2
    if OUT: g.screenshot(path=str(OUT / "hi.png"))
    A = "#hi [role=alert]"; go = lambda t: (g.fill("#hitag", t), g.click("#hi form button"), g.wait_for_timeout(300))
    go("#abc123"); assert "não parece certa" in g.inner_text(A)
    go("#999"); assert "Não existe" in g.inner_text(A), g.inner_text(A)
    mode["down"] = True; go("2PP"); assert "Sem conexão" in g.inner_text(A); mode["down"] = False
    go(" #2pp "); g.wait_for_selector("#main:visible"); assert g.inner_text("#who") == "Amigo <b>x</b>" and "p=2PP" in g.url; print("amigo", g.inner_text("#wr"), g.inner_text("#rc"))
    g.goto(U); g.wait_for_selector("#hi:visible"); g.wait_for_selector("#hil .op"); assert g.inner_text("#hil .op >> nth=0").startswith("Amigo"), "a última conta vem primeiro"; g.click("#hil .op >> nth=0"); g.wait_for_selector("#main:visible")
    g.click("#acc"); g.wait_for_timeout(300)
    if OUT: g.screenshot(path=str(OUT / "contas.png"))
    g.fill("#actag", "YP9GLURRP"); g.click("#shc form button"); g.wait_for_url("**p=YP9GLURRP"); g.wait_for_selector("#main:visible"); assert g.inner_text("#who") == "DanDrimmic"; print("dan", g.inner_text("#rc"))
    mode["down"] = True; g.reload(); g.wait_for_selector("#main:visible"); mode["down"] = False
    g.evaluate("localStorage.clear()"); g.goto(U); g.click("#hil .op >> text=DanDrimmic"); g.wait_for_url("**p=YP9GLURRP"); g.wait_for_selector("#main:visible")
    g.goto(U + "?p=999"); g.wait_for_selector("#hi:visible"); assert "Não existe" in g.inner_text(A); g.wait_for_selector("#hil .op"); assert "999" not in g.inner_text("#hil")
    g.goto(U + "?p=888"); g.wait_for_selector("#none:visible"); assert "Nenhuma partida guardada" in g.inner_text("#none")
    assert not err, err
print("OK")
