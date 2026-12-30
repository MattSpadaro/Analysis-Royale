// Busca as partidas novas de um jogador e junta ao pacote dele.
import { pack, timeToSeconds, unpack } from '../../src/pack.js';
import { career, compact, expand } from './compact.js';
import { arquivar, buscar, gravar } from './banco.js';
import * as jogo from './jogo.js';
import { HORA, lembrar, pressa, proximaBusca } from './ritmo.js';

export const FORMATO = 5;  // suba quando compact() ganhar campos: refaz as partidas que o jogo ainda informa
const BLOCO = 128;         // partidas por bloco fechado
const SOBRA = 40;          // ficam sempre abertas: é o que o jogo ainda pode informar
const PERFIL = 6 * HORA;   // a carreira muda devagar

const ordem = (a, b) => a.t < b.t ? -1 : a.t > b.t ? 1 : (a.n || 0) - (b.n || 0);
export const horario = t => typeof t === 'string' && /^\d{8}T\d{6}\.\d+Z$/.test(t) && timeToSeconds(t) > 0;
const converter = p => { try { return expand(p.ler()).map(compact).filter(Boolean); } catch (e) { console.error('partida torta', e.message); return []; } };
const nomeEm = L => { for (const p of L) try { const b = p.ler(); if (b.team.length === 1) return b.team[0].name; } catch { /* partida torta */ } };
const id = b => `${b.t}|${b.n || 0}|${b.o}`;

// Junta sem repetir; em repetição vale a versão mais nova
export function juntar(velhas, novas) {
  const m = new Map(velhas.map(b => [id(b), b]));
  for (const b of novas) m.set(id(b), b);
  return [...m.values()].sort(ordem);
}

async function perfil(env, tag) {
  const p = await jogo.jogador(env, tag);
  if (!p) return null;
  const c = p.clan?.tag ? await jogo.cla(env, p.clan.tag).catch(() => null) : null;
  return JSON.stringify(career(p, c));
}

// Encaixa partidas no jogador e fecha blocos se já houver bastante. Usado pela coleta e pela importação.
export async function encaixar(env, j, novas) {
  novas = novas.filter(b => b.t > j.selo);
  if (!novas.length) return;
  let abertas = juntar(await unpack(j.aberto), novas);
  while (abertas.length >= BLOCO + SOBRA) {
    let corte = BLOCO; // rodadas do mesmo duelo têm o mesmo horário e não podem ficar em blocos diferentes
    while (corte < abertas.length && abertas[corte].t === abertas[corte - 1].t) corte++;
    const fechar = abertas.slice(0, corte), k = j.onde.length;
    const a = await arquivar(env, { tag: j.tag, k, n: fechar.length, de: fechar[0].t, ate: fechar.at(-1).t, j: await pack(fechar), v: j.lida });
    if (a == null) return false;
    j.onde += a.toString(36);
    j.selo = fechar.at(-1).t;
    abertas = abertas.slice(corte);
  }
  j.aberto = await pack(abertas);
  j.na = abertas.length;
  if (abertas.at(-1).t > j.ult) j.ult = abertas.at(-1).t;
}

// Devolve o jogador atualizado, ou null se a tag não tem partida nenhuma.
export async function coletar(env, tag, atual, { agora = Date.now(), aberta = false, aperto = 0, vaga } = {}) {
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    const j = atual ? { ...atual } : { tag, nome: null, criada: agora, vista: agora, fixo: 0, ritmo: 0, furos: 0, formato: FORMATO, ult: '', selo: '', na: 0, aberto: '', onde: '', perfil: null, perfil_em: 0, lida: agora };
    const quer = aberta && agora - j.perfil_em > PERFIL;
    const refaz = j.formato !== FORMATO;
    const [resposta, carreira] = await Promise.all([jogo.partidas(env, tag, refaz ? '' : j.ult, vaga), quer ? perfil(env, tag).catch(e => (console.error(tag, e.message), null)) : null]);
    if (resposta?.cheio) return atual; // continua no começo da fila, para o próximo minuto
    const lista = resposta?.lista?.filter(p => horario(p.t));
    if (!lista?.length && !atual) return null;
    const horarios = (lista || []).map(p => p.t);
    const novas = refaz ? lista || [] : (lista || []).filter(p => p.t > j.ult);
    // a partida mais antiga da lista é mais nova que a última guardada: o jogo já esqueceu alguma no meio
    if (j.ult && horarios.length >= 20 && horarios.every(t => t > j.ult)) j.furos++;
    const livre = await encaixar(env, j, novas.flatMap(converter));
    for (const t of horarios) if (t > j.ult) j.ult = t; // 2x2 e empates também já foram vistos
    j.nome = nomeEm(novas) ?? j.nome;
    j.formato = FORMATO;
    j.ritmo = Math.round(lembrar(j.ritmo, pressa(horarios), agora - j.lida));
    if (carreira) { j.perfil = carreira; j.perfil_em = agora; }
    if (aberta) j.vista = agora;
    j.lida = agora;
    j.prox = proximaBusca({ horarios, ultima: j.ult, aperto, ritmo: j.ritmo, agora, vista: j.vista, fixo: j.fixo });
    if (livre !== false && await gravar(env, j, atual ? atual.lida : null)) return j;
    atual = await buscar(env, tag); // outra execução gravou primeiro: parte do que ela deixou
    if (atual && agora - atual.lida < 60e3) return atual;
  }
  return atual;
}
