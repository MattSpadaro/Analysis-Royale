// Peças dos testes: jogo falso, identidade falsa do GitHub e o servidor de verdade rodando dentro do Node.
import assert from 'node:assert/strict'; import crypto from 'node:crypto'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { d1 } from './d1.mjs';
import { unpack } from '../../src/pack.js';
import { compact, expand } from '../src/compact.js';

export const RELOGIOS = ['* * * * *', '*/1 * * * *', '0-59 * * * *', '0-59/1 * * * *', '0-29,30-59 * * * *'];
export const MIN = 60e3, HORA = 60 * MIN, DIA = 24 * HORA, CHAVE = 'segredo-de-teste-123456';
const RAIZ = path.resolve(import.meta.dirname, '../..');

// ---- partidas ----
export const INICIO = Date.UTC(2026, 11, 1);
export const texto = ms => new Date(ms).toISOString().replace(/[-:]/g, '');
const cartas = (k, evo) => Array.from({ length: 8 }, (_, i) => ({ id: k + i, level: 9 + i % 3, maxLevel: i % 2 ? 11 : 16, ...(evo && !i ? { evolutionLevel: evo } : {}) }));
export const lado = (nome, coroas, k = 26000000, x = {}) => ({ tag: '#' + nome, name: nome, crowns: coroas, kingTowerHitPoints: 4800, princessTowersHitPoints: [3000, 1000], elixirLeaked: 1.234, supportCards: [{ id: 159000000 + coroas % 2 }], clan: { tag: '#C', name: 'Clã ' + nome, badgeId: 16000001 }, cards: cartas(k, 1), ...x });
// a partida número i acontece i*4 minutos depois do início
export const partida = (i, x = {}) => ({ type: 'PvP', battleTime: texto(INICIO + i * 4 * MIN), team: [lado('eu "aspas"', i % 2)], opponent: [lado('rival' + i, 1 - i % 2, 26000010, { princessTowersHitPoints: null })], ...x });
export const partidas = (de, ate) => Array.from({ length: ate - de }, (_, i) => partida(de + i));
export const duelo = (i, x = {}) => ({ ...partida(i), type: 'riverRaceDuel', team: [{ ...lado('eu', 2), cards: [], rounds: [lado('eu', 1), lado('eu', 0), lado('eu', 1)] }], opponent: [{ ...lado('r', 1), cards: [], rounds: [lado('r', 0, 26000010), lado('r', 1, 26000010), lado('r', 0, 26000010)] }], ...x });
export const limpo = x => JSON.parse(JSON.stringify(x));
export const noApp = L => limpo(L.flatMap(expand).map(compact).filter(Boolean));

// ---- jogo falso: devolve as 30 últimas, da mais nova para a mais velha ----
export const jogo = { listas: {}, estado: 200, perguntas: [], cru: null };
export function responder(url) {
  if (url.endsWith('/jwks')) return [200, JSON.stringify({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'a' }] })];
  const [, tipo, tag, fim] = decodeURIComponent(url).match(/\/(players|clans)\/#(\w+)(\/battlelog)?$/);
  if (fim) jogo.perguntas.push(tag);
  if (jogo.estado !== 200) return [jogo.estado, '{}'];
  if (tipo === 'clans') return [200, JSON.stringify({ memberList: [{ tag: '#YP9GLURRP', trophies: 5, donations: 0 }, { tag: '#A', trophies: 9, donations: 3 }, { tag: '#B', trophies: 1, donations: 7 }] })];
  if (!fim) return [200, JSON.stringify({ tag: '#' + tag, wins: 5, losses: 3, clan: { tag: '#R82', name: 'Clã', badgeId: 16000158 }, badges: [{ name: 'YearsPlayed', level: 7, progress: 2766 }] })];
  if (jogo.cru != null) return [200, jogo.cru];
  const L = jogo.listas[tag];
  return L ? [200, JSON.stringify(L.slice(-30).reverse())] : [404, '{}'];
}
export const zerarJogo = () => Object.assign(jogo, { listas: {}, estado: 200, perguntas: [], cru: null });

// ---- identidade do GitHub ----
const par = () => crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const { publicKey, privateKey } = par(); export const outraChave = par().privateKey;
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
export const fluxo = (nome, ref = 'refs/heads/main') => ({ workflow_ref: `MattSpadaro/Analysis-Royale/.github/workflows/${nome}.yml@${ref}` });
export function jwt(nome, x = {}, chave = privateKey, alg = 'RS256') {
  const T = Math.floor(Date.now() / 1000), m = b64({ alg, kid: 'a' }) + '.' + b64({ iss: 'https://token.actions.githubusercontent.com', aud: 'analysis-royale-api', repository_id: '1516821607', ...fluxo(nome), nbf: T - 10, exp: T + 300, ...x });
  return m + '.' + crypto.sign('sha256', Buffer.from(m), chave).toString('base64url');
}
export const falsas = nome => ['', 'a.b.c', jwt(nome, {}, outraChave), jwt(nome, {}, privateKey, 'none'), jwt(nome, { aud: 'x' }), jwt(nome, { iss: 'x' }), jwt(nome, { repository_id: '1' }), jwt(nome, { exp: 5 }), jwt(nome, { nbf: 9e9 }), jwt(nome, fluxo(nome, 'refs/pull/1/merge')), jwt(nome, fluxo('collect')), jwt(nome) + '.x'];

