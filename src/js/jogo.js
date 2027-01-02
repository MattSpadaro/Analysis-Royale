// A aba Meu jogo: decks, cartas, desculpas, horários, elixir e finais. Desenha só a parte que está na tela.

const PARTES_JOGO = {
  decks,
  cartas: suasCartas,
  desculpas,
  horas() {
    relogio();
    parou();
    evo();
    troph();
  },
  elixir: sct,
  finais() {
    finais();
    placares();
  },
};

function jogo() {
  for (const k in PARTES_JOGO) $('jp-' + k).hidden = k !== visaoJogo;
  $('v-jogo').querySelector('[data-hist]').innerHTML =
    `<span>Histórico</span><span class="m">${plural(atuais.length, 'partida', 'partidas')}</span>`;
  PARTES_JOGO[visaoJogo]();
  const B = $('jg').querySelector('[aria-pressed=true]');
  $('jg').scrollTo({ left: B.offsetLeft - $('jg').offsetLeft - innerWidth / 2 + B.offsetWidth / 2 });
  // com pouca partida, a parte inteira fica sem nada para desenhar
  const p = $('jp-' + visaoJogo);
  p.dataset.vazio = [...p.children].every(e => e.hidden) ? 'Falta partida pra falar disso. Joga mais um pouco.' : '';
}

// atalho de outra aba direto para uma parte daqui
document.addEventListener('click', e => {
  const b = e.target.closest('[data-vai]');
  if (!b) return;
  visaoJogo = b.dataset.vai;
  marcaBotao($('jg'), $('jg').querySelector(`[data-j=${visaoJogo}]`));
  telaPintada.jogo = 0;
  rolagemDaAba.jogo = 0;
  vai('jogo');
});
