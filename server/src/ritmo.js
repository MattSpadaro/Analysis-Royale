// Quando buscar um jogador de novo. O jogo só informa as últimas ~30 partidas: voltar tarde perde partida, voltar cedo desperdiça.
import { timeToSeconds } from '../../src/pack.js';

export const HORA = 36e5, DIA = 24 * HORA, NUNCA = 9e15;
export const ABANDONO = 45 * DIA; // ninguém abre a conta há tanto tempo: para de buscar até alguém abrir
const LOTADA = 24;                // a lista do jogo tem 30: volta antes de poderem entrar 24 novas
const MINIMO = .75 * HORA;

const emOrdem = horarios => horarios.map(t => timeToSeconds(t) * 1000).sort((a, b) => b - a);

// Menor tempo em que o jogador já fez 24 partidas, em milissegundos. É o ritmo mais intenso que ele mostrou.
export function pressa(horarios) {
  const T = emOrdem(horarios);
  let menor = Infinity;
  for (let i = 0; i + LOTADA - 1 < T.length; i++) menor = Math.min(menor, T[i] - T[i + LOTADA - 1]);
  if (menor === Infinity) return 2 * DIA; // conta nova ou lista curta: sem prova de que joga muito
  return Math.min(2 * DIA, menor);
}

// Quem já fez uma maratona pode fazer outra: o ritmo intenso só é esquecido aos poucos, dobrando a cada 10 dias.
export const lembrar = (antes, hoje, passou) => Math.min(hoje, antes ? antes * 2 ** (passou / (10 * DIA)) : hoje);

export function proximaBusca({ horarios, ritmo, agora, vista, fixo }) {
  if (!fixo && agora - vista > ABANDONO) return NUNCA;
  if (!horarios.length) return agora + 2 * DIA;
  const T = emOrdem(horarios), parado = agora - T[0];
  // Teto pelo tempo parado. Os prazos são curtos de propósito: com folga no servidor ninguém perde nada,
  // e com o servidor cheio a fila atrasa todo mundo um pouco, em ordem, em vez de parar.
  let espera = Math.min(parado > 7 * DIA ? DIA : DIA / 2, ritmo * .9);
  if (parado < HORA) { // no meio de uma sessão: acompanha a velocidade das últimas duas horas
    const porHora = Math.max(6, T.filter(t => T[0] - t < 2 * HORA).length / 2);
    espera = Math.min(espera, LOTADA * .75 / porHora * HORA);
  }
  return agora + Math.max(MINIMO, espera);
}
