// Antes e depois de cada mudança de carta. Nada zera: só mostra os dois lados.

// balanceamento: nada zera, só mostra o antes e o depois
const ultimaMudanca = i => BALANCEAMENTO[i]?.at(-1);

const diaMes = d => d.slice(8) + '/' + d.slice(5, 7);
const MUDANCA = { '-1': 'ficou mais fraca', 0: 'mudou', 1: 'ficou mais forte' };

const selo = i => {
  const m = ultimaMudanca(i);
  return m
    ? html`
      <span class="slo">
        ${m[2] === 1 ? 'Evolução ' : m[2] === 2 ? 'Herói ' : ''}
        ${m[2] === 2 && m[1] < 0 ? 'ficou mais fraco' : MUDANCA[m[1]]} em ${diaMes(m[0])}
      </span>`
    : '';
};

const patch = (i, L, own) => {
  const P = BALANCEAMENTO[i];
  if (!P) return '';
  return html`
    <h3 class="fase">Antes e depois do balanceamento</h3>
    ${P.map(([d, k, v, t]) => {
      const T = Date.parse(d + 'T09:00Z');
      const ev = own ? 'me' : 'oe';
      const S = v ? L.filter(b => (b[ev]?.[i] === 2 ? 2 : b[ev]?.[i] ? 1 : 0) === v) : L;
      const a = S.filter(b => b.ts < T);
      const z = S.filter(b => b.ts >= T);
      return html`
        <p class="sub" style="margin:0">
          <b style="color:var(--ink)">
            ${diaMes(d)}: ${['a carta', 'a evolução', 'o herói'][v]} ${v === 2 && k < 0 ? 'ficou mais fraco' : MUDANCA[k]}.
          </b> ${t ? t[0].toUpperCase() + t.slice(1) + '.' : ''}
        </p>
        ${
          a.length && z.length
            ? linha('Antes', balanco(a), 1) +
              linha('Depois', balanco(z), 1) +
              `<p class="pal">${zoaPatch(balanco(a), balanco(z), k, own)}</p>`
            : html`
              <p class="sub" style="margin:6px 0 0">
                ${
                  S.length
                    ? z.length
                      ? 'Todas as suas partidas salvas são depois dessa mudança. Quando vier a próxima, o antes já vai estar guardado.'
                      : 'Você ainda não jogou depois dessa mudança.'
                    : 'Você ainda não tem partida com essa versão.'
                }
              </p>`
        }`;
    }).join('')}`;
};
