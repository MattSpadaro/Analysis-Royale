"""Lê os balanceamentos no site oficial da Supercell e completa data/patches.json. Sem IA: o texto deles já vem separado por carta.

Formato: {id da carta: [[data, -1 mais fraca | 0 mudou | 1 mais forte, 0 carta | 1 evolução | 2 herói, texto]]}
"""
import json, os, pathlib, re, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).parent.parent
SITE = os.environ.get("SC_BASE", "https://supercell.com")
BLOG = "/en/games/clashroyale/blog/"
MESES = {m: i for i, m in enumerate("january february march april may june july august september october november december".split(), 1)}


def page(url):
    req = urllib.request.Request(SITE + urllib.parse.quote(urllib.parse.unquote(url)), headers={"User-Agent": "Mozilla/5.0"})
    s = urllib.request.urlopen(req, timeout=30).read().decode("utf8")
    return json.loads(re.search(r"__NEXT_DATA__[^>]*>(.*?)</script>", s, re.S).group(1))["props"]["pageProps"]


def linhas(n):
    """Texto de um bloco, um item por parágrafo."""
    if n.get("nodeType") == "text":
        return [n["value"]]
    kids = [t for c in n.get("content", []) for t in linhas(c)]
    return ["".join(kids)] if n["nodeType"] == "paragraph" or n["nodeType"].startswith("heading") else kids


def blocos(p):
    """[(data, sentido, nome da carta, [mudanças])] na ordem do artigo."""
    data, sinal, out = p["publishDate"][:10], 0, []
    for b in p["bodyCollection"]:
        L = [x.strip() for k in ("text", "featureText") if b.get(k) for t in linhas(b[k]["json"]) for x in t.split("\n") if x.strip()]
        if b["__typename"] == "FeatureBlock" and b.get("title"):
            out.append((data, sinal, b["title"].strip(), [x for x in L if "→" in x or len(x) < 60]))
            continue
        for x in L:  # títulos: data da rodada e NERF / BUFF / REWORK
            m = re.search(r"Balance Update\D*?([A-Z][a-z]+) (\d+)", x)
            if m and m[1].lower() in MESES:
                data = f"{data[:4]}-{MESES[m[1].lower()]:02}-{int(m[2]):02}"
            if len(x) < 24:
                sinal = -1 if "NERF" in x.upper() else 1 if "BUFF" in x.upper() else 0 if "REWORK" in x.upper() else sinal
    return out


def carta(nome, ids):
    v, n = 0, nome
    if re.search(r"^Hero ", n):
        v, n = 2, n[5:]
    elif re.search(r"Evolution$|^Evolved |^Evo ", n):
        v, n = 1, re.sub(r" Evolution$|^Evolved |^Evo ", "", n)
    k = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
    return ids.get(k(n)) or ids.get(k("the" + n)), v


# só para quando a versão em português ainda não saiu
TERMOS = [("Crown Tower Damage", "dano nas torres"), ("Ability Damage", "dano da habilidade"), ("Hit Speed", "velocidade de ataque"), ("Sight Range", "alcance de visão"), ("Hitpoints", "vida"), ("Damage", "dano"),
          ("Range", "alcance"), ("Duration", "duração"), ("Radius", "raio"), ("Speed", "velocidade"), ("Medium", "média"), ("Very Fast", "muito rápida"), ("Fast", "rápida"), ("Slow", "lenta"), ("tiles", "quadrados")]


def traduz(t):
    t = t.replace("\u200b", "").replace("→", " → ")
    for a, b in TERMOS:
        t = t.replace(a, b)
    return re.sub(r" +", " ", t)


def ler(p, ids, pt=None):
    """Nome e sentido vêm do inglês. O texto vem do português quando os números batem."""
    num = lambda L: re.sub(r"\D", "", " ".join(x for x in L if "→" in x))
    trad = [m for *_, m in blocos(pt)] if pt else []
    out = []
    for data, sinal, nome, L in blocos(p):
        i, v = carta(nome, ids)
        if not i:
            print("Carta não reconhecida:", nome)
            continue
        L = next((m for m in trad if num(m) and num(m) == num(L)), None) or [x for x in L if "→" in x]
        t = traduz("; ".join(re.sub(r"\s*:\s*", ": ", re.sub(r"\s*\([^)]*%\)", "", x)) for x in L if "→" in x))
        out.append((i, [data, sinal, v, t]))
    return out


def main():
    ids = {re.sub(r"[^a-z0-9]", "", c[0].lower()): i for i, c in json.loads((ROOT / "data/cards.json").read_text("utf8")).items()}
    f = ROOT / "data/patches.json"
    P = json.loads((f if f.exists() else ROOT / "src/patches.json").read_text("utf8"))
    novas = 0
    for a in page(BLOG)["articles"]:
        if "balance" not in a["title"].lower() or "merge" in a["title"].lower() or "work" in a["title"].lower():
            continue
        p = page(a["linkUrl"])
        alt = next((h["url"] for h in p.get("alternateHrefs", []) if h["hrefLang"].lower() in ("pt", "pt-br")), None)
        try:
            pt = page(alt.replace("https://supercell.com", "")) if alt else None
        except Exception as e:
            print("Sem a versão em português:", e)
            pt = None
        for i, x in ler(p, ids, pt):
            igual = next((y for y in P.setdefault(i, []) if y[0] == x[0] and y[2] == x[2]), None)
            if igual and x[3]:
                igual[3] = x[3]  # número oficial vale mais que descrição
            if not igual:
                P[i] = sorted(P[i] + [x])
                novas += 1
                print("Novo:", i, x)
    P = {i: v for i, v in P.items() if v}
    f.write_text(json.dumps(P, ensure_ascii=False, separators=(",", ":")), "utf8")
    print(f"Balanceamentos: {novas} mudanças novas")


if __name__ == "__main__":
    main()
