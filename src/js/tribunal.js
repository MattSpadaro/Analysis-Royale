// A aba Desculpas: o mural, a página de cada uma e a imagem para mandar. A prova em números fica em desculpas.js.

const FIGURA_DA_CARTA = {
  'Minion Horde': 'minions_horde',
  'Goblin Gang': 'goblins_gang',
  'Bomb Tower': 'bombtower',
  'Skeleton Dragons': 'skeleton_dragon',
};

// quem aparece no cartaz quando a desculpa não é uma carta só
const FIGURA_DO_CASO = {
  barato2: 'barbarian_barrel',
  barato: 'zap',
  caro: 'rocket',
  lento: 'golem',
  rapido: 'hog_rider',
  tanque: 'giant',
  construcao: 'goblin_cage',
  nivel: 'mega_knight',
  espelho: 'mirror',
  torre: 'dagger_duchess',
  tilt: 'rei_bravo',
  trocou: 'mother_witch',
  pressa: 'lumberjack',
  maratona: 'giant_skeleton',
  madrugada: 'night_witch',
  vazou: 'elixir_golem',
};

// figura do personagem; sem ela, a carta inteira
const arquivoDaFigura = x => {
  const en = CARDS[x.id]?.[0] || '';
  const f = x.ehCarta ? FIGURA_DA_CARTA[en] || slugCarta(en).replaceAll('-', '_') : FIGURA_DO_CASO[x.id];
  return FIGURAS.has(f) ? `arte/p/${f}.webp` : '';
};

const figura = (x, c = '') => {
  const f = arquivoDaFigura(x);
  const carta = SPRITE.m[x.id] == null ? ARTES[x.id]?.[0] : `arte/c/${slugCarta(CARDS[x.id][0])}.webp`;
  return f
    ? `<img class="fgr ${c}" src="${f}" alt="" loading="lazy">`
    : carta
      ? `<img class="fgr carta ${c}" src="${carta}" alt="" loading="lazy">`
      : '';
};

const GRUPOS = {
  contra: [
    ['Cartas que te pegam', x => x.ehCarta],
    ['Decks que te pegam', x => !x.ehCarta && !ehHabito(x)],
    ['Você contra você', ehHabito],
  ],
  favor: [
    ['Cartas que você amassa', x => x.ehCarta],
    ['Decks que você amassa', x => !x.ehCarta && !ehHabito(x)],
    ['O seu jeito que funciona', ehHabito],
  ],
};

const tipoDoCaso = x =>
  x.ehCarta ? (isSpell(x.id) ? 'Feitiço' : isBuild(x.id) ? 'Construção' : 'Tropa') : ehHabito(x) ? 'Hábito' : 'Tipo de deck';

// Feitiço quase todo mundo leva: ele diz mais sobre quem joga do que sobre a carta. Por isso cede a vez, a não ser com prova forte.
const forca = x => x.sure - ((x.ehCarta ? isSpell(x.id) : x.grupo === 'feitico') && prova(x) < 2 ? 0.12 : 0);

function casosDe(lado) {
  const s = lado === 'contra' ? -1 : 1;
  const grupos = new Set();
  const vez = {};
  return analisar()
    .filter(x => x.fase !== 'durante' && x.diff * s > 0 && x.yes.n >= 5 && x.no.n >= 5 && x.state !== 'nada' && prova(x))
    .sort((a, b) => forca(b) - forca(a))
    .filter(x => x.ehCarta || (!grupos.has(x.grupo) && grupos.add(x.grupo)))
    .map(x => {
      const tipo = x.ehCarta ? (x.yes.l > x.yes.w ? 'carta ruim' : x.diff < 0 ? 'suada' : 'carta boa') : 'caso';
      x.vez = vez[tipo] = (vez[tipo] ?? -1) + 1;
      return x;
    });
}

const veredito = x =>
  x.diff > 0
    ? ['', 'Parece que é seu', 'Forte sinal a seu favor', 'É seu, com prova'][prova(x)]
    : ['', 'Ainda é suspeita', 'Forte suspeita', 'Culpado, com prova'][prova(x)];

