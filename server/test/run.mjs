// Sobe o servidor local com um jogo falso e testa o caminho todo.
import http from 'node:http'; import { spawn, execFileSync } from 'node:child_process'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import crypto from 'node:crypto'; import path from 'node:path';
import { compact, expand } from '../src/compact.js'; import { espera } from '../src/index.js';
const cards = (k, evo) => Array.from({ length: 8 }, (_, i) => ({ id: k + i, level: 9 + i % 3, maxLevel: i % 2 ? 11 : 16, ...(evo && i === 0 ? { evolutionLevel: evo } : {}) }));
const pl = (n, c, k, x = {}) => ({ tag: '#' + n, name: n, crowns: c, kingTowerHitPoints: 4800, princessTowersHitPoints: [3000, 1000], elixirLeaked: 1.234, supportCards: [{ id: 159000000 + c % 2 }], clan: { tag: '#C', name: 'Clã ' + n, badgeId: 16000001 }, cards: cards(k, 1), ...x });
const bt = (t, type, a, b, x = {}) => ({ type, battleTime: t, team: [pl('eu "aspas"', a, 26000000, x)], opponent: [pl('rival <b>', b, 26000010, { princessTowersHitPoints: null })] });
const LOG = [{ ...bt('20261229T100000.000Z', 'pathOfLegend', 1, 0, { trophyChange: 30 }), leagueNumber: 5 }, bt('20261229T090000.000Z', 'PvP', 0, 1, { startingTrophies: 14000, trophyChange: -29 }), bt('20261229T070000.000Z', 'PvP', 1, 1), bt('20261229T060000.000Z', 'clanMate', 1, 0),
  { ...bt('20261229T050000.000Z', 'riverRaceDuel', 2, 1), team: [{ ...pl('eu', 2, 1), cards: [], rounds: [pl('eu', 1, 26000000), pl('eu', 0, 26000000)] }], opponent: [{ ...pl('r', 1, 1), cards: [], rounds: [pl('r', 0, 26000010), pl('r', 1, 26000010)] }] }];
