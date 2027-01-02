// A aba Decks: os seus e os dos rivais.

function matriz() {
  const D = byDeck(atuais)
    .filter(d => d.n >= 3)
    .slice(0, 3);
  const R = arqs()
    .filter(a => a.id && a.n >= 2)
    .slice(0, 10);
  if (D.length < 2 || R.length < 2) return '';
  const guarda = registro('matriz');
  return html`
    <article class="sf mtz">
      <h2>Qual deck contra qual</h2>
      <p class="sub">Em cima, os seus decks. Do lado, a carta principal do rival. Cor forte é resultado repetido, cor fraca é pouca partida.</p>
      <div class="mz" style="--n:${D.length}">
        <span></span>
        ${D.map(d => {
          const [c] = capaDeck(d.ids);
          return `<span class="mh">${art(c, d.list.at(-1).me?.[c])}<b>${esc(nomesDecks[d.key])}</b></span>`;
        }).join('')}
        ${R.map(
          a => html`
            <span class="ml" title="${esc(nomeCarta(a.id))}">${art(a.id)}</span>
            ${D.map(d => {
              const L = a.list.filter(b => b.fam === d.key);
              const r = balanco(L);
              if (!r.n) return '<i></i>';
              const f = (Math.abs(r.w - r.l) / r.n) * Math.min(1, r.n / 6);
              return html`
                <button data-l="${guarda(nomesDecks[d.key] + ' contra ' + nomeCarta(a.id), L)}" style="--a:${r.w === r.l ? 0 : Math.round(14 + 52 * f)}%;--c:var(--${r.w > r.l ? 'win' : 'los'})" aria-label="${esc(nomesDecks[d.key])} contra ${esc(nomeCarta(a.id))}: ${r.w} vitórias, ${r.l} derrotas">
                  <b>${r.w}V ${r.l}D</b>
                </button>`;
            }).join('')}`,
        ).join('')}
      </div>
    </article>`;
}

function decksRivais() {
  const A = arqs();
  const poucos = A.filter(a => a.n < 3);
  const v = vale(...A);
  const capa = a => (a.id ? art(a.id) : '<span class="ct tx">?</span>');
  return html`
    <div class="sf" data-u="decks rivais">
      <h2>Decks rivais</h2>
      <p class="sub">
        Separados pela carta principal, não importa a versão. Toque pra ver com quais cartas junto ele te complica. Seu normal é ${porcentoForte(rate(atuais))}.
      </p>
      ${A.filter(a => a.n >= 3)
        .map(a => {
          const w = a.n >= 4 ? company(a.list, a.id, 2).filter(x => x.diff <= -0.2 && x.sure >= 0.65)[0] : null;
          return html`
            <button class="cx" data-arq="${a.id}">
              <span class="cc">${capa(a)}</span>
              <span class="cx1">
                <b>${a.id ? esc(nomeCarta(a.id)) : 'Sem carta principal'}</b>
                <span class="m">${plural(a.n, 'partida', 'partidas')}</span>
              </span>
              <span class="cx2">
                <span class="num">${porcentoGrande(a.r)}</span>
                <span>${placar(a.w, a.l)}</span>
              </span>
              ${quad(a, v)}
              ${
                w
                  ? html`
                    <span class="pio">
                      <span class="cc">${art(w.id)}</span>
                      <span>Com ${esc(nomeCarta(w.id))} junto: ${placar(w.yes.w, w.yes.l)}</span>
                    </span>`
                  : ''
              }
            </button>`;
        })
        .join('')}
      ${
        poucos.length
          ? html`
            <details class="mais ind">
              ${verMais(`Ver ${plural(poucos.length, 'deck que apareceu pouco', 'decks que apareceram pouco')}`, poucos.map(a => a.id).filter(Boolean))}
              <div class="gr gc">
                ${poucos
                  .map(
                    a => html`
                      <button class="cc mn" data-arq="${a.id}" aria-label="${a.id ? esc(nomeCarta(a.id)) : 'Sem carta principal'}">
                        ${capa(a)}
                        ${placar(a.w, a.l)}
                      </button>`,
                  )
                  .join('')}
              </div>
            </details>`
          : ''
      }
    </div>`;
}

