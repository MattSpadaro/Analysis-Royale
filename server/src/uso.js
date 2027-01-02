// Como o app é usado. É um servidor separado (wrangler-uso.jsonc), com um banco só dele: se falhar ou lotar, as partidas nem percebem.
//
// visitas:   uma linha por visita, com os eventos em JSON. Guardamos só o que o app manda e o dia: nem IP, nem tag, nem nome.
// aparelhos: uma linha por aparelho. "volta" tem um bit por dia desde o primeiro: bit 1 é "voltou no dia seguinte".
const TABELAS = [
  `CREATE TABLE IF NOT EXISTS visitas(id TEXT PRIMARY KEY, aparelho TEXT, dia INT, hora INT, seg INT, abriu INT, versao TEXT, sistema TEXT,
    navegador TEXT, instalado INT, origem TEXT, conta TEXT, eventos TEXT, erros TEXT) WITHOUT ROWID`,
  `CREATE INDEX IF NOT EXISTS por_dia ON visitas(dia, aparelho)`,
  `CREATE TABLE IF NOT EXISTS aparelhos(id TEXT PRIMARY KEY, primeiro INT, ultimo INT, volta INT) WITHOUT ROWID`,
  `CREATE INDEX IF NOT EXISTS por_primeiro ON aparelhos(primeiro)`,
  `CREATE INDEX IF NOT EXISTS por_ultimo ON aparelhos(ultimo)`,
];
const MAX = 12e3;            // bytes de uma visita; uma cheia, com 90 eventos, dá uns 3 mil
const AMOSTRA = 20000;       // visitas lidas por consulta; acima disso o painel lê uma parte dos aparelhos e multiplica
const DIA = 864e5, BRASILIA = 3 * 36e5;

let pronto;
const preparar = env => pronto ??= env.USO.batch(TABELAS.map(s => env.USO.prepare(s))).catch(e => { pronto = undefined; throw e; });

const diaDe = ms => Math.floor((ms - BRASILIA) / DIA);
const inteiro = (v, max) => Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0;
const curto = (v, n = 20) => String(v ?? '').replace(/[^\p{L}\p{N} .:_-]/gu, '').slice(0, n);

// Devolve a visita limpa, ou null se não for uma visita.
function ler(texto) {
  let v; try { v = JSON.parse(texto); } catch { return null; }
  if (!v || !/^[0-9a-f]{16}$/.test(v.i) || !/^[0-9a-f]{16}$/.test(v.a) || !v.e || typeof v.e !== 'object' || Array.isArray(v.e)) return null;
  const eventos = {};
  for (const [k, n] of Object.entries(v.e).slice(0, 90)) { const nome = curto(k, 48), q = inteiro(n, 36000); if (nome && q) eventos[nome] = q; }
  return {
    id: v.i, aparelho: v.a, seg: inteiro(v.d, 36000), abriu: inteiro(v.m, 120000), versao: curto(v.v, 12), sistema: curto(v.s), navegador: curto(v.n),
    instalado: v.p ? 1 : 0, origem: curto(v.o), conta: curto(v.c), eventos, erros: (Array.isArray(v.x) ? v.x : []).slice(0, 5).map(t => String(t).slice(0, 140)),
  };
}

async function receber(env, req) {
  const ip = req.headers.get('cf-connecting-ip') || '';
  if (env.LIMITE && !(await env.LIMITE.limit({ key: 'uso ' + ip })).success) return 429;
  if (+req.headers.get('content-length') > MAX) return 413;
  const texto = await req.text();
  if (texto.length > MAX) return 413;
  const v = ler(texto); if (!v) return 400;
  await preparar(env);
  const agora = Date.now(), dia = diaDe(agora), hora = new Date(agora - BRASILIA).getUTCHours();
  await env.USO.batch([
    // a mesma visita chega de novo, maior: fica a maior, no dia em que começou
    env.USO.prepare(`INSERT INTO visitas VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
      seg=excluded.seg, abriu=excluded.abriu, conta=excluded.conta, eventos=excluded.eventos, erros=excluded.erros WHERE excluded.seg>=visitas.seg AND excluded.aparelho=visitas.aparelho`)
      .bind(v.id, v.aparelho, dia, hora, v.seg, v.abriu, v.versao, v.sistema, v.navegador, v.instalado, v.origem, v.conta, JSON.stringify(v.eventos), JSON.stringify(v.erros)),
    env.USO.prepare(`INSERT INTO aparelhos VALUES(?1,?2,?2,1) ON CONFLICT(id) DO UPDATE SET
      ultimo=max(ultimo,?2), volta=volta | (1 << min(50, max(0, CAST(?2 AS INT)-primeiro))) WHERE ultimo<?2`).bind(v.aparelho, dia),
  ]);
  return 204;
}

