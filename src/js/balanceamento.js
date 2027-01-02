// Antes e depois de cada mudança de carta. Nada zera: só mostra os dois lados.

// balanceamento: nada zera, só mostra o antes e o depois
const ultimaMudanca = i => BALANCEAMENTO[i]?.at(-1);

const diaMes = d => d.slice(8) + '/' + d.slice(5, 7);

// seta verde para mais forte, vermelha para mais fraca: a cor aqui é do jogo, não de vitória
const setaDe = k =>
  k
    ? `<svg class="sta ${k > 0 ? 'up' : 'dn'}" viewBox="0 0 12 12" role="img" aria-label="${k > 0 ? 'Mais forte' : 'Mais fraca'}"><path d="${k > 0 ? 'M6 1l5 6H8v4H4V7H1z' : 'M6 11l5-6H8V1H4v4H1z'}"/></svg>`
    : '';

// "Pontos de vida do Boneco de Neve: 266 → 81" -> "Vida 266 → 81"
const mudancaCurta = t => {
  const [nome, valor] = t.split(': ');
  if (!valor) return esc(t);
  const n = nome
    .replace(/Pontos de vida/i, 'Vida')
    .replace(/Velocidade de ataque/i, 'Ataque')
    .replace(/ d[oa] .*/, '')
    .replace(/Ability dano nas torres/, 'Habilidade na torre');
  return esc(n[0].toUpperCase() + n.slice(1)) + ' <b>' + esc(valor) + '</b>';
};

const selo = i => {
  const m = ultimaMudanca(i);
  return m
    ? html`
      <span class="slo">${diaMes(m[0])} ${setaDe(m[1])} ${['', 'Evolução: ', 'Herói: '][m[2]]}${mudancaCurta(m[3].split('; ')[0])}</span>`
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
        <div class="bal">
          <p>${diaMes(d)} ${setaDe(k)} ${['', 'Evolução', 'Herói'][v]}</p>
          ${t ? t.split('; ').map(x => `<p>${mudancaCurta(x)}</p>`).join('') : ''}
        </div>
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
