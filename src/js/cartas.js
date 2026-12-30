// A aba Cartas: decks rivais, cartas rivais e as suas.

const cards = () =>
  (memoCartas ??= (() => {
    const A = analyze(atuais);
    return analyze(atuais, 1)
      .filter(x => x.ehCarta)
      .map(x => A.find(y => y.id === x.id && y.ehCarta) || { ...x, real: false, state: 'cedo' });
  })());

const openCard = (i, own) => {
  if (!own) {
    const x = cards().find(x => x.id === i);
    if (x?.yes.n && x.no.n) return julgamento(x);
  }
  const a = atuais.filter(b => (own ? b.md : b.od).includes(i));
  open({
    title: (own ? 'Jogando com ' : 'Contra ') + nomeCarta(i),
    html() {
      return (
        `<div style="width:84px;margin:0 auto 12px">${art(i)}</div>` +
        (a.length
          ? sum(a) + patch(i, a, own) + '<h3 class="fase">As partidas</h3>' + rows(a, this)
          : '<p class="m" style="text-align:center">Nenhuma partida com essa carta neste filtro.</p>')
      );
    },
  });
};

// decks do rival pela carta principal
const arqs = () => {
  const m = {};
  for (const b of atuais) (m[b.arq] ??= []).push(b);
  return Object.entries(m)
    .map(([i, a]) => ({ id: +i, list: a, ...balanco(a) }))
    .sort((a, b) => b.n - a.n);
};

const junto = (x, big) => html`
  <span class="jt">
    <span class="cc">${art(x.id)}</span>
    <span>
      ${big ? `<b>${esc(nomeCarta(x.id))}</b><br>` : ''}Com a carta: ${placar(x.yes.w, x.yes.l)}
      <br>Sem a carta: ${placar(x.no.w, x.no.l)}
    </span>
  </span>`;

function openArq(i) {
  const A = arqs().find(x => x.id === i);
  const L = A.list;
  const C = L.length >= 4 ? company(L, i, 2).filter(x => x.sure >= 0.6 && Math.abs(x.diff) >= 0.15) : [];
  const bad = C.filter(x => x.diff < 0).slice(0, 5);
  const good = C.filter(x => x.diff > 0).slice(0, 3);
  const n = i ? nomeCarta(i) : 'deck sem carta principal clara';
  const x = compare(L, atuais);
  const id = 'aq' + i;
  const h = t => `<h3 class="fase">${t}</h3>`;
  const q = t => `<p class="sub" style="margin:0">${t}</p>`;
  const Z = rate(atuais.filter(b => b.arq !== i));
  open({
    title: 'Contra ' + n,
    html() {
      return html`
        ${i ? `<div style="width:96px;margin:0 auto 14px">${art(i)}</div>` : ''}
        ${sum(L)}
        ${
          Z == null
            ? ''
            : q(
                `Contra o resto, você ganha ${porcentoForte(Z)}. ${x.sure >= 0.7 && L.length >= 4 ? `Chance de esse deck ${x.diff < 0 ? 'te atrapalhar' : 'ser bom pra você'} de verdade: ${Math.min(9, Math.round(x.sure * 10))} em 10.` : 'Por enquanto a diferença ainda pode ser só sorte.'}`,
              )
        }
        <div class="big">${quad(A)}</div>
        ${h('Com quais cartas junto piora')}
        ${
          L.length < 4
            ? q('Com menos de 4 partidas contra esse deck, ainda não dá pra separar.')
            : bad.length
              ? q(
                  `Mesmo deck, mas com uma destas cartas no meio, você ganha menos.${L.length < 20 ? ' Com tão pouca partida, é pista, não prova.' : ''}`,
                ) + bad.map(x => junto(x, 1)).join('')
              : q('Nenhuma carta se destaca pra pior. Você sofre, ou não, com o deck inteiro.')
        }
        ${good.length ? h('Com quais cartas junto melhora') + good.map(x => junto(x, 1)).join('') : ''}
        ${i ? h('Com os tops do mundo') + `<div id="${id}">${q('Buscando.')}</div>` : ''}
        ${h('As partidas')}
        ${rows(L, this)}`;
    },
  });
  if (i)
    getTops().then(() => {
      const e = $(id);
      if (!e || !partidasTops) return;
      const T = partidasTops.filter(b => b.arq === i);
      if (T.length < 30) {
        e.innerHTML = q('Os tops enfrentaram pouco esse deck.');
        return;
      }
      const K = company(T, i, 12).filter(x => x.sure >= 0.8);
      const w = K.filter(x => x.diff < 0).slice(0, 3);
      const g = K.filter(x => x.diff > 0).slice(0, 3);
      const R = balanco(T);
      const av = rate(partidasTops);
      e.innerHTML =
        q(
          `Em ${T.length} partidas contra esse deck, eles ganham ${porcentoForte(R.r)}. O normal deles é ${porcentoForte(av)}.`,
        ) +
        (w.length
          ? `<p class="frs"><b>Pra eles, complica quando vem com:</b></p>${w.map(x => junto(x, 1)).join('')}`
          : '') +
        (g.length ? `<p class="frs"><b>E alivia quando vem com:</b></p>${g.map(x => junto(x, 1)).join('')}` : '');
    });
}

