// Porta de entrada: endereços públicos, tarefas do robô e o relógio.
import { unpack } from '../../src/pack.js';
import { adiar, arquivos, blocos, buscar, config, gravar, fila, preparar, recentes } from './banco.js';
import { coletar, encaixar, FORMATO, horario } from './coleta.js';
import { Ocupado } from './jogo.js';
import { gameKey, saveKey, trusted } from './key.js';
import { migrar } from './migracao.js';
import { DIA, HORA, medirAperto } from './ritmo.js';

const FRESCO = 60e3;         // aberto duas vezes no mesmo minuto não pergunta de novo ao jogo
const NOVAS_POR_DIA = 5000;  // freio geral
const LOTE = 5;              // jogadores espiados por execução do relógio (o servidor abre no máximo 6 conexões por vez)
const ABRE = 2;              // listas lidas por inteiro por execução: 5 ms de processamento medidos, metade do limite grátis
// Relógios que batem todo minuto. Cada um tem o seu limite de processamento e a sua fatia de jogadores.
const RELOGIOS = ['* * * * *', '*/1 * * * *', '0-59 * * * *', '0-59/1 * * * *', '0-29,30-59 * * * *'];
const POR_PAGINA = 40;       // blocos por resposta: 5.120 partidas

const CABECA = { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
const json = (corpo, status = 200) => new Response(typeof corpo === 'string' ? corpo : JSON.stringify(corpo), { status, headers: CABECA });
const erro = (texto, status) => json({ erro: texto }, status);

const lerTag = s => { const t = decodeURIComponent(s).replace(/^#/, '').toUpperCase().replace(/O/g, '0'); return /^[0289PYLQGRJCUV]{3,14}$/.test(t) ? t : null; };

// Quanto espaçar as buscas: 0 é todo mundo de hora em hora. Recalculado a cada hora.
let apertoLido = 0, apertoAte = 0;
async function aperto(env) {
  if (Date.now() > apertoAte) { apertoLido = +(await config.ler(env, 'aperto')) || 0; apertoAte = Date.now() + 3e5; }
  return apertoLido;
}

const novasDe = agora => 'novas-' + new Date(agora).toISOString().slice(0, 10);

// Garante o jogador atualizado. Devolve { j, atrasado } ou { resposta } com o erro.
async function abrir(env, req, tag) {
  const agora = Date.now();
  let j = await buscar(env, tag) || await migrar(env, tag);
  if (!j) {
    const ip = req.headers.get('cf-connecting-ip') || '';
    if (env.LIMITE && !(await env.LIMITE.limit({ key: ip })).success) return { resposta: erro('Muitas contas novas de uma vez. Espere um minuto.', 429) };
    if (+(await config.ler(env, novasDe(agora))) >= NOVAS_POR_DIA) return { resposta: erro('Muitas contas novas hoje. Tente amanhã.', 429) };
  }
  const nova = !j, antiga = nova || agora - j.vista > DIA / 4;
  let atrasado = false;
  if (!j || agora - j.lida > FRESCO) {
    try {
      j = await coletar(env, tag, j, { agora, aberta: true, aperto: await aperto(env) });
      if (!j) return { resposta: erro('Nenhuma partida recente com essa tag. Confira se digitou certo.', 404) };
      if (nova) await config.somar(env, novasDe(agora)); // só conta quem existe: tag inventada não fecha a porta dos outros
    } catch (e) {
      console.error(tag, e.message);
      if (!j) return { resposta: erro('O jogo não respondeu agora. Tente de novo em um minuto.', 502) };
      atrasado = true;
      if (antiga) await env.DB.prepare('UPDATE jogadores SET vista=?, prox=min(prox,?) WHERE tag=?').bind(agora, agora + HORA / 4, tag).run();
    }
  }
  if (antiga && j.fixo !== 1) await recentes.marcar(env, { ...j, vista: agora });
  return { j, atrasado };
}

const cabecalho = (j, atrasado) => `"tag":"${j.tag}","nome":${JSON.stringify(j.nome || '#' + j.tag)},"at":"${new Date(j.lida).toISOString()}"${atrasado ? ',"atrasado":true' : ''}${j.furos ? `,"furos":${j.furos}` : ''}${j.perfil ? `,"perfil":${j.perfil}` : ''}`;

// Novo: pacotes prontos, o servidor não abre nada. O celular diz quantos blocos já tem e recebe só o resto.
async function pacotes(env, req, tag, desde) {
  const { j, atrasado, resposta } = await abrir(env, req, tag);
  if (resposta) return resposta;
  const lista = desde < j.onde.length ? await blocos(env, j, desde, POR_PAGINA) : [];
  return json(`{${cabecalho(j, atrasado)},"desde":${desde},"fechados":${j.onde.length},"blocos":${JSON.stringify(lista)},"aberto":"${j.aberto}"}`);
}

// Páginas antigas ainda abertas em algum celular pedem partida por partida.
async function soltas(env, req, tag, depois) {
  const { j, atrasado, resposta } = await abrir(env, req, tag);
  if (resposta) return resposta;
  const textos = depois > j.selo ? [] : await blocos(env, j, Math.max(0, j.onde.length - POR_PAGINA), POR_PAGINA);
  const todas = (await Promise.all([...textos, j.aberto].map(unpack))).flat().filter(b => b.t.slice(0, 15) >= depois.slice(0, 15)).reverse();
  return json(`{${cabecalho(j, atrasado)},"battles":${JSON.stringify(todas)}}`);
}

// ---- tarefas do robô do GitHub (identidade assinada) ----
// Cópia de segurança em páginas: jogadores que mudaram e blocos novos, sem abrir nenhum pacote.
async function copia(env, q) {
  const n = Math.min(200, +q.get('n') || 60);
  if (q.has('arq')) {
    const a = arquivos(env)[+q.get('arq')];
    if (!a) return json({ linhas: null });
    return json({ linhas: (await a.prepare('SELECT id, tag, k, n, de, ate, j FROM blocos WHERE id>? ORDER BY id LIMIT ?').bind(+q.get('de') || 0, n).all()).results });
  }
  const { results } = await env.DB.prepare('SELECT rowid AS id, tag, nome, criada, vista, lida, fixo, ritmo, furos, formato, ult, selo, na, aberto, onde, perfil, perfil_em FROM jogadores WHERE rowid>? AND lida>=? ORDER BY rowid LIMIT ?').bind(+q.get('de') || 0, +q.get('desde') || 0, n).all();
  return json({ linhas: results });
}

// Recebe partidas de fora (cópia restaurada, histórico antigo) e encaixa sem repetir.
async function importar(env, req) {
  const { tag: bruta, nome, battles, fixo, linha = {} } = await req.json().catch(() => null) || {};
  let tag; try { tag = lerTag(String(bruta || '')); } catch { tag = null; }
  const inteira = b => horario(b?.t) && b.md?.length === 8 && b.od?.length === 8;
  if (!tag || !Array.isArray(battles) || !battles.every(inteira)) return erro('Pedido inválido.', 400);
  for (const b of battles) b.t = b.t.replace(/\.\d+Z$/, '.000Z');
  const agora = Date.now(); let antes = await buscar(env, tag) || await migrar(env, tag);
  if (!antes) { await gravar(env, { tag, nome, criada: agora, vista: agora, lida: agora - 1, prox: agora, ritmo: 0, furos: linha.furos || 0, formato: linha.formato ?? FORMATO, ult: '', selo: '', na: 0, aberto: '', onde: '', perfil: linha.perfil ?? null, perfil_em: 0 }, null); antes = await buscar(env, tag); }
  const j = { ...antes };
  const ignoradas = battles.filter(b => b.t <= j.selo).length; // já fechadas: repetidas ou mais antigas que o último bloco
  const livre = await encaixar(env, j, battles);
  j.lida = Math.max(agora, antes.lida + 1);
  if (livre === false || !await gravar(env, j, antes.lida)) return erro('Mudou no meio. Tente de novo.', 409);
  if (fixo != null) await env.DB.prepare('UPDATE jogadores SET fixo=? WHERE tag=?').bind(+fixo, tag).run();
  return json({ ok: true, abertas: j.na, fechados: j.onde.length, ignoradas });
}

async function saude(env) {
  const agora = Date.now(), r = await env.DB.prepare('SELECT count(*) atrasados, min(prox) maisAntigo FROM jogadores WHERE prox<?').bind(agora - HORA).run();
  return json({ ok: true, chave: !!await gameKey(env), atrasados: r.results[0].atrasados, bytes: r.meta.size_after, arquivos: arquivos(env).length });
}

async function atender(req, env) {
  const { pathname, searchParams: q } = new URL(req.url), [, rota, alvo, resto] = pathname.split('/');
  if (req.method !== 'GET' && req.method !== 'POST') return erro('Método não aceito.', 405);
  await preparar(env);
  if (req.method === 'POST') {
    if (rota === 'chave') { const s = await saveKey(req, env); return json({ ok: s === 200 }, s); }
    if (!['copia', 'importar'].includes(rota)) return erro('Método não aceito.', 405);
    if (!await trusted(env, req, 'copia').catch(() => false)) return erro('Não autorizado.', 401);
    return rota === 'copia' ? copia(env, q) : importar(env, req);
  }
  if (!rota) return saude(env);
  if (rota === 'contas') return json({ contas: await recentes.listar(env) });
  if (!['p', 'j'].includes(rota) || resto !== undefined) return erro('Endereço não existe.', 404);
  let tag; try { tag = lerTag(alvo || ''); } catch { tag = null; }
  if (!tag) return erro('Tag inválida.', 400);
  if (rota === 'j') return pacotes(env, req, tag, Math.max(0, parseInt(q.get('b')) || 0));
  const depois = q.get('depois') || '';
  if (!/^(\d{8}T\d{6}\.\d{3}Z)?$/.test(depois)) return erro('Data inválida.', 400);
  return soltas(env, req, tag, depois);
}

export default {
  async fetch(req, env) {
    try { return await atender(req, env); } catch (e) { console.error(e); return erro('O servidor falhou. Tente de novo em um minuto.', 500); }
  },
  async scheduled(evento, env) {
    await preparar(env);
    const agora = Date.now(), fatia = Math.max(0, RELOGIOS.indexOf(evento.cron));
    if (!fatia) await migrar(env);
    if (+(await config.ler(env, 'pausa')) > agora) return;
    const lote = +env.LOTE || LOTE, vez = await fila(env, agora, lote, fatia, RELOGIOS.length), justo = await aperto(env);
    let vagas = +env.ABRE || ABRE;
    // busca em paralelo: a espera é da rede, não conta como processamento
    await Promise.all(vez.map(j => coletar(env, j.tag, j, { agora, aperto: justo, vaga: () => vagas-- > 0 }).catch(async e => {
      console.error(j.tag, e.message);
      await adiar(env, j.tag, agora + HORA / 4);
      if (e instanceof Ocupado) await config.gravar(env, 'pausa', agora + 2 * 60e3); // todos esperam, não só este
    })));
    if (new Date(agora).getUTCMinutes() === 7 && !fatia) {
      await recentes.podar(env);
      await config.gravar(env, 'aperto', await medirAperto(env.DB, agora, lote * RELOGIOS.length * 1440 * .75));
    }
  },
};
