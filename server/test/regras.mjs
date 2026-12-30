// Regras do servidor, com relógio de mentira: coleta, pacotes, fila, migração, cópia e importação.
import assert from 'node:assert/strict';
import { ANTIGO, contaAntiga, DIA, duelo, falsas, HORA, INICIO, jogo, jwt, MIN, noApp, partida, partidas, relogio, servidor, teste, texto } from './apoio.mjs';
const A = 'YP9GLURRP', B = '2PP', C = '8QQ';
const antigas = async (s, contas) => { for (const q of ANTIGO) s.env.DB.db.exec(q); for (const c of contas) for (const [q, ...a] of contaAntiga(...c)) s.env.DB.db.prepare(q).run(...a); };

export default async function () {
  await teste('coleta em sequência guarda tudo, sem repetir, e fecha blocos em 168', async () => {
    const s = await servidor();
    for (let n = 20; n <= 160; n += 20) { jogo.listas[A] = partidas(0, n); relogio.agora += HORA; await s.get('/j/' + A); }
    assert.deepEqual(s.sql('SELECT na, onde FROM jogadores').map(r => ({ ...r })), [{ na: 160, onde: '' }]);
    jogo.listas[A] = partidas(0, 167); relogio.agora += HORA; assert.equal((await s.get('/j/' + A))[1].fechados, 0);
    jogo.listas[A] = partidas(0, 168); relogio.agora += HORA; const [, r] = await s.get('/j/' + A);
    assert.equal(r.fechados, 1); assert.equal(s.sql('SELECT na FROM jogadores')[0].na, 40);
    assert.deepEqual(await s.tudo(A), noApp(partidas(0, 168)));
    const [, um] = await s.get(`/j/${A}?b=1`); assert.deepEqual(um.blocos, []); assert.equal(um.aberto, r.aberto);
    assert.equal((await s.get('/p/' + A))[1].battles.length, 168); assert.ok(!('furos' in r));
  });

  await teste('rodadas do mesmo duelo ficam no mesmo bloco', async () => {
    const s = await servidor(), L = [...partidas(0, 127), duelo(127), ...partidas(128, 170)];
    await s.post('/importar', { tag: A, nome: 'x', battles: noApp(L) });
    assert.equal(s.env.ARQ0.db.prepare('SELECT n FROM blocos').get().n, 130);
    jogo.listas[A] = L; assert.deepEqual(await s.tudo(A), noApp(L));
  });

  await teste('arquivo cheio passa para o próximo banco e a leitura junta os dois', async () => {
    const s = await servidor({ CHEIO: '1' });
    await s.post('/importar', { tag: A, battles: noApp(partidas(0, 500)) }); jogo.listas[A] = partidas(0, 500);
    assert.equal(s.sql('SELECT onde FROM jogadores')[0].onde, '011');
    assert.deepEqual(await s.tudo(A), noApp(partidas(0, 500)));
  });

  await teste('mais de 40 blocos: o celular recebe em páginas', async () => {
    const s = await servidor(), n = 128 * 43 + 50; await s.post('/importar', { tag: A, battles: noApp(partidas(0, n)) }); jogo.listas[A] = partidas(n - 30, n);
    const [, r] = await s.get('/j/' + A); assert.equal(r.blocos.length, 40); assert.equal(r.fechados, 43);
    assert.equal((await s.tudo(A)).length, n);
  });

  await teste('duas coletas ao mesmo tempo não perdem nem repetem', async () => {
    const s = await servidor(); jogo.listas[A] = partidas(0, 30);
    assert.deepEqual((await Promise.all([1, 2, 3, 4].map(() => s.get('/j/' + A)))).map(r => r[0]), [200, 200, 200, 200]);
    await s.post('/importar', { tag: A, battles: noApp(partidas(0, 150)) }); jogo.listas[A] = partidas(0, 175); relogio.agora += HORA; // as próximas fecham um bloco
    await Promise.all([s.get('/j/' + A), s.get('/j/' + A), s.get('/p/' + A), ...[0, 1, 2, 3, 4].map(s.relogio)]);
    assert.deepEqual(await s.tudo(A), noApp(partidas(0, 175)));
  });

  await teste('jogo fora do ar: mostra o que tem; 429 e 503 pausam o relógio', async () => {
    const s = await servidor(); jogo.listas[A] = partidas(0, 10); await s.get('/j/' + A);
    for (const estado of [500, 429, 503]) {
      jogo.estado = estado; relogio.agora += 3 * DIA;
      const [st, r] = await s.get('/j/' + A); assert.equal(st, 200); assert.equal(r.atrasado, true);
      assert.equal((await s.get('/p/' + A))[1].battles.length, 10); assert.equal((await s.get('/j/' + B))[0], 502);
      jogo.perguntas = []; await s.relogios(); assert.deepEqual(jogo.perguntas, [A]);
      s.env.DB.db.exec('UPDATE jogadores SET prox=1'); jogo.perguntas = []; relogio.agora += MIN; await s.relogios();
      assert.equal(jogo.perguntas.length, estado === 500 ? 1 : 0, 'pausa com ' + estado);
      relogio.agora += 2 * MIN; await s.relogios(); assert.ok(jogo.perguntas.length, 'volta depois da pausa');
    }
    jogo.estado = 200; relogio.agora += HORA; jogo.listas[A] = partidas(0, 12); assert.equal((await s.tudo(A)).length, 12);
  });

  await teste('cinco relógios dividem a fila: todos são buscados, ninguém duas vezes', async () => {
    const s = await servidor({ LOTE: '4' }), tags = [...'0289PYLQGRJCUV'].map(x => 'PP' + x);
    for (const t of tags) { jogo.listas[t] = partidas(0, 5); await s.post('/importar', { tag: t, battles: noApp(partidas(0, 3)) }); }
    relogio.agora += HORA; await s.relogios(); assert.deepEqual(jogo.perguntas.sort(), tags.sort());
    for (const t of tags) assert.equal((await s.tudo(t)).length, 5);
  });

  await teste('maratona de 3 dias sem parar, uma partida a cada 3 minutos: não perde nenhuma', async () => {
    const s = await servidor(), n = 1440, fim = relogio.agora + n * 3 * MIN, L = Array.from({ length: n }, (_, i) => partida(0, { battleTime: texto(relogio.agora + i * 3 * MIN) })), t0 = relogio.agora;
    const ate = () => { jogo.listas[A] = L.slice(0, Math.floor((relogio.agora - t0) / (3 * MIN)) + 1); }; ate(); await s.get('/j/' + A);
    for (; relogio.agora < fim; relogio.agora += MIN) { ate(); await s.relogios(); }
    relogio.agora += HORA; await s.relogios(); assert.equal((await s.tudo(A)).length, n); assert.equal(s.sql('SELECT furos FROM jogadores')[0].furos, 0);
  });

  await teste('sem novidade, espia o começo da resposta e para; com novidade em muitos, lê só 2 listas por vez', async () => {
    const s = await servidor(), tags = [...'0289P'].map(x => 'PP' + x); let lidos = 0;
    for (const t of tags) { jogo.listas[t] = partidas(0, 25); await s.get('/j/' + t); }
    const antes = globalThis.fetch; globalThis.fetch = async u => { const b = new TextEncoder().encode(await (await antes(u)).text()); let i = 0; return new Response(new ReadableStream({ pull(c) { if (i >= b.length) return c.close(); lidos += 1000; c.enqueue(b.slice(i, i += 1000)); } }, { highWaterMark: 0 })); };
    relogio.agora += HORA + MIN; await s.relogios(); assert.ok(lidos <= 5 * 3000, 'leu ' + lidos); assert.equal(s.sql('SELECT count(*) n FROM jogadores WHERE lida=?', relogio.agora)[0].n, 5);
    for (const t of tags) jogo.listas[t] = partidas(0, 27); s.env.DB.db.exec('UPDATE jogadores SET rowid=rowid*5+100'); relogio.agora += HORA + MIN;
    for (const quantos of [2, 4, 5]) { await s.relogios(); assert.equal(s.sql('SELECT count(*) n FROM jogadores WHERE na=27')[0].n, quantos); relogio.agora += MIN; }
    globalThis.fetch = antes;
  });

  await teste('ninguém abre há mais de 45 dias: para de buscar; ao abrir, volta', async () => {
    const s = await servidor(); jogo.listas[A] = partidas(0, 5); jogo.listas[B] = partidas(0, 5); await s.get('/j/' + A);
    await s.post('/importar', { tag: B, fixo: true, battles: noApp(partidas(0, 5)) });
    for (let d = 0; d < 50; d++) { relogio.agora += DIA; await s.relogios(); }
    jogo.perguntas = []; for (let d = 0; d < 5; d++) { relogio.agora += DIA; await s.relogios(); }
    assert.ok(!jogo.perguntas.includes(A)); assert.ok(jogo.perguntas.includes(B), 'conta fixa continua');
    jogo.listas[A] = partidas(0, 9); assert.equal((await s.tudo(A)).length, 9);
    jogo.perguntas = []; relogio.agora += DIA; await s.relogios(); assert.ok(jogo.perguntas.includes(A));
  });

  await teste('conta parada aberta com o jogo fora do ar volta para a fila', async () => {
    const s = await servidor(); jogo.listas[A] = partidas(0, 5); await s.get('/j/' + A);
    for (let d = 0; d < 50; d++) { relogio.agora += DIA; await s.relogios(); }
    jogo.estado = 500; await s.get('/j/' + A); jogo.estado = 200; jogo.perguntas = [];
    for (let d = 0; d < 3; d++) { relogio.agora += DIA; await s.relogios(); }
    assert.ok(jogo.perguntas.includes(A), 'a pessoa abriu, mas ninguém voltou a buscar');
  });

  await teste('furo só é contado quando o jogo esqueceu partidas', async () => {
    const s = await servidor(); jogo.listas[A] = partidas(0, 30); await s.get('/j/' + A);
    jogo.listas[A] = partidas(0, 80); relogio.agora += HORA; assert.equal((await s.get('/j/' + A))[1].furos, 1);
    const dupla = i => partida(i, { team: [{}, {}], opponent: [{}, {}] }); jogo.listas[A] = Array.from({ length: 30 }, (_, i) => dupla(200 + i));
    for (let i = 0; i < 4; i++) { relogio.agora += HORA; await s.get('/j/' + A); }
    assert.equal((await s.get('/j/' + A))[1].furos, 2, 'a mesma lista só de duplas conta um furo novo em cada busca');
  });

  await teste('limite de contas novas: por dia e por endereço', async () => {
    const s = await servidor({ LIMITE: { limit: async ({ key }) => (assert.equal(key, '1.1.1.1'), { success: s.livre }) } }); s.livre = true;
    jogo.listas[A] = jogo.listas[B] = partidas(0, 3); await s.get('/j/' + A);
    s.env.DB.db.prepare("UPDATE config SET v='5000' WHERE k LIKE 'novas-%'").run();
    assert.equal((await s.get('/j/' + B))[0], 429); assert.equal((await s.get('/j/' + A))[0], 200);
    relogio.agora += DIA; assert.equal((await s.get('/j/' + B))[0], 200, 'no dia seguinte volta');
    s.livre = false; assert.equal((await s.get('/j/' + C))[0], 429); assert.equal((await s.get('/j/' + A))[0], 200);
  });

  await teste('tarefas do robô recusam identidade errada', async () => {
    const s = await servidor();
    for (const rota of ['chave', 'copia', 'importar']) for (const j of falsas(rota === 'chave' ? 'chave' : 'copia')) assert.equal((await s.post('/' + rota, '{}', j))[0], 401, rota + ' ' + j);
    assert.equal((await s.post('/copia', '', jwt('chave')))[0], 401); assert.equal((await s.post('/chave', CHAVE_OK, jwt('copia')))[0], 401);
    assert.equal((await s.post('/chave', 'x y', jwt('chave')))[0], 400); assert.equal((await s.post('/chave', CHAVE_OK, jwt('chave')))[0], 200);
  });

  await teste('importar duas vezes dá no mesmo, com ou sem milésimos no horário', async () => {
    const s = await servidor(), L = noApp([...partidas(0, 99), duelo(99), ...partidas(100, 200)]);
    for (let i = 0; i < 3; i++) assert.equal((await s.post('/importar', { tag: '#' + A.toLowerCase(), nome: 'x', battles: L }))[0], 200);
    jogo.listas[A] = partidas(180, 200); assert.deepEqual(await s.tudo(A), L);
    const M = noApp(partidas(0, 5)).map(b => ({ ...b, t: b.t.replace('.000Z', '.123Z') }));
    for (let i = 0; i < 2; i++) await s.post('/importar', { tag: B, battles: M });
    jogo.listas[B] = partidas(0, 5); assert.equal((await s.tudo(B)).length, 5);
  });

  await teste('cópia em páginas traz tudo e serve para restaurar em um servidor vazio', async () => {
    const s = await servidor({ CHEIO: '1' }), quem = { [A]: 450, [B]: 170, [C]: 3 };
    for (const t in quem) await s.post('/importar', { tag: t, nome: 'n' + t, battles: noApp(partidas(0, quem[t])) });
    const paginas = async q => { const L = []; for (let de = 0; ;) { const [, { linhas }] = await s.post(`/copia?n=2&de=${de}${q}`); if (!linhas?.length) return linhas && L; L.push(...linhas); de = linhas.at(-1).id; } };
    const J = await paginas(''), P = []; for (let a = 0, p; p = await paginas('&arq=' + a); a++) P.push(...p);
    assert.deepEqual(J.map(j => j.tag).sort(), [A, B, C].sort()); assert.equal(P.length, 4);
    assert.deepEqual(await paginas('&desde=' + (relogio.agora + 9)), []);
    const { unpack } = await import('../../src/pack.js'), novo = await servidor();
    for (const j of J) { const L = []; for (const b of [...P.filter(b => b.tag === j.tag).map(b => b.j), j.aberto]) L.push(...await unpack(b)); await novo.post('/importar', { tag: j.tag, nome: j.nome, battles: L }); }
    for (const t in quem) { jogo.listas[t] = partidas(0, quem[t]); assert.deepEqual(await novo.tudo(t), noApp(partidas(0, quem[t]))); }
  });

  await teste('histórico antigo importado depois de fechar blocos não some calado', async () => {
    const s = await servidor(); await s.post('/importar', { tag: A, battles: noApp(partidas(100, 300)) });
    const [st, r] = await s.post('/importar', { tag: A, battles: noApp(partidas(0, 100)) }); jogo.listas[A] = partidas(270, 300);
    assert.ok(st !== 200 || r.ignoradas === 100 || (await s.tudo(A)).length === 300, 'respondeu ok e jogou 100 partidas fora');
  });

  await teste('migração do formato antigo não perde nada', async () => {
    const s = await servidor(), L = noApp([...partidas(0, 199), duelo(199), ...partidas(200, 400)]).map(b => ({ ...b, t: b.t.replace('.000Z', '.123Z') })), certo = L.map(b => ({ ...b, t: b.t.replace('.123Z', '.000Z') }));
    await antigas(s, [[A, L], [B, L.slice(0, 5), 1], [C, []]]); for (const t of [A, B, C]) jogo.listas[t] = partidas(390, 400);
    jogo.estado = 500; assert.deepEqual(await s.tudo(A), certo, 'aberta antes do relógio passar'); // com o jogo fora do ar
    const [, r] = await s.get('/j/' + A); assert.deepEqual(r.perfil, { v: 9 }); assert.equal(r.furos, 2); assert.equal(r.nome, 'antigo ' + A);
    for (let i = 0; i < 4; i++) { relogio.agora += 5 * MIN; await s.relogios(); }
    assert.deepEqual(s.sql('SELECT tag, fixo FROM jogadores ORDER BY tag').map(j => j.tag + j.fixo), [B + 1, C + 0, A + 0]);
    jogo.estado = 200; relogio.agora += HORA; assert.deepEqual(await s.tudo(A), certo); assert.equal((await s.tudo(B)).length, 15);
  });

  await teste('importar antes da migração não esconde o histórico antigo', async () => {
    const s = await servidor(); await antigas(s, [[A, noApp(partidas(0, 100))]]); jogo.listas[A] = partidas(0, 100);
    await s.post('/importar', { tag: A, battles: noApp(partidas(90, 100)) }); for (let i = 0; i < 3; i++) await s.relogios();
    assert.equal((await s.tudo(A)).length, 100);
  });

  await teste('banco falha por um instante na migração: o histórico antigo continua lá', async () => {
    const s = await servidor(); await antigas(s, [[A, noApp(partidas(0, 200))], [B, noApp(partidas(0, 200))]]); jogo.listas[A] = jogo.listas[B] = partidas(0, 200);
    const cai = () => { s.env.DB.falha = sql => { if (sql.includes('FROM accounts')) { s.env.DB.falha = null; throw new Error('D1_ERROR: Network connection lost.'); } }; };
    cai(); await s.get('/j/' + A).catch(() => {}); assert.equal((await s.tudo(A)).length, 200, 'pela página');
    cai(); await s.relogio(0).catch(() => {}); assert.equal((await s.tudo(B)).length, 200, 'pelo relógio');
  });
}
const CHAVE_OK = 'segredo-de-teste-123456';
