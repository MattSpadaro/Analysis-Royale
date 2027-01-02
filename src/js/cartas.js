// A aba Cartas: as do rival e as suas. Os decks ficam em decks.js.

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
    tipo: 'carta',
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
    tipo: 'deck rival',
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
    getTopo().then(() => {
      const e = $(id);
      if (!e || !numerosDoTopo) return;
      const T = numerosDoTopo.decks[i];
      if (!T) {
        e.innerHTML = q('Os tops enfrentaram pouco esse deck.');
        return;
      }
      const linhas = L => L.map(x => junto({ id: x.id, yes: score(...x.sim), no: score(...x.nao) }, 1)).join('');
      e.innerHTML =
        q(
          `Em ${milhar(T.n)} partidas contra esse deck, eles ganham ${porcentoForte(T.w / T.n)}. O normal deles é ${porcentoForte(numerosDoTopo.normal)}.`,
        ) +
        (T.pior.length ? `<p class="frs"><b>Pra eles, complica quando vem com:</b></p>${linhas(T.pior)}` : '') +
        (T.melhor.length ? `<p class="frs"><b>E alivia quando vem com:</b></p>${linhas(T.melhor)}` : '');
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
        Seu placar contra cada tropa de torre.${v > 1 ? ` Cada quadrado vale ${v} partidas.` : ''}${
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

// ---- ordem, como na coleção do jogo: um botão gira o critério, o outro vira a seta ----
const ORDENS = [
  ['vistas', 'Mais vistas', c => c.n],
  ['vitoria', 'Taxa de vitória', c => c.r],
  ['saldo', 'Saldo', c => c.w - c.l],
  ['elixir', 'Elixir', c => CARDS[c.id]?.[1] ?? -1],
  ['raridade', 'Raridade', c => RARIDADE[c.id] ?? -1],
];

const ordem = { contra: [0, -1], suas: [2, -1] };

const ordena = L => {
  const [k, s] = ordem[visaoCartas];
  const f = ORDENS[k][2];
  return [...L].sort((a, b) => (f(a) - f(b)) * s || b.n - a.n);
};

function botoesDeOrdem() {
  const [k, s] = ordem[visaoCartas];
  $('odk').textContent = ORDENS[k][1];
  $('odk').setAttribute('aria-label', `Ordem: ${ORDENS[k][1]}. Toque para trocar`);
  $('odd').classList.toggle('sobe', s > 0);
  $('odd').setAttribute('aria-label', s > 0 ? 'Do menor para o maior' : 'Do maior para o menor');
}

$('odk').addEventListener('click', () => {
  const o = ordem[visaoCartas];
  o[0] = (o[0] + 1) % ORDENS.length;
  uso.soma('ordem:' + ORDENS[o[0]][0]);
  cartas();
});

$('odd').addEventListener('click', () => {
  ordem[visaoCartas][1] *= -1;
  cartas();
});

// o que aparece embaixo da carta muda com a ordem: o placar fica sempre
const destaque = c =>
  ({ vistas: c.n + 'x', saldo: saldo(c) })[ORDENS[ordem[visaoCartas][0]][0]] ?? porcento(c.r);

const miniatura = (c, own) => html`
  <button class="cc mn" data-card="${c.id}"${own ? ' data-own="1"' : ''} aria-label="${esc(nomeCarta(c.id))}: ${c.w} vitórias, ${c.l} derrotas">
    ${art(c.id, c.v)}
    <b class="num">${CARDS[c.id]?.[1] ?? '–'}</b>
    ${own ? seloForma({ [c.id]: c.v }, c.id) : ''}
    <span class="num dst">${own && ORDENS[ordem[visaoCartas][0]][0] !== 'vitoria' ? saldo(c) : destaque(c)}</span>
    ${placar(c.w, c.l)}
  </button>`;

const quadro = (t, d, L, own, emo = '') =>
  L.length
    ? html`
      <div class="sf" data-u="${t.toLowerCase()}">
        <div class="tte"><div><h2>${t}</h2><p class="sub">${d}</p></div>${emo && emote(emo)}</div>
        <div class="gr gc">${ordena(L).map(c => miniatura(c, own)).join('')}</div>
      </div>`
    : '';

const semCarta = (t, d) =>
  `<div class="sf vazia"><img class="lar gde" src="arte/p/larry.webp" alt=""><h2>${t}</h2><p class="sub">${d}</p></div>`;

function suasCartas(hit) {
  const m = {};
  for (const b of atuais) for (const i of b.md) (m[i] ??= []).push(b);
  const L = Object.entries(m)
    .map(([i, a]) => ({ id: +i, ...balanco(a), v: a.at(-1).me?.[i] }))
    .filter(c => hit(c.id));
  const s = c => Math.sign(c.w - c.l);
  $('cd').innerHTML =
    quadro(
      'No lucro',
      'O número grande é o saldo: vitórias menos derrotas. A carta joga junto com o deck inteiro, então o mérito é dos oito.',
      L.filter(c => s(c) > 0),
      1,
    ) +
      quadro('No prejuízo', 'Com estas você mais perdeu do que ganhou.', L.filter(c => s(c) < 0), 1) +
      quadro('No zero a zero', 'Ganhou e perdeu igual.', L.filter(c => !s(c)), 1) ||
    semCarta('Essa o Larry não achou', 'Você não usou essa carta neste filtro.');
}

function cartas() {
  const q = semAcento($('q').value.trim());
  const hit = i => semAcento(nomeCarta(i) + ' ' + (CARDS[i]?.[0] || '')).includes(q);
  botoesDeOrdem();
  if (visaoCartas === 'suas') return suasCartas(hit);
  const all = byCard(atuais).filter(c => hit(c.id));
  const X = Object.fromEntries(cards().map(x => [x.id, x]));
  const lado = c => {
    const x = X[c.id];
    return x && c.n >= 4 && x.sure >= 0.7 && x.yes.n ? Math.sign(x.diff) : 0;
  };
  const normal = porcentoForte(rate(atuais));
  const resto = all.filter(c => !lado(c));
  const v = vale(...all);
  const row = c => html`
    <button class="cx" data-card="${c.id}">
      <span class="cc">
        ${art(c.id)}
        <b class="num">${CARDS[c.id]?.[1] ?? '–'}</b>
      </span>
      <span class="cx1">
        <b>${esc(nomeCarta(c.id))}</b>
        <span class="m">Apareceu em ${c.n} de ${atuais.length}</span>
      </span>
      <span class="cx2">
        <span class="num">${porcentoGrande(c.r)}</span>
        <span>${placar(c.w, c.l)}</span>
      </span>
      ${quad(c, v)}
      ${selo(c.id)}
    </button>`;
  // a que mais pesa do bloco: maior saldo contra (ou a favor)
  const pico = (L, ruim) => [...L].sort((a, b) => (ruim ? a.w - a.l - (b.w - b.l) : b.w - b.l - (a.w - a.l)))[0];
  const cartazCarta = c => html`
    <button class="czc ${c.w < c.l ? 'contra' : 'favor'}" data-card="${c.id}">
      ${figura({ ehCarta: true, id: c.id })}
      <span>
        <b>${esc(nomeCarta(c.id))}</b>
        <span class="num">${porcentoGrande(c.r)}</span>
        ${placar(c.w, c.l)}
        <span class="m">em ${plural(c.n, 'partida', 'partidas')}</span>
      </span>
    </button>`;
  const bloco = (t, d, L, emo) =>
    L.length || !q
      ? html`
        <div class="sf" data-u="${t.toLowerCase()}">
          <div class="tte"><div><h2>${t}</h2><p class="sub">${L.length ? d : 'Nenhuma se destaca ainda.'}</p></div>${emo && L.length ? emote(emo) : ''}</div>
          ${L.length ? cartazCarta(pico(L, emo)) : ''}
          ${ordena(L).filter(c => c !== pico(L, emo)).map(row).join('')}
        </div>`
      : '';
  $('cd').innerHTML = !all.length
    ? semCarta('Essa o Larry não achou', 'Ninguém te enfrentou com ela neste filtro.')
    : bloco(
        'Te atrapalham',
        `Você ganha menos quando o rival tem uma destas. Seu normal é ${normal}.`,
        all.filter(c => lado(c) < 0),
        'barbaro-nariz',
      ) +
      bloco(
        'Você amassa',
        `Você ganha mais quando o rival tem uma destas. Seu normal é ${normal}.`,
        all.filter(c => lado(c) > 0),
        '',
      ) +
      (resto.length
        ? html`
          <details class="mais ind" data-u="sem lado definido"${q ? ' open' : ''}>
            ${verMais(`Ver ${plural(resto.length, 'carta sem lado definido', 'cartas sem lado definido')}`, ordena(resto).map(c => c.id))}
            <p class="sub" style="margin:0 0 14px">Apareceram pouco, ou o resultado é parecido com o seu normal.</p>
            <div class="gr gc">${ordena(resto).map(c => miniatura(c)).join('')}</div>
          </details>`
        : '') +
      (q ? '' : torreRival());
}

$('q').addEventListener('input', cartas);