const saldo = r => (r.w > r.l ? '+' : r.w < r.l ? '−' : '') + Math.abs(r.w - r.l);

const faixa = (x, lado, i) => html`
  <button class="faixa ${lado}" data-dp="${lado}:${i}">
    ${figura(x)}
    <span class="fxt">
      <b>${esc(nomeDoCaso(x))}</b>
      <span class="fxz">${esc(zoaPadrao(x, lado === 'contra'))}</span>
      <span class="fxn">${placar(x.yes.w, x.yes.l)}<em>${porcento(x.yes.r)}</em></span>
      ${medidor(x)}
    </span>
  </button>`;

const cartaz2 = (x, lado) => html`
  <button class="ctz ${lado}" data-dp="${lado}:0">
    <span class="feixe"></span>
    ${figura(x, 'g')}
    <span class="ctt">
      <span class="ver">${veredito(x)}</span>
      <strong>${esc(zoaPadrao(x, lado === 'contra'))}</strong>
      <span class="pl">${placar(x.yes.w, x.yes.l)}<span>${porcento(x.yes.r)} aqui, ${porcento(x.no.r)} no resto</span></span>
      ${quad(x.yes, vale(x.yes))}
    </span>
  </button>`;

// botão de ver mais: diz quantas são e mostra a cara das escondidas
const verMais = (texto, L = []) => html`
  <summary class="vms">
    ${L.length ? `<span class="vmi">${L.slice(0, 5).map(i => art(i)).join('')}</span>` : ''}
    <b>${texto}</b>
  </summary>`;

const emote = (n, c = '') => `<img class="emo ${c}" src="arte/e/${n}.webp" alt="" loading="lazy">`;

// na pasta do Larry: a cara da carta, o placar e quanto falta para virar pista
const suspeita = x => html`
  <button class="ssp" data-x="${analises.indexOf(x)}">
    ${figura(x)}
    <span>
      <b>${esc(nomeDoCaso(x))}</b>
      <span class="m">${placar(x.yes.w, x.yes.l)}, ${porcento(x.yes.r)}. No resto, ${porcento(x.no.r)}.</span>
      <span class="snt ${leitura(x).lado}">${sentenca(x)}</span>
    </span>
  </button>`;

function larry(lado) {
  const s = lado === 'contra' ? -1 : 1;
  const L = analises
    .filter(x => x.fase !== 'durante' && x.diff * s > 0 && !prova(x))
    .sort((a, b) => b.sure - a.sure);
  if (!L.length) return '';
  return html`
    <details class="mais lry" data-u="larry">
      <summary>
        <img class="lar" src="arte/p/larry.webp" alt="" loading="lazy">
        <span>
          <b>${plural(L.length, 'suspeita menor', 'suspeitas menores')}</b>
          <span class="m">O Larry tá investigando, e já deu um veredito pra cada uma.</span>
        </span>
      </summary>
      ${[
        [lado === 'contra' ? 'Pendem contra você' : 'Pendem a seu favor', L.filter(x => x.yes.n >= 5 && leitura(x).lado !== 'nada')],
        ['Até hoje, não mudam nada', L.filter(x => x.yes.n >= 5 && leitura(x).lado === 'nada')],
        ['Aconteceu pouco', L.filter(x => x.yes.n < 5)],
      ]
        .filter(g => g[1].length)
        .map(([t, G]) => `<h3>${t}</h3>${G.map(suspeita).join('')}`)
        .join('')}
    </details>`;
}

