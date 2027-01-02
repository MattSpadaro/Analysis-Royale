// Testes do servidor. Uso: node test/run.mjs
// regras.mjs e ataques.mjs rodam o servidor dentro do Node; aqui ele sobe no wrangler, com o D1 de verdade.
import http from 'node:http'; import { spawn, execFileSync } from 'node:child_process'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import crypto from 'node:crypto'; import path from 'node:path';
import { getPlatformProxy } from 'wrangler';
import { unpack } from '../../src/pack.js'; import { HORA as H, NUNCA, proximaBusca, pressa } from '../src/ritmo.js';
import { ANTIGO, CHAVE, cliente, contaAntiga, DIA, duelo, falsas, HORA, jogo, jwt, limpo, noApp, noNode, partida, partidas, RELOGIOS, responder, resultado, teste, texto, zerarJogo } from './apoio.mjs';
import regras from './regras.mjs'; import ataques from './ataques.mjs'; import usos from './uso.mjs';
process.chdir(path.resolve(import.meta.dirname, '..'));
const A = 'YP9GLURRP', dorme = ms => new Promise(r => setTimeout(r, ms));

await teste('o conversor daqui e o do coletor em Python dão o mesmo resultado', () => {
  const L = [{ ...partida(1, { type: 'pathOfLegend' }), leagueNumber: 5 }, partida(2), partida(3, { opponent: [partida(4).opponent[0]] }), duelo(5)];
  const py = execFileSync('python3', ['-c', 'import sys,json;sys.path.insert(0,"../scripts");import collect as c;print(json.dumps([x for b in json.load(sys.stdin) for x in map(c.compact,c.expand(b)) if x]))'], { input: JSON.stringify(L), env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
  assert.deepEqual(noApp(L), JSON.parse(py));
});
await teste('ritmo: quem joga agora é buscado logo, quem parou mais tarde, quem sumiu nunca', () => {
  const agora = Date.UTC(2026, 11, 29, 12), busca = (horas, x = {}) => { const horarios = horas.map(h => texto(agora - h * HORA)); return (proximaBusca({ horarios, ultima: horarios[0] || '', ritmo: pressa(horarios), agora, vista: agora, fixo: 0, ...x }) - agora) / H; };
  const seguido = Array.from({ length: 30 }, (_, i) => i / 30);
  assert.equal(busca(seguido), .75); assert.equal(busca(seguido, { aperto: 1 }), .75);
  for (const L of [[20, 21], [200], []]) { assert.equal(busca(L), 1, 'com folga, todos de hora em hora'); assert.equal(busca(L, { aperto: 1, fixo: 2 }), 1, 'conta garantida, mesmo lotado'); }
  assert.equal(busca([20, 21], { aperto: 1 }), 12); assert.equal(busca([200], { aperto: 1 }), 24);
  assert.equal(proximaBusca({ horarios: [], ultima: '', ritmo: 0, agora, vista: agora - 46 * DIA, fixo: 0 }), NUNCA);
});
await noNode(async () => { await regras(); await ataques(); await usos(); });

// ---- wrangler ----
zerarJogo(); let chaveErrada = 0;
const falso = http.createServer((q, r) => { if (!q.url.endsWith('/jwks') && q.headers.authorization !== 'Bearer ' + CHAVE) chaveErrada++; const [st, corpo] = responder(q.url); r.statusCode = st; r.end(corpo); }).listen(0, '127.0.0.1');
await new Promise(r => falso.on('listening', r)); const F = 'http://127.0.0.1:' + falso.address().port, U = 'http://127.0.0.1:8799';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w-')), env = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' }; for (const k of Object.keys(env)) if (/_proxy$/i.test(k)) { delete env[k]; delete process.env[k]; }
const velhas = noApp([...partidas(0, 199), duelo(199), ...partidas(200, 300)]);
{ const p = await getPlatformProxy({ persist: { path: dir + '/v3' } }), { DB } = p.env; // o banco como está hoje, no formato antigo
  await DB.batch(ANTIGO.map(s => DB.prepare(s))); await DB.batch([...contaAntiga('J8J8', velhas), ...contaAntiga('9L9L', velhas.slice(0, 9), 1)].map(([q, ...a]) => DB.prepare(q).bind(...a))); await p.dispose(); }
const w = spawn('npx', ['wrangler', 'dev', '--local', '--test-scheduled', '--port', '8799', '--persist-to', dir, ...Object.entries({ KEK: crypto.randomBytes(32).toString('base64'), GH_JWKS: F + '/jwks', CR_BASE: F, CHEIO: '1', LOTE: '4' }).flatMap(([k, v]) => ['--var', `${k}:${v}`])], { env, detached: true });
let saida = ''; w.stdout.on('data', d => saida += d); w.stderr.on('data', d => saida += d);
const s = cliente((p, o) => fetch(U + p, o)), relogios = () => Promise.all(RELOGIOS.map(c => fetch(`${U}/__scheduled?cron=${encodeURIComponent(c)}`).then(r => assert.equal(r.status, 200))));
try {
  for (let i = 0; ; i++) { try { await fetch(U + '/x'); break; } catch { if (i > 120) throw new Error(saida); await dorme(500); } }
  await teste('wrangler: sem chave não pergunta ao jogo; a chave entra pelo robô', async () => {
    jogo.listas[A] = [...partidas(0, 3), duelo(3)];
    assert.equal((await s.get('/'))[1].chave, false); assert.equal((await s.get('/j/' + A))[0], 502); assert.equal(jogo.perguntas.length, 0);
    for (const j of falsas('chave')) assert.equal((await s.post('/chave', CHAVE, j))[0], 401);
    assert.equal((await s.post('/chave', 'x y', jwt('chave')))[0], 400); assert.equal((await s.post('/chave', CHAVE, jwt('chave')))[0], 200);
    const [st, r] = await s.get('/'); assert.equal(st, 200); assert.equal(r.chave, true); assert.equal(r.arquivos, 2); assert.ok(r.bytes > 0);
  });
  await teste('wrangler: /j em pacotes, /p antigo, cabeçalhos e endereços errados', async () => {
    const [st, r, h] = await s.get('/j/%23yp9glurrp'), certo = noApp(jogo.listas[A]);
    assert.equal(st, 200); assert.equal(h.get('access-control-allow-origin'), '*'); assert.equal(h.get('cache-control'), 'no-store'); assert.equal(h.get('x-content-type-options'), 'nosniff');
    assert.equal(r.nome, 'eu'); assert.deepEqual([r.desde, r.fechados, r.blocos], [0, 0, []]); assert.deepEqual(limpo(await unpack(r.aberto)), certo);
    assert.deepEqual(r.perfil, { cla: 'Clã', esc: 16000158, anos: 7, dias: 2766, v: 5, d: 3, rec: 0, ms: [], cn: 3, cr: 2, cd: 3, cds: 0 });
    assert.deepEqual((await s.get('/p/' + A))[1].battles, [...certo].reverse()); assert.equal(jogo.perguntas.length, 1, 'dentro de 1 minuto não consulta de novo');
    assert.deepEqual((await s.get(`/p/${A}?depois=${certo[2].t}`))[1].battles, certo.slice(2).reverse());
    for (const [p, c] of [['/p/' + A + '?depois=x', 400], ['/j/999', 404], ['/j/abc!', 400], ['/j/%', 400], ['/x', 404]]) { const [x, , h] = await s.get(p); assert.equal(x, c, p); assert.equal(h.get('access-control-allow-origin'), '*'); }
    assert.equal((await fetch(U + '/j/' + A, { method: 'DELETE' })).status, 405); assert.deepEqual((await s.get('/contas'))[1].contas, [{ tag: A, nome: 'eu' }]);
  });
  await teste('wrangler: migra as tabelas antigas, fecha blocos e troca de arquivo', async () => {
    jogo.listas.J8J8 = partidas(290, 310); assert.deepEqual(await s.tudo('J8J8'), noApp([...partidas(0, 199), duelo(199), ...partidas(200, 310)]));
    await relogios(); await relogios(); assert.equal((await s.tudo('9L9L')).length, 9);
    await s.post('/importar', { tag: 'Q8Q8', battles: noApp(partidas(0, 500)) }); assert.deepEqual(await s.tudo('Q8Q8'), noApp(partidas(0, 500)));
    const [a0, a1, a2] = await Promise.all([0, 1, 2].map(a => s.post('/copia?arq=' + a).then(r => r[1].linhas))); assert.ok(a0.length && a1.length); assert.equal(a2, null);
  });
  await teste('wrangler: pedidos juntos para a mesma conta e cinco relógios juntos', async () => {
    const tags = [...'0289PYLQGR'].map(x => 'UU' + x); for (const t of tags) { jogo.listas[t] = partidas(140, 170); assert.equal((await s.post('/importar', { tag: t, battles: noApp(partidas(0, 150)) }))[0], 200); }
    jogo.perguntas = []; await relogios(); assert.deepEqual(jogo.perguntas.filter(t => t.startsWith('UU')).sort(), [...tags].sort());
    for (const t of tags) assert.deepEqual(await s.tudo(t), noApp(partidas(0, 170)));
    jogo.listas.V8V8 = partidas(0, 30); const R = await Promise.all(Array.from({ length: 5 }, () => s.get('/j/V8V8'))); for (const [st, r] of R) { assert.equal(st, 200); assert.equal((await unpack(r.aberto)).length, 30); }
  });
  await teste('wrangler: muitas contas novas do mesmo endereço recebem 429', async () => {
    const R = []; for (const x of '0289PYLQGRJCUV') { jogo.listas['CC' + x] = partidas(0, 3); R.push((await s.get('/j/CC' + x))[0]); }
    assert.ok(R.includes(429), R.join()); assert.equal((await s.get('/j/' + A))[0], 200); assert.equal(chaveErrada, 0);
  });
} finally { try { process.kill(-w.pid); } catch {} falso.close(); await dorme(300); fs.rmSync(dir, { recursive: true, force: true }); }
process.exit(resultado());
