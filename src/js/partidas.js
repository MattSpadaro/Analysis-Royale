// O histórico e a folha de uma partida.

const horaMin = t => {
  const d = new Date(horarioMs(t));
  return [d.getHours(), d.getMinutes()].map(x => String(x).padStart(2, '0')).join(':');
};

const diaDaPartida = t => {
  const d = new Date(horarioMs(t));
  const z = x => new Date(x.getFullYear(), x.getMonth(), x.getDate());
  const n = Math.round((z(new Date()) - z(d)) / 864e5);
  return n === 0
    ? 'Hoje'
    : n === 1
      ? 'Ontem'
      : d
          .toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
          .replace(/^./, c => c.toUpperCase());
};

const quandoFoi = t => {
  const d = diaDaPartida(t);
  return (
    (d === 'Hoje' || d === 'Ontem' ? d.toLowerCase() : d.replace(/^./, c => c.toLowerCase())) + ' às ' + horaMin(t)
  );
};

const linhaPartida = b => html`
  <button class="mt" data-m="${b.i}">
    <span class="num sc ${b.win ? '' : 'l'}">${+b.c}–${+b.oc}</span>
    ${flag(b.ot || b.o, b.ob)}
    <span>
      <b>${esc(b.o)}</b>
      <span class="m">
        ${
          [b.t ? horaMin(b.t) : '', b.enc ? `${b.enc[0]}º encontro` : '', esc(b.og || b.m || '')]
            .filter(Boolean)
            .join(', ') || 'custo ' + decimal(avgCost(b.od))
        }
      </span>
    </span>
    <span class="r">
      ${
        b.tw
          ? html`
            <span class="tq" style="display:flex;gap:8px;justify-content:flex-end">
              ${torres(b.tw, 0, b.tp)}
              <span style="opacity:.55">${torres(b.otw, 0, b.otp)}</span>
            </span>`
          : b.dt
            ? `<b class="${b.dt > 0 ? 'w' : 'l'}">${b.dt > 0 ? '+' : '−'}${Math.abs(b.dt)}</b><span class="m">${unidade(b)}</span>`
            : ''
      }
    </span>
    ${grid(b.od, 's', 0, b.oe)}
  </button>`;

const chaveDoDia = b => (b.dk ??= b.t ? new Date(b.ts).toDateString() : '-');

// o histórico mora numa folha: pouca gente usa, então fica a dois toques
function listaPartidas() {
  const a = [...atuais].reverse().filter(b => !filtroResultado || b.win === (filtroResultado === 'w'));
  const x = a.slice(0, limiteLista);
  const D = {};
  let d0;
  for (const b of a) (D[chaveDoDia(b)] ??= []).push(b);
  return (
    x
      .map(b => {
        const d = chaveDoDia(b);
        const q = d === d0 || balanco(D[d]);
        const h =
          d === d0
            ? ''
            : html`
              <div class="dy">
                <h3>${b.t ? diaDaPartida(b.t) : 'Antes da coleta automática'}</h3>
                <span>${placar(q.w, q.l)}</span>
              </div>`;
        d0 = d;
        return h + linhaPartida(b);
      })
      .join('') +
      (a.length > x.length
        ? `<button class="btn" id="more">Mostrar mais antigas (${a.length - x.length})</button>`
        : '') || '<p class="m" style="padding:16px 0">Nenhuma partida com esse resultado.</p>'
  );
}

const RESULTADOS = [
  ['', 'Todas'],
  ['w', 'Vitórias'],
  ['l', 'Derrotas'],
];

const historico = () => {
  limiteLista = 30;
  open({
    tipo: 'historico',
    title: 'Histórico',
    html: () => segm('res', RESULTADOS, filtroResultado) + listaPartidas(),
  });
};

$('shc').addEventListener('click', e => {
  const r = e.target.closest('[data-res]');
  if (r) {
    filtroResultado = r.dataset.res;
    limiteLista = 30;
  } else if (e.target.id === 'more') limiteLista += 30;
  else return;
  paint(r ? 0 : $('shc').scrollTop);
});

const panel = (t, ids, own, e) => html`
  <div class="pd">
    <div class="hd">
      <h3>${t}</h3>
      <span class="m">custo ${decimal(avgCost(ids))}</span>
    </div>
    ${grid(ids, '', own, e)}
  </div>`;

