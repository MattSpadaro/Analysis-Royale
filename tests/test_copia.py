"""Cópia completa -> parcial -> restauração, com o servidor de verdade (em Node, bancos na memória) e um GitHub de mentira."""
import base64, gzip, http.server, io, json, os, pathlib, re, subprocess, sys, tempfile, threading, urllib.request
from contextlib import redirect_stdout

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "scripts"))
sys.dont_write_bytecode = True
import copia, restaurar

SERVIDOR = r"""
import http from 'node:http'; import crypto from 'node:crypto';
const R = process.env.RAIZ, { default: api } = await import(R + '/server/src/index.js'), { d1 } = await import(R + '/server/test/d1.mjs');
const { unpack } = await import(R + '/src/pack.js'), { encaixar } = await import(R + '/server/src/coleta.js'), { buscar, gravar, preparar } = await import(R + '/server/src/banco.js');
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }), b6 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const env = { DB: d1(), ARQ0: d1(), ARQ1: d1(), CHEIO: '200000' }, uso = { jogadores: 0, blocos: 0, importar: 0 };
const jwt = () => { const T = Date.now() / 1000 | 0, m = b6({ alg: 'RS256', kid: 'a' }) + '.' + b6({ iss: 'https://token.actions.githubusercontent.com', aud: 'analysis-royale-api', repository_id: '1516821607', workflow_ref: 'MattSpadaro/Analysis-Royale/.github/workflows/copia.yml@refs/heads/main', nbf: T - 10, exp: T + 300 }); return m + '.' + crypto.sign('sha256', Buffer.from(m), privateKey).toString('base64url'); };
const partida = (s, i) => { // campos variados, com faltas, e um duelo de três rodadas a cada 50
  const duelo = i % 50 < 3, t = s + (duelo ? i - i % 50 : i) * 200, x = (i * 7919 + s) % 1000, deck = k => Array.from({ length: 8 }, (_, c) => (26 + (c + k) % 3) * 1e6 + (c * 7 + k) % 90);
  const md = deck(x % 4), od = deck(x % 37), b = { t: new Date(t * 1000).toISOString().replace(/[-:]/g, ''), o: 'R' + x % 97, c: x % 4, oc: x % 3, md, od, hp: x % 5 ? 4000 + x : 0, ohp: x, lk: x % 6 ? x % 90 / 10 : null, olk: x % 70 / 10, m: duelo ? 'Duelo' : 'Troféus' };
  if (duelo) b.n = i % 50 + 1;
  if (x % 2) Object.assign(b, { tr: x - 500, dt: x % 60 - 30, tw: [2000 + x, 100], me: { [md[1]]: 1, [md[4]]: 2 }, nv: 14.25, ot: 'Zé "ç" ' + x });
  if (x % 3) Object.assign(b, { ob: 16000000 + x, og: 'Clã', tp: 159000000 + x % 5, otp: 159000002, oe: { [od[0]]: 1 }, onv: 15.38, lg: x % 7 + 1, otr: x });
  return b;
};
const http1 = http.createServer(async (q, r) => {
  const partes = []; for await (const p of q) partes.push(p); const corpo = Buffer.concat(partes), u = new URL(q.url, 'http://x');
  const fim = (s, o) => { r.statusCode = s; r.end(typeof o === 'string' ? o : JSON.stringify(o)); };
  try {
    if (u.pathname === '/jwks') return fim(200, { keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'a' }] });
    if (u.pathname === '/oidc') return q.headers.authorization === 'Bearer pedido-secreto' && u.searchParams.get('audience') === 'analysis-royale-api' ? fim(200, { value: jwt() }) : fim(401, {});
    if (u.pathname === '/uso') { fim(200, uso); for (const k in uso) uso[k] = 0; return; }
    if (u.pathname === '/semear') { // {tag, de, ate, s}: grava as partidas de..ate como a coleta gravaria
      await preparar(env);
      for (const { tag, de, ate, s } of JSON.parse(corpo)) {
        const a = await buscar(env, tag), j = a ? { ...a } : { tag, nome: 'Jogador ' + tag, criada: 1, vista: 12345, ritmo: 0, furos: 2, formato: 5, ult: '', selo: '', na: 0, aberto: '', onde: '', perfil: '{"cla":"Clã"}', perfil_em: 1, prox: 0, lida: 0 };
        await encaixar(env, j, Array.from({ length: ate - de }, (_, i) => partida(s, de + i))); j.lida = Math.max(Date.now(), (a?.lida || 0) + 1);
        if (!await gravar(env, j, a ? a.lida : null)) throw new Error('não gravou');
      }
      return fim(200, {});
    }
    if (u.pathname === '/tudo') { // todas as partidas de todos, abertas pelo código do app
      const o = {}, add = async (t, x) => (o[t] ??= []).push(...await unpack(x));
      for (const a of [env.ARQ0, env.ARQ1]) for (const b of a.db.prepare('SELECT * FROM blocos').all()) await add(b.tag, b.j);
      for (const j of env.DB.db.prepare('SELECT * FROM jogadores').all()) await add(j.tag, j.aberto);
      return fim(200, o);
    }
    if (u.pathname === '/estragar') { const [banco, sql] = JSON.parse(corpo); env[banco].db.exec(sql); return fim(200, {}); }
    const resp = await api.fetch(new Request('http://x' + q.url, { method: q.method, headers: q.headers, body: corpo.length ? corpo : undefined }), env), texto = await resp.text();
    if (u.pathname === '/importar') uso.importar++;
    if (u.pathname === '/copia' && u.searchParams.get('n') !== '1') uso[u.searchParams.has('arq') ? 'blocos' : 'jogadores'] += JSON.parse(texto).linhas?.length || 0;
    fim(resp.status, texto);
  } catch (e) { console.error(e); fim(500, {}); }
}).listen(0, '127.0.0.1', () => { env.GH_JWKS = `http://127.0.0.1:${http1.address().port}/jwks`; console.log(http1.address().port); });
"""


