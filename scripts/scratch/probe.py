import json, sys; sys.path.insert(0, "scripts")
import collect as c
def shape(x, d=0):
    if isinstance(x, dict): return {k: shape(v, d + 1) for k, v in x.items()}
    if isinstance(x, list): return [len(x)] + [shape(v, d + 1) for v in x[:1]]
    return x
out = {}
for t in ("YP9GLURRP", "20G28RRV9P"):
    p = c.get("/players/%23" + t); out[t] = {"perfil": shape(p), "insignias": [[b.get("name"), b.get("level"), b.get("maxLevel"), b.get("progress"), (b.get("iconUrls") or {}).get("large")] for b in p.get("badges", [])]}
    b = c.log(t)[0]; out[t]["partida"] = shape(b)
    clan = (p.get("clan") or {}).get("tag")
    if clan: out[t]["cla"] = {k: shape(v) for k, v in c.get("/clans/%23" + clan.lstrip("#")).items() if k != "memberList"}
open("data/probe.json", "w").write(json.dumps(out, ensure_ascii=False, indent=1))