// ---- cliente: igual para o servidor dentro do Node e para o wrangler ----
export function cliente(pedir) {
  const c = {
    get: async p => { const r = await pedir(p, {}); return [r.status, await r.json(), r.headers]; },
    post: async (p, corpo, token) => { const r = await pedir(p, { method: 'POST', headers: { authorization: 'Bearer ' + (token ?? jwt('copia')) }, body: corpo === undefined || typeof corpo === 'string' ? corpo : JSON.stringify(corpo) }); return [r.status, await r.json()]; },
    // o que o celular faz: pede blocos até ter todos
    tudo: async tag => {
      let k = 0, L = [];
      for (;;) {
        const [s, r] = await c.get(`/j/${tag}?b=${k}`); assert.equal(s, 200, JSON.stringify(r));
        assert.equal(r.desde, k); for (const b of r.blocos) L.push(...await unpack(b)); k += r.blocos.length;
        if (k >= r.fechados) return limpo([...L, ...await unpack(r.aberto)]);
        assert.ok(r.blocos.length, `bloco ${k} sumiu`);
      }
    },
  };
  return c;
}

// ---- servidor dentro do Node: relógio de mentira e bancos que podem falhar ----
export const relogio = { agora: 0 };
export async function noNode(fn) {
  const antes = [globalThis.fetch, Date.now, console.error]; Date.now = () => relogio.agora; console.error = () => {};
  globalThis.fetch = async u => { const [status, corpo] = responder(String(u)); return new Response(corpo, { status }); };
  try { await fn(); } finally { [globalThis.fetch, Date.now, console.error] = antes; }
}
// falha(sql) roda antes de cada comando: pode lançar um erro ou esperar por outra coisa
const vigiado = db => {
  const v = { falha: null, ...db }, cerca = (sql, s) => ({ bind: (...a) => cerca(sql, s.bind(...a)), ...Object.fromEntries(['run', 'all', 'first'].map(m => [m, async () => { await v.falha?.(sql); return s[m](); }])) });
  v.prepare = sql => cerca(sql, db.prepare(sql)); return v;
};
let copias = 0; const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'ar-')); process.on('exit', () => fs.rmSync(pasta, { recursive: true, force: true }));
export async function servidor(vars = {}) {
  // cada teste ganha a sua cópia do código: a memória dos módulos começa vazia, como em uma máquina nova
  const dir = path.join(pasta, String(copias++));
  fs.cpSync(RAIZ + '/server/src', dir + '/server/src', { recursive: true }); fs.cpSync(RAIZ + '/src/pack.js', dir + '/src/pack.js'); fs.writeFileSync(dir + '/package.json', '{"type":"module"}');
  const { default: S } = await import(pathToFileURL(dir + '/server/src/index.js'));
  zerarJogo(); relogio.agora = INICIO + 30 * DIA;
  const env = { CR_TOKEN: CHAVE, KEK: Buffer.alloc(32, 7).toString('base64'), DB: vigiado(d1()), ARQ0: vigiado(d1()), ARQ1: vigiado(d1()), ...vars };
  const c = cliente((p, o) => S.fetch(new Request('http://x' + p, { ...o, headers: { 'cf-connecting-ip': '1.1.1.1', ...o.headers } }), env));
  return { ...c, env, sql: (q, ...a) => env.DB.db.prepare(q).all(...a), relogio: i => S.scheduled({ cron: RELOGIOS[i] }, env), relogios: () => Promise.all(RELOGIOS.map(cron => S.scheduled({ cron }, env))) };
}

// o servidor do uso, com o banco dele
export async function servidorDeUso() {
  const dir = path.join(pasta, String(copias++)); fs.mkdirSync(dir); fs.writeFileSync(dir + '/uso.mjs', fs.readFileSync(RAIZ + '/server/src/uso.js'));
  const { default: S } = await import(pathToFileURL(dir + '/uso.mjs')); relogio.agora = INICIO + 30 * DIA;
  const env = { USO: vigiado(d1()) }, pedir = (p, o) => S.fetch(new Request('http://x' + p, o), env);
  return { env, pedir, get: async p => { const r = await pedir(p); return [r.status, r.status === 200 ? await r.json() : null]; } };
}

// ---- tabelas do formato antigo ----
export const ANTIGO = ['CREATE TABLE accounts(tag TEXT PRIMARY KEY, nome TEXT, created INT, seen INT, checked INT, prox INT, furos INT, fixo INT DEFAULT 0)', 'CREATE TABLE battles(tag TEXT, t TEXT, o TEXT, n INT, j TEXT, PRIMARY KEY(tag, t, o, n)) WITHOUT ROWID', 'CREATE TABLE careers(tag TEXT PRIMARY KEY, at INT, formato INT, j TEXT)'];
export const contaAntiga = (tag, L, fixo = 0) => [['INSERT INTO accounts VALUES(?,?,?,?,?,0,2,?)', tag, 'antigo ' + tag, 1, INICIO + 10 * DIA, INICIO + 10 * DIA, fixo], ['INSERT INTO careers VALUES(?,?,?,?)', tag, INICIO, 4, '{"v":9}'], ...L.map(b => ['INSERT INTO battles VALUES(?,?,?,?,?)', tag, b.t, b.o, b.n || 0, JSON.stringify(b)])];

// ---- placar ----
const placar = { certo: 0, erros: [] };
export async function teste(nome, fn) {
  try { await fn(); placar.certo++; console.log('ok   ', nome); }
  catch (e) { placar.erros.push(nome); console.log('FALHA', nome, '\n      ', String(e.stack).split('\n').slice(0, 14).join('\n       ')); }
}
export function resultado() { console.log(`\n${placar.certo} certos, ${placar.erros.length} com falha`); return placar.erros.length ? 1 : 0; }
