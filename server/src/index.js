import { career, compact, expand } from './compact.js';
import { gameKey, saveKey } from './key.js';

const FRESH = 60e3;        // não consulta a API de novo antes disso
const ACTIVE = 45 * 864e5; // para de acompanhar contas que ninguém abre há 45 dias
const NEW_PER_DAY = 300;   // freio contra abuso
const MAX_ROWS = 5000;
const CAREER = 6 * 36e5;   // a carreira muda devagar
const FORMAT = 4;          // suba quando compact() ganhar campos: regrava as partidas que o jogo ainda informa
const HEAD = { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
const json = (body, status = 200) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: HEAD });

let ready;
const setup = db => ready ??= db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS accounts(tag TEXT PRIMARY KEY, nome TEXT, created INT, seen INT, checked INT)'),
  db.prepare('CREATE TABLE IF NOT EXISTS battles(tag TEXT, t TEXT, o TEXT, n INT, j TEXT, PRIMARY KEY(tag, t, o, n)) WITHOUT ROWID'),
  db.prepare('CREATE TABLE IF NOT EXISTS careers(tag TEXT PRIMARY KEY, at INT, formato INT, j TEXT)'),
  db.prepare('CREATE TABLE IF NOT EXISTS config(k TEXT PRIMARY KEY, v TEXT)'),
]).catch(e => { ready = undefined; throw e });

async function upstream(env, tag, path = '', kind = 'players') {
  const key = await gameKey(env);
  if (!key) throw new Error('Falta a chave do jogo');
  const r = await fetch(`${env.CR_BASE || 'https://proxy.royaleapi.dev/v1'}/${kind}/%23${tag}${path}`, { headers: { authorization: `Bearer ${key}` } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`API do jogo respondeu ${r.status}`);
  return r.json();
}

async function collect(env, tag, now) {
  const log = await upstream(env, tag, '/battlelog');
  if (!log?.length) { // tag errada ou conta parada
    await env.DB.prepare('UPDATE accounts SET checked=? WHERE tag=?').bind(now, tag).run();
    return null;
  }
  const nome = log.find(b => b.team?.length === 1)?.team[0].name ?? null;
  // grava só o que é novo
  const old = await env.DB.prepare('SELECT at, formato FROM careers WHERE tag=?').bind(tag).first(), same = old?.formato === FORMAT;
  const me = same && now - old.at < CAREER ? null : await upstream(env, tag).catch(e => (console.error(tag, e.message), null));
  const clan = me?.clan?.tag ? await upstream(env, me.clan.tag.replace('#', ''), '', 'clans').catch(e => (console.error(tag, e.message), null)) : null;
  const { t: last } = await env.DB.prepare('SELECT max(t) t FROM battles WHERE tag=?').bind(tag).first();
  const rows = log.flatMap(expand).map(compact).filter(b => b && (!last || !same || b.t >= last));
  const put = env.DB.prepare(`INSERT OR ${same ? 'IGNORE' : 'REPLACE'} INTO battles VALUES(?,?,?,?,?)`);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO accounts VALUES(?1,?2,?3,?3,?3) ON CONFLICT(tag) DO UPDATE SET nome=coalesce(?2,nome), checked=?3').bind(tag, nome, now),
    ...(me ? [env.DB.prepare('INSERT OR REPLACE INTO careers VALUES(?,?,?,?)').bind(tag, now, FORMAT, JSON.stringify(career(me, clan)))] : []),
    ...rows.map(b => put.bind(tag, b.t, b.o, b.n || 0, JSON.stringify(b))),
  ]);
  return true;
}

async function player(env, tag, since) {
  const now = Date.now(), db = env.DB;
  let acc = await db.prepare('SELECT * FROM accounts WHERE tag=?').bind(tag).first(), warn;
  if (!acc) {
    const { n } = await db.prepare('SELECT count(*) n FROM accounts WHERE created>?').bind(now - 864e5).first();
    if (n >= NEW_PER_DAY) return json({ erro: 'Muitas contas novas hoje. Tente amanhã.' }, 429);
  }
  if (!acc || now - acc.checked > FRESH) {
    try {
      if (!await collect(env, tag, now) && !acc) return json({ erro: 'Nenhuma partida recente com essa tag. Confira se digitou certo.' }, 404);
    } catch (e) {
      if (!acc) return json({ erro: 'O jogo não respondeu agora. Tente de novo em um minuto.' }, 502);
      warn = true;
    }
    acc = await db.prepare('SELECT * FROM accounts WHERE tag=?').bind(tag).first();
  }
  await db.prepare('UPDATE accounts SET seen=? WHERE tag=?').bind(now, tag).run();
  const me = await db.prepare('SELECT j FROM careers WHERE tag=?').bind(tag).first();
  const { results } = await db.prepare('SELECT j FROM battles WHERE tag=? AND t>=? ORDER BY t DESC, n DESC LIMIT ?').bind(tag, since, MAX_ROWS).all();
  // junta os textos prontos, sem reprocessar cada partida
  return json(`{"tag":"${tag}","nome":${JSON.stringify(acc.nome || '#' + tag)},"at":"${new Date(acc.checked).toISOString()}"${warn ? ',"atrasado":true' : ''}${me ? ',"perfil":' + me.j : ''},"battles":[${results.map(r => r.j).join(',')}]}`);
}

export default {
  async fetch(req, env) {
    const { pathname: path, searchParams } = new URL(req.url);
    if (path === '/chave' && req.method === 'POST') {
      await setup(env.DB);
      const s = await saveKey(req, env);
      return json({ ok: s === 200 }, s);
    }
    if (req.method !== 'GET') return json({ erro: 'Método não aceito.' }, 405);
    if (path === '/') {
      await setup(env.DB);
      return json({ ok: true, chave: !!await gameKey(env) });
    }
    if (path === '/contas') {
      await setup(env.DB);
      const { results } = await env.DB.prepare('SELECT tag, nome FROM accounts WHERE nome IS NOT NULL ORDER BY seen DESC LIMIT 50').all();
      return json({ contas: results });
    }
    const tag = decodeURIComponent(path.match(/^\/p\/([^/]{1,40})$/)?.[1] || '').replace(/^#/, '').toUpperCase().replace(/O/g, '0');
    if (!/^[0289PYLQGRJCUV]{3,14}$/.test(tag)) return json({ erro: 'Tag inválida.' }, 400);
    await setup(env.DB);
    // ?depois=20261229T100000.000Z devolve só dali em diante
    const since = searchParams.get('depois') || '';
    if (!/^(\d{8}T\d{6}\.\d{3}Z)?$/.test(since)) return json({ erro: 'Data inválida.' }, 400);
    return player(env, tag, since);
  },
  // a cada minuto, atualiza as 2 contas há mais tempo sem busca
  async scheduled(_, env) {
    await setup(env.DB);
    const now = Date.now();
    const { results } = await env.DB.prepare('SELECT tag FROM accounts WHERE seen>? AND checked<? ORDER BY checked LIMIT 2').bind(now - ACTIVE, now - 30 * 60e3).all();
    for (const { tag } of results)
      await collect(env, tag, now).catch(e => { console.error(tag, e.message); return env.DB.prepare('UPDATE accounts SET checked=? WHERE tag=?').bind(now, tag).run() });
  },
};
