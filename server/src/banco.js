// Onde tudo fica guardado.
//
// jogadores: uma linha por jogador, com as partidas mais novas em um pacote aberto. Abrir o app lê só esta linha.
// blocos:    partidas antigas em pacotes fechados, que nunca mudam. Ficam nos bancos de arquivo (ARQ0, ARQ1...).
//            Quando um enche, os próximos vão para o seguinte. Nada precisa ser mudado de lugar.
const BLOCO = `CREATE TABLE IF NOT EXISTS blocos(id INTEGER PRIMARY KEY, tag TEXT, k INT, n INT, de TEXT, ate TEXT, j TEXT, v INT, UNIQUE(tag, k))`;
const PRINCIPAL = [
  `CREATE TABLE IF NOT EXISTS jogadores(tag TEXT PRIMARY KEY, nome TEXT, criada INT, vista INT, lida INT DEFAULT 0, prox INT, fixo INT DEFAULT 0,
    ritmo INT DEFAULT 0, furos INT DEFAULT 0, formato INT DEFAULT 0, ult TEXT DEFAULT '', selo TEXT DEFAULT '', na INT DEFAULT 0, aberto TEXT DEFAULT '', onde TEXT DEFAULT '', perfil TEXT, perfil_em INT DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS por_hora ON jogadores(prox)`,
  `CREATE TABLE IF NOT EXISTS recentes(tag TEXT PRIMARY KEY, nome TEXT, vista INT) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS config(k TEXT PRIMARY KEY, v TEXT)`,
];

export const arquivos = env => Object.keys(env).filter(k => /^ARQ\d+$/.test(k)).sort((a, b) => a.slice(3) - b.slice(3)).map(k => env[k]);

let pronto;
export const preparar = env => pronto ??= Promise.all([
  env.DB.batch(PRINCIPAL.map(s => env.DB.prepare(s))),
  ...arquivos(env).map(a => a.prepare(BLOCO).run()),
]).catch(e => { pronto = undefined; throw e; });

export const buscar = (env, tag) => env.DB.prepare('SELECT * FROM jogadores WHERE tag=?').bind(tag).first();

export const config = {
  ler: async (env, k) => (await env.DB.prepare('SELECT v FROM config WHERE k=?').bind(k).first())?.v ?? null,
  gravar: (env, k, v) => env.DB.prepare('INSERT OR REPLACE INTO config VALUES(?,?)').bind(k, String(v)).run(),
  // soma 1 e devolve o total: conta sem varrer a tabela de jogadores
  somar: async (env, k) => +(await env.DB.prepare('INSERT INTO config VALUES(?,1) ON CONFLICT(k) DO UPDATE SET v=v+1 RETURNING v').bind(k).first()).v,
};

// Os próximos da fila. Cada relógio cuida da sua fatia, então dois nunca pegam o mesmo jogador e ninguém gasta escrita para reservar.
// Sobrou lugar? Adianta quem vence nas próximas horas: com pouca gente, a capacidade parada vira segurança.
const ADIANTA = 4 * 36e5, INTERVALO = 45 * 60e3;
export async function fila(env, agora, quantos, fatia, fatias) {
  const ler = (de, ate, limite) => env.DB.prepare('SELECT * FROM jogadores WHERE prox>? AND prox<=? AND rowid%?=? ORDER BY prox LIMIT ?').bind(de, ate, fatias, fatia, limite).all().then(r => r.results);
  const vencidos = await ler(-1, agora, quantos);
  if (vencidos.length === quantos) return vencidos;
  const proximos = (await ler(agora, agora + ADIANTA, quantos * 3)).filter(j => j.lida <= agora - INTERVALO);
  return [...vencidos, ...proximos].slice(0, quantos);
}
// O jogo falhou para este jogador: tenta de novo em 15 minutos.
export const adiar = (env, tag, ate) => env.DB.prepare('UPDATE jogadores SET prox=? WHERE tag=?').bind(ate, tag).run();

