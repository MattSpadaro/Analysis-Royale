"""Prepara as artes do app: reduz e converte para WebP, sem mudar o desenho. Roda à mão quando entra arte nova.

uso: python3 scripts/artes.py PASTA_DO_CR_API_ASSETS PASTA_DOS_EMOTES
Personagens, cartas, ligas e escudos: github.com/RoyaleAPI/cr-api-assets, que pede cópia própria em vez de link direto.
Emotes: GIFs públicos do Tenor e imagens da Clash Royale Wiki. Tudo é da Supercell, usado pela política de conteúdo de fãs.
"""
import json, pathlib, sys
from PIL import Image, ImageSequence

SAIDA = pathlib.Path(__file__).parent.parent / "arte"


def grava(im, destino, lado, q=82):
    im = im.convert("RGBA")
    caixa = im.getbbox()
    im = im.crop(caixa) if caixa else im
    im.thumbnail((lado, lado), Image.LANCZOS)
    destino.parent.mkdir(parents=True, exist_ok=True)
    im.save(destino, "WEBP", quality=q, method=6)


def anima(origem, destino, lado=200, quadros=36):
    im = Image.open(origem)
    L = [(f.convert("RGBA").copy(), f.info.get("duration", 40) or 40) for f in ImageSequence.Iterator(im)]
    passo = max(1, -(-len(L) // quadros))
    F = []
    for i in range(0, len(L), passo):
        F.append((L[i][0], sum(d for _, d in L[i:i + passo])))
    # todos os quadros com o mesmo recorte, para o desenho não pular
    cx = [f.getbbox() for f, _ in F if f.getbbox()]
    caixa = (min(c[0] for c in cx), min(c[1] for c in cx), max(c[2] for c in cx), max(c[3] for c in cx))
    out = []
    for f, _ in F:
        f = f.crop(caixa)
        f.thumbnail((lado, lado), Image.LANCZOS)
        out.append(f)
    destino.parent.mkdir(parents=True, exist_ok=True)
    out[0].save(destino, "WEBP", save_all=True, append_images=out[1:], duration=[d for _, d in F], loop=0, quality=70, method=6)


if __name__ == "__main__":
    fonte, emotes = map(pathlib.Path, sys.argv[1:3])
    for f in sorted((fonte / "chr").glob("*.png")):
        n = f.stem.removesuffix("_dl")
        if "_old" in n or "christmas" in n or (f.stem == n and (f.parent / (n + "_dl.png")).exists()):
            continue
        grava(Image.open(f), SAIDA / "p" / (n + ".webp"), 560)
    for f in sorted((fonte / "cards-150").glob("*.png")):
        grava(Image.open(f), SAIDA / "c" / (f.stem + ".webp"), 180, 86)
    for i in range(1, 11):
        grava(Image.open(fonte / f"arenas/league{i}.png"), SAIDA / "l" / f"{i}.webp", 160)
    for f in sorted((fonte / "badges").glob("*.png")):
        grava(Image.open(f), SAIDA / "b" / (f.stem + ".webp"), 160)
    for f in sorted(emotes.iterdir()):
        d = SAIDA / "e" / (f.stem + ".webp")
        anima(f, d) if getattr(Image.open(f), "n_frames", 1) > 1 else grava(Image.open(f), d, 260, 88)