// o conversor daqui e o do coletor em Python precisam dar o mesmo resultado
const py = JSON.parse(execFileSync('python3', ['-c', 'import sys,json;sys.path.insert(0,"../scripts");import collect as c;print(json.dumps([x for b in json.load(sys.stdin) for x in map(c.compact,c.expand(b)) if x]))'], { input: JSON.stringify(LOG), env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }));
assert.deepEqual(JSON.parse(JSON.stringify(LOG.flatMap(expand).map(compact).filter(Boolean))), py);
{ // ritmo da busca: jogando agora volta logo, parado volta tarde
  const now = Date.UTC(2026, 11, 29, 12), t = h => new Date(now - h * 36e5).toISOString().replace(/[-:]/g, '');
  assert.deepEqual([[.2], [4], [30], [200], []].map(L => espera(L.map(t), now) / 36e5), [.5, 2, 6, 12, 12]);
}
let calls = 0, down = false, data = LOG;
const game = http.createServer((q, r) => { const prof = !q.url.endsWith('/battlelog'); if (!prof) calls++; assert.equal(q.headers.authorization, 'Bearer segredo-de-teste-123456'); if (down) { r.statusCode = 503; return r.end('{}') } if (q.url.includes('%23999')) { r.statusCode = 404; return r.end('{}') } if (q.url.includes('/clans/%23R82')) return r.end(JSON.stringify({ memberList: [{ tag: '#YP9GLURRP', trophies: 5, donations: 0 }, { tag: '#A', trophies: 9, donations: 3 }, { tag: '#B', trophies: 1, donations: 7 }] })); r.end(JSON.stringify(prof ? { tag: '#YP9GLURRP', cards: [{ level: 16, maxLevel: 16 }, { level: 6, maxLevel: 11 }], currentPathOfLegendSeasonResult: { leagueNumber: 5 }, wins: 5, losses: 3, clan: { tag: '#R82', name: 'Clã', badgeId: 16000158 }, badges: [{ name: 'YearsPlayed', level: 7, progress: 2766 }, { name: 'MasteryLog', level: 10, maxLevel: 10, iconUrls: { large: 'https://api-assets.clashroyale.com/playerbadges/512/ab-C_1.png' } }, { name: 'MasteryBats', level: 7, maxLevel: 10 }] } : data)) }).listen(0);
await new Promise(r => game.on('listening', r));
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }), other = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
const jwks = http.createServer((q, r) => r.end(JSON.stringify({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'a' }] }))).listen(0); await new Promise(r => jwks.on('listening', r));
const b6 = o => Buffer.from(JSON.stringify(o)).toString('base64url'), T = Date.now() / 1000 | 0;
const jwt = (x = {}, key = privateKey, alg = 'RS256') => { const m = b6({ alg, kid: 'a' }) + '.' + b6({ iss: 'https://token.actions.githubusercontent.com', aud: 'analysis-royale-api', repository_id: '1516821607', workflow_ref: 'MattSpadaro/Analysis-Royale/.github/workflows/chave.yml@refs/heads/main', nbf: T - 10, exp: T + 300, ...x }); return m + '.' + crypto.sign('sha256', Buffer.from(m), key).toString('base64url') };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w-')), env = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' }; for (const k of Object.keys(env)) if (/_proxy$/i.test(k)) delete env[k];
const w = spawn('npx', ['wrangler', 'dev', '--local', '--test-scheduled', '--port', '8799', '--persist-to', dir, '--var', `KEK:${crypto.randomBytes(32).toString('base64')}`, '--var', `GH_JWKS:http://127.0.0.1:${jwks.address().port}`, '--var', `CR_BASE:http://127.0.0.1:${game.address().port}`], { env, detached: true });
let out = ''; w.stdout.on('data', d => out += d); w.stderr.on('data', d => out += d);
const U = 'http://127.0.0.1:8799', get = async p => { const r = await fetch(U + p); return [r.status, await r.json(), r.headers] };
try {
  for (let i = 0; ; i++) { try { await get('/'); break } catch { if (i > 60) throw new Error(out); await new Promise(r => setTimeout(r, 500)) } }
  assert.equal((await get('/'))[1].chave, false); assert.equal((await get('/p/YP9GLURRP'))[0], 502); assert.equal(calls, 0);
  const post = async (j, body = 'segredo-de-teste-123456') => (await fetch(U + '/chave', { method: 'POST', headers: { authorization: 'Bearer ' + j }, body })).status;
  for (const j of ['', 'a.b.c', jwt({}, other), jwt({}, privateKey, 'none'), jwt({ aud: 'x' }), jwt({ iss: 'x' }), jwt({ repository_id: '1' }), jwt({ exp: T - 5 }), jwt({ workflow_ref: 'MattSpadaro/Analysis-Royale/.github/workflows/chave.yml@refs/pull/1/merge' }), jwt({ workflow_ref: 'MattSpadaro/Analysis-Royale/.github/workflows/collect.yml@refs/heads/main' })]) assert.equal(await post(j), 401, j);
  assert.equal(await post(jwt(), 'x y'), 400); assert.equal((await get('/'))[1].chave, false);
  assert.equal(await post(jwt()), 200); assert.equal((await get('/'))[1].chave, true);
  let [s, b, h] = await get('/p/%23yp9glurrp'); assert.equal(s, 200); assert.equal(h.get('access-control-allow-origin'), '*');
  assert.equal(b.nome, 'eu "aspas"'); assert.equal(b.battles.length, 5); assert.deepEqual(b.battles[0], py[0]); assert.deepEqual(b.perfil, { cla: 'Clã', esc: 16000158, anos: 7, dias: 2766, v: 5, d: 3, rec: 0, ms: ['ab-C_1'], col: 2, mx: 1, lga: 5, cn: 3, cr: 2, cd: 3, cds: 0 });
  await get('/p/YP9GLURRP'); assert.equal(calls, 1, 'dentro de 1 minuto não consulta de novo');
  assert.deepEqual((await get('/p/YP9GLURRP?depois=20261229T090000.000Z'))[1].battles.map(b => b.t.slice(9, 11)), ['10', '09']); assert.equal((await get('/p/YP9GLURRP?depois=x'))[0], 400);
  assert.equal((await get('/p/999'))[0], 404); assert.equal((await get('/p/abc!'))[0], 400); assert.equal((await get('/p/' + encodeURIComponent("Y' OR 1=1")))[0], 400);
  data = []; assert.equal((await get('/p/888'))[0], 404); data = LOG;
  down = true; assert.equal((await get('/p/PPP'))[0], 502); down = false;
  data = [bt('20261229T110000.000Z', 'PvP', 3, 0), ...LOG.slice(0, 1)];
  assert.equal((await get('/p/2PP'))[1].battles.length, 2);
  assert.deepEqual((await get('/contas'))[1].contas.map(a => a.tag), ['2PP', 'YP9GLURRP']);
  await fetch(U + '/__scheduled?cron=*+*+*+*+*'); assert.equal(calls, 5, 'contas recentes não são recoletadas');
  { // cópia só lê; a lista completa vem por tag; conta desconhecida não é criada
    const n = calls, [s1, c] = await get('/p/YP9GLURRP?copia=1'); assert.equal(s1, 200); assert.equal(c.battles.length, 5); assert.ok(c.battles[0].t < c.battles[4].t);
    assert.equal((await get('/p/PYL?copia=1'))[0], 404); assert.equal(calls, n);
    assert.deepEqual((await get('/contas?todas'))[1].contas.map(a => a.tag), ['2PP', 'YP9GLURRP']);
  }
  console.log('OK', calls, 'chamadas');
} finally { try { process.kill(-w.pid) } catch {} game.close(); jwks.close(); fs.rmSync(dir, { recursive: true, force: true }) }
process.exit(0);
