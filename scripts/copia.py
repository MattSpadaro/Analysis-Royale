"""Cópia de segurança: lê o banco pelo endereço público e guarda no ramo "copia" deste repositório.

Só acrescenta. Se o banco sumir ou encolher, a cópia fica como estava. Uso: python3 copia.py PASTA
"""
import gzip, json, os, pathlib, sys, time, urllib.error, urllib.request

API = os.environ.get("AR_API", "https://api.analysis-royale.workers.dev")
PAGE = 5000  # MAX_ROWS do servidor


def get(path):
    for wait in (2, 10, None):
        try:
            with urllib.request.urlopen(urllib.request.Request(API + path, headers={"User-Agent": "copia"}), timeout=60) as r:
                return json.load(r)
        except (OSError, ValueError):
            if wait is None:
                raise
            time.sleep(wait)


def main(folder):
    out, new, total, bad = pathlib.Path(folder), 0, 0, 0
    out.mkdir(parents=True, exist_ok=True)
    tags = get("/contas?todas")["contas"]
    for a in tags:
        f = out / f"{a['tag']}.json.gz"
        old = json.loads(gzip.decompress(f.read_bytes())) if f.exists() else {"battles": []}
        seen = {(b["t"], b["o"], b.get("n", 0)): b for b in old["battles"]}
        n, since = len(seen), max((b["t"] for b in old["battles"]), default="")
        try:
            while True:
                got = get(f"/p/{a['tag']}?copia=1&depois={since}")["battles"]
                for b in got:
                    seen[(b["t"], b["o"], b.get("n", 0))] = b
                if len(got) < PAGE or got[-1]["t"] == since:
                    break
                since = got[-1]["t"]
        except Exception as e:
            bad += 1
            print(a["tag"], "falhou:", e)
            continue
        if len(seen) > n or not f.exists():
            battles = [seen[k] for k in sorted(seen)]
            f.write_bytes(gzip.compress(json.dumps({"tag": a["tag"], "nome": a["nome"], "battles": battles}, ensure_ascii=False, separators=(",", ":")).encode(), mtime=0))
        new += len(seen) - n
        total += len(seen)
    print(f"Cópia: {len(tags)} contas, {total} partidas, {new} novas, {bad} falhas")
    if bad:
        sys.exit(1)


if __name__ == "__main__":
    main(sys.argv[1])
