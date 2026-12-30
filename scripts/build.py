"""Monta index.html a partir de src/. Uso: python3 scripts/build.py"""
import json, pathlib
R = pathlib.Path(__file__).parent.parent
t = lambda n: (R / "src" / n).read_text("utf8")
api = json.loads((R / "data/config.json").read_text("utf8"))["api"].rstrip("/")
assert not api or api.startswith("https://")
page = t("page.html").replace("/*CARDS*/", t("cards.json").strip()).replace("/*SPRITE*/", t("sprite.json").strip()).replace("/*PACK*/", "const { unpack } = (() => {\n" + t("pack.js").split("\nexport {")[0] + "\nreturn { unpack };\n})();").replace("/*DADOS*/", t("dados.js")).replace("/*METRICS*/", t("metrics.js")).replace("/*IDENTITY*/", t("identity.js")).replace("/*SHARE*/", t("share.js")).replace("/*PATCHES*/", json.dumps(json.loads(t("patches.json")), ensure_ascii=False, separators=(",", ":"))).replace("/*BADGES*/", t("badges.json").strip()).replace("/*API*/", json.dumps(api))
(R / "index.html").write_text(page, "utf8")
