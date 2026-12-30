// Quem quer quebrar o servidor: pedidos tortos, partidas pela metade, relógio voltando e queda no meio da gravação.
import assert from 'node:assert/strict';
import { duelo, HORA, jogo, noApp, partida, partidas, relogio, servidor, teste, DIA } from './apoio.mjs';
const A = 'YP9GLURRP', B = '2PP';

export default async function () {
  await teste('pedidos tortos recebem erro em JSON, nunca uma exceção', async () => {
    const s = await servidor(); jogo.listas[A] = partidas(0, 5);
    for (const [p, st] of [['/j/', 400], ['/j/%', 400], ['/j/%00', 400], ['/j/PP', 400], ['/j/' + 'P'.repeat(15), 400], ['/j/' + 'P'.repeat(1e5), 400], ['/j/' + encodeURIComponent("Y' OR 1=1"), 400], ['/j/💀', 400], [`/j/${A}/x`, 404], ['/x', 404], ['/__proto__', 404], ['/p/' + A + '?depois=x', 400]]) assert.equal((await s.get(p))[0], st, p.slice(0, 40));
    for (const b of ['-1', 'x', '1e9', '9'.repeat(30), 'NaN', '0x10', '']) assert.equal((await s.get(`/j/${A}?b=${b}`))[0], 200, 'b=' + b);
    for (const c of ['', '{', 'null', '[]', '{}', '{"tag":1}', '{"tag":"%"}', '{"tag":{}}', '{"tag":"2PP","battles":{}}']) assert.equal((await s.post('/importar', c))[0], 400, 'corpo ' + c);
    for (const q of ['?n=-1', '?n=x&de=y', '?arq=-1', '?arq=x', '?arq=99', '?desde=NaN']) assert.equal((await s.post('/copia' + q))[0], 200, q);
  });

  await teste('banco fora do ar: responde 500 em JSON e com CORS, para a página poder explicar', async () => {
    const s = await servidor(); await s.get('/'); s.env.DB.falha = () => { throw new Error('D1_ERROR'); };
    const [st, r, h] = await s.get('/j/' + A); assert.ok(st >= 500 && r.erro); assert.equal(h.get('access-control-allow-origin'), '*');
  });

  await teste('importar partida torta não estraga o que já está guardado', async () => {
    const [boa] = noApp(partidas(9, 10));
    for (const ruim of [{ ...boa, t: 'zzz' }, { ...boa, t: '20269999T999999.000Z' }, { t: boa.t }, null, 7, { ...boa, md: null }, { ...boa, t: 5 }]) {
      const s = await servidor(); jogo.listas[A] = partidas(0, 5); await s.get('/j/' + A);
      const [st] = await s.post('/importar', { tag: A, battles: [ruim] }).catch(e => ['exceção ' + e.message]);
      relogio.agora += HORA; jogo.listas[A] = partidas(0, 8); const L = await s.tudo(A);
      assert.equal(st, 400, JSON.stringify(ruim)); assert.equal(L.length, 8);
    }
  });

  await teste('uma partida com campos faltando não derruba as outras', async () => {
    const semTimes = { type: 'PvP', battleTime: partida(3).battleTime }, tortas = {
      'sem horário': { ...partida(3), battleTime: undefined }, 'horário torto': { ...partida(3), battleTime: 'ontem' }, 'sem times': semTimes, nula: null,
      'carta nula': partida(3, { team: [{ ...partida(3).team[0], cards: Array(8).fill(null) }] }), 'time nulo': partida(3, { team: [null] }),
      'sem coroas, torre, clã e nome': partida(3, { opponent: [{ cards: partida(3).opponent[0].cards }] }),
    };
    const quebrou = [];
    for (const [nome, x] of Object.entries(tortas)) {
      const s = await servidor(); jogo.listas[A] = [...partidas(0, 3), x, ...partidas(4, 6)];
      await s.get('/j/' + A); relogio.agora += HORA; jogo.listas[A].push(...partidas(6, 9)); // e continua coletando depois
      const horas = new Set((await s.tudo(A).catch(() => [])).map(b => b.t));
      if (!noApp([...partidas(0, 3), ...partidas(4, 9)]).every(b => horas.has(b.t))) quebrou.push(nome);
    }
    assert.deepEqual(quebrou, []);
  });

  await teste('resposta do jogo que não é lista não apaga nada', async () => {
    const s = await servidor(); jogo.listas[A] = partidas(0, 5); await s.get('/j/' + A);
    for (const cru of ['', '<html>', '{}', 'null', '[]', '{"reason":"inMaintenance"}']) { jogo.cru = cru; relogio.agora += HORA; assert.equal((await s.tudo(A)).length, 5, cru); }
    jogo.cru = null; jogo.listas[A] = partidas(0, 9); relogio.agora += HORA; assert.equal((await s.tudo(A)).length, 9);
  });

  await teste('nomes estranhos voltam iguais', async () => {
    const nomes = ['', '"\\</script><img onerror=1>', '👨‍👩‍👧‍👦🇧🇷', '\u202Eevil\u0000\u2028\n', 'e\u0301'.repeat(50), '\uD800', '__proto__', "'); DROP TABLE jogadores;--", '﷽'.repeat(100)];
    const s = await servidor(), L = nomes.map((n, i) => partida(i, { team: [{ ...partida(i).team[0], name: n }], opponent: [{ ...partida(i).opponent[0], name: n }] }));
    jogo.listas[A] = L; assert.deepEqual((await s.tudo(A)).map(b => b.o), nomes);
    for (const [i, n] of nomes.entries()) { jogo.listas[B] = [L[i]]; relogio.agora += HORA; assert.equal((await s.get('/j/' + B))[1].nome, n || '#' + B); }
  });

  await teste('corpo gigante: sem identidade nem é lido; com identidade, 20 mil partidas entram', async () => {
    const s = await servidor(); assert.equal((await s.post('/importar', 'x'.repeat(3e7), 'a.b.c'))[0], 401);
    assert.equal((await s.post('/importar', { tag: A, battles: noApp(partidas(0, 20000)) }))[0], 200);
    jogo.listas[A] = partidas(19990, 20000); assert.equal((await s.tudo(A)).length, 20000);
  });

  await teste('relógio volta duas horas: continua servindo e não perde', async () => {
    const s = await servidor(); jogo.listas[A] = partidas(0, 20); await s.get('/j/' + A); relogio.agora -= 2 * HORA;
    jogo.listas[A] = partidas(0, 30); assert.equal((await s.get('/j/' + A))[0], 200); await s.relogios();
    relogio.agora += 2 * DIA; await s.relogios(); assert.deepEqual(await s.tudo(A), noApp(partidas(0, 30)));
  });

  for (const CHEIO of ['', '1']) await teste('queda entre arquivar e gravar o jogador' + (CHEIO && ', com troca de arquivo'), async () => {
    const s = await servidor({ CHEIO }); await s.post('/importar', { tag: A, battles: noApp(partidas(0, 150)) });
    jogo.listas[A] = partidas(0, 175); relogio.agora += HORA;
    s.env.DB.falha = sql => { if (sql.startsWith('UPDATE jogadores SET nome')) throw new Error('caiu'); }; await s.relogios();
    assert.equal(s.env.ARQ0.db.prepare('SELECT count(*) n FROM blocos').get().n, 1); assert.equal(s.sql('SELECT onde FROM jogadores')[0].onde, '');
    s.env.DB.falha = null; jogo.listas[A] = [...partidas(0, 178), duelo(178)]; relogio.agora += HORA;
    assert.deepEqual(await s.tudo(A), noApp(jogo.listas[A]));
  });

  // as duas leram a mesma versão do jogador; quem perde não pode pisar no bloco que o outro já fechou
  for (const quando of ['perguntando ao jogo', 'gravando o bloco']) await teste('importação termina enquanto a coleta está ' + quando, async () => {
    const s = await servidor(); await s.post('/importar', { tag: A, battles: noApp(partidas(50, 200)) });
    jogo.listas[A] = partidas(50, 220); relogio.agora += HORA; let vez = true;
    const importa = async () => { if (!vez) return; vez = false; assert.equal((await s.post('/importar', { tag: A, battles: noApp(partidas(0, 50)) }))[0], 200); };
    const rede = globalThis.fetch; if (quando.startsWith('perguntando')) globalThis.fetch = async u => { await importa(); return rede(u); };
    else s.env.ARQ0.falha = async sql => { if (sql.includes('INTO blocos')) await importa(); };
    try { await s.get('/j/' + A); } finally { globalThis.fetch = rede; s.env.ARQ0.falha = null; }
    relogio.agora += HORA; assert.equal(vez, false); assert.deepEqual((await s.tudo(A)).map(b => b.o), noApp(partidas(0, 220)).map(b => b.o));
  });

  await teste('bloco que sobrou de uma queda não trava a conta quando o conteúdo mudou', async () => {
    const s = await servidor(); await s.post('/importar', { tag: A, battles: noApp(partidas(50, 200)) }); jogo.listas[A] = partidas(50, 220); relogio.agora += HORA;
    s.env.DB.falha = sql => { if (sql.startsWith('UPDATE jogadores SET nome')) throw new Error('caiu'); }; await s.get('/j/' + A); s.env.DB.falha = null;
    for (let i = 0; i < 2; i++) await s.post('/importar', { tag: A, battles: noApp(partidas(0, 50)) }); // o robô tenta de novo se vier 409
    relogio.agora += HORA; assert.deepEqual((await s.tudo(A)).map(b => b.o), noApp(partidas(0, 220)).map(b => b.o));
  });
}
