// Imagens das cartas, deck em grade e desenho das torres.

// "P.E.K.K.A" -> "pekka", "The Log" -> "the-log": o nome dos arquivos em arte/
const slugCarta = en => en.toLowerCase().replace(/\./g, '').replace(/[^a-z0-9]+/g, '-');

const ARTES = {};
// cópia nossa da arte: 9 KB, contra uns 200 KB do endereço oficial. A comum só é usada quando a carta não está na folha cards.webp.
const formaLocal = (en, v) => {
  const f = slugCarta(en) + ['', '-ev1', '-hero'][v];
  return FORMAS.has(f) ? `arte/c/${f}.webp` : null;
};
const RARIDADE = {}; // 0 comum, 1 rara, 2 épica, 3 lendária, 4 campeão

const art = (i, v) => {
  const own = v && ARTES[i]?.[v];
  const u = own || (SPRITE.m[i] == null && ARTES[i]?.[0]);
  const j = SPRITE.m[i];
  const n = esc(nomeCarta(i)) + (v ? (v === 2 ? ', herói' : ', evolução') : '');
  const f = v && !own ? ' f' + v : '';
  return u
    ? html`
      <span class="ct im${f}" role="img" aria-label="${n}">
        <img src="${u}" alt="" loading="lazy" data-art="${i},${v || 0}">
      </span>`
    : j == null
      ? `<span class="ct tx" role="img" aria-label="${n}">${n}</span>`
      : html`
        <span class="ct${f}" role="img" aria-label="${n}" title="${n}" style="background-position:${((j % SPRITE.n) / (SPRITE.n - 1)) * 100}% ${(Math.floor(j / SPRITE.n) / (SPRITE.rows - 1)) * 100}%"></span>`;
};

// arte fora do ar: cai para a comum com moldura, nunca fica vazia
document.addEventListener(
  'error',
  e => {
    const a = e.target.dataset?.art;
    if (!a) {
      if (e.target.closest?.('.fg')) e.target.remove();
      return;
    }
    const [i, v] = a.split(',').map(Number);
    if (ARTES[i]) ARTES[i][v] = null;
    e.target.closest('.ct').outerHTML = art(i, v);
  },
  true,
);

const seloForma = (e, i) => {
  const v = e?.[i];
  return v ? `<em class="e${v}" aria-label="${v === 2 ? 'Herói' : 'Evolução'}">${v === 2 ? 'H' : 'E'}</em>` : '';
};

// resultado contra cada carta, calculado uma vez por filtro
let memoContraCarta = null;

const contraCarta = () => (memoContraCarta ??= Object.fromEntries(byCard(atuais).map(c => [c.id, c])));

const grid = (ids, c = '', own, e) => html`
  <div class="gr ${c}">
    ${ids
      .map(i => {
        if (c) return `<div class="cc">${art(i, e?.[i])}${seloForma(e, i)}</div>`;
        const q = own ? null : contraCarta()[i] || score(0, 0);
        return html`
          <button class="cc" data-card="${i}"${own ? ' data-own="1"' : ''} aria-label="${esc(nomeCarta(i))}, ver partidas">
            ${art(i, e?.[i])}
            <b class="num">${CARDS[i]?.[1] ?? '–'}</b>
            ${seloForma(e, i)}
            ${q ? `<span class="un">${q.n ? placar(q.w, q.l) : '–'}</span>` : ''}
          </button>`;
      })
      .join('')}
  </div>`;

// torres: altura cheia = vida cheia; vazada = caiu
const torres = (tw, big, tp) => {
  const t = towers(tw, tp);
  if (!t) return '';
  const L = [
    [t[1], 0, 24, 1],
    [t[0], 15, 34, 0],
    [t[2], 30, 24, 2],
  ];
  return html`
    <svg viewBox="${big ? '-5 0 52 42' : '0 0 42 36'}" style="${big ? 'max-width:160px;margin:auto' : 'width:42px'}" role="img" aria-label="Torres de pé: ${t.map(x => (x ? porcento(x) : 'caiu')).join(', ')}">
      ${L.map(([v, x, H, i]) =>
        v
          ? html`
            <path d="M${x} ${36 - H}h12v${H}h-12z" fill="var(--off)"/>
            <path d="M${x} ${36 - H * Math.max(v, 0.05)}h12v${H * Math.max(v, 0.05)}h-12z" data-vida="${Math.max(v, 0.05)}" fill="${tw[i] < FIO ? '#e8b23a' : 'var(--ink)'}"/>`
          : html`
            <path d="M${x + 0.5} ${36 - H + 0.5}h11v${H - 1}h-11z" fill="none" stroke="var(--mut)" stroke-dasharray="2 2"/>`,
      ).join('')}
      ${
        big
          ? L.map(
              ([v, x, , i]) => html`
                <text x="${x + 6}" y="41" text-anchor="middle" style="font-size:4.4px;font-weight:700;fill:var(--ink)">${v ? milhar(tw[i]) : 'caiu'}</text>`,
            ).join('')
          : ''
      }
    </svg>`;
};
