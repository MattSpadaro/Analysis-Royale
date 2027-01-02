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
                for h in ("desculpas", "cartas", "meta", "decks", "resumo"):
                    g.evaluate(f"location.hash='{h}'"); g.wait_for_timeout(30)
                    assert g.evaluate("document.documentElement.scrollWidth") <= w, (m, n, h, w)
        g.click("#flt"); g.click('#shc [data-fm=""]'); g.wait_for_timeout(210); g.click("#shx"); g.wait_for_timeout(300)
        # cada parte de cada aba desenha alguma coisa e cabe na tela
        for h, grupo in (("desculpas", "#dt"), ("cartas", "#ord"), ("meta", "#tm"), ("decks", "#dkt")):
            g.click(f'nav a[href="#{h}"]'); g.wait_for_timeout(700)
            for i in range(g.locator(grupo + " button").count()):
                g.click(f"{grupo} button >> nth={i}"); g.wait_for_timeout(120)
                assert len(g.inner_text(f"#v-{h}").strip()) > 60 and g.evaluate("document.documentElement.scrollWidth") <= w, (h, i, w)
        # endereço antigo leva para a aba nova, e o histórico abre em dois toques com filtro
        for antiga, nova in (("contra", "cartas"), ("jogo", "decks"), ("partidas", "resumo"), ("tops", "meta")):
            g.evaluate(f"location.hash='{antiga}'"); g.wait_for_timeout(60); assert g.is_visible(f"#v-{nova}"), antiga
        # desculpa: abre só a tocada, o lado que tem mais quadrados vem primeiro, e nada passa sozinho
        g.click('nav a[href="#desculpas"]'); g.click("#dt [data-d=contra]"); g.wait_for_timeout(300)
        for q in g.evaluate("[...document.querySelectorAll('#ds .qd')].map(q => [...q.children].map(i => i.className === 'l'))"):
            assert sum(a != b for a, b in zip(q, q[1:])) <= 1 and (not q or q.count(q[0]) * 2 >= len(q)), q
        if g.locator("#ds .faixa:visible").count():
            b = g.locator("#ds .faixa:visible").first; nome = b.locator("b").first.inner_text(); n = int(b.get_attribute("data-dp").split(":")[1]) + 1; b.click(); g.wait_for_timeout(1500)
            assert f", {n} de " in g.inner_text("#sht"), g.inner_text("#sht"); g.evaluate("document.querySelector('.pgs').scrollLeft = 0"); g.wait_for_timeout(700); assert ", 1 de " in g.inner_text("#sht")
            g.click(".pg [data-x] >> nth=0"); g.wait_for_timeout(200); g.click("#shb"); g.wait_for_timeout(300); assert ", 1 de " in g.inner_text("#sht"); g.click("#shx"); g.wait_for_timeout(300)
        # cartas: cinco ordens, e a seta inverte
        g.click('nav a[href="#cartas"]'); g.click("#ord [data-o=suas]"); ordens = set()
        for _ in range(5): ordens.add(g.inner_text("#odk")); g.click("#odk")
        assert len(ordens) == 5, ordens
        pri = lambda: g.get_attribute("#cd .mn >> nth=0", "data-card")
        antes = pri(); g.click("#odd"); assert pri() != antes; g.click("#odd"); assert pri() == antes
        # resumo: sete ligas sempre, período muda o placar, liga filtra o app inteiro e solta no segundo toque
        g.click('nav a[href="#resumo"]'); g.wait_for_timeout(300); g.click("#prs [data-pr='']"); tudo = g.inner_text("#rc"); g.click("#prs [data-pr='50']"); cinq = [int(x.split()[0]) for x in g.inner_text("#rc").split("\n") if x.strip()]; assert sum(cinq) <= 50, cinq
        if g.is_visible("#lig"):
            assert g.locator("#lig [data-lv]").count() == 7
            topo = lambda: g.evaluate("document.querySelector('#lig').getBoundingClientRect().top")
            g.click("#lig [data-lv='1']"); assert "Liga 1" in g.inner_text("#lig h2"); g.click("#lig [data-lp='1']"); assert "Liga 2" in g.inner_text("#lig h2")
            if g.locator("#lig .lgk:not(.na)").count():
                g.click("#lig .lgk:not(.na) >> nth=0"); g.wait_for_timeout(300); y = topo(); g.click("#lig [data-lg]"); assert "iga" in g.inner_text("#upd"), g.inner_text("#upd"); assert abs(topo() - y) < 3, (topo(), y)
                g.click("#lig [data-lg]"); assert "iga" not in g.inner_text("#upd")
        # rótulo do gráfico dentro do desenho, e botão de período sem letra para fora
        assert g.evaluate("(() => { const s = document.querySelector('#form'), b = s.getBoundingClientRect(); return [...s.querySelectorAll('text')].every(t => t.getBoundingClientRect().bottom <= b.bottom + 1) })()"), "rótulo do gráfico cortado"
        assert g.evaluate("[...document.querySelectorAll('.sw button')].every(b => b.scrollWidth <= b.clientWidth + 1)"), "texto maior que o botão"
        # modos: quatro, com a taxa de cada um; o toque muda o app inteiro
        assert g.locator("#mds button").count() == 4
        if g.locator("#mds [data-md='Ranqueada']:enabled").count():
            g.click("#mds [data-md='Ranqueada']"); assert "anqueada" in g.inner_text("#upd"); g.click("#mds [data-md='']"); assert "anqueada" not in g.inner_text("#upd")
        # trocar de parte com a tela lá embaixo volta ao começo, não ao fim
        g.click('nav a[href="#desculpas"]'); g.wait_for_timeout(300); g.evaluate("scrollTo(0, 1e5)"); g.click("#dt [data-d=favor]"); assert g.evaluate("scrollY") == 0; g.click("#dt [data-d=contra]"); g.click('nav a[href="#resumo"]'); g.wait_for_timeout(300)
        quebradas = g.evaluate("[...document.images].filter(i => i.complete && !i.naturalWidth && i.src.includes('/arte/')).map(i => i.src)"); assert not quebradas, quebradas
        g.click("[data-hist]:visible"); g.wait_for_timeout(250); g.click("#shc [data-res=l]"); g.wait_for_timeout(100)
        assert g.locator("#shc .mt").count() == g.locator("#shc .mt .sc.l").count() > 0; g.click("#shc [data-res='']"); g.click("#shx"); g.wait_for_timeout(300)
        if OUT and w == 390:
            for h in ("resumo", "desculpas", "cartas", "decks", "meta"):
                g.evaluate(f"location.hash='{h}'"); g.wait_for_timeout(150); g.screenshot(path=str(OUT / f"{h}.png"), full_page=True)
            for t in ("mundo", "br", "deck"): g.click(f'#tm [data-t="{t}"]'); print(t, g.inner_text("#tn"))
            g.click('nav a[href="#resumo"]'); g.click("[data-hist]:visible"); g.wait_for_timeout(300); g.click("#shc .mt >> nth=5"); g.wait_for_timeout(300); g.screenshot(path=str(OUT / "folha.png")); g.click("#shx"); g.wait_for_timeout(300)
            g.click("#acc"); g.wait_for_timeout(300); g.screenshot(path=str(OUT / "contas.png")); g.click("#shx"); g.wait_for_timeout(300)
            g.click("#acc"); g.wait_for_timeout(250); g.click("#how"); g.wait_for_timeout(300); g.screenshot(path=str(OUT / "como.png"))
    g.goto(U + "?p=2PP"); g.wait_for_selector("#hi:visible"); assert "Sem conexão" in g.inner_text("#hi [role=alert]")
    assert not err, err
print("OK")