class Banco:
    """Um servidor vazio em outro processo."""

    def __init__(self):
        self.p = subprocess.Popen(["node", "--no-warnings", "--input-type=module", "-e", SERVIDOR], stdout=subprocess.PIPE, text=True, env={**os.environ, "RAIZ": str(RAIZ)})
        self.url = f"http://127.0.0.1:{int(self.p.stdout.readline())}"

    def __call__(self, rota, corpo=None):
        with urllib.request.urlopen(self.url + rota, json.dumps(corpo).encode() if corpo is not None else None) as r:
            return json.load(r)

    def usar(self):
        os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"], os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"] = self.url + "/oidc?v=1", "pedido-secreto"
        return copia.Servidor(self.url)

    def tudo(self):
        return {t: sorted(L, key=restaurar.chave) for t, L in self("/tudo").items()}


class FalsoGitHub(http.server.BaseHTTPRequestHandler):
    lancamentos, arquivos, prox, falhar = [], {}, 1, 0
    log_message = lambda *a: None

    def responder(self, s, o=None, cab=()):
        b = o if isinstance(o, bytes) else json.dumps(o).encode() if o is not None else b""
        self.send_response(s)
        for c in cab:
            self.send_header(*c)
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def fazer(self):
        G, corpo = FalsoGitHub, self.rfile.read(int(self.headers.get("Content-Length") or 0))
        rota, _, q = self.path.partition("?")
        if rota.startswith("/baixa/"):  # outro endereço: a chave não pode chegar aqui
            assert "Authorization" not in self.headers, "a chave vazou no redirecionamento"
            return self.responder(200, G.arquivos[int(rota[7:])]["b"])
        if self.headers["Authorization"] != "Bearer chave-secreta":
            return self.responder(401)
        ver = lambda a: {k: a[k] for k in ("id", "name", "state")}
        pag = int((re.search(r"[?&]page=(\d+)", self.path) or [0, 1])[1]) - 1
        if rota == "/repos/x/y/releases":
            if self.command == "GET":
                return self.responder(200, G.lancamentos[pag * 100:][:100])
            G.lancamentos.append({**json.loads(corpo), "id": 7, "upload_url": f"http://{self.headers['Host']}/envio{{?name,label}}"})
            return self.responder(201, G.lancamentos[-1])
        if rota == "/repos/x/y/releases/7/assets":
            return self.responder(200, [ver(a) for a in G.arquivos.values()][pag * 100:][:100])
        if rota == "/envio":
            nome = q.removeprefix("name=")
            if any(a["name"] == nome for a in G.arquivos.values()):
                return self.responder(422)
            G.prox += 1
            caiu = G.falhar > 0
            G.falhar -= caiu
            G.arquivos[G.prox] = {"id": G.prox, "name": nome, "state": "starter" if caiu else "uploaded", "b": corpo}
            return self.responder(502 if caiu else 201, ver(G.arquivos[G.prox]))
        i = int(rota.rsplit("/", 1)[1])
        if self.command == "DELETE":
            del G.arquivos[i]
            return self.responder(204)
        return self.responder(302, cab=[("Location", f"http://localhost:{self.server.server_port}/baixa/{i}")])

    do_GET = do_POST = do_DELETE = fazer


