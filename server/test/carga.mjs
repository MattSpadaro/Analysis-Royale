// Prova de carga: o servidor de verdade, milhares de jogadores e o relógio acelerado.
// Uso: node test/carga.mjs JOGADORES DIAS [LOTE] [ABRE]
import { readFileSync } from 'node:fs';
import { d1 } from './d1.mjs';
import servidor from '../src/index.js';
import { unpack } from '../../src/pack.js';
const [N, DIAS, LOTE = 5, ABRE = 2] = process.argv.slice(2).map(Number), MIN = 60e3, DIA = 864e5;
let semente = 7; const rnd = () => (semente = (semente * 1103515245 + 12345) % 2147483648) / 2147483648;
const real = JSON.parse(readFileSync(new URL('../../data/tops.json', import.meta.url))).battles;
let agora = Date.UTC(2027, 0, 4); Date.now = () => agora;
const erros = {}; console.error = (...a) => { const m = String(a.at(-1)); if (!m.includes('Experimental')) erros[m] = (erros[m] || 0) + 1; };

// cada jogador tem um jeito: quantas sessões por dia e quantas partidas em cada
const A = '0289PYLQGRJCUV', tag = i => { let s = ''; for (let n = i + 14 ** 4; n; n = Math.floor(n / 14)) s = A[n % 14] + s; return s; };
const P = new Map();
for (let i = 0; i < N; i++) {
  const r = rnd(), sess = r < .35 ? .15 : r < .75 ? .8 : r < .95 ? 1.8 : 4, tam = r < .75 ? 6 : r < .95 ? 9 : 14; // 35% quase não joga, 5% vive no jogo
  P.set(tag(i), { sess, tam, jogos: [], feitas: 0, prox: agora + rnd() * DIA / sess });
}
const id = i => ({ id: i, level: 16, maxLevel: 16 });
function partida(t) {
  const m = real[rnd() * real.length | 0], w = rnd() < .5 ? 1 : 0;
  const lado = (n, d, c) => ({ tag: '#' + n, name: n, crowns: c, kingTowerHitPoints: 7728, princessTowersHitPoints: [rnd() * 4858 | 0, 4858], elixirLeaked: rnd() * 6, cards: d.map(id), supportCards: [{ id: 159000000 }], clan: { name: 'Clã ' + (rnd() * 1e4 | 0), badgeId: 16000000 + (rnd() * 180 | 0) } });
  return { type: 'pathOfLegend', battleTime: new Date(t).toISOString().replace(/[-:]/g, ''), leagueNumber: 5, team: [lado('eu', m.md, w)], opponent: [lado(tag(rnd() * 5e7 | 0), m.od, 1 - w)] };
}
function jogar(p) { // gera o que aconteceu até agora
  while (p.prox <= agora) {
    let t = p.prox; const n = 1 + Math.round(-Math.log(1 - rnd()) * p.tam);
    for (let i = 0; i < n; i++, t += (3 + rnd() * 2) * MIN) p.jogos.push(t);
    p.prox = t - Math.log(1 - rnd()) * DIA / p.sess;
  }
}
let chamadas = 0, cpu = 0;
globalThis.fetch = async u => {
  const t = decodeURIComponent(u).match(/#(\w+)/)[1], p = P.get(t); chamadas++;
  if (!u.endsWith('/battlelog')) return new Response(JSON.stringify({ tag: '#' + t, wins: 1, losses: 1, battleCount: 2 }));
  jogar(p); const ja = p.jogos.filter(x => x <= agora);
  p.cache ??= new Map(); // a mesma partida precisa sair igual em duas consultas
  const L = ja.slice(-30).map(x => { if (!p.cache.has(x)) p.cache.set(x, partida(x)); return p.cache.get(x); }).reverse();
  for (const k of p.cache.keys()) if (k < (ja.at(-30) || 0)) p.cache.delete(k);
  return new Response(JSON.stringify(L));
};
const REL = ['* * * * *', '*/1 * * * *', '0-59 * * * *', '0-59/1 * * * *', '0-29,30-59 * * * *'];
const relogios = async () => { for (let c = 0; c < 5; c++) { const a = process.cpuUsage(); await servidor.scheduled({ cron: REL[c] }, env); cpu += process.cpuUsage(a).user / 1e3; } };
const env = { CR_TOKEN: 'x', LOTE, ABRE, DB: d1(), ARQ0: d1(), ARQ1: d1() };
for (const p of P.values()) { agora -= 3 * DIA; agora += 3 * DIA; jogar(p); }
let k = 0, minuto = 0; const abrir = t => servidor.fetch(new Request('http://x/j/' + t), env);
const inicio = performance.now();
for (const t of P.keys()) { agora += N > 4000 ? 18e7 / N : 1e3; if (++k % 4000 === 0) env.DB.db.exec("DELETE FROM config WHERE k LIKE 'novas-%'"); const r = await abrir(t); if (!r.ok && r.status !== 404) throw Error(await r.text()); await r.arrayBuffer(); if (Math.floor(agora / MIN) !== minuto) { minuto = Math.floor(agora / MIN); await relogios(); } }
for (let m = 0; m < 1440; m++) { agora += MIN; await relogios(); } // um dia para aprender o ritmo de cada um
cpu = 0; for (const j of env.DB.db.prepare('SELECT tag, ult FROM jogadores').all()) P.get(j.tag).de = j.ult.slice(0, 15);
const zero = { esc: env.DB.uso.escritas + env.ARQ0.uso.escritas, ch: chamadas }, t0 = agora, base = new Map([...P].map(([t]) => [t, 0]));
let atraso = 0; const tags = [...P.keys()];
for (let m = 0; m < DIAS * 1440; m++) {
  agora = t0 + m * MIN;
  await relogios();
  for (let v = N * .5 / 1440; v > 0; v--) if (v >= 1 || rnd() < v) await (await abrir(tags[rnd() * N | 0])).arrayBuffer(); // metade abre o app em cada dia
  if (m % 60 === 0) atraso = Math.max(atraso, env.DB.db.prepare('SELECT count(*) n FROM jogadores WHERE prox<?').get(agora - 30 * MIN).n);
}
// confere partida por partida o que foi guardado
const porGrupo = {}; agora += 1; let tem = 0, perdeu = 0, quem = 0, linhas = 0;
for (const j of env.DB.db.prepare('SELECT * FROM jogadores').all()) {
  const p = P.get(j.tag), texto = [...env.ARQ0.db.prepare('SELECT j FROM blocos WHERE tag=? ORDER BY k').all(j.tag), ...env.ARQ1.db.prepare('SELECT j FROM blocos WHERE tag=? ORDER BY k').all(j.tag)].map(r => r.j), L = [];
  for (const x of [...texto, j.aberto]) L.push(...await unpack(x));
  const S = new Set(L.map(b => b.t.slice(0, 15))); if (S.size !== L.length) throw Error('repetida em ' + j.tag); linhas += L.length;
  const primeira = p.de || L[0]?.t.slice(0, 15), devia = p.jogos.map(x => new Date(x).toISOString().replace(/[-:]/g, '').slice(0, 15)).filter(x => x >= primeira && x <= j.ult.slice(0, 15));
  const falta = devia.filter(x => !S.has(x)).length; tem += devia.length; perdeu += falta; if (falta) quem++; const g = porGrupo[p.tam + '/' + p.sess] ??= [0, 0]; g[0] += devia.length; g[1] += falta;
}
const uso = env.DB.uso.escritas + env.ARQ0.uso.escritas - zero.esc, bytes = env.DB.tamanho() + env.ARQ0.tamanho() + env.ARQ1.tamanho();
console.log(JSON.stringify({ jogadores: N, dias: DIAS, partidas: linhas, porJogadorDia: +(linhas / N / DIAS).toFixed(1), perdidas: perdeu, 'perdidas%': +(perdeu / tem * 100).toFixed(3), quemPerdeu: quem, 'buscas/dia': Math.round((chamadas - zero.ch) / DIAS), 'escritas/dia': Math.round(uso / DIAS), 'bytes/partida': +(bytes / linhas).toFixed(0), MB: { principal: +(env.DB.tamanho() / 1e6).toFixed(1), arquivo: +(env.ARQ0.tamanho() / 1e6).toFixed(1) }, 'cpu ms/relógio': +(cpu / (DIAS * 1440 * 5)).toFixed(2), aperto: env.DB.db.prepare("SELECT v FROM config WHERE k='aperto'").get()?.v, 'maior atraso': atraso, porGrupo, segundos: Math.round((performance.now() - inicio) / 1e3), erros }, null, 1));
if (process.env.PLANOS) for (const [s, p] of env.DB.uso.planos) console.log('-', p, '|', s.slice(0, 90));
