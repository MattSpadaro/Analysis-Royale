// Período, modo, deck e busca.

const PERIODOS = [
  ['', 'Tudo'],
  ['t', 'Temporada'],
  ['s', 'Sessão'],
];

const MODOS = [
  ['', 'Geral'],
  ['Ranqueada', 'Ranqueada'],
  ['Troféus', 'Troféus'],
  ['Outros', 'Outros'],
];

function scope() {
  const f = [
    filtroLiga && 'liga ' + filtroLiga,
    filtroDeck && (nomesDecks[filtroDeck] || ''),
    filtroPeriodo === 's' ? 'última sessão' : filtroPeriodo === 't' ? 'temporada' : '',
    filtroModo && filtroModo.toLowerCase(),
  ].filter(Boolean);
  $('upd').textContent = f.length ? f.join(', ').replace(/^./, c => c.toUpperCase()) : 'Todas as partidas';
  $('fdot').hidden = !f.length;
}

const trocaModo = m => {
  filtroModo = m;
  if (m && m !== 'Ranqueada') filtroLiga = 0; // liga só existe na ranqueada
};

const segm = (a, L, v) => html`
  <div class="sw">
    ${L.map(([k, t]) => `<button data-${a}="${k}" aria-pressed="${k === v}">${t}</button>`).join('')}
  </div>`;

$('flt').addEventListener('click', () =>
  open({
    tipo: 'filtro',
    title: 'Filtrar',
    html: () => {
      const P = byPeriod(byMode(todas, filtroModo), filtroPeriodo);
      const R = balanco(P);
      const m = Object.fromEntries(byDeck(P).map(d => [d.key, d]));
      const n = atuais.length;
      const row = (k, t, x, ids) => html`
        <button class="op" data-deck="${k}" aria-pressed="${filtroDeck === k}">
          <span>
            <b>${t}</b>
            <br>
            <span class="m">${
              x.n ? `${plural(x.n, 'partida', 'partidas')}, ${placar(x.w, x.l)}` : 'Sem partidas'
            }</span>
          </span>
          <span class="num">${x.n ? porcentoGrande(x.r) : ''}</span>
          ${ids ? grid(ids, 's') : ''}
        </button>`;
      return html`
        <h3 class="fase">Período</h3>
        ${segm('per', PERIODOS, filtroPeriodo)}
        <h3 class="fase">Modo</h3>
        ${segm('fm', MODOS, filtroModo)}
        <h3 class="fase">Deck</h3>
        ${row('', 'Todos os decks', R)}
        ${byDeck(todas)
          .map(D => row(D.key, esc(nomesDecks[D.key]), m[D.key] || score(0, 0), D.ids))
          .join('')}
        <div class="pe">
          <button class="lim" data-lim${filtroDeck || filtroPeriodo || filtroModo || filtroLiga ? '' : ' hidden'}>Limpar</button>
          <button class="shr" data-ver${n ? '' : ' disabled'}>${
            n ? `Ver ${plural(n, 'partida', 'partidas')}` : 'Nada com esses filtros'
          }</button>
        </div>`;
    },
  }),
);

$('shc').addEventListener('click', e => {
  const g = k => e.target.closest(`[data-${k}]`);
  const a = g('per');
  const b = g('fm');
  const c = g('deck');
  const l = g('lim');
  if (g('ver')) {
    back(stack.length);
    return;
  }
  if (a) filtroPeriodo = a.dataset.per;
  else if (b) trocaModo(b.dataset.fm);
  else if (c) filtroDeck = c.dataset.deck;
  else if (l) {
    filtroPeriodo = filtroModo = filtroDeck = '';
    filtroLiga = 0;
  }
  else return;
  uso.soma('filtro:' + (a ? 'período' : b ? 'modo' : c ? 'deck' : 'limpou'));
  limiteLista = 30;
  draw();
  paint($('shc').scrollTop);
});

const busca = on => {
  $('qb').hidden = !on;
  $('ord').hidden = on;
  if (on) $('q').focus();
  else if ($('q').value) {
    $('q').value = '';
    cartas();
  }
};

$('qs').addEventListener('click', () => {
  scrollTo(0, 0);
  busca(true);
});

$('qx').addEventListener('click', () => busca(false));

for (const [id, f] of [
  ['dt', b => (visaoDesculpas = b.dataset.d)],
  ['ord', b => (visaoCartas = b.dataset.o)],
  ['dkt', b => (visaoDecks = b.dataset.k)],
  [
    'tm',
    b => {
      visaoTops = b.dataset.t;
      if (visaoTops === 'meus' && !contasServidor)
        people().then(() => {
          if (aba() === 'meta' && visaoTops === 'meus') {
            versaoDados++;
            pinta('meta');
          }
        });
    },
  ],
])
  $(id).addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) {
      marcaBotao($(id), b);
      uso.soma(`parte:${aba()} ${b.textContent.toLowerCase()}`);
      f(b);
      // a parte nova pode ser mais curta que a antiga: sem isto a tela caía no fim dela
      scrollTo(0, 0);
      draw();
    }
  });
