"""Confere a cópia de segurança e, se pedir, devolve ao servidor as partidas que faltam nele.

Uso: python3 restaurar.py              só confere: abre todos os pacotes, conta e procura partida repetida
     python3 restaurar.py --enviar     confere, envia o que falta e confere de novo no servidor (dentro do workflow copia.yml)
Opções: --pasta PASTA  lê a cópia de uma pasta, não do GitHub
        --so TAG       só este jogador
        --forcar       envia mesmo com pacotes estragados (eles ficam de fora)
Rodar de novo é seguro: só vai o que falta. Se parar no meio, rode outra vez.
"""
import argparse, base64, gzip, json, pathlib, sqlite3, tempfile, time, urllib.error, zlib

import copia

LOTE = 250  # partidas por pedido: uns 3 ms de processamento, o plano grátis do servidor dá 10
MODOS = ["Ranqueada", "Troféus", "Duelo", "Amistosa", "Guerra", "Evento"]
COLUNAS = set("v t n o ot og ob c oc m lg d md od me oe tw otw hp ohp lk olk nv onv tr dt otr tp otp".split())


def abrir(texto):
    """O mesmo que unpack() de src/pack.js."""
    if not texto:
        return []
    p = json.loads(zlib.decompress(base64.b64decode(texto), -15))
    if p["v"] != 1 or set(p) - COLUNAS:
        raise ValueError("formato novo: atualize abrir() conforme src/pack.js")
    n, carta = len(p["t"]), lambda c: (26 + c // 1000) * 1_000_000 + c % 1000
    decks, saida, hora = [[carta(c) for c in d] for d in p["d"]], [], 0
    for i in range(n):
        hora += p["t"][i]
        at = lambda k: p[k][i] if k in p else None
        md, od = decks[p["md"][i]], [carta(c) for c in p["od"][i * 8:i * 8 + 8]]
        torres = {k: [x for x in (p[k][i + j * n] for j in range(3)) if x] if k in p else [] for k in ("tw", "otw")}
        b = {"t": time.strftime("%Y%m%dT%H%M%S.000Z", time.gmtime(hora)), "o": at("o"), "c": at("c"), "oc": at("oc"), "md": md, "od": od, "m": MODOS[p["m"][i]]}
        for vida, t in (("hp", "tw"), ("ohp", "otw")):
            b[vida] = at(vida) if at(vida) is not None else sum(torres[t])
        for k in ("lk", "olk"):
            b[k] = None if at(k) is None else at(k) / 10
        for k, deck in (("me", md), ("oe", od)):
            if at(k):
                b[k] = {str(deck[x]): int(d) for x, d in enumerate(at(k)) if d != "0"}
        extras = {k: at(k) for k in ("tr", "dt", "n", "ot", "og", "otr", "lg")}
        extras |= {k: None if at(k) is None else at(k) + 16_000_000 for k in ("ob",)}
        extras |= {k: None if at(k) is None else at(k) + 159_000_000 for k in ("tp", "otp")}
        extras |= {k: None if at(k) is None else at(k) / 100 for k in ("nv", "onv")}
        extras |= {k: v or None for k, v in torres.items()}
        saida.append(b | {k: v for k, v in extras.items() if v is not None})
    return saida


chave = lambda b: (b["t"], b.get("n") or 0, b["o"])


class Leitor:
    """Põe a cópia em um banco temporário no disco, para ler um jogador por vez sem encher a memória."""

    def __init__(self, loja, tmp, so=None):
        self.m = copia.ler_manifesto(loja)
        if not self.m:
            raise SystemExit("Não há cópia aqui")
        banco = pathlib.Path(tmp, "leitor.db")
        banco.unlink(missing_ok=True)
        self.db = sqlite3.connect(banco)
        self.db.executescript("PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF; CREATE TABLE jog(tag, x); CREATE TABLE blo(tag, k, arq, id, n, j)")
        for a in self.m["jogadores"]["arquivos"]:
            self.db.executemany("INSERT INTO jog VALUES(?,?)", ((x["tag"], json.dumps(x)) for x in self.linhas(loja, a, tmp) if so in (None, x["tag"])))
        for arq, b in self.m["blocos"].items():
            for a in b["arquivos"]:
                self.db.executemany("INSERT INTO blo VALUES(?,?,?,?,?,?)", ((x["tag"], x["k"], int(arq), x["id"], x["n"], x["j"]) for x in self.linhas(loja, a, tmp) if so in (None, x["tag"])))
        self.db.executescript("CREATE INDEX i1 ON jog(tag); CREATE INDEX i2 ON blo(tag, k, id)")

    def linhas(self, loja, a, tmp):
        f, n = pathlib.Path(tmp, "arquivo"), 0
        copia.baixar(loja, a, f)
        with gzip.open(f, "rt", encoding="utf-8") as z:
            for n, linha in enumerate(z, 1):
                yield json.loads(linha)
        f.unlink()
        if n != a["linhas"]:
            raise SystemExit(f"{a['nome']}: {n} linhas, esperava {a['linhas']}")

    def tags(self):
        return [t for t, in self.db.execute("SELECT tag FROM jog UNION SELECT tag FROM blo ORDER BY 1")]

    def jogador(self, tag):
        """Devolve (linha mais nova ou None, partidas por chave, problemas)."""
        versoes = [json.loads(x) for x, in self.db.execute("SELECT x FROM jog WHERE tag=? ORDER BY rowid", (tag,))]
        blocos = self.db.execute("SELECT k, arq, id, n, j FROM blo WHERE tag=? ORDER BY k, id", (tag,)).fetchall()
        ult, tudo, ruim = versoes[-1] if versoes else None, {}, []
        # "onde" diz em que arquivo está cada bloco; o de maior id é o que ficou
        valem = {(k, int(a, 36)): None for k, a in enumerate(ult["onde"] if ult else "")}
        for k, arq, i, _, _ in blocos:
            if (k, arq) in valem:
                valem[k, arq] = i
        ruim += [f"falta o bloco {k}" for (k, _), i in valem.items() if i is None]
        contadas = set()

        def juntar(nome, texto, n, vale):
            try:
                lista = abrir(texto)
            except Exception as e:  # qualquer estrago no pacote: anota e segue para o próximo
                ruim.append(f"{nome} não abre: {type(e).__name__} {e}")
                return
            chaves = {chave(b) for b in lista}
            if len(lista) != n:
                ruim.append(f"{nome}: {len(lista)} partidas, esperava {n}")
            if len(chaves) != len(lista):
                ruim.append(f"{nome}: partida repetida")
            if vale:
                if chaves & contadas:
                    ruim.append(f"{nome}: {len(chaves & contadas)} partidas já estavam em outro pacote")
                contadas.update(chaves)
            tudo.update((chave(b), b) for b in lista)

        # do mais velho para o mais novo: em repetição vale a versão mais nova. Versões antigas entram, elas podem ter o que se perdeu depois.
        for v in versoes[:-1]:
            juntar("pacote aberto antigo", v["aberto"], v["na"], False)
        for k, arq, i, n, j in blocos:
            juntar(f"bloco {k}", j, n, valem.get((k, arq)) == i)
        if ult:
            juntar("pacote aberto", ult["aberto"], ult["na"], True)
        return ult, tudo, ruim


def lotes(partidas, tamanho):
    """Divide sem separar as rodadas de um duelo, que têm o mesmo horário."""
    ini = 0
    while ini < len(partidas):
        fim = min(ini + tamanho, len(partidas))
        while fim < len(partidas) and partidas[fim]["t"] == partidas[fim - 1]["t"]:
            fim += 1
        yield partidas[ini:fim]
        ini = fim


def importar(srv, corpo):
    for espera in (1, 3, 10, None):
        try:
            return srv.post("/importar", corpo)
        except urllib.error.HTTPError as e:
            if e.code != 409 or espera is None:  # 409: o relógio do servidor gravou o mesmo jogador agora
                raise
            time.sleep(espera)


def enviar_jogador(srv, tag, linha, partidas, vivo, tem):
    """Manda o que falta. Devolve (enviadas, as que o servidor não aceita mais)."""
    selo = vivo["selo"] if vivo else ""
    faltam = sorted((b for c, b in partidas.items() if c not in tem), key=chave)
    vao = [b for b in faltam if b["t"] > selo]  # o servidor não reabre bloco fechado
    if vivo and not vao:
        return 0, len(faltam)
    linha = linha or {}
    corpo = {"tag": tag, "nome": (vivo or linha).get("nome")}
    if not vivo:  # "linha" só é usada por servidor que a conhece
        corpo |= {"fixo": linha.get("fixo") or 0, "linha": {c: linha[c] for c in ("furos", "formato", "perfil") if linha.get(c) is not None}}
    # Já tem partidas novas lá? Vai tudo junto: em lotes, o servidor fecharia as novas antes de chegar o resto das velhas.
    for lote in lotes(vao, len(vao) if tem else LOTE) if vao else [[]]:
        importar(srv, corpo | {"battles": lote})
    return len(vao), len(faltam) - len(vao)


def conferir(leitor):
    tags, total, ruins = leitor.tags(), 0, 0
    for tag in tags:
        _, partidas, ruim = leitor.jogador(tag)
        total += len(partidas)
        ruins += len(ruim)
        for r in ruim:
            print(f"  {tag}: {r}")
    print(f"Cópia de {leitor.m['em']}: {len(tags)} jogadores, {total} partidas, {ruins} problemas")
    return ruins


def restaurar(srv, leitor, tmp, so):
    atual = copia.Pasta(pathlib.Path(tmp, "servidor"))
    (dois := pathlib.Path(tmp, "2")).mkdir()

    def servidor():  # o que há no servidor agora; a segunda leitura só traz o que mudou
        copia.copiar(srv, atual)
        return Leitor(atual, dois, so)

    vivo, enviadas, falhas = servidor(), 0, 0
    for tag in leitor.tags():
        linha, partidas, _ = leitor.jogador(tag)
        la, tem, _ = vivo.jogador(tag)
        try:
            enviadas += enviar_jogador(srv, tag, linha, partidas, la, tem)[0]
        except OSError as e:
            falhas += 1
            print(f"  {tag} falhou: {e}")
    vivo.db.close()
    vivo, perdidas = servidor(), 0
    for tag in leitor.tags():
        faltam = leitor.jogador(tag)[1].keys() - vivo.jogador(tag)[1].keys()
        if faltam:
            perdidas += len(faltam)
            print(f"  {tag}: {len(faltam)} partidas não entraram")
    vivo.db.close()
    print(f"Enviadas {enviadas} partidas, {falhas} jogadores com falha, {perdidas} partidas ainda fora do servidor")
    return falhas + perdidas


def main(args=None):
    p = argparse.ArgumentParser(description="Confere e restaura a cópia de segurança")
    p.add_argument("--enviar", action="store_true")
    p.add_argument("--forcar", action="store_true")
    p.add_argument("--pasta")
    p.add_argument("--so", type=lambda t: t.strip().lstrip("#").upper().replace("O", "0"))
    o = p.parse_args(args)
    with tempfile.TemporaryDirectory() as tmp:
        leitor = Leitor(copia.Pasta(o.pasta) if o.pasta else copia.GitHub(), tmp, o.so or None)
        if not leitor.tags():
            raise SystemExit("Nenhum jogador na cópia com esse pedido")
        ruins = conferir(leitor)
        if ruins and not (o.enviar and o.forcar):
            raise SystemExit("Há problemas na cópia. Nada foi enviado.")
        if o.enviar and restaurar(copia.Servidor(), leitor, tmp, o.so or None):
            raise SystemExit("Nem tudo voltou. Veja acima; rodar de novo é seguro.")


if __name__ == "__main__":
    main()