function detail(b) {
  const t = (l, x, y, f) => html`
    <div class="vs">
      <b class="num">${f(x)}</b>
      <span class="m">${l}</span>
      <b class="num">${f(y)}</b>
      ${
        x != null && y != null && x + y > 0
          ? `<div class="bt"><i style="flex:${x * 100}"></i><i style="flex:${y * 100}"></i></div>`
          : ''
      }
    </div>`;
  open({
    tipo: 'partida',
    title: b.win ? 'Vitória' : 'Derrota',
    html: () => html`
      ${b.t ? `<p class="m" style="margin:0 0 14px">${quandoFoi(b.t).replace(/^./, c => c.toUpperCase())}</p>` : ''}
      <div class="face">
        <div>
          ${flag(CONTA.tag, perfil?.esc, perfil?.anos)}
          <b>${esc(CONTA.nome)}</b>
          <p class="m">${esc(perfil?.cla || '')}${b.tr ? `<br>${milhar(b.tr)} ${unidade(b)}` : ''}</p>
        </div>
        <span class="num ${b.win ? 'w' : 'l'}">${+b.c}–${+b.oc}</span>
        <div>
          ${flag(b.ot || b.o, b.ob)}
          <b>${esc(b.o)}</b>
          <p class="m">${esc(b.og || '')}${b.otr ? `<br>${milhar(b.otr)} ${unidade(b)}` : ''}</p>
        </div>
      </div>
      <p style="text-align:center;margin-bottom:10px">${esc(zoaPartida(b))}</p>
      ${
        b.tw
          ? html`
            <div class="tg">
              <div>
                <p>Suas torres</p>
                ${torres(b.tw, 1, b.tp)}
              </div>
              <div>
                <p>Torres dele</p>
                ${torres(b.otw, 1, b.otp)}
              </div>
            </div>
            <p class="m" style="text-align:center;margin-bottom:12px">
              A do meio é a do Rei.${b.otp && b.otp !== PRINCESA ? ` Ele usou ${esc(nomeCarta(b.otp))}.` : ''}
              ${b.tp && b.tp !== PRINCESA ? ` Você usou ${esc(nomeCarta(b.tp))}.` : ''}
              ${[...b.tw, ...b.otw].some(x => x > 0 && x < FIO) ? ' Amarela: menos de 1.000 de vida.' : ''}
            </p>`
          : ''
      }
      ${t('elixir vazado', b.lk, b.olk, decimal)}
      ${ehNumero(b.nv) && ehNumero(b.onv) ? t('nível médio das cartas', b.nv, b.onv, decimal) : ''}
      ${
        b.dt
          ? html`
            <p style="text-align:center;margin-top:12px">
              <b class="${b.dt > 0 ? 'w' : 'l'}">${b.dt > 0 ? '+' : '−'}${Math.abs(b.dt)}</b> <span class="m">${unidade(b)}</span>
            </p>`
          : ''
      }
      <button class="shr" data-sm="${b.i}">Compartilhar essa partida</button>
      ${
        b.enc
          ? html`
            <button class="btn" data-rv="${esc(b.enc[1])}" style="border:0">Vocês já se enfrentaram antes. Ver tudo</button>`
          : ''
      }
      ${panel('Deck de ' + esc(b.o), b.od, 0, b.oe)}
      ${panel('Seu deck', b.md, 1, b.me)}
      ${b.me || b.oe ? '<p class="m" style="margin-top:12px">Moldura roxa é evolução, dourada é herói.</p>' : ''}`,
  });
}

document.addEventListener('click', e => {
  const c = e.target.closest('[data-card]');
  const m = e.target.closest('[data-m]');
  const l = e.target.closest('[data-l]');
  if (e.target.closest('[data-hist]')) historico();
  else if (e.target.closest('[data-arq]')) openArq(+e.target.closest('[data-arq]').dataset.arq);
  else if (c) openCard(+c.dataset.card, c.dataset.own);
  else if (m) detail(todas[+m.dataset.m]);
  else if (e.target.closest('[data-x]')) julgamento(analises[+e.target.closest('[data-x]').dataset.x]);
  else if (l) {
    const [bloco, i] = l.dataset.l.split(':');
    openList(...LISTAS[bloco][i]);
  }
});
