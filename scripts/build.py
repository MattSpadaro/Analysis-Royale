"""Monta index.html a partir de src/.

  npm ci                       uma vez, instala o esbuild
  python3 scripts/build.py     monta e grava index.html

Sem o esbuild instalado (nos robôs do GitHub) nada é montado: o script só confere se o index.html publicado
saiu destas fontes, pela assinatura guardada na primeira linha, e falha se não saiu.
"""
import base64, hashlib, json, pathlib, re, subprocess, sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
SRC = RAIZ / "src"
INDEX = RAIZ / "index.html"
ESBUILD = RAIZ / "node_modules/.bin/esbuild"

# A ordem importa: tudo vira um arquivo só, e quem aparece antes já existe quando o próximo roda.
JS = ["base", "arte", "estado", "uso", "dados", "metricas", "topo", "nivel", "zoeira", "compartilhar", "folhas", "desculpas", "tribunal", "graficos", "habitos",
      "palco", "resumo", "partidas", "rivais", "balanceamento", "cartas", "decks", "tops", "meta", "navegacao", "filtros", "contas", "inicio"]
CSS = ["base", "navegacao", "entrada", "palco", "cartas", "resumo", "partidas", "decks", "tribunal", "tops", "meta", "folhas", "compartilhar"]
# Conteúdo que entra no código como constante.
EMBUTIDOS = {"CARDS": "cards.json", "SPRITE": "sprite.json", "ESCUDOS": "badges.json", "BALANCEAMENTO": "patches.json"}


def ler(nome):
    return (SRC / nome).read_text("utf8")


def endereco(nome):
    url = json.loads((RAIZ / "data/config.json").read_text("utf8")).get(nome, "").rstrip("/")
    assert not url or url.startswith("https://"), f"{nome} precisa ser https"
    return url


def versao():
    return json.loads((RAIZ / "package.json").read_text("utf8"))["version"]


def conferir_lista(pasta, nomes):
    no_disco = {p.stem for p in (SRC / pasta).glob(f"*.{pasta}")}
    assert no_disco == set(nomes), f"src/{pasta} e a lista do build.py não batem: {sorted(no_disco ^ set(nomes))}"


def assinatura_das_fontes():
    """Muda quando muda qualquer coisa que entra na página, inclusive a versão do esbuild e este script."""
    arquivos = sorted(p for p in SRC.rglob("*") if p.is_file()) + [RAIZ / "package.json", pathlib.Path(__file__).resolve()]
    h = hashlib.sha256((endereco("api") + endereco("uso")).encode())
    for p in arquivos:
        h.update(p.relative_to(RAIZ).as_posix().encode() + b"\0" + p.read_bytes().replace(b"\r\n", b"\n") + b"\0")
    return h.hexdigest()[:32]


def assinar(pagina):
    corpo = hashlib.sha256(pagina.encode()).hexdigest()[:32]
    return f"<!-- montado por scripts/build.py; fontes {assinatura_das_fontes()} pagina {corpo} -->\n"


def esbuild(texto, *opcoes):
    r = subprocess.run([str(ESBUILD), "--minify", "--charset=utf8", "--log-level=warning", *opcoes],
                       input=texto, capture_output=True, text=True, encoding="utf8", cwd=SRC)
    if r.returncode or r.stderr.strip():
        sys.exit(r.stderr)
    return r.stdout.strip()


def sem_recuo(texto):
    """Quebra de linha com recuo existe só para ler o código; na página ela não conta (igual à função html de base.js)."""
    return re.sub(r"\n +", "", texto)


def montar_js(api):
    partes = ['import { unpack } from "./pack.js";']
    partes += [f"const {nome} = {json.dumps(json.loads(ler(arq)), ensure_ascii=False)};" for nome, arq in EMBUTIDOS.items()]
    partes += [f"const API = {json.dumps(api)};", f"const API_USO = {json.dumps(endereco('uso'))};", f"const FIGURAS = new Set({json.dumps(sorted(f.stem for f in (RAIZ / 'arte/p').glob('*.webp')))});", f"const FORMAS = new Set({json.dumps(sorted(f.stem for f in (RAIZ / 'arte/c').glob('*.webp') if f.stem.endswith(('-ev1', '-hero'))))});", f"const VERSAO = {json.dumps(versao())};"] + [ler(f"js/{n}.js") for n in JS]
    # Uma função em volta de tudo: nenhum nome vaza para window, e o modo estrito acusa variável sem declaração.
    codigo = esbuild("\n".join(partes), "--bundle", "--format=iife", "--loader=js", "--target=es2022")
    assert "</script" not in codigo.lower()
    return sem_recuo(codigo)


def politica(api, js):
    """Segunda barreira contra código injetado: só roda o script com exatamente este conteúdo."""
    hash_js = base64.b64encode(hashlib.sha256(js.encode()).digest()).decode()
    regras = {
        "default-src": "'self'",
        "script-src": f"'sha256-{hash_js}'",
        "style-src": "'unsafe-inline' https://fonts.googleapis.com",
        "font-src": "https://fonts.gstatic.com",
        "img-src": "'self' data: blob: https://api-assets.clashroyale.com",
        "connect-src": f"'self' https://fonts.googleapis.com https://fonts.gstatic.com {api} {endereco('uso')}".strip(),
        "worker-src": "'self'",
        "object-src": "'none'",
        "base-uri": "'none'",
        "form-action": "'self'",
    }
    return "; ".join(f"{k} {v}" for k, v in regras.items())


def montar():
    api = endereco("api")
    js = montar_js(api)
    css = esbuild("\n".join(ler(f"css/{n}.css") for n in CSS), "--loader=css")
    pagina = sem_recuo(re.sub(r"\s*<!--.*?-->", "", ler("page.html"), flags=re.S))
    for marca, valor in {"%CSP%": politica(api, js), "%CSS%": css, "%JS%": js, "%VERSAO%": versao()}.items():
        assert pagina.count(marca) == 1, marca
        pagina = pagina.replace(marca, valor)
    return pagina


def main():
    conferir_lista("js", JS)
    conferir_lista("css", CSS)
    if ESBUILD.exists():
        pagina = montar()
        INDEX.write_text(assinar(pagina) + pagina, "utf8")
        return
    primeira, _, pagina = INDEX.read_text("utf8").partition("\n")
    if primeira + "\n" != assinar(pagina):
        sys.exit("index.html não saiu destas fontes. Rode: npm ci && python3 scripts/build.py")
    print("index.html confere com as fontes (esbuild não instalado, nada foi montado)")


if __name__ == "__main__":
    main()
