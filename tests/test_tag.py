"""Fluxo de colar a tag, com o servidor simulado e partidas reais. Requer playwright."""
import functools, http.server, json, os, pathlib, shutil, sys, tempfile, threading, time
from playwright.sync_api import sync_playwright
from pacote import ficha
ROOT = pathlib.Path(__file__).parent.parent; OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
D = pathlib.Path(tempfile.mkdtemp()); shutil.copytree(ROOT, D / "s", ignore=shutil.ignore_patterns(".git", "node_modules", "server"))
API = json.loads((ROOT / "data/config.json").read_text("utf8"))["api"]
(D / "s/data/indice.json").write_text('[{"tag":"YP9GLURRP","nome":"DanDrimmic","n":1}]')
top = json.loads((ROOT / "data/tops.json").read_text("utf8"))["battles"]; p1 = top[0]["p"]; mine = [{k: v for k, v in b.items() if k not in "pg"} for b in top if b["p"] == p1]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(D / "s"))); threading.Thread(target=srv.serve_forever, daemon=True).start()
U = f"http://127.0.0.1:{srv.server_port}/"; mode = {"down": False}; pedidos = []
AMIGO = ficha("2PP", "Amigo <b>x</b>", mine)
def api(r):
    t = r.request.url.rsplit("/", 1)[1].split("?")[0]; h = {"access-control-allow-origin": "*"}
    if mode["down"]: return r.abort()
    if "/j/" in r.request.url: pedidos.append(t)
    if t == "contas": return r.fulfill(json=dict(contas=[dict(tag="2PP", nome="Amigo <b>x</b>"), dict(tag="YP9GLURRP", nome="DanDrimmic")]), headers=h)
    if t == "2PP": return r.fulfill(json=AMIGO, headers=h)
    if t == "YP9GLURRP": return r.fulfill(json=ficha(t, "DanDrimmic", []), headers=h)
    if t == "888": return r.fulfill(json=ficha(t, "Vazio", []), headers=h)
    r.fulfill(status=404, json=dict(erro="Não existe jogador com essa tag."), headers=h)
def titulo(g):
    g.wait_for_selector("#dlg:visible"); t = g.inner_text("#sht"); g.wait_for_timeout(210); g.click("#shx"); g.wait_for_selector("#dlg", state="hidden"); g.wait_for_timeout(210); return t
