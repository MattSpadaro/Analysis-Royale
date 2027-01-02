// O nível de quem está na tela muda o tom: novato aprende, top é zoado pelo excesso. Ninguém do topo é chamado de ruim.

const vidaToda = c => (c?.v && c.d ? c.v / (c.v + c.d) : null);

const nivelDe = (c, pro) => {
  const x = vidaToda(c) ?? 0;
  const b = c?.b || (c?.v || 0) + (c?.d || 0);
  if (pro || (c?.liga >= 10 && c.v >= 10000 && x >= 0.6)) return 'elite';
  if (c?.lga >= 6 || (c?.v >= 5000 && x >= 0.5)) return 'forte';
  return b && b < 1000 ? 'novato' : 'comum';
};

// Frases da carreira, com respeito e deboche na mesma medida. Cada linha: [vale para esta pessoa?, frase].
const frasesDeCarreira = (c, nivel) => {
  const x = vidaToda(c);
  const P = x == null ? '' : porcento(x);
  const resto = x == null ? '' : 100 - Math.round(x * 100) + '%';
  const V = milhar(c.v || 0);
  const B = milhar(c.b || 0);
  const D = milhar(c.d || 0);
  const anos = plural(c.anos || 0, 'ano', 'anos');
  return {
    elite: [
      [x >= 0.6, `${P} de vitória na vida. Os outros ${resto} devem contar essa história até hoje.`],
      [c.v, `${V} vitórias. Alguém avisa que já dá pra parar.`],
      [c.d, `${D} derrotas na vida. Cada uma virou print na parede de alguém.`],
      [c.des >= 20, `${c.des} vitórias em desafio. O prêmio acaba em 12. Ele não leu o regulamento.`],
      [c.anos >= 5, `${anos} de jogo e ainda entra na fila como se faltasse provar alguma coisa.`],
    ],
    forte: [
      [x >= 0.5 && c.b >= 5000, `${B} batalhas e ainda ganha ${P}. O jogo tenta te derrubar todo dia. Irritante, né?`],
      [c.lga === 7, 'Última liga. Daqui pra cima é ranking, e ranking não aceita desculpa. A gente aceita.'],
      [c.anos >= 5 && c.v >= 5000, `${anos} e ${V} vitórias. Você não joga Clash, você bate ponto.`],
      [c.v >= 5000, `${V} vitórias na vida. Tanta gente chorando no banho por sua causa.`],
    ],
    comum: [
      [c.v >= 500, `${V} vitórias na vida. Tem dedo aí. A cabeça a gente tá procurando.`],
      [x >= 0.5, `${P} de vitória na vida. Mais gente te xingou do que você xingou. Parabéns.`],
      [x != null && x < 0.5, `${P} de vitória na vida. Os rivais falam muito bem de você.`],
    ],
    novato: [
      [c.b, `${B} batalhas. Todo mundo começa apanhando, e você tá seguindo o roteiro direitinho.`],
      [c.v, `${V} vitórias pra começar. Guarda a conta: daqui a uns anos isso vira história.`],
    ],
  }[nivel].filter(l => l[0]);
};

// Para quem está começando: o que fazer a respeito. Só nos padrões em que existe resposta conhecida.
const DICAS = {
  barato: 'Não junte tropas fraquinhas no mesmo lugar: é isso que o feitiço barato quer.',
  barato2: 'Faça o rival gastar um feitiço antes de soltar a carta que importa.',
  caro: 'Evite colocar construção e tropa coladas na torre: o feitiço grande pega tudo junto.',
  construcao: 'Gaste a construção dele com um ataque menor. O ataque de verdade vem logo depois.',
  tanque: 'Quando ele soltar o grandão no fundo, ataque o outro lado: ele gastou quase todo o elixir.',
  rapido: 'Guarde a resposta certa para a carta principal dele. Em deck rápido, ela volta logo.',
  lento: 'Quando ele gastar muito elixir no fundo, pressione na hora o outro lado.',
  tilt: 'Perdeu? Espere dois minutos antes da próxima.',
  maratona: 'Pare na quinta. A sexta vai estar lá amanhã.',
};
