"""Cópia de segurança do banco, guardada como arquivos de um rascunho de lançamento (release) do GitHub.

Só baixa o que falta: bloco fechado nunca muda, então vem uma vez só; jogador vem de novo quando foi lido depois da última cópia.
Rascunho só aparece para quem pode escrever no repositório. Mesmo assim, nada que não seja público pelo app entra aqui (veja CAMPOS).

Arquivos (uma linha de JSON por registro, comprimidos):
  jogadores-SEQ-PARTE.jsonl.gz   linhas de jogadores, com o pacote aberto
  blocos-ARQ-SEQ.jsonl.gz        blocos fechados do banco de arquivo ARQ
  manifesto-SEQ.json             lista o que vale. O de maior SEQ manda; ele entra por último, então cópia pela metade não estraga a anterior.

Uso: python3 copia.py          guarda no GitHub (dentro do workflow copia.yml)
     python3 copia.py PASTA    guarda em uma pasta
"""
import base64, gzip, hashlib, http.client, json, os, pathlib, re, shutil, sys, tempfile, time, urllib.error, urllib.request

API = os.environ.get("AR_API", "https://api.analysis-royale.workers.dev")
PAGINA = 60          # linhas por pedido
PARTE = 100 * 2**20  # tamanho de cada arquivo. O GitHub aceita 1.000 por lançamento, cada um com menos de 2 GiB
DELTAS = 14          # depois de tantas cópias parciais, lê todos os jogadores de novo e joga as parciais fora
FOLGA = 10 * 60_000  # uma leitura pode ser gravada um pouco depois da hora que ela anota
# Fica de fora quando a pessoa abriu o app (vista, criada, perfil_em) e tudo que se calcula de novo.
CAMPOS = ("id", "tag", "nome", "fixo", "furos", "formato", "selo", "ult", "na", "aberto", "onde", "perfil")
NOSSO = re.compile(r"(jogadores|blocos|manifesto)-[\d-]+\.json(l\.gz)?$")


class Encolheu(Exception):
    """O banco perdeu dados: a cópia para antes de mexer em qualquer coisa."""


def pedir(metodo, url, corpo=None, cab=None, segredo=None, esperas=(2, 10, 30)):
    """Faz o pedido e devolve a resposta aberta. Repete em falha de rede, servidor fora ou limite de pedidos."""
    for espera in (*esperas, None):
        arq = open(corpo, "rb") if isinstance(corpo, pathlib.Path) else None
        try:
            r = urllib.request.Request(url, data=arq or corpo, method=metodo, headers={"User-Agent": "copia", **(cab or {})})
            if arq:
                r.add_header("Content-Length", str(corpo.stat().st_size))
            if segredo:  # este tipo de cabeçalho não segue redirecionamento: a chave não vai para outro endereço
                r.add_unredirected_header("Authorization", "Bearer " + segredo)
            return urllib.request.urlopen(r, timeout=300)
        except OSError as e:
            pausa = getattr(e, "headers", None) and e.headers.get("Retry-After")
            if espera is None or isinstance(e, urllib.error.HTTPError) and e.code < 500 and e.code != 429 and not pausa:
                raise
            time.sleep(min(int(pausa), 120) if pausa and pausa.isdigit() else espera)
        finally:
            if arq:
                arq.close()


