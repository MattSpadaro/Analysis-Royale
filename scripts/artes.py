"""Prepara as artes do app: baixa, reduz e converte para WebP, sem mudar o desenho. Roda à mão quando entra arte nova.

uso: python3 scripts/artes.py                 só as artes da Clash Royale Wiki e os emotes
     python3 scripts/artes.py PASTA            também personagens, cartas e escudos de um clone de RoyaleAPI/cr-api-assets

O cr-api-assets pede cópia própria em vez de link direto. Carta sem personagem lá usa a arte da wiki.
Tudo é da Supercell, usado pela política de conteúdo de fãs.
"""
import io, json, pathlib, re, sys, urllib.parse, urllib.request
from PIL import Image, ImageSequence

SAIDA = pathlib.Path(__file__).parent.parent / "arte"
WIKI = "https://clashroyale.fandom.com/api.php?action=query&format=json&prop=imageinfo&iiprop=url&titles=File:"

# nome em arte/p -> arquivo na wiki
PERSONAGENS = {n.lower().replace(" ", "_").replace("-", "_"): f"{n} card render.png" for n in (
    "Fire Spirit|Mighty Miner|Skeleton King|Archer Queen|Golden Knight|Monk|Little Prince|Goblin Demolisher|Goblin Machine|Suspicious Bush|"
    "Goblinstein|Rune Giant|Berserker|Boss Bandit|Ronin|Minion Giant|Barbarian King|Cannon|Elixir Collector|X-Bow|Furnace|Freeze|Lightning|"
    "Void|Goblin Curse|Spirit Empress|Vines|Tower Princess|Cannoneer|Dagger Duchess").split("|")}
PERSONAGENS |= {n: f"{t} Card Render.png" for n, t in (("goblinstein", "Goblinstein"), ("freeze", "Freeze"), ("lightning", "Lightning"), ("tower_princess", "Tower Princess"), ("royal_chef", "Royale Chef"))}
PERSONAGENS |= {"rune_giant": "Rune Giant Card Render.png", "inferno_tower": "Inferno Tower 3.png",
                "barbarian_hut": "Barbarian Hut.png", "giant_snowball": "Evolved Giant Snowball card render.png", "larry": "Skeletons card render.png", "rei_bravo": "Red King Angry.png"}
# evolução que o jogo ainda não manda na API
CARTAS = {"archer-queen-ev1": "ArcherQueenCardEvolution.png"}
# emotes animados, com fundo transparente, do GIPHY
EMOTES = {"barbaro-nariz": "yBiAHinocup4FQEqKL", "amigo-do-rei": "WlWVs7GTXwDTOTy0ZA", "arqueira-beijo": "O08sYEetuONYDccZyL"}


def baixa(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=60).read()


def slug(nome):
    return re.sub(r"[^a-z0-9]+", "-", nome.lower().replace(".", ""))


def da_wiki(nome):
    d = json.loads(baixa(WIKI + urllib.parse.quote(nome)))
    return Image.open(io.BytesIO(baixa(next(iter(d["query"]["pages"].values()))["imageinfo"][0]["url"])))


def grava(im, destino, lado, q=82):
    im = im.convert("RGBA")
    caixa = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()  # sombra quase invisível não conta
    im = im.crop(caixa) if caixa else im
    im.thumbnail((lado, lado), Image.LANCZOS)
    destino.parent.mkdir(parents=True, exist_ok=True)
    im.save(destino, "WEBP", quality=q, method=6)


def anima(im, destino, lado=264):
    L = [(f.convert("RGBA").copy(), f.info.get("duration", 40) or 40) for f in ImageSequence.Iterator(im)]
    # todos os quadros com o mesmo recorte, para o desenho não pular
    cx = [f.getbbox() for f, _ in L if f.getbbox()]
    caixa = (min(c[0] for c in cx), min(c[1] for c in cx), max(c[2] for c in cx), max(c[3] for c in cx))
    F = []
    for f, _ in L:
        f = f.crop(caixa)
        f.thumbnail((lado, lado), Image.LANCZOS)
        F.append(f)
    destino.parent.mkdir(parents=True, exist_ok=True)
    F[0].save(destino, "WEBP", save_all=True, append_images=F[1:], duration=[d for _, d in L], loop=0, quality=80, method=4)


if __name__ == "__main__":
    for n, arq in PERSONAGENS.items():
        grava(da_wiki(arq), SAIDA / f"p/{n}.webp", 560)
    for n, arq in CARTAS.items():
        grava(da_wiki(arq), SAIDA / f"c/{n}.webp", 320, 88)
    # evoluções e heróis: a arte oficial, pequena
    folha = json.loads((SAIDA.parent / "src/sprite.json").read_text("utf8"))["m"]
    for i, (nome, _, *urls) in json.loads((SAIDA.parent / "data/cards.json").read_text("utf8")).items():
        # a comum só entra quando a carta é nova demais para a folha cards.webp
        for v, fim in ((0, ""), (1, "-ev1"), (2, "-hero")):
            destino = SAIDA / f"c/{slug(nome)}{fim}.webp"
            if urls[v] and not destino.exists() and (v or i not in folha):
                grava(Image.open(io.BytesIO(baixa(urls[v]))), destino, 220, 88)
    for i in range(4, 11):
        grava(da_wiki(f"League{i}.png"), SAIDA / f"l/{i}.webp", 400, 88)
        grava(Image.open(SAIDA / f"l/{i}.webp"), SAIDA / f"l/p{i}.webp", 108, 84)  # a fileira de baixo
    for n, gif in EMOTES.items():
        anima(Image.open(io.BytesIO(baixa(f"https://i.giphy.com/media/{gif}/giphy.webp"))), SAIDA / f"e/{n}.webp")
    if len(sys.argv) > 1:
        fonte = pathlib.Path(sys.argv[1])
        for f in sorted((fonte / "chr").glob("*.png")):
            n = f.stem.removesuffix("_dl")
            if "_old" in n or "christmas" in n or n in PERSONAGENS or (f.stem == n and (f.parent / (n + "_dl.png")).exists()):
                continue
            grava(Image.open(f), SAIDA / f"p/{n}.webp", 560)
        for f in sorted((fonte / "cards-150").glob("*.png")):
            grava(Image.open(f), SAIDA / f"c/{f.stem}.webp", 180, 86)
        for f in sorted((fonte / "badges").glob("*.png")):
            grava(Image.open(f), SAIDA / f"b/{f.stem}.webp", 160)