function desculpas() {
  const lado = visaoDesculpas;
  $('ds').hidden = lado === 'habitos';
  $('hab').hidden = lado !== 'habitos';
  if (lado === 'habitos') {
    parou();
    relogio();
    sct();
    return;
  }
  const C = casosDe(lado);
  const ruim = lado === 'contra';
  $('ds').innerHTML = C.length
    ? html`
      <div class="sf" data-u="cartaz ${lado}">
        ${cartaz2(C[0], lado)}
        <button class="shr" data-de="${lado}:0">Compartilhar</button>
      </div>
      ${GRUPOS[lado]
        .map(([t, f]) => [t, C.slice(1).filter(f)])
        .filter(g => g[1].length)
        .map(
          ([t, L], k) => html`
            <div class="sf" data-u="${t.toLowerCase()}">
              <div class="tte">
                <h2>${t}</h2>
                ${k || ruim ? '' : emote('arqueira-beijo')}
              </div>
              ${L.slice(0, L.length === 6 ? 6 : 5)
                .map(x => faixa(x, lado, C.indexOf(x)))
                .join('')}
              ${
                L.length > 6
                  ? html`
                    <details class="mais">
                      ${verMais(`Ver mais ${L.length - 5}`, L.slice(5).filter(x => x.ehCarta).map(x => x.id))}
                      ${L.slice(5)
                        .map(x => faixa(x, lado, C.indexOf(x)))
                        .join('')}
                    </details>`
                  : ''
              }
            </div>`,
        )
        .join('')}
      ${larry(lado)}`
    : html`
      <div class="sf vazia">
        <img class="lar gde" src="arte/p/larry.webp" alt="">
        <h2>${ruim ? 'Nada pra culpar ainda' : 'Ainda sem freguês'}</h2>
        <p class="sub">
          ${
            atuais.length < 15
              ? `${plural(atuais.length, 'partida', 'partidas')} ainda é pouco. Volta com umas 15 que o Larry abre o caso.`
              : ruim
                ? 'Nada se destaca. Você perde de forma democrática.'
                : 'Nada se destaca. Você ganha de todo mundo um pouquinho.'
          }
        </p>
      </div>
      ${larry(lado)}`;
}

// As cartas de que a desculpa fala. Se ela já é uma carta, as que mais pesam quando vêm junto.
function companhia(x) {
  if (!x.ehCarta) return '';
  const s = x.diff < 0 ? -1 : 1;
  const L = company(x.list, x.id, 2)
    .filter(c => c.diff * s > 0 && (c.yes.w - c.yes.l) * s > 0)
    .slice(0, 4);
  return L.length
    ? html`
      <h3>${s < 0 ? 'Fica pior quando vem com' : 'Mais fácil ainda quando vem com'}</h3>
      <span class="cmp">${L.map(c => `<button data-card="${c.id}" aria-label="${esc(nomeCarta(c.id))}">${art(c.id)}${placar(c.yes.w, c.yes.l)}</button>`).join('')}</span>`
    : '';
}

const paginaDoCaso = (x, lado, i) => {
  const s = streaks(x.list);
  const c = f => x.list.reduce((t, b) => t + f(b), 0);
  const ult = x.list.filter(b => b.t).at(-1);
  const facil = ['novato', 'comum'].includes(nivelAtual());
  return html`
    <section class="pg ${lado}" data-i="${i}">
      <span class="feixe"></span>
      ${figura(x, 'g')}
      <div class="pgt">
        <p class="pgk"><span class="ver">${veredito(x)}</span><b>${esc(nomeDoCaso(x))}</b></p>
        <h1>${esc(zoaPadrao(x, lado === 'contra'))}</h1>
        ${x.ehCarta ? '' : `<div class="oqe"><p>${OQUE_E[x.id] || ''}</p>${quais(x)}</div>`}
        <p class="pl">${placar(x.yes.w, x.yes.l)}<span>${porcento(x.yes.r)} aqui, ${porcento(x.no.r)} no resto</span></p>
        ${quad(x.yes, vale(x.yes))}
        <p class="ch">Chance de ser pra esse lado mesmo: <b>${x.real ? 'confirmado' : Math.min(9, Math.round(x.sure * 10)) + ' em 10'}</b></p>
        <div class="bts">
          <button class="shr" data-de="${lado}:${i}">Compartilhar</button>
          <button class="sec" data-x="${analises.indexOf(x)}">Ver a prova</button>
        </div>
        ${companhia(x)}
        <div class="nums">
          <p><b class="num">${saldo(x.yes)}</b><span class="m">saldo</span></p>
          <p><b class="num">${c(b => b.c)}–${c(b => b.oc)}</b><span class="m">coroas</span></p>
          ${
            lado === 'contra'
              ? `<p><b class="num">${s.worst}</b><span class="m">${s.worst === 1 ? 'derrota seguida' : 'derrotas seguidas'}</span></p>`
              : `<p><b class="num">${s.best}</b><span class="m">${s.best === 1 ? 'vitória seguida' : 'vitórias seguidas'}</span></p>`
          }
        </div>
        ${ult ? `<p class="m">Última vez: ${ult.win ? 'vitória' : 'derrota'} ${quandoFoi(ult.t)}.</p>` : ''}
        ${lado === 'contra' && facil && DICAS[x.id] ? `<p class="dica"><b>Tenta isto:</b> ${DICAS[x.id]}</p>` : ''}
      </div>
    </section>`;
};