class Servidor:
    """Fala com o servidor usando a identidade assinada do GitHub Actions. Ela dura poucos minutos: pede outra quando vence."""

    def __init__(self, api=API):
        self.api, self.id, self.vence = api, None, 0

    def identidade(self):
        if time.time() > self.vence - 60:
            url, chave = os.environ.get("ACTIONS_ID_TOKEN_REQUEST_URL"), os.environ.get("ACTIONS_ID_TOKEN_REQUEST_TOKEN")
            if not url or not chave:
                raise SystemExit("Sem identidade do GitHub: rode pelo workflow copia.yml, com id-token: write")
            with pedir("GET", url + "&audience=analysis-royale-api", segredo=chave) as r:
                self.id = json.load(r)["value"]
            meio = self.id.split(".")[1]
            self.vence = json.loads(base64.urlsafe_b64decode(meio + "=" * (-len(meio) % 4)))["exp"]
        return self.id

    def post(self, caminho, corpo=None):
        dados = json.dumps(corpo, ensure_ascii=False, separators=(",", ":")).encode() if corpo is not None else b""
        for resta in (2, 1, 0):  # repetir é seguro: a cópia só lê e a importação não duplica
            try:
                with pedir("POST", self.api + caminho, dados, {"Content-Type": "application/json"}, self.identidade()) as r:
                    return json.load(r)
            except (http.client.IncompleteRead, ValueError):  # a resposta caiu no meio
                if not resta:
                    raise

    def pagina(self, consulta, de, n=None):
        return self.post(f"/copia?{consulta}&de={de}&n={n or PAGINA}")["linhas"]

    def linhas(self, consulta, de):
        while lote := self.pagina(consulta, de):
            yield from lote
            de = lote[-1]["id"]


class Pasta:
    """Guarda em uma pasta."""

    def __init__(self, pasta):
        self.p = pathlib.Path(pasta)
        self.p.mkdir(parents=True, exist_ok=True)

    def listar(self):
        return [f.name for f in self.p.iterdir() if NOSSO.match(f.name)]

    def enviar(self, nome, arquivo):
        shutil.copyfile(arquivo, self.p / nome)

    def baixar(self, nome, destino):
        shutil.copyfile(self.p / nome, destino)

    def apagar(self, nome):
        (self.p / nome).unlink()


class GitHub:
    """Guarda em um rascunho de lançamento."""

    def __init__(self, criar=False):
        api, repo = os.environ.get("GITHUB_API_URL", "https://api.github.com"), os.environ["GITHUB_REPOSITORY"]
        self.base, self.chave, etiqueta = f"{api}/repos/{repo}/releases", os.environ["GITHUB_TOKEN"], os.environ.get("AR_LANCAMENTO", "copia")
        r = next((r for r in self.tudo(self.base) if r["draft"] and r["tag_name"] == etiqueta), None)
        if not r and not criar:
            raise SystemExit(f"Não achei o rascunho de lançamento \"{etiqueta}\"")
        if not r:
            novo = {"tag_name": etiqueta, "name": "Cópia de segurança", "draft": True, "body": "Feita por copia.yml. Não publique nem apague: scripts/restaurar.py lê daqui."}
            try:
                r = self.json("POST", self.base, novo)
            except urllib.error.HTTPError as e:
                raise SystemExit(f"O GitHub não deixou criar o rascunho ({e.code}). Crie à mão, uma vez, um rascunho de lançamento com a etiqueta \"{etiqueta}\"")
        self.url, self.envio = f"{self.base}/{r['id']}/assets", r["upload_url"].split("{")[0]
        self.ids = {}
        for a in self.tudo(self.url):
            if a["state"] == "uploaded":
                self.ids[a["name"]] = a["id"]
            else:  # sobra de um envio que caiu
                self.json("DELETE", f"{self.base}/assets/{a['id']}")

    def json(self, metodo, url, corpo=None):
        with pedir(metodo, url, json.dumps(corpo).encode() if corpo else None, {"Accept": "application/vnd.github+json"}, self.chave) as r:
            return json.loads(r.read() or "null")

    def tudo(self, url):
        pag = 1
        while lista := self.json("GET", f"{url}?per_page=100&page={pag}"):
            yield from lista
            pag += 1

    def listar(self):
        return list(self.ids)

    def enviar(self, nome, arquivo):
        for espera in (5, 30, None):
            try:
                with pedir("POST", f"{self.envio}?name={nome}", pathlib.Path(arquivo), {"Content-Type": "application/octet-stream"}, self.chave, esperas=()) as r:
                    self.ids[nome] = json.load(r)["id"]
                return
            except OSError:
                if espera is None:
                    raise
                time.sleep(espera)
                for a in self.tudo(self.url):  # o envio que caiu pode ter deixado um arquivo com este nome
                    if a["name"] == nome:
                        self.json("DELETE", f"{self.base}/assets/{a['id']}")

    def baixar(self, nome, destino):
        with pedir("GET", f"{self.base}/assets/{self.ids[nome]}", cab={"Accept": "application/octet-stream"}, segredo=self.chave) as r, open(destino, "wb") as f:
            shutil.copyfileobj(r, f)

    def apagar(self, nome):
        self.json("DELETE", f"{self.base}/assets/{self.ids[nome]}")
        del self.ids[nome]


