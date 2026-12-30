// Quem você já enfrentou mais de uma vez.

const linhaRival = x => html`
  <button class="pr rv" data-rv="${esc(x.id)}">
    ${flag(x.id, x.ob)}
    <span>
      <b>${esc(zoaRival(x))}</b>
      <span class="m">
        ${x.og && x.og === perfil?.cla ? 'Do seu clã, ' : x.amigo ? 'Conhecido seu, ' : ''}
        ${plural(x.n, 'encontro', 'encontros')}
      </span>
    </span>
    <span class="num">${x.w}–${x.l}</span>
  </button>`;

function reenc() {
  $('rv').hidden = !rivais.length;
  $('rv').innerHTML = rivais.length
    ? html`
      <h2>Figurinha repetida</h2>
      <p class="sub">Quem você já enfrentou mais de uma vez, em qualquer modo.</p>
      ${rivais.slice(0, 4).map(linhaRival).join('')}
      ${rivais.length > 4 ? `<button class="btn" id="rvt">Ver todos (${rivais.length})</button>` : ''}`
    : '';
}

$('rv').addEventListener('click', e => {
  if (e.target.id === 'rvt') open({ title: 'Figurinha repetida', html: () => rivais.map(linhaRival).join('') });
});

const openRival = x =>
  open({
    title: x.o,
    html() {
      return html`
        <div class="face">
          <div>
            ${flag(CONTA.tag, perfil?.esc, perfil?.anos)}
            <b>${esc(CONTA.nome)}</b>
          </div>
          <span class="num">${x.w}–${x.l}</span>
          <div>
            ${flag(x.id, x.ob)}
            <b>${esc(x.o)}</b>
            <p class="m">${esc(x.og || '')}</p>
          </div>
        </div>
        <p style="text-align:center;font-weight:600;font-size:17px">${esc(zoaRival(x))}</p>
        <button class="shr" data-rv="${esc(x.id)}" data-env>Compartilhar</button>
        ${
          x.L.some(b => b.m === 'Duelo')
            ? '<p class="m" style="margin-top:12px">Um duelo conta como um encontro só, com todas as rodadas dele.</p>'
            : ''
        }
        <h3 class="fase">As partidas</h3>
        ${rows(x.L, this)}`;
    },
  });

document.addEventListener('click', e => {
  const m = e.target.closest('[data-sm]');
  const z = e.target.closest('#shz');
  const r = e.target.closest('[data-rv]');
  if (m) {
    const b = todas[+m.dataset.sm];
    mostrar([{ n: b.win ? 'Vitória' : 'Derrota', t: zoaPartida(b), d: () => drawMatch(b) }]);
  } else if (z) mostrar(opcoes());
  else if (r) {
    const x = rivais.find(x => x.id === r.dataset.rv);
    if (r.hasAttribute('data-env')) mostrar([{ n: 'Reencontro', t: zoaRival(x), d: () => drawRival(x) }]);
    else openRival(x);
  }
});
