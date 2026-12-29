"""Monta index.html a partir de src/. Uso: python3 scripts/build.py"""
import pathlib
R = pathlib.Path(__file__).parent.parent
t = lambda n: (R / "src" / n).read_text("utf8")
page = t("page.html").replace("/*CARDS*/", t("cards.json").strip()).replace("/*SPRITE*/", t("sprite.json").strip()).replace("/*METRICS*/", t("metrics.js"))
(R / "index.html").write_text(page, "utf8")