// ---- painel: só somas, nunca um aparelho sozinho ----
let guardado = new Map();
async function painel(env, dias) {
  const agora = Date.now(), g = guardado.get(dias);
  if (g && agora - g.em < 2 * 60e3) return g.corpo;
  await preparar(env);
  const hoje = diaDe(agora), de = hoje - dias + 1, q = async (sql, ...a) => (await env.USO.prepare(sql).bind(...a).all()).results;
  const [{ n: total }] = await q('SELECT count(*) n FROM (SELECT 1 FROM visitas WHERE dia>=? LIMIT 400000)', de);
  // o código do aparelho é sorteado: cortar pelo primeiro pedaço dele dá uma amostra justa, sempre com as mesmas pessoas
  const parte = Math.min(1, AMOSTRA / (total || 1)), corte = parte === 1 ? 'g' : Math.floor(parte * 65536).toString(16).padStart(4, '0');
  const ONDE = 'dia>=? AND aparelho<?', por = campo => q(`SELECT ${campo} nome, count(DISTINCT aparelho) pessoas, count(*) n FROM visitas WHERE ${ONDE} GROUP BY 1 ORDER BY 2 DESC, 3 DESC LIMIT 20`, de, corte);
  const [geral, porDia, eventos, erros, sistema, navegador, instalado, origem, versao, conta, hora, ativos, retorno, meio] = await Promise.all([
    q(`SELECT count(*) visitas, count(DISTINCT aparelho) pessoas, sum(seg) seg, sum(seg<10) rapidas, avg(nullif(abriu,0)) abriu, sum(erros<>'[]') comErro FROM visitas WHERE ${ONDE}`, de, corte),
    q(`SELECT dia, count(*) visitas, count(DISTINCT aparelho) pessoas, sum(seg) seg FROM visitas WHERE ${ONDE} GROUP BY dia ORDER BY dia`, de, corte),
    q(`SELECT e.key nome, count(DISTINCT aparelho) pessoas, count(*) visitas, sum(e.value) n FROM visitas, json_each(visitas.eventos) e WHERE ${ONDE} GROUP BY 1 ORDER BY 2 DESC, 4 DESC LIMIT 400`, de, corte),
    q(`SELECT e.value nome, count(DISTINCT aparelho) pessoas, count(*) n FROM visitas, json_each(visitas.erros) e WHERE ${ONDE} GROUP BY 1 ORDER BY 3 DESC LIMIT 20`, de, corte),
    por('sistema'), por('navegador'), por('instalado'), por('origem'), por('versao'), por('conta'),
    q(`SELECT hora nome, count(DISTINCT aparelho) pessoas, count(*) n FROM visitas WHERE ${ONDE} GROUP BY 1`, de, corte),
    q('SELECT (SELECT count(*) FROM aparelhos WHERE ultimo>=?1) hoje, (SELECT count(*) FROM aparelhos WHERE ultimo>=?1-6) semana, (SELECT count(*) FROM aparelhos WHERE ultimo>=?1-29) mes, (SELECT count(*) FROM aparelhos WHERE primeiro>=?2) novos', hoje, de),
    // só entra quem já teve tempo de voltar
    q(`SELECT sum(primeiro<=?1-1) base1, sum(primeiro<=?1-1 AND volta&2>0) volta1, sum(primeiro<=?1-7) base7, sum(primeiro<=?1-7 AND volta&254>0) volta7,
      sum(primeiro<=?1-30) base30, sum(primeiro<=?1-30 AND volta&2147483392>0) volta30 FROM aparelhos WHERE primeiro>=?1-90 AND id<?2`, hoje, corte),
    q(`SELECT seg FROM visitas WHERE ${ONDE} ORDER BY seg LIMIT 1 OFFSET (SELECT count(*)/2 FROM visitas WHERE ${ONDE})`, de, corte, de, corte),
  ]);
  const corpo = JSON.stringify({ em: new Date(agora).toISOString(), dias, hoje, parte, geral: { ...geral[0], meio: meio[0]?.seg ?? 0 }, ativos: ativos[0], retorno: retorno[0], porDia, eventos, erros, sistema, navegador, instalado, origem, versao, conta, hora });
  guardado.set(dias, { em: agora, corpo });
  return corpo;
}

const CABECA = { 'access-control-allow-origin': '*', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
export default {
  async fetch(req, env) {
    const { pathname, searchParams } = new URL(req.url), dias = +searchParams.get('dias');
    try {
      if (pathname !== '/') return new Response(null, { status: 404, headers: CABECA });
      if (req.method === 'POST') return new Response(null, { status: await receber(env, req), headers: CABECA });
      if (req.method !== 'GET') return new Response(null, { status: 405, headers: CABECA });
      return new Response(await painel(env, [1, 7, 30, 90].includes(dias) ? dias : 7), { headers: { ...CABECA, 'content-type': 'application/json; charset=utf-8' } });
    } catch (e) { console.error(e); return new Response(null, { status: 500, headers: CABECA }); }
  },
};