with sync_playwright() as p:
    op = dict(service_workers="block", viewport=dict(width=390, height=800), color_scheme="dark", timezone_id="America/Sao_Paulo", locale="pt-BR")
    # o WebKit do playwright esquece o Cache Storage a cada página numa janela temporária; com perfil em disco, guarda
    b = p.webkit.launch_persistent_context(tempfile.mkdtemp(), **op) if os.environ.get("NAVEGADOR") == "webkit" else p.chromium.launch(args=["--no-proxy-server"]).new_context(**op)
    g = b.new_page()
    err = []; g.on("pageerror", lambda e: err.append(str(e))); g.route("**fonts.g*/**", lambda r: r.abort()); g.route(API + "/**", api)
    g.goto(U); g.wait_for_selector("#hi:visible"); assert not g.is_visible("nav"); g.wait_for_selector("#hil .op"); assert g.locator("#hil .op").count() == 2 + len(json.loads((ROOT / "data/jogadores.json").read_text("utf8")))
    if OUT: g.screenshot(path=str(OUT / "hi.png"))
    A = "#hi [role=alert]"; go = lambda t: (g.fill("#hitag", t), g.click("#hi form button"), g.wait_for_timeout(300))
    go("#abc123"); assert "não parece certa" in g.inner_text(A)
    go("#999"); assert "Não existe" in g.inner_text(A), g.inner_text(A)
    mode["down"] = True; go("2PP"); assert "Sem conexão" in g.inner_text(A); mode["down"] = False
    pedidos.clear(); go(" #2pp "); g.wait_for_selector("#main:visible"); g.wait_for_timeout(300); assert pedidos == ["2PP"], ("colar a tag baixa uma vez só", pedidos); assert g.inner_text("#who") == "Amigo <b>x</b>" and "p=2PP" in g.url; print("amigo", g.inner_text("#wr"), g.inner_text("#rc"))
    # um botão do Resumo abre a lista dele mesmo depois de a aba Decks criar as suas
    g.click("#fato [data-l] >> nth=0"); antes = titulo(g); assert antes.startswith("Contra"), antes
    for h in ("decks", "resumo"): g.evaluate(f"location.hash='{h}'"); g.wait_for_timeout(100)
    g.click("#fato [data-l] >> nth=0"); assert titulo(g) == antes
    # as barras do gráfico de horas funcionam pelo teclado
    g.click('nav a[href="#desculpas"]'); g.click('#dt [data-d=habitos]'); g.wait_for_timeout(200)
    for tecla in ("Enter", " "):
        barra = g.locator("#hrs [role=button]").first; rotulo = barra.get_attribute("aria-label"); barra.focus(); g.keyboard.press(tecla); assert rotulo.startswith(titulo(g)), rotulo
    g.goto(U); g.wait_for_selector("#hi:visible"); g.wait_for_selector("#hil .op"); assert g.inner_text("#hil .op >> nth=0").startswith("Amigo"), "a última conta vem primeiro"; g.click("#hil .op >> nth=0"); g.wait_for_selector("#main:visible")
    g.click("#acc"); g.wait_for_timeout(300)
    if OUT: g.screenshot(path=str(OUT / "contas.png"))
    g.fill("#actag", "YP9GLURRP"); g.click("#shc form button"); g.wait_for_url("**p=YP9GLURRP"); g.wait_for_selector("#main:visible"); assert g.inner_text("#who") == "DanDrimmic"; print("dan", g.inner_text("#rc"))
    mode["down"] = True; g.reload(); g.wait_for_selector("#main:visible"); mode["down"] = False
    g.evaluate("localStorage.clear()"); g.goto(U); g.click("#hil .op >> text=DanDrimmic"); g.wait_for_url("**p=YP9GLURRP"); g.wait_for_selector("#main:visible")
    g.goto(U + "?p=999"); g.wait_for_selector("#hi:visible"); assert "Não existe" in g.inner_text(A); g.wait_for_selector("#hil .op"); assert "999" not in g.inner_text("#hil")
    g.goto(U + "?p=888"); g.wait_for_selector("#none:visible"); assert "Nenhuma partida guardada" in g.inner_text("#none")
    # primeira abertura: o arquivo de partidas antigas chega antes do servidor e não pode aparecer sozinho
    velhas = [{**b, "t": None, "o": "Antigo %d" % i} for i, b in enumerate(mine[:4])]; (D / "s/data/p").mkdir(exist_ok=True)
    (D / "s/data/indice.json").write_text('[{"tag":"2PP","nome":"Amigo","n":1}]'); (D / "s/data/p/2PP.antigas.json").write_text(json.dumps(dict(at="2026-12-01T00:00:00Z", nome="Amigo", battles=velhas)))
    def lento(r): time.sleep(1.2); api(r)
    g.goto(U); g.evaluate("caches.delete('dados').then(() => localStorage.clear())"); g.route("**/j/2PP*", lento)
    g.add_init_script("window.vistos = []; new MutationObserver(() => { const t = document.getElementById('rc')?.innerText; if (t && vistos.at(-1) !== t) vistos.push(t) }).observe(document, { subtree: true, childList: true })")
    g.goto(U + "?p=2PP"); g.wait_for_selector("#wr:visible"); g.wait_for_timeout(500); vistos = g.evaluate("vistos.map(t => t.match(/\\d+/g).reduce((a, n) => a + +n, 0))"); assert min(vistos) >= len(mine), ("pintou só as antigas", vistos); g.click("#prs [data-pr='']"); assert sum(int(x.split()[0]) for x in g.inner_text("#rc").split("\n") if x.strip()) == len(mine) + 4
    g.evaluate("caches.delete('dados')"); mode["down"] = True; g.unroute("**/j/2PP*"); g.goto(U + "?p=2PP"); g.wait_for_selector("#wr:visible"); assert g.evaluate("vistos.at(-1).match(/\\d+/g).reduce((a, n) => a + +n, 0)") == 4, "sem servidor, as antigas aparecem"; mode["down"] = False
    # o aparelho guarda 12 fichas; as contas da pessoa ficam, o formato antigo some
    g.evaluate("""async () => { localStorage.setItem('contas', JSON.stringify([{ tag: '2PP', nome: 'x' }])); localStorage.setItem('fichas', '[]'); const c = await caches.open('dados');
      for (let i = 0; i < 20; i++) await c.put('%s/f3/QQ' + '0289PYLQGR'[i %% 10] + (i > 9 ? '2' : '0'), new Response('{}')); await c.put('%s/f3/2PP', new Response('{}')); await c.put('%s/f2/ABC', new Response('{}')) }""" % (API, API, API))
    g.goto(U + "?p=YP9GLURRP"); g.wait_for_timeout(1200); K = g.evaluate("caches.open('dados').then(c => c.keys()).then(k => k.map(x => x.url))")
    assert sum("/f3/" in u for u in K) in (12, 13) and not any("/f2/" in u for u in K) and any(u.endswith("/f3/YP9GLURRP") for u in K) and any(u.endswith("/f3/2PP") for u in K), K
    assert not err, err
print("OK")
