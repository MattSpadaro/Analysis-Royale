// Quando buscar um jogador de novo. O jogo só informa as últimas 30 partidas, e 30 partidas levam pelo menos 90 minutos:
// quem é buscado a cada hora não perde nenhuma. É assim para todos enquanto couber. Se o servidor lotar, o "aperto" sobe
// e espaça primeiro quem joga menos.
import { timeToSeconds } from '../../src/pack.js';

export const HORA = 36e5, DIA = 24 * HORA, NUNCA = 9e15;
export const ABANDONO = 45 * DIA; // ninguém abre a conta há tanto tempo: para de buscar até alguém abrir
const LOTADA = 24;                // volta antes de poderem entrar 24 novas
const MINIMO = .75 * HORA;

export const milis = t => t ? timeToSeconds(t) * 1000 : 0;
const emOrdem = horarios => horarios.map(milis).sort((a, b) => b - a);

// Menor tempo em que o jogador já fez 24 partidas, em milissegundos. É o ritmo mais intenso que ele mostrou.
export function pressa(horarios) {
  const T = emOrdem(horarios);
  let menor = 2 * DIA; // conta nova ou lista curta: sem prova de que joga muito
  for (let i = 0; i + LOTADA - 1 < T.length; i++) menor = Math.min(menor, T[i] - T[i + LOTADA - 1]);
  return menor;
}

// Quem já fez uma maratona pode fazer outra: o ritmo intenso só é esquecido aos poucos, dobrando a cada 10 dias.
export const lembrar = (antes, hoje, passou) => Math.min(hoje, antes ? antes * 2 ** (passou / (10 * DIA)) : hoje);

// Até quando dá para esperar com pouco risco, se faltar capacidade.
const folgado = (ritmo, parado) => Math.max(HORA, Math.min(parado > 7 * DIA ? DIA : DIA / 2, ritmo * .9));

export function proximaBusca({ horarios, ultima, ritmo, agora, vista, fixo, aperto = 0 }) {
  if (!fixo && agora - vista > ABANDONO) return NUNCA;
  const parado = agora - milis(ultima);
  if (parado < HORA) { // no meio de uma sessão: volta antes de entrarem 18, na velocidade das últimas 10
    const T = emOrdem(horarios).slice(0, 10), cada = T.length > 4 ? (T[0] - T.at(-1)) / (T.length - 1) : HORA;
    return agora + Math.max(MINIMO, Math.min(HORA, LOTADA * .75 * cada));
  }
  return agora + (fixo ? HORA : HORA + aperto * (folgado(ritmo, parado) - HORA));
}

// Escolhe o menor aperto em que todas as buscas do dia cabem na capacidade.
const NIVEIS = [0, .02, .05, .1, .2, .35, .5, .75, 1];
export async function medirAperto(db, agora, capacidade) {
  const semana = new Date(agora - 7 * DIA).toISOString().replace(/[-:]/g, '');
  const espera = `max(${HORA}, min(CASE WHEN ult<? THEN ${DIA} ELSE ${DIA / 2} END, ritmo*0.9))`;
  const buscas = n => `sum(${DIA}.0 / (CASE WHEN fixo THEN ${HORA} ELSE ${HORA} + ${n}*(espera-${HORA}) END))`;
  const r = await db.prepare(`SELECT ${NIVEIS.map((n, i) => `${buscas(n)} n${i}`)} FROM (SELECT fixo, ${espera} espera FROM jogadores WHERE prox<${NUNCA})`).bind(semana).first();
  const i = NIVEIS.findIndex((_, k) => (r['n' + k] || 0) <= capacidade);
  return i < 0 ? 1 : NIVEIS[i];
}
