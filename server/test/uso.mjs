// Uso do app: o que entra, o que é recusado e as contas do painel.
import assert from 'node:assert/strict';
import { DIA, MIN, relogio, servidorDeUso, teste } from './apoio.mjs';
const hex = n => n.toString(16).padStart(16, '0');
const visita = (i, a, x = {}) => ({ i: hex(i), a: hex(a), v: '5.0.0', s: 'android', n: 'chrome', p: 0, o: 'direto', c: 'sua', d: 60, m: 500, e: { 'aba:resumo': 1 }, x: [], ...x });
const manda = (s, v) => s.pedir('/', { method: 'POST', body: typeof v === 'string' ? v : JSON.stringify(v) }).then(r => r.status);
const ver = async (s, dias = 7) => { relogio.agora += 3 * MIN; return (await s.get('/?dias=' + dias))[1]; };

export default async function () {
  await teste('uso: a mesma visita, mandada de novo maior, conta uma vez só', async () => {
    const s = await servidorDeUso();
    assert.equal(await manda(s, visita(1, 9, { d: 10 })), 204);
    assert.equal(await manda(s, visita(1, 9, { d: 50, e: { 'aba:resumo': 1, 'aba:meta': 2, 'tempo:meta': 30 } })), 204);
    assert.equal(await manda(s, visita(1, 9, { d: 20 })), 204, 'chegou atrasada: a maior fica');
    assert.equal(await manda(s, visita(1, 8, { d: 99 })), 204, 'outro aparelho não mexe na visita alheia');
    const r = await ver(s); assert.equal(r.geral.visitas, 1); assert.equal(r.geral.seg, 50); assert.deepEqual(r.eventos.find(e => e.nome === 'aba:meta'), { nome: 'aba:meta', pessoas: 1, visitas: 1, n: 2 });
  });
  await teste('uso: lixo é recusado e nunca derruba o servidor', async () => {
    const s = await servidorDeUso();
    for (const t of ['', '{', 'null', '[]', '{}', visita('x', 1), { ...visita(1, 1), a: 'YP9GLURRP' }, { ...visita(1, 1), e: [1] }, { ...visita(1, 1), e: null }]) assert.equal(await manda(s, t), 400, JSON.stringify(t));
    assert.equal(await manda(s, visita(1, 1, { x: ['a'.repeat(13e3)] })), 413);
    assert.equal(await manda(s, visita(2, 2, { d: -5, m: 1e12, s: '<script>alert(1)</script>', e: { "x'); DROP TABLE visitas;--": 1, ok: 1e99, zero: 0, texto: 'a', ...Object.fromEntries(Array.from({ length: 200 }, (_, i) => ['n' + i, 1])) }, x: [1, {}, 'e'.repeat(999)] })), 204);
    const r = await ver(s); assert.equal(r.geral.visitas, 1); assert.equal(r.geral.seg, 0); assert.ok(!/[<>]/.test(r.sistema[0].nome)); assert.ok(r.eventos.length <= 90); assert.equal(r.eventos.find(e => e.nome === 'ok').n, 36000); assert.ok(r.erros.every(e => e.nome.length <= 140));
  });
  await teste('uso: retorno no dia seguinte, em 7 dias e pessoas ativas', async () => {
    const s = await servidorDeUso(); let i = 1;
    for (const a of [1, 2, 3, 4]) await manda(s, visita(i++, a));
    relogio.agora += DIA; await manda(s, visita(i++, 1)); await manda(s, visita(i++, 1));
    relogio.agora += 3 * DIA; await manda(s, visita(i++, 2));
    relogio.agora += 4 * DIA; await manda(s, visita(i++, 5));
    const r = await ver(s, 30); assert.deepEqual({ ...r.retorno }, { base1: 4, volta1: 1, base7: 4, volta7: 2, base30: 0, volta30: 0 });
    assert.deepEqual({ ...r.ativos }, { hoje: 1, semana: 2, mes: 5, novos: 5 }); assert.deepEqual(r.porDia.map(d => [d.visitas, d.pessoas]), [[4, 4], [2, 1], [1, 1], [1, 1]]);
    relogio.agora += 60 * DIA; for (const a of [1]) await manda(s, visita(i++, a)); assert.equal((await ver(s, 1)).ativos.hoje, 1, 'bit máximo não estoura');
  });
  await teste('uso: banco fora do ar, endereço e método errados não derrubam nada', async () => {
    const s = await servidorDeUso(), certo = s.env.USO.batch; s.env.USO.batch = async () => { throw new Error('fora'); };
    assert.equal(await manda(s, visita(1, 1)), 500); s.env.USO.batch = certo; assert.equal(await manda(s, visita(1, 1)), 204, 'volta sozinho');
    assert.equal((await s.pedir('/x')).status, 404); assert.equal((await s.pedir('/', { method: 'DELETE' })).status, 405); assert.equal((await s.pedir('/')).headers.get('access-control-allow-origin'), '*');
  });
  await teste('uso: com visita demais o painel lê uma amostra e avisa qual', async () => {
    const s = await servidorDeUso(); await manda(s, visita(1, 1)); const db = s.env.USO.db;
    const por = db.prepare("INSERT INTO visitas SELECT ?,?,dia,hora,seg,abriu,versao,sistema,navegador,instalado,origem,conta,eventos,erros FROM visitas WHERE id='" + hex(1) + "'");
    db.exec('BEGIN'); for (let i = 2; i <= 40000; i++) por.run(hex(i), (Math.imul(i, 2654435761) >>> 0).toString(16).padStart(8, '0') + '00000000'); db.exec('COMMIT');
    const r = await ver(s); assert.equal(r.parte, .5); assert.ok(r.geral.visitas / r.parte > 30000 && r.geral.visitas < 28000, String(r.geral.visitas));
  });
}