// troféus costuma ser mais fácil que a ranqueada: se a versão jogou nos dois, mostra separado
const porModo = L => {
  const M = ['Ranqueada', 'Troféus'].map(m => [m, balanco(L.filter(b => b.m === m))]).filter(x => x[1].n);
  return M.length > 1 ? `<span class="m" style="display:block">${M.map(([m, r]) => `${m}: ${r.w}V ${r.l}D`).join('<br>')}</span>` : '';
};

function decks() {
  if (visaoDecks === 'rivais') {
    $('dd').innerHTML = decksRivais();
    return;
  }
  const guarda = registro('decks');
  $('dd').innerHTML =
    matriz() +
    byDeck(atuais)
      .map(d => {
        const g = d.list;
        return html`
          <article class="sf dk">
            <div class="hd" style="align-items:center;margin:0">
              <div>
                <h2>${esc(nomesDecks[d.key])}</h2>
                <p class="m">${plural(d.n, 'partida', 'partidas')}, ${placar(d.w, d.l)}</p>
              </div>
              <span class="num">${porcentoGrande(d.r)}</span>
            </div>
            ${grid(d.ids, '', 1, g.at(-1).me)}
            <span class="qd" role="img" aria-label="Últimos resultados em ordem">${g
              .slice(-75)
              .map(b => `<i class="${b.win ? '' : 'l'}"></i>`)
              .join('')}</span>
            <div class="fx">
              <p>
                <b class="num">${decimal(avgCost(d.ids))}</b>
                <span class="m">custo médio</span>
              </p>
              <p>
                <b class="num">${decimal(d.lk)}</b>
                <span class="m">elixir vazado</span>
              </p>
              <p>
                <b class="num">${decimal(mean(g.map(b => b.c)))}</b>
                <span class="m">coroas</span>
              </p>
            </div>
            ${(v =>
              v.length > 1
                ? html`
                  <h3 class="fase">As versões desse deck</h3>
                  ${v
                    .map(x => {
                      const out = d.ids.filter(i => !x.ids.includes(i));
                      const inn = x.ids.filter(i => !d.ids.includes(i));
                      return html`
                        <button class="lnk" data-l="${guarda(nomesDecks[d.key], x.list)}">
                          <span class="ev">
                            ${
                              out.length
                                ? out
                                    .map(
                                      (o, i) => html`
                                        <span class="trc">
                                          <span class="m">saiu</span>
                                          <span class="cc apg">${art(o)}</span>
                                          <span class="m">entrou</span>
                                          <span class="cc">${art(inn[i])}</span>
                                        </span>`,
                                    )
                                    .join('')
                                : '<b>A mais usada</b>'
                            }
                            <span>${placar(x.w, x.l)}${porModo(x.list)}</span>
                          </span>
                          <span class="num">${porcentoGrande(x.r)}</span>
                        </button>`;
                    })
                    .join('')}`
                : '')(byList(g))}
            ${(v =>
              v.length > 1
                ? html`
                  <h3 class="fase">Pela evolução usada</h3>
                  ${v
                    .map(
                      x => html`
                        <button class="lnk" data-l="${guarda(nomesDecks[d.key], x.list)}">
                          <span class="ev">
                            ${Object.entries(x.me)
                              .map(([i, l]) => `<span class="cc">${art(+i, l)}${seloForma(x.me, i)}</span>`)
                              .join('')}
                            <span>${placar(x.w, x.l)}</span>
                          </span>
                          <span class="num">${porcentoGrande(x.r)}</span>
                        </button>`,
                    )
                    .join('')}`
                : '')(byEvo(g))}
          </article>`;
      })
      .join('');
}