const TITULO_DO_LADO = { contra: 'Te derruba', favor: 'Onde você se cria' };

function abreCaso(lado, i) {
  const C = casosDe(lado);
  const f = {
    tipo: 'desculpa',
    title: TITULO_DO_LADO[lado],
    cheia: true,
    i,
    html: () => html`
      <div class="pgs">${C.map((x, k) => paginaDoCaso(x, lado, k)).join('')}</div>
      ${
        C.length > 1
          ? html`
            <button class="seta ant" aria-label="Anterior"><svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8"/></svg></button>
            <button class="seta" aria-label="Próxima"><svg viewBox="0 0 24 24"><path d="M9 4l8 8-8 8"/></svg></button>`
          : ''
      }`,
    pronto() {
      const p = $('shc').querySelector('.pgs');
      const setas = [...$('shc').querySelectorAll('.seta')];
      const poe = () => {
        $('sht').textContent = `${TITULO_DO_LADO[lado]}, ${f.i + 1} de ${C.length}`;
        if (setas.length) {
          setas[0].hidden = !f.i;
          setas[1].hidden = f.i === C.length - 1;
        }
      };
      setas.forEach((b, k) =>
        b.addEventListener('click', () =>
          p.scrollTo({ left: (f.i + (k ? 1 : -1)) * p.clientWidth, behavior: calmo.matches ? 'auto' : 'smooth' }),
        ),
      );
      // rolando a página, a seta sai de cima do texto
      p.addEventListener('scroll', e => e.target !== p && setas.forEach(b => b.classList.toggle('longe', e.target.scrollTop > 40)), { capture: true, passive: true });
      p.scrollLeft = f.i * p.clientWidth;
      poe();
      // deslizar para o lado passa para a próxima; nada passa sozinho
      p.addEventListener(
        'scroll',
        () => {
          const k = Math.round(p.scrollLeft / p.clientWidth);
          if (k !== f.i && C[k]) {
            setas.forEach(b => b.classList.toggle('longe', p.children[k].scrollTop > 40));
            f.i = k;
            poe();
          }
        },
        { passive: true },
      );
    },
  };
  open(f);
}

document.addEventListener('click', e => {
  const p = e.target.closest('[data-dp]');
  const s = e.target.closest('[data-de]');
  const [lado, i] = (p?.dataset.dp || s?.dataset.de || '').split(':');
  if (s) {
    const x = casosDe(lado)[i];
    mostrar([{ n: 'Desculpa', t: zoaPadrao(x, lado === 'contra'), d: () => drawCaso(x, lado) }]);
  } else if (p) abreCaso(lado, +i);
});

// Resumo: o que mais derruba e o que mais ajuda, com a porta para o resto
function fraquezas() {
  const C = casosDe('contra');
  const F = casosDe('favor');
  $('dg').hidden = !C.length && !F.length;
  $('dg').innerHTML = html`
    <div class="tte">
      <h2>${C.length ? 'O que mais te derruba' : 'Onde você se cria'}</h2>
    </div>
    ${C.slice(0, 2)
      .map((x, i) => faixa(x, 'contra', i))
      .join('')}
    ${C.length && F.length ? '<h2 style="margin:36px 0 4px">Onde você se cria</h2>' : ''}
    ${F.slice(0, C.length ? 1 : 2)
      .map((x, i) => faixa(x, 'favor', i))
      .join('')}
    <button class="btn" data-vai="desculpas" data-u="ver todas as desculpas">Ver todas as desculpas</button>`;
}