function torreRival() {
  const m = {};
  let n = 0;
  for (const b of atuais)
    if (b.otp) {
      (m[b.otp] ??= []).push(b);
      n++;
    }
  const A = Object.entries(m)
    .map(([i, a]) => ({ id: +i, list: a, ...balanco(a) }))
    .sort((a, b) => b.n - a.n);
  if (n < 5) return '';
  const guarda = registro('torre');
  const v = vale(...A);
  return html`
    <div class="sf">
      <h2>A torre dele</h2>
      <p class="sub">
        Seu placar contra cada tropa de torre.${
          n < atuais.length
            ? ` Esse dado começou a ser guardado em 29/12 e vale para ${n} de ${atuais.length} partidas.`
            : ''
        }
      </p>
      ${A.map(
        a => html`
          <button class="cx" data-l="${guarda('Contra ' + nomeCarta(a.id), a.list)}">
            <span class="cc">${art(a.id)}</span>
            <span class="cx1">
              <b>${esc(nomeCarta(a.id))}</b>
              <span class="m">${plural(a.n, 'partida', 'partidas')}</span>
            </span>
            <span class="cx2">
              <span class="num">${porcentoGrande(a.r)}</span>
              <span>${placar(a.w, a.l)}</span>
            </span>
            ${quad(a, v)}
          </button>`,
      ).join('')}
    </div>`;
}