// Grava o jogador inteiro. Só vale se ninguém gravou desde a leitura: quem chegou depois relê e refaz.
const CAMPOS = ['nome', 'vista', 'lida', 'prox', 'ritmo', 'furos', 'formato', 'ult', 'selo', 'na', 'aberto', 'onde', 'perfil', 'perfil_em'];
export async function gravar(env, j, lidaAntes) {
  const v = CAMPOS.map(c => j[c] ?? null);
  const r = lidaAntes == null
    ? await env.DB.prepare(`INSERT OR IGNORE INTO jogadores(tag, criada, ${CAMPOS}) VALUES(?,?,${CAMPOS.map(() => '?')})`).bind(j.tag, j.criada, ...v).run()
    : await env.DB.prepare(`UPDATE jogadores SET ${CAMPOS.map(c => c + '=?')} WHERE tag=? AND lida=?`).bind(...v, j.tag, lidaAntes).run();
  return r.meta.changes > 0;
}

// Fecha um bloco. Devolve o número do banco de arquivo usado.
const CHEIO = 450e6; // o plano grátis para em 500 MB por banco
export async function arquivar(env, bloco) {
  const A = arquivos(env);
  let i = Math.min(+(await config.ler(env, 'arquivo')) || 0, A.length - 1);
  // v é a "lida" de quem fecha. Quem leu a mesma versão e chegou depois não pisa no bloco do outro: muda a versão e refaz.
  const { meta } = await A[i].prepare(`INSERT INTO blocos(tag, k, n, de, ate, j, v) VALUES(?,?,?,?,?,?,?) ON CONFLICT(tag, k) DO UPDATE SET
    id=(SELECT max(id)+1 FROM blocos), n=excluded.n, de=excluded.de, ate=excluded.ate, j=excluded.j, v=excluded.v WHERE excluded.v>v OR excluded.j=j`).bind(bloco.tag, bloco.k, bloco.n, bloco.de, bloco.ate, bloco.j, bloco.v).run();
  if (!meta.changes) { await env.DB.prepare('UPDATE jogadores SET lida=lida+1 WHERE tag=? AND lida=?').bind(bloco.tag, bloco.v).run(); return null; }
  if (meta.size_after > (+env.CHEIO || CHEIO)) {
    if (i + 1 < A.length) await config.gravar(env, 'arquivo', i + 1);
    else console.error('ÚLTIMO banco de arquivo quase cheio:', meta.size_after);
  }
  return i;
}

// Blocos fechados k em diante. "onde" tem uma letra por bloco: em que banco ele está.
export async function blocos(env, j, desde, limite) {
  const A = arquivos(env), fim = Math.min(j.onde.length, desde + limite), por = new Map();
  for (let k = desde; k < fim; k++) { const a = parseInt(j.onde[k], 36); por.set(a, [...(por.get(a) || []), k]); }
  const partes = await Promise.all([...por].map(([a, ks]) => A[a].prepare('SELECT k, j FROM blocos WHERE tag=? AND k BETWEEN ? AND ? ORDER BY k').bind(j.tag, ks[0], ks.at(-1)).all()));
  return partes.flatMap(p => p.results).sort((a, b) => a.k - b.k).map(r => r.j);
}

let lista, ate = 0; // a lista da entrada muda devagar: cada servidor guarda por 5 minutos
export const recentes = {
  marcar: (env, j) => env.DB.prepare('INSERT OR REPLACE INTO recentes VALUES(?,?,?)').bind(j.tag, j.nome, j.vista).run(),
  listar: async env => Date.now() < ate ? lista : (ate = Date.now() + 3e5, lista = (await env.DB.prepare('SELECT tag, nome FROM recentes ORDER BY vista DESC LIMIT 50').all()).results),
  podar: env => env.DB.prepare('DELETE FROM recentes WHERE vista < (SELECT vista FROM recentes ORDER BY vista DESC LIMIT 1 OFFSET 300)').run(),
};