def resumo(arquivo):
    with open(arquivo, "rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def baixar(loja, a, destino):
    """Baixa um arquivo do manifesto e confere se chegou igual ao que foi guardado."""
    loja.baixar(a["nome"], destino)
    if resumo(destino) != a["sha256"]:
        raise SystemExit(f"{a['nome']} está diferente do que foi guardado")


def ler_manifesto(loja):
    nomes = sorted((n for n in loja.listar() if n.startswith("manifesto-")), key=lambda n: int(n[10:-5]))
    if not nomes:
        return None
    with tempfile.TemporaryDirectory() as d:
        loja.baixar(nomes[-1], f"{d}/m")
        m = json.loads(pathlib.Path(d, "m").read_text())
    if m["versao"] != 1:
        raise SystemExit("Cópia de versão mais nova: atualize os scripts")
    return m


class Copia:
    def __init__(self, srv, loja, tmp):
        self.srv, self.loja, self.tmp = srv, loja, pathlib.Path(tmp)
        self.m = ler_manifesto(loja) or {"versao": 1, "seq": 0, "desde": 0, "jogadores": {"arquivos": [], "completa": 0, "total": 0, "ultimo": None}, "blocos": {}}

    def guardar(self):
        """Grava o manifesto novo e só depois apaga o que ele deixou de usar."""
        self.m["seq"] += 1
        self.m["em"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        nome, f = f"manifesto-{self.m['seq']:08}.json", self.tmp / "m"
        f.write_text(json.dumps(self.m, indent=1, ensure_ascii=False))
        self.loja.enviar(nome, f)
        usa = {nome} | {a["nome"] for p in (self.m["jogadores"], *self.m["blocos"].values()) for a in p["arquivos"]}
        for n in self.loja.listar():
            if NOSSO.match(n) and n not in usa:
                self.loja.apagar(n)

    def enviar(self, nome, f, linhas):
        a = {"nome": nome, "bytes": f.stat().st_size, "sha256": resumo(f), "linhas": linhas}
        if nome in self.loja.listar():  # sobra de uma cópia que parou antes do manifesto
            self.loja.apagar(nome)
        self.loja.enviar(nome, f)
        return a

    def partes(self, linhas, f):
        """Escreve as linhas em f, uma por vez. Para a cada PARTE bytes e devolve (quantas, última)."""
        linhas, fim = iter(linhas), False
        while not fim:
            n, ult = 0, None
            with open(f, "ab") as cru, gzip.GzipFile("", "wb", 6, cru, 0) as z:
                while cru.tell() < PARTE:
                    if (x := next(linhas, None)) is None:
                        fim = True
                        break
                    z.write(json.dumps(x, ensure_ascii=False, separators=(",", ":")).encode() + b"\n")
                    n, ult = n + 1, x
            if n:
                yield n, ult
            f.unlink(missing_ok=True)

    def conferir(self, o_que, consulta, ultimo):
        """A última linha copiada precisa continuar lá. Se sumiu, o banco foi apagado ou trocado."""
        achou = self.srv.pagina(consulta, ultimo["id"] - 1, 1) if ultimo else True
        # um bloco refeito troca de número para um maior; jogador nunca troca
        if not achou or ultimo and (achou[0]["id"] == ultimo["id"] or o_que == "jogadores") and any(achou[0][c] != v for c, v in ultimo.items()):
            raise Encolheu(f"{o_que}: a última linha copiada sumiu do servidor. A cópia ficou como estava. Se o banco foi refeito de propósito, troque AR_LANCAMENTO para começar outra")

    def jogadores(self):
        j, inicio, f = self.m["jogadores"], int(time.time() * 1000), self.tmp / "j"
        velhos, base = j["arquivos"], j["completa"]
        parciais = velhos[base:]
        completa = not velhos or len(parciais) >= DELTAS or sum(a["bytes"] for a in parciais) > sum(a["bytes"] for a in velhos[:base])
        linhas = ({c: x[c] for c in CAMPOS if c in x} for x in self.srv.linhas(f"desde={0 if completa else self.m['desde']}", 0))
        novos, total, ultimo = [], 0, j["ultimo"]
        for n, ult in self.partes(linhas, f):
            novos.append(self.enviar(f"jogadores-{self.m['seq'] + 1:08}-{len(novos)}.jsonl.gz", f, n))
            total += n
            if not ultimo or ult["id"] >= ultimo["id"]:
                ultimo = {"id": ult["id"], "tag": ult["tag"]}
        if completa and total < j["total"]:
            raise Encolheu(f"jogadores: eram {j['total']}, agora são {total}. A cópia ficou como estava")
        self.m["jogadores"] = {"arquivos": novos, "completa": len(novos), "total": total, "ultimo": ultimo} if completa else {**j, "arquivos": velhos + novos, "ultimo": ultimo}
        self.m["desde"] = inicio - FOLGA
        self.guardar()
        return total, completa

    def blocos(self, arq):
        b, f, copiados = self.m["blocos"].get(arq, {"arquivos": [], "ultimo": None}), self.tmp / "b", 0
        linhas = self.srv.linhas(f"arq={arq}", b["ultimo"]["id"] if b["ultimo"] else 0)
        if (primeira := next(linhas, None)) is None:
            return 0
        def todas():
            yield primeira
            yield from linhas
        antes = 0
        if b["arquivos"] and b["arquivos"][-1]["bytes"] < PARTE * .9:  # ainda cabe: continua o último, para não juntar arquivinhos
            baixar(self.loja, b["arquivos"][-1], f)
            antes = b["arquivos"].pop()["linhas"]
        for n, ult in self.partes(todas(), f):
            b["arquivos"].append(self.enviar(f"blocos-{arq}-{self.m['seq'] + 1:08}.jsonl.gz", f, antes + n))
            b["ultimo"], antes = {c: ult[c] for c in ("id", "tag", "k")}, 0
            self.m["blocos"][arq] = b
            self.guardar()  # a cada arquivo: se a cópia parar, continua daqui
            copiados += n
        return copiados

    def rodar(self):
        self.conferir("jogadores", "desde=0", self.m["jogadores"]["ultimo"])
        arqs = 0
        while self.srv.pagina(f"arq={arqs}", 0, 1) is not None:
            arqs += 1
        for a in range(max(arqs, len(self.m["blocos"]) and max(map(int, self.m["blocos"])) + 1)):
            self.conferir(f"arquivo {a}", f"arq={a}", self.m["blocos"].get(str(a), {}).get("ultimo"))
        # jogadores primeiro: um bloco fechado no meio do caminho aparece nos dois lados em vez de sumir dos dois
        total, completa = self.jogadores()
        blocos = sum(self.blocos(str(a)) for a in range(arqs))
        return {"jogadores": total, "completa": completa, "blocos": blocos}


def copiar(srv, loja):
    with tempfile.TemporaryDirectory() as tmp:
        return Copia(srv, loja, tmp).rodar()


def main(args):
    try:
        r = copiar(Servidor(), Pasta(args[0]) if args else GitHub(criar=True))
    except Encolheu as e:
        raise SystemExit(f"PAREI: {e}")
    print(f"Cópia {'completa' if r['completa'] else 'parcial'}: {r['jogadores']} jogadores e {r['blocos']} blocos novos")


if __name__ == "__main__":
    main(sys.argv[1:])