def deve_parar(f, trecho):
    try:
        f()
    except (SystemExit, copia.Encolheu) as e:
        assert trecho in str(e), e
    else:
        raise AssertionError("devia ter parado: " + trecho)


def rodar(*args):
    s = io.StringIO()
    try:
        with redirect_stdout(s):
            restaurar.main(list(args))
    finally:
        rodar.saida = s.getvalue()
    return rodar.saida


def main():
    gh = http.server.ThreadingHTTPServer(("127.0.0.1", 0), FalsoGitHub)
    threading.Thread(target=gh.serve_forever, daemon=True).start()
    os.environ.update(GITHUB_API_URL=f"http://127.0.0.1:{gh.server_port}", GITHUB_REPOSITORY="x/y", GITHUB_TOKEN="chave-secreta")
    copia.time.sleep = lambda s: None
    copia.PAGINA, copia.PARTE, copia.FOLGA = 7, 60_000, 0  # valores pequenos para passar por todos os caminhos
    nomes = lambda: sorted(a["name"] for a in FalsoGitHub.arquivos.values())
    tamanhos = {"2PP": 0, "2PY": 1, "2PL": 167, "2PQ": 168, "2PG": 900, "2PR": 2500, "2PJ": 5000, "2PC": 40, "2PU": 333, "2PV": 1300}
    A, bancos = Banco(), []
    bancos.append(A)
    try:
        s = 1_760_000_000
        A("/semear", [{"tag": t, "de": 0, "ate": n, "s": s} for t, n in tamanhos.items()])
        srv, fazer = A.usar(), lambda: copia.copiar(srv, copia.GitHub(criar=True))

        # 1. completa, com um envio que cai no meio
        FalsoGitHub.falhar = 1
        r = fazer()
        blocos = A("/uso")["blocos"]
        assert r == {"jogadores": 10, "completa": True, "blocos": blocos} and blocos > 60, r
        assert FalsoGitHub.lancamentos[0]["draft"] and sum(n.startswith("manifesto") for n in nomes()) == 1
        assert {n[:8] for n in nomes() if n[0] == "b"} == {"blocos-0", "blocos-1"} and len(nomes()) == 5, nomes()
        print("1. completa:", r, len(nomes()), "arquivos")

        # 2. nada mudou; depois, três jogadores mudam e um chega
        assert fazer() == {"jogadores": 0, "completa": False, "blocos": 0} and A("/uso")["blocos"] == 0
        A("/semear", [{"tag": "2PC", "de": 40, "ate": 60, "s": s}, {"tag": "2PL", "de": 167, "ate": 190, "s": s}, {"tag": "2PJ", "de": 5000, "ate": 5300, "s": s}, {"tag": "2P8", "de": 0, "ate": 75, "s": s}])
        r = fazer()
        uso = A("/uso")
        assert r["jogadores"] == uso["jogadores"] == 4 and r["blocos"] == uso["blocos"] == 4 and not r["completa"], (r, uso)
        print("2. parcial: só", r["jogadores"], "jogadores e", r["blocos"], "blocos baixados")

        # 3. nada privado nem chave guardados
        texto = b"".join(gzip.decompress(a["b"]) if a["name"].endswith("gz") else a["b"] for a in FalsoGitHub.arquivos.values())
        for x in (b"vista", b"criada", b"perfil_em", b"lida", b"secret", b"Bearer"):
            assert x not in texto, x

        # 4. só conferir não envia nada
        certo = A.tudo()
        total = sum(map(len, certo.values()))
        assert f"11 jogadores, {total} partidas, 0 problemas" in rodar() and A("/uso")["importar"] == 0
        print("4. conferida:", total, "partidas, sem repetição")

        # 5. restaura um jogador, depois todos, em um banco vazio. Repetir não envia nada
        B = Banco()
        bancos.append(B)
        B.usar()
        copia.Servidor.__init__.__defaults__ = (B.url,)
        rodar("--enviar", "--so", "#2pg")
        assert B.tudo().keys() == {"2PG"}
        print("5. restaurada:", rodar("--enviar").splitlines()[-1])
        assert B.tudo() == certo, "partidas diferentes"
        B("/uso")
        assert "Enviadas 0 partidas" in rodar("--enviar") and B("/uso")["importar"] == 0 and B.tudo() == certo
        print("   igual partida por partida; repetir enviou 0")

        # 6. servidor que perdeu tudo e já juntou partidas novas
        C = Banco()
        bancos.append(C)
        C.usar()
        C("/semear", [{"tag": "2PR", "de": 2400, "ate": 2560, "s": s}, {"tag": "2PV", "de": 1300, "ate": 1500, "s": s}])
        copia.Servidor.__init__.__defaults__ = (C.url,)
        # 2PV já fechou um bloco novo: as antigas não cabem mais, e isso precisa aparecer
        deve_parar(lambda: rodar("--enviar"), "Nem tudo voltou")
        assert "2PV: 1300 partidas não entraram" in rodar.saida and " 0 jogadores com falha" in rodar.saida, rodar.saida
        novo = C.tudo()
        assert {restaurar.chave(b) for b in certo["2PR"]} < {restaurar.chave(b) for b in novo["2PR"]} and len(novo["2PR"]) == 2560
        assert all(novo[t] == certo[t] for t in certo if t not in ("2PR", "2PV"))
        print("6. juntou com partidas novas sem repetir e avisou o que não cabe")

        # 7. banco apagado: a cópia para e nada muda
        antes, D = nomes(), Banco()
        bancos.append(D)
        srv = D.usar()
        deve_parar(fazer, "sumiu do servidor")
        assert nomes() == antes
        srv = A.usar()
        print("7. banco vazio não estraga a cópia")

        # 8. muitas parciais viram uma completa e as velhas saem
        copia.DELTAS = 3
        for i in range(3):
            A("/semear", [{"tag": "2PY", "de": 1 + i, "ate": 2 + i, "s": s}])
            r = fazer()
        assert any(json.loads(a["b"])["jogadores"]["total"] == 11 for a in FalsoGitHub.arquivos.values() if a["name"].startswith("manifesto")), nomes()
        assert f"{total + 3} partidas, 0 problemas" in rodar()
        print("8. parciais juntadas:", len(nomes()), "arquivos")

        # 9. pacotes estragados são achados
        with tempfile.TemporaryDirectory() as p:
            for sql, erro in (("UPDATE blocos SET n=n+1 WHERE id=1", "esperava"), ("UPDATE blocos SET j='AAAA' WHERE id=2", "não abre"), ("UPDATE blocos SET j=(SELECT j FROM blocos WHERE tag='2PJ' AND k=1) WHERE tag='2PJ' AND k=2", "já estavam"), ("DELETE FROM blocos WHERE id=5", "falta o bloco")):
                A("/estragar", ["ARQ0", sql])
                copia.copiar(srv, copia.Pasta(f"{p}/{erro}"))
                deve_parar(lambda: rodar("--pasta", f"{p}/{erro}"), "Há problemas")
                assert erro in rodar.saida, rodar.saida
        print("9. estragos achados: contagem, pacote ilegível, repetição, bloco que falta")
    finally:
        for b in bancos:
            b.p.kill()
        gh.shutdown()
    print("OK")


if __name__ == "__main__":
    main()