function cartas() {
  const q = semAcento($('q').value.trim());
  const hit = i => semAcento(nomeCarta(i) + ' ' + (CARDS[i]?.[0] || '')).includes(q);
  if (visaoCartas === 'deck') {
    const A = arqs().filter(a => (a.id ? hit(a.id) : !q));
    const v = vale(...A);
    const N = rate(atuais);
    $('cd').innerHTML =
      html`
        <div class="sf">
          <h2>Decks rivais</h2>
          <p class="sub">
            Separados pela carta principal, não importa a versão. Toque pra ver com quais cartas junto ele te complica. Seu normal é ${porcentoForte(N)}.
          </p>
          ${
            A.filter(a => a.n >= 3 || q)
              .map(a => {
                const w = a.n >= 4 ? company(a.list, a.id, 2).filter(x => x.diff <= -0.2 && x.sure >= 0.65)[0] : null;
                return html`
                  <button class="cx" data-arq="${a.id}">
                    <span class="cc">${a.id ? art(a.id) : '<span class="ct tx">?</span>'}</span>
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
              .join('') || '<p class="sub">Nenhum deck com essa carta principal.</p>'
          }
        </div>` +
      (q
        ? ''
        : (R =>
            R.length
              ? html`
                <div class="sf">
                  <h2>Apareceram pouco</h2>
                  <p class="sub">Uma ou duas partidas não dizem nada ainda. Ficam guardadas.</p>
                  <div class="gr gc">
                    ${R.map(
                      a => html`
                        <button class="cc" data-arq="${a.id}">
                          ${a.id ? art(a.id) : '<span class="ct tx">?</span>'}
                          <span class="nc">${a.id ? esc(nomeCarta(a.id)) : 'Sem carta principal'}</span>
                          <span class="un">${placar(a.w, a.l)}</span>
                        </button>`,
                    ).join('')}
                  </div>
                </div>`
              : '')(A.filter(a => a.n < 3)) + torreRival());
    return;
  }
  if (visaoCartas === 'sua') {
    const m = {};
    for (const b of atuais) for (const i of b.md) (m[i] ??= []).push(b);
    const L = Object.entries(m)
      .map(([i, a]) => ({ id: +i, ...balanco(a), v: a.at(-1).me?.[i] }))
      .filter(c => hit(c.id))
      .sort((a, b) => b.n - a.n);
    $('cd').innerHTML = !L.length
      ? '<p class="sub" style="padding:24px 0">Você não usou essa carta neste filtro.</p>'
      : html`
        <div class="sf">
          <h2>Suas cartas</h2>
          <p class="sub">O placar de cada carta que você usou. Ela joga junto com o deck inteiro, então o mérito e a culpa são dos oito.</p>
          <div class="gr gc">
            ${L.map(
              c => html`
                <button class="cc" data-card="${c.id}" data-own="1" aria-label="${esc(nomeCarta(c.id))}, ver partidas">
                  ${art(c.id, c.v)}
                  <b class="num">${CARDS[c.id]?.[1] ?? '–'}</b>
                  ${seloForma({ [c.id]: c.v }, c.id)}
                  <span class="nc">${esc(nomeCarta(c.id))}</span>
                  <span class="un">${placar(c.w, c.l)}</span>
                </button>`,
            ).join('')}
          </div>
        </div>`;
    return;
  }
  const all = byCard(atuais).filter(c => hit(c.id));
  const X = Object.fromEntries(cards().map(x => [x.id, x]));
  const ok = c => {
    const x = X[c.id];
    return x && c.n >= 4 && x.sure >= 0.7 && x.yes.n ? x : null;
  };
  const S = all.map(c => ({ c, x: ok(c) }));
  const pick = s => S.filter(o => o.x && o.x.diff * s > 0).sort((a, b) => b.x.sure - a.x.sure || b.c.n - a.c.n);
  const bad = pick(-1);
  const good = pick(1);
  const rest = S.filter(o => !o.x).sort((a, b) => b.c.n - a.c.n);
  const v = vale(...all);
  const row = ({ c, x }) => html`
    <button class="cx" data-card="${c.id}">
      <span class="cc">
        ${art(c.id)}
        <b class="num">${CARDS[c.id]?.[1] ?? '–'}</b>
      </span>
      <span class="cx1">
        <b>${esc(nomeCarta(c.id))}</b>
        <span class="m">Apareceu em ${c.n} de ${atuais.length}</span>
        ${selo(c.id)}
      </span>
      <span class="cx2">
        <span class="num">${porcentoGrande(c.r)}</span>
        <span>${placar(c.w, c.l)}</span>
      </span>
      ${quad(c, v)}
    </button>`;
  const bloco = (t, d, L, z) =>
    L.length
      ? `<div class="sf"><h2>${t}</h2><p class="sub">${d}</p>${L.map(row).join('')}</div>`
      : q
        ? ''
        : `<div class="sf"><h2>${t}</h2><p class="sub">${z}</p></div>`;
  $('cd').innerHTML = !all.length
    ? '<p class="sub" style="padding:24px 0">Você ainda não enfrentou essa carta neste filtro.</p>'
    : bloco(
        'Te atrapalham',
        `Você ganha menos quando o rival tem uma destas. Seu normal é ${porcentoForte(rate(atuais))}.`,
        bad,
        'Nenhuma se destaca ainda.',
      ) +
      bloco(
        'Você amassa',
        `Você ganha mais quando o rival tem uma destas. Seu normal é ${porcentoForte(rate(atuais))}.`,
        good,
        'Nenhuma se destaca ainda.',
      ) +
      (rest.length
        ? html`
          <div class="sf">
            <h2>Sem lado definido</h2>
            <p class="sub">Apareceram pouco, ou o resultado é parecido com o seu normal.</p>
            <div class="gr gc">
              ${rest
                .map(
                  ({ c }) => html`
                    <button class="cc" data-card="${c.id}">
                      ${art(c.id)}
                      <b class="num">${CARDS[c.id]?.[1] ?? '–'}</b>
                      <span class="nc">${esc(nomeCarta(c.id))}</span>
                      <span class="un">${placar(c.w, c.l)}</span>
                    </button>`,
                )
                .join('')}
            </div>
          </div>`
        : '');
}

$('q').addEventListener('input', cartas);
