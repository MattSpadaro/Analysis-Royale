"""O que o app conta sobre o uso: o que sai, o que nunca sai, o desligar e a página dos números. Requer playwright."""
import functools, http.server, json, os, pathlib, re, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(os.environ.get("SITE", pathlib.Path(__file__).parent.parent))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
U = f"http://127.0.0.1:{srv.server_port}/"
# guarda o que iria para o servidor e deixa o teste fingir que a pessoa saiu do app
ESPIAO = """(() => { window.enviados = []; navigator.sendBeacon = (u, t) => { enviados.push([u, t]); return true };
  let fora = false; Object.defineProperty(document, 'hidden', { get: () => fora }); window.sai = v => { fora = v; document.dispatchEvent(new Event('visibilitychange')) } })()"""
with sync_playwright() as p:
    b = p.webkit.launch() if os.environ.get("NAVEGADOR") == "webkit" else p.chromium.launch(args=["--no-proxy-server"]); err = []
    def nova(uso):
        g = b.new_context(service_workers="block", viewport=dict(width=390, height=800), timezone_id="America/Sao_Paulo", locale="pt-BR").new_page()
        g.add_init_script(ESPIAO + (f"; localStorage.uso ??= '{uso}'" if uso is not None else ""))
        g.on("pageerror", lambda e: err.append(str(e))); g.route("**analysis-royale.workers.dev/**", lambda r: r.abort()); g.route("**fonts.g*/**", lambda r: r.abort())
        return g
    abre = lambda g: (g.goto(U + "?p=YP9GLURRP"), g.wait_for_selector("#wr:visible"), g.wait_for_timeout(300))
    pacotes = lambda g: [json.loads(t) for _, t in g.evaluate("enviados")]

    g = nova("1"); abre(g); g.mouse.wheel(0, 900); g.wait_for_timeout(1500)
    g.click('nav a[href="#cartas"]'); g.wait_for_timeout(1300); g.click('nav a[href="#desculpas"]'); g.click("#dt [data-d=habitos]"); g.click("#flt"); g.wait_for_timeout(300); g.click("#shx"); g.wait_for_timeout(400)
    g.evaluate("sai(true)"); um = pacotes(g); assert len(um) == 1, um; v = um[0]; e = v["e"]
    assert g.evaluate("enviados[0][0]") == json.loads((ROOT / "data/config.json").read_text())["uso"] + "/"
    for k in ("aba:resumo", "aba:cartas", "aba:desculpas", "parte:desculpas seu jeito", "folha:filtro", "troca:tocando"): assert e.get(k) == (2 if k == "troca:tocando" else 1), (k, e)
    assert e["tempo:resumo"] >= 1 and e["tempo:cartas"] >= 1 and 2 <= v["d"] <= 30 and v["m"] > 0, v
    assert any(k.startswith("visto:") for k in e) and any(k.startswith("toque:") for k in e), e
    texto = json.dumps(v, ensure_ascii=False); assert "YP9" not in texto and "Drimmic" not in texto, texto
    assert re.fullmatch("[0-9a-f]{16}", v["a"]) and v["c"] == "sua" and v["v"] in g.inner_text("footer")
    # voltou logo: continua a mesma visita, maior. Sem nada novo, nada sai.
    g.evaluate("sai(false)"); g.click('nav a[href="#meta"]'); g.wait_for_timeout(1100); g.evaluate("sai(true)"); g.evaluate("sai(true)")
    dois = pacotes(g); assert len(dois) == 2 and dois[1]["i"] == v["i"] and dois[1]["d"] > v["d"] and dois[1]["e"]["aba:meta"] == 1, dois
    # recarregou: mesma visita; voltou depois de 31 minutos: outra visita, mesmo aparelho
    abre(g); g.evaluate("sai(true)"); tres = pacotes(g)[-1]; assert tres["i"] == v["i"] and tres["e"]["aba:cartas"] == 1
    g.evaluate("(() => { const h = Date.now; Date.now = () => h() + 31 * 6e4 })()"); g.evaluate("sai(false)"); g.click('nav a[href="#resumo"]'); g.wait_for_timeout(1100); g.evaluate("sai(true)")
    q = pacotes(g)[-1]; assert q["i"] != v["i"] and q["a"] == v["a"] and q["d"] < 60, q
    # erro vai limpo, sem endereço e sem tag
    g.evaluate("sai(false)"); g.evaluate("dispatchEvent(new ErrorEvent('error', { message: 'quebrou em https://x.y/?p=YP9GLURRP com #20G28RRV9P' }))"); g.evaluate("sai(true)")
    x = pacotes(g)[-1]["x"]; assert x and "TAG" in x[0] and "YP9" not in x[0] and "20G" not in x[0] and "http" not in x[0], x
    # profissional abre como qualquer conta, é contado como tal e não vira a conta do ícone
    g.goto(U + "?p=R90PRV0PY"); g.wait_for_timeout(600); assert "R90PRV0PY" not in (g.evaluate("localStorage.contas") or "")
    # desligou: apaga o código do aparelho e não manda mais nada
    abre(g); g.evaluate("document.querySelector('#cmo').click()"); g.click("#usb"); g.evaluate("enviados.length = 0"); g.click("#shx"); g.wait_for_timeout(300); g.click('nav a[href="#decks"]'); g.wait_for_timeout(1100); g.evaluate("sai(true)")
    assert g.evaluate("enviados.length") == 0 and g.evaluate("localStorage.aparelho") is None
    abre(g); g.evaluate("sai(true)"); assert g.evaluate("enviados.length") == 0, "a escolha vale na próxima visita"
    # robô de teste não entra na conta sozinho
    r = nova(None); abre(r); r.evaluate("sai(true)"); assert r.evaluate("enviados.length") == 0

    # página dos números, com somas de mentira e um nome malicioso
    s = lambda *n: [dict(nome=x, pessoas=2, visitas=3, n=7) for x in n]
    falso = dict(em="2027-01-02T02:00:00Z", dias=7, hoje=20820, parte=1, geral=dict(visitas=5, pessoas=2, seg=900, rapidas=1, abriu=800, comErro=1, meio=95), ativos=dict(hoje=1, semana=2, mes=2, novos=2),
                 retorno=dict(base1=2, volta1=1, base7=0, volta7=0, base30=0, volta30=0), porDia=[dict(dia=20819, visitas=2, pessoas=1, seg=9), dict(dia=20820, visitas=3, pessoas=2, seg=9)],
                 eventos=s("aba:resumo", "tempo:resumo", "visto:dg", "toque:vxn", "envio:", "folha:<img src=x onerror=alert(1)>"), erros=s("<b>x</b>"), hora=[dict(nome=22, pessoas=1, n=3)], **{k: s("a") for k in ("sistema", "navegador", "origem", "versao", "conta")}, instalado=[dict(nome=1, pessoas=1, n=2)])
    n = nova(None); n.route("**uso.analysis-royale**", lambda r: r.fulfill(status=200, content_type="application/json", headers={"access-control-allow-origin": "*"}, body=json.dumps(falso)))
    n.goto(U + "numeros.html"); n.wait_for_selector(".ns"); t = n.inner_text("body"); assert "1 min 35 s" in t and "O que mais te derruba" in t and "50%" in t, t[:400]
    assert n.evaluate("document.querySelectorAll('#tudo img, #tudo section b').length") == 0 and n.evaluate("document.documentElement.scrollWidth") <= 390
    n.screenshot(path="/tmp/s_numeros.png", full_page=True)
    assert not err, err
print("OK")
