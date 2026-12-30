"""Coleta partidas do Clash Royale pela API oficial. Só biblioteca padrão, sem IA.

Variáveis: CR_TOKEN (segredo), CR_BASE (opcional), CR_TOPS (quantos tops).
"""
import json, os, pathlib, sys, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone

BASE = os.environ.get("CR_BASE", "https://proxy.royaleapi.dev/v1")
DATA = pathlib.Path(os.environ.get("CR_DATA", pathlib.Path(__file__).parent.parent / "data"))
MAX_MINE, MAX_TOPS = 5000, 3000
MODES = {"pathOfLegend": "Ranqueada", "PvP": "Troféus", "competitiveDuel": "Duelo", "clanMate": "Amistosa", "friendly": "Amistosa"}
GROUPS = {"mundo": "global", "br": "57000038"}


def get(path):
    req = urllib.request.Request(BASE + path, headers={
        "Authorization": "Bearer " + os.environ["CR_TOKEN"], "User-Agent": "raio-x-partidas"})
    for wait in (2, 5, 15, None):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504) or wait is None:
                raise SystemExit(f"API respondeu {e.code} em {path}: {e.read()[:200]!r}")
        except OSError:
            if wait is None:
                raise
        time.sleep(wait)


def mode(b):
    kind = b.get("type", "")
    if kind.startswith("riverRace"):
        return "Guerra"
    if kind == "trail" and (b.get("gameMode") or {}).get("name") == "Ladder":
        return "Troféus"
    return MODES.get(kind, "Evento")


def expand(b):
    """Duelos trazem várias rodadas numa partida: devolve uma partida por rodada."""
    if len(b.get("team", [])) != 1 or len(b.get("opponent", [])) != 1:
        return []
    me, op = b["team"][0], b["opponent"][0]
    if me.get("rounds") and op.get("rounds"):
        return [{**b, "battleTime": b["battleTime"], "round": n, "team": [{**me, **r}], "opponent": [{**op, **s}]}
                for n, (r, s) in enumerate(zip(me["rounds"], op["rounds"]), 1)]
    return [b]


def side(p):
    hp = (p.get("kingTowerHitPoints") or 0) + sum(p.get("princessTowersHitPoints") or [])
    leak = p.get("elixirLeaked")
    return p["crowns"], hp, None if leak is None else round(leak, 1), [c["id"] for c in p["cards"]]


def compact(b):
    """Converte uma partida da API para o formato do app. Devolve None se não for 1x1 com 8 cartas."""
    if len(b.get("team", [])) != 1 or len(b.get("opponent", [])) != 1:
        return None
    me, op = b["team"][0], b["opponent"][0]
    if len(me.get("cards", [])) != 8 or len(op.get("cards", [])) != 8:
        return None
    c, hp, lk, md = side(me)
    oc, ohp, olk, od = side(op)
    if c == oc:
        return None
    out = dict(t=b["battleTime"], o=op["name"], c=c, oc=oc, md=md, od=od, hp=hp, ohp=ohp, lk=lk, olk=olk)
    out["m"] = mode(b)
    for k, side_ in (("me", me), ("oe", op)):
        evo = {str(c["id"]): c["evolutionLevel"] for c in side_["cards"] if c.get("evolutionLevel")}
        if evo:
            out[k] = evo
    if me.get("startingTrophies") is not None:
        out["tr"] = me["startingTrophies"]
    if me.get("trophyChange") is not None:
        out["dt"] = me["trophyChange"]
    if b.get("round"):
        out["n"] = b["round"]
    # identidade do rival e o que torna a comparação justa
    clan = op.get("clan") or {}
    for k, v in (("ot", (op.get("tag") or "").replace("#", "")), ("og", clan.get("name")), ("ob", clan.get("badgeId"))):
        if v:
            out[k] = v
    if op.get("startingTrophies") is not None:
        out["otr"] = op["startingTrophies"]
    for k, p in (("tw", me), ("otw", op)):
        if p.get("kingTowerHitPoints") is not None:
            # vida de cada torre de pé: [Rei, princesas...]
            out[k] = [p["kingTowerHitPoints"], *(p.get("princessTowersHitPoints") or [])]
    for k, p in (("nv", me), ("onv", op)):
        if all(c.get("level") and c.get("maxLevel") for c in p["cards"]):
            # nível médio como o jogo mostra: toda carta no máximo vira 16
            out[k] = int(sum(c["level"] + 16 - c["maxLevel"] for c in p["cards"]) / 8 * 100 + 0.5) / 100
    # tropa de torre de cada lado e a liga da ranqueada
    for k, p in (("tp", me), ("otp", op)):
        if p.get("supportCards"):
            out[k] = p["supportCards"][0]["id"]
    if b.get("leagueNumber"):
        out["lg"] = b["leagueNumber"]
    return out


def load(name):
    f = DATA / name
    return json.loads(f.read_text("utf8")) if f.exists() else {"battles": []}


def merge(old, new, key, limit):
    """Junta sem perder nada: partida repetida só ganha campos que faltavam."""
    seen = {key(b): b for b in old}
    added = 0
    for b in new:
        added += key(b) not in seen
        seen[key(b)] = {**seen.get(key(b), {}), **b}
    return sorted(seen.values(), key=lambda b: b["t"], reverse=True)[:limit], added


def save(name, battles, **extra):
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    (DATA / name).parent.mkdir(parents=True, exist_ok=True)
    (DATA / name).write_text(json.dumps(dict(at=now, **extra, battles=battles), ensure_ascii=False, separators=(",", ":")), "utf8")


def log(tag):
    return get(f"/players/{urllib.parse.quote('#' + tag.lstrip('#'))}/battlelog")


