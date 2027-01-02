"""Abre a página com os dados reais do repositório e percorre telas e filtros. Requer playwright."""
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
import os
ROOT = pathlib.Path(os.environ.get("SITE", pathlib.Path(__file__).parent.parent))
OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
U = f"http://127.0.0.1:{srv.server_port}/"
# nomes que a página criou em window, comparada com uma janela vazia do mesmo navegador
GLOBAIS = """() => { const f = document.createElement('iframe'); document.body.append(f); const limpa = new Set(Object.getOwnPropertyNames(f.contentWindow)); f.remove();
  return Object.getOwnPropertyNames(window).filter(n => !limpa.has(n) && !/^\\d+$|^__(playwright|pw)/.test(n)) }"""
with sync_playwright() as p:
    b = p.webkit.launch() if os.environ.get("NAVEGADOR") == "webkit" else p.chromium.launch(args=["--no-proxy-server"]); err = []
    for w, th in ((390, "dark"), (360, "light")):
        g = b.new_context(service_workers="block", viewport=dict(width=w, height=800), color_scheme=th, timezone_id="America/Sao_Paulo", locale="pt-BR").new_page()
        g.on("pageerror", lambda e: err.append(str(e))); g.route("**api.analysis-royale**", lambda r: r.abort()); g.route("**fonts.g*/**", lambda r: r.abort())
        # erro de política de segurança (CSP) só aparece no console
        g.on("console", lambda m: err.append(m.text) if "Content Security Policy" in m.text else None)
        g.goto(U + os.environ.get("QUERY", "?p=YP9GLURRP")); g.wait_for_selector("#ntop:visible"); g.wait_for_selector("#wr:visible")
        extras = g.evaluate(GLOBAIS); assert not extras, f"nomes vazaram para window: {extras}"
        for m in ("", "Ranqueada", "Troféus"):
            for n in ("s", "t", ""):
                g.click("#flt"); g.click(f'#shc [data-fm="{m}"]'); g.click(f'#shc [data-per="{n}"]'); g.wait_for_timeout(210); g.click("#shx"); g.wait_for_selector("#dlg", state="hidden"); g.wait_for_timeout(210)
                if w == 390: print(m or "Geral", n or "tudo", g.inner_text("#wr") if g.is_visible("#main") else "vazio", g.inner_text("#rc").strip())
                for h in ("contra", "jogo", "meta", "resumo"):
                    g.evaluate(f"location.hash='{h}'"); g.wait_for_timeout(30)
                    assert g.evaluate("document.documentElement.scrollWidth") <= w, (m, n, h, w)
        g.click("#flt"); g.click('#shc [data-fm=""]'); g.wait_for_timeout(210); g.click("#shx"); g.wait_for_timeout(300)
        # cada parte de cada aba desenha alguma coisa e cabe na tela
        for h, grupo in (("contra", "#ord"), ("jogo", "#jg"), ("meta", "#tm")):
            g.click(f'nav a[href="#{h}"]'); g.wait_for_timeout(700)
            for i in range(g.locator(grupo + " button").count()):
                g.click(f"{grupo} button >> nth={i}"); g.wait_for_timeout(120)
                assert len(g.inner_text(f"#v-{h}").strip()) > 60 and g.evaluate("document.documentElement.scrollWidth") <= w, (h, i, w)
        # endereço antigo leva para a aba nova, e o histórico abre em dois toques com filtro
        for antiga, nova in (("cartas", "contra"), ("decks", "jogo"), ("partidas", "jogo"), ("tops", "meta")):
            g.evaluate(f"location.hash='{antiga}'"); g.wait_for_timeout(60); assert g.is_visible(f"#v-{nova}"), antiga
        g.click('nav a[href="#jogo"]'); g.click("[data-hist]:visible"); g.wait_for_timeout(250); g.click("#shc [data-res=l]"); g.wait_for_timeout(100)
        assert g.locator("#shc .mt").count() == g.locator("#shc .mt .sc.l").count() > 0; g.click("#shc [data-res='']"); g.click("#shx"); g.wait_for_timeout(300)
        if OUT and w == 390:
            for h in ("resumo", "contra", "jogo", "meta"):
                g.evaluate(f"location.hash='{h}'"); g.wait_for_timeout(150); g.screenshot(path=str(OUT / f"{h}.png"), full_page=h != "contra")
            for t in ("mundo", "br", "deck"): g.click(f'#tm [data-t="{t}"]'); print(t, g.inner_text("#tn"))
            g.click('nav a[href="#jogo"]'); g.click("[data-hist]:visible"); g.wait_for_timeout(300); g.click("#shc .mt >> nth=5"); g.wait_for_timeout(300); g.screenshot(path=str(OUT / "folha.png")); g.click("#shx"); g.wait_for_timeout(300)
            g.click("#acc"); g.wait_for_timeout(300); g.screenshot(path=str(OUT / "contas.png")); g.click("#shx"); g.wait_for_timeout(300)
            g.click("#acc"); g.wait_for_timeout(250); g.click("#how"); g.wait_for_timeout(300); g.screenshot(path=str(OUT / "como.png"))
    g.goto(U + "?p=2PP"); g.wait_for_selector("#hi:visible"); assert "Sem conexão" in g.inner_text("#hi [role=alert]")
    assert not err, err
print("OK")
