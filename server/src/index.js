import { career, compact, expand } from './compact.js';
import { gameKey, saveKey } from './key.js';

const H = 36e5;
const FRESH = 60e3;        // não consulta a API de novo antes disso
const ACTIVE = 45 * 864e5; // para de acompanhar contas que ninguém abre há 45 dias
const NEW_PER_DAY = 300;   // freio contra abuso
const MAX_ROWS = 5000;
const LOTE = 2;            // contas por minuto na busca automática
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
]).then(() => migrate(db)).catch(e => { ready = undefined; throw e });

// Colunas que chegaram depois: prox = quando buscar de novo, furos = vezes em que pode ter faltado partida, fixo = nunca para de acompanhar
const COLS = ['prox INT DEFAULT 0', 'furos INT DEFAULT 0', 'fixo INT DEFAULT 0'];
async function migrate(db) {
  const { results } = await db.prepare('SELECT name FROM pragma_table_info(\'accounts\')').all(), has = new Set(results.map(r => r.name));
  for (const c of COLS) if (!has.has(c.split(' ')[0])) await db.prepare(`ALTER TABLE accounts ADD COLUMN ${c}`).run();
}

// O jogo só informa umas 30 partidas. Volta antes de juntar 10 novas, no ritmo das últimas; quem parou é visto a cada 6 horas.
export function espera(times, now) {
  const T = times.map(t => Date.parse(t.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d).*/, '$1-$2-$3T$4:$5:$6Z'))).sort((a, b) => b - a), idle = now - T[0];
  if (!T.length || idle > 7 * 24 * H) return 12 * H;
  if (idle > 24 * H) return 6 * H;
  if (idle > 3 * H) return 2 * H;
  return 0.5 * H; // jogando agora: 30 minutos são umas 7 partidas
}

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
    await env.DB.prepare('UPDATE accounts SET checked=?, prox=? WHERE tag=?').bind(now, now + 12 * H, tag).run();
    return null;
  }
  const nome = log.find(b => b.team?.length === 1)?.team[0].name ?? null;
  // grava só o que é novo
  const old = await env.DB.prepare('SELECT at, formato FROM careers WHERE tag=?').bind(tag).first(), same = old?.formato === FORMAT;
  const me = same && now - old.at < CAREER ? null : await upstream(env, tag).catch(e => (console.error(tag, e.message), null));
  const clan = me?.clan?.tag ? await upstream(env, me.clan.tag.replace('#', ''), '', 'clans').catch(e => (console.error(tag, e.message), null)) : null;
  const { t: last } = await env.DB.prepare('SELECT max(t) t FROM battles WHERE tag=?').bind(tag).first();
  // se a partida mais antiga informada é mais nova que a última guardada, o jogo já esqueceu alguma no meio
  const times = log.map(b => b.battleTime), furo = last && times.length >= 20 && times.every(t => t > last) ? 1 : 0;
  const rows = log.flatMap(expand).map(compact).filter(b => b && (!last || !same || b.t >= last));
  const put = env.DB.prepare(`INSERT OR ${same ? 'IGNORE' : 'REPLACE'} INTO battles VALUES(?,?,?,?,?)`);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO accounts(tag, nome, created, seen, checked, prox, furos) VALUES(?1,?2,?3,?3,?3,?4,0) ON CONFLICT(tag) DO UPDATE SET nome=coalesce(?2,nome), checked=?3, prox=?4, furos=furos+?5').bind(tag, nome, now, now + espera(times, now), furo),
    ...(me ? [env.DB.prepare('INSERT OR REPLACE INTO careers VALUES(?,?,?,?)').bind(tag, now, FORMAT, JSON.stringify(career(me, clan)))] : []),
    ...rows.map(b => put.bind(tag, b.t, b.o, b.n || 0, JSON.stringify(b))),
  ]);
  return true;
}

async function player(env, tag, since, copia) {
  const now = Date.now(), db = env.DB;
  let acc = await db.prepare('SELECT * FROM accounts WHERE tag=?').bind(tag).first(), warn;
  if (copia) { // cópia de segurança: só lê, do mais antigo para o mais novo
    if (!acc) return json({ erro: 'Conta não acompanhada.' }, 404);
    const { results } = await db.prepare('SELECT j FROM battles WHERE tag=? AND t>=? ORDER BY t, n LIMIT ?').bind(tag, since, MAX_ROWS).all();
    return json(`{"tag":"${tag}","nome":${JSON.stringify(acc.nome)},"battles":[${results.map(r => r.j).join(',')}]}`);
  }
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
  return json(`{"tag":"${tag}","nome":${JSON.stringify(acc.nome || '#' + tag)},"at":"${new Date(acc.checked).toISOString()}"${warn ? ',"atrasado":true' : ''}${acc.furos ? ',"furos":' + acc.furos : ''}${me ? ',"perfil":' + me.j : ''},"battles":[${results.map(r => r.j).join(',')}]}`);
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
      const { results } = await env.DB.prepare(`SELECT tag, nome FROM accounts WHERE nome IS NOT NULL ${searchParams.has('todas') ? 'ORDER BY tag LIMIT 20000' : 'AND fixo=0 ORDER BY seen DESC LIMIT 50'}`).all();
      return json({ contas: results });
    }
    const tag = decodeURIComponent(path.match(/^\/p\/([^/]{1,40})$/)?.[1] || '').replace(/^#/, '').toUpperCase().replace(/O/g, '0');
    if (!/^[0289PYLQGRJCUV]{3,14}$/.test(tag)) return json({ erro: 'Tag inválida.' }, 400);
    await setup(env.DB);
    // ?depois=20261229T100000.000Z devolve só dali em diante
    const since = searchParams.get('depois') || '';
    if (!/^(\d{8}T\d{6}\.\d{3}Z)?$/.test(since)) return json({ erro: 'Data inválida.' }, 400);
    return player(env, tag, since, searchParams.has('copia'));
  },
  // a cada minuto, atualiza as contas cuja hora chegou, a mais atrasada primeiro
  async scheduled(_, env) {
    await setup(env.DB);
    const now = Date.now();
    const { results } = await env.DB.prepare('SELECT tag FROM accounts WHERE (seen>? OR fixo=1) AND prox<=? ORDER BY prox LIMIT ?').bind(now - ACTIVE, now, LOTE).all();
    for (const { tag } of results)
      await collect(env, tag, now).catch(e => { console.error(tag, e.message); return env.DB.prepare('UPDATE accounts SET checked=?, prox=? WHERE tag=?').bind(now, now + H / 4, tag).run() });
  },
};