def accounts():
    """Contas acompanhadas: data/contas.json, [{"tag": "#ABC", "nome": "opcional"}]."""
    out = []
    for a in json.loads((DATA / "contas.json").read_text("utf8")):
        tag = a["tag"].strip().lstrip("#").upper()
        if set(tag) <= set("0289PYLQGRJCUV") and tag not in out:
            out.append(tag)
        else:
            print(f"Tag ignorada: {a['tag']}")
    return out


def mine():
    """Coleta cada conta em data/p/TAG.json. Uma conta com erro não derruba as outras."""
    index, ok = [], 0
    for tag in accounts():
        name = f"p/{tag}.json"
        old = load(name)
        try:
            raw = log(tag)
        except SystemExit as e:
            print(f"{tag}: {e}")
        else:
            ok += 1
            nick = next((b["team"][0]["name"] for b in raw if len(b.get("team", [])) == 1), old.get("nome") or tag)
            new = [x for b in raw for x in map(compact, expand(b)) if x]
            battles, n = merge(old["battles"], new, lambda b: (b["t"], b["o"], b.get("n")), MAX_MINE)
            if battles != old["battles"] or nick != old.get("nome"):
                save(name, battles, nome=nick)
            print(f"{nick}: {n} novas, {len(battles)} no total")
        now = load(name)
        index.append({"tag": tag, "nome": now.get("nome") or tag, "n": len(now["battles"])})
    (DATA / "indice.json").write_text(json.dumps(index, ensure_ascii=False), "utf8")
    if not ok:
        raise SystemExit("Nenhuma conta coletada")


def players(limit):
    """tag -> (nome, grupos). Um ranking que falhar não derruba os outros."""
    found = {}
    for group, loc in GROUPS.items():
        try:
            items = get(f"/locations/{loc}/pathoflegend/players?limit={limit}").get("items", [])
        except SystemExit as e:
            print(f"Ranking {group} indisponível: {e}")
            continue
        for p in items:
            found.setdefault(p["tag"], (p["name"], []))[1].append(group)
    f = DATA / "jogadores.json"
    for p in json.loads(f.read_text("utf8")) if f.exists() else []:
        found.setdefault("#" + p["tag"].strip().lstrip("#").upper(), (p["nome"], []))[1].append("meus")
    return found


def tops():
    who = players(int(os.environ.get("CR_TOPS", "50")))
    new = []
    for tag, (name, groups) in who.items():
        try:
            battles = log(tag)
        except SystemExit as e:
            print(f"{name}: {e}")
            continue
        for b in battles:
            x = compact(b) if b.get("type") == "pathOfLegend" else None
            if x:
                new.append({**{k: v for k, v in x.items() if k not in ("ot", "og", "ob", "otr", "tw", "otw")}, "p": name, "g": groups})
        time.sleep(0.15)
    if not new:
        raise SystemExit("Nenhuma partida de top coletada")
    battles, n = merge(load("tops.json")["battles"], new, lambda b: (b["t"], b["p"], b["o"]), MAX_TOPS)
    save("tops.json", battles)
    print(f"Tops: {n} novas de {len(who)} jogadores, {len(battles)} guardadas")


def alive(url):
    """A API às vezes aponta para arte que a Supercell ainda não publicou: só guarda a que abre."""
    if not url or not url.startswith("https://api-assets.clashroyale.com/"):
        return url
    try:
        with urllib.request.urlopen(urllib.request.Request(url, method="HEAD"), timeout=15):
            return url
    except urllib.error.HTTPError as e:
        print(f"Arte fora do ar ({e.code}): {url}")
        return None if e.code in (403, 404) else url
    except OSError:
        return url


def cards():
    """Lista oficial de cartas: nome, custo e arte. Cobre cartas lançadas depois da última versão da página."""
    d = get("/cards")
    art = lambda c: [(c.get("iconUrls") or {}).get(k) for k in ("medium", "evolutionMedium", "heroMedium")]  # comum, evolução, herói
    out = {c["id"]: [c["name"], c.get("elixirCost"), *map(alive, art(c))] for c in d["items"] + d.get("supportItems", [])}
    print("Tipos de arte:", sorted({k for c in d["items"] for k in c.get("iconUrls") or {}}))
    (DATA / "cards.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), "utf8")
    print(f"Cartas: {len(out)}")
    # a imagem de compartilhar não consegue usar arte do site do jogo; carta fora da folha do app ganha cópia aqui
    have = json.loads((pathlib.Path(__file__).parent.parent / "src/sprite.json").read_text("utf8"))["m"]
    (DATA / "arte").mkdir(exist_ok=True)
    for i, c in out.items():
        for v, url in enumerate(c[2:]):
            f = DATA / "arte" / f"{i}-{v}.png"
            if isinstance(url, str) and str(i) not in have and not f.exists():
                try:
                    f.write_bytes(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=20).read())
                except OSError as e:
                    print("Arte não veio:", c[0], e)


def campos():
    """Mostra o formato atual da API, sem dados de ninguém além da própria conta. Serve para notar campo novo."""
    tag = accounts()[0]
    b = next(b for b in log(tag) if len(b["team"]) == 1)
    p = get("/players/%23" + tag)
    print("partida:", {k: v for k, v in b.items() if k not in ("team", "opponent")})
    print("time:", {k: v for k, v in b["team"][0].items() if k != "cards"})
    print("carta:", b["team"][0]["cards"][0])
    print("jogador:", {k: (v if not isinstance(v, list) else [len(v), v[:1]]) for k, v in p.items()})
    if p.get("clan"):
        c = get("/clans/" + urllib.parse.quote(p["clan"]["tag"]))
        print("clã:", sorted(c), sorted(c["memberList"][0]))


if __name__ == "__main__":
    {"mine": mine, "tops": tops, "cards": cards, "campos": campos}[sys.argv[1]]()
