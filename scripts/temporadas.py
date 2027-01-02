"""Uso de cada carta no top 1.000 do mundo ao fim de cada temporada.

Fonte: SQURS, de Alpe (https://blog.squrs.com/clashroyale/). O autor libera o uso desde que receba o crédito.
Busca só as temporadas que faltam. Carta comum é o id do jogo; evolução é "id-1" e herói é "id-2".
"""
import csv, html, io, json, os, pathlib, re, sys, urllib.error, urllib.request
from datetime import datetime, timezone

DATA = pathlib.Path(os.environ.get("CR_DATA", pathlib.Path(__file__).parent.parent / "data"))
BASE = os.environ.get("SQURS_BASE", "https://blog.squrs.com/clashroyale/season_stats_%s.html")
PRIMEIRA = "202603"  # as anteriores não publicam a tabela
VERSOES = {"-ev1": "-1", "-hero": "-2"}


def chave(nome):
    """O mesmo apelido que a página da fonte usa: "P.E.K.K.A" vira "pekka"."""
    return re.sub(r"[^a-z0-9]+", "-", nome.lower().replace(".", "")).strip("-")


def ler(pagina, ids):
    """{id: uso em %} da tabela em CSV que vem dentro da página."""
    i = pagina.find("rank,card_name")
    if i < 0:
        raise ValueError("página sem a tabela")
    texto = html.unescape(re.sub(r"<[^>]+>", "", pagina[i:pagina.index("</code>", i)]))
    usos, perdidas = {}, []
    for r in csv.DictReader(io.StringIO(texto)):
        k, sufixo = r["card_key"], ""
        for fim, v in VERSOES.items():
            if k.endswith(fim):
                k, sufixo = k[:-len(fim)], v
        if k in ids:
            usos[ids[k] + sufixo] = float(r["usage"].rstrip("%"))
        else:
            perdidas.append(r["card_key"])
    if perdidas:
        print("Sem par no jogo:", perdidas)
    if len(usos) < 100:
        raise ValueError(f"só {len(usos)} cartas reconhecidas")
    return usos


def meses_ate(hoje):
    a, m = int(PRIMEIRA[:4]), int(PRIMEIRA[4:])
    while (a, m) <= (hoje.year, hoje.month):
        yield f"{a}{m:02}"
        a, m = (a + 1, 1) if m == 12 else (a, m + 1)


def main():
    f = DATA / "temporadas.json"
    d = json.loads(f.read_text("utf8")) if f.exists() else {"meses": [], "cartas": {}}
    ids = {chave(c[0]): i for i, c in json.loads((DATA / "cards.json").read_text("utf8")).items()}
    por_mes = {m: {i: u[n] for i, u in d["cartas"].items() if u[n] is not None} for n, m in enumerate(d["meses"])}
    for m in meses_ate(datetime.now(timezone.utc)):
        if m in por_mes:
            continue
        try:
            req = urllib.request.Request(BASE % m, headers={"User-Agent": "analysis-royale (+https://github.com/MattSpadaro/Analysis-Royale)"})
            with urllib.request.urlopen(req, timeout=60) as r:
                por_mes[m] = ler(r.read().decode("utf8", "replace"), ids)
            print(m, len(por_mes[m]), "cartas")
        except (urllib.error.URLError, ValueError, OSError) as e:
            print(m, "ainda não:", e)
    meses = sorted(por_mes)
    cartas = {i: [por_mes[m].get(i) for m in meses] for i in sorted({i for u in por_mes.values() for i in u})}
    if meses != d["meses"]:
        f.write_text(json.dumps({"fonte": "SQURS", "meses": meses, "cartas": cartas}, separators=(",", ":")), "utf8")


if __name__ == "__main__":
    main()
