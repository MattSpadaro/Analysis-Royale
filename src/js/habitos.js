// Quando você joga e o que acontece depois de perder.

// quando você joga: vitórias empilham para cima, derrotas para baixo
let visaoHoras = 'hora';

const TURNOS = [
  ['De madrugada', 0, 6],
  ['De manhã', 6, 12],
  ['À tarde', 12, 18],
  ['À noite', 18, 24],
];

const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const DIAS = ['No domingo', 'Na segunda', 'Na terça', 'Na quarta', 'Na quinta', 'Na sexta', 'No sábado'];

function relogio() {
  const guarda = registro('horas');
  const L = atuais.filter(b => b.t);
  const s = $('hrs');
  $('hr').hidden = L.length < 8;
  const W = s.parentNode.clientWidth;
  if (L.length < 8 || !W) return;
  const P = posicao(L);
  const d = L.map(b => new Date(b.ts));
  const N = visaoHoras === 'hora' ? 24 : visaoHoras === 'dia' ? 7 : 12;
  const at =
    visaoHoras === 'hora'
      ? i => d[i].getHours()
      : visaoHoras === 'dia'
        ? i => (d[i].getDay() + 6) % 7
        : i => Math.min(12, P[i]) - 1;
  const G = Array.from({ length: N }, () => []);
  L.forEach((b, i) => G[at(i)].push(b));
  const S = G.map(g => balanco(g));
  const cw = W / N;
  const lar = Math.min(cw - 3, visaoHoras === 'dia' ? 34 : cw - 3);
  const per = Math.max(1, Math.floor((lar + 2) / 11));
  const q = Math.min(10, (lar + 2) / per - 2);
  const v = Math.max(1, Math.ceil(Math.max(...S.flatMap(x => [x.w, x.l])) / (per * 18)));
  const R = x => Math.ceil(Math.round(x / v) / per);
  const up = Math.max(1, ...S.map(x => R(x.w)));
  const dn = Math.max(1, ...S.map(x => R(x.l)));
  const st = q + 2;
  const y0 = up * st + 2;
  const H = y0 + 24 + dn * st + 2;
  s.setAttribute('viewBox', `0 0 ${W} ${H}`);
  s.setAttribute('height', H);
  const lab = i =>
    visaoHoras === 'hora'
      ? i % 3
        ? ''
        : i + 'h'
      : visaoHoras === 'dia'
        ? SEMANA[(i + 1) % 7]
        : i === 11
          ? '12+'
          : i + 1;
  const casa = (n, x, c, f) =>
    Array.from(
      { length: n ? Math.max(1, Math.round(n / v)) : 0 },
      (_, j) => html`
        <rect x="${x + (j % per) * st}" y="${f(Math.floor(j / per))}" width="${q}" height="${q}" fill="var(--${c})"/>`,
    ).join('');
  const quando = i =>
    visaoHoras === 'hora'
      ? `Entre ${i}h e ${i + 1}h`
      : visaoHoras === 'dia'
        ? DIAS[(i + 1) % 7]
        : i === 11
          ? 'Da 12ª em diante'
          : `${i + 1}ª da sessão`;
  s.innerHTML = S.map((r, i) => {
    const w = per * st - 2;
    const x = i * cw + (cw - w) / 2;
    return html`
      ${casa(r.w, x, 'win', k => y0 - (k + 1) * st)}
      ${casa(r.l, x, 'los', k => y0 + 22 + k * st)}
      <text x="${i * cw + cw / 2}" y="${y0 + 14}" text-anchor="middle" style="font-size:12px">${lab(i)}</text>
      ${
        r.n
          ? html`
            <rect x="${i * cw}" y="0" width="${cw}" height="${H}" fill="transparent" data-l="${guarda(quando(i), G[i])}" tabindex="0" role="button" aria-label="${quando(i)}: ${plural(r.w, 'vitória', 'vitórias')}, ${plural(r.l, 'derrota', 'derrotas')}. Ver partidas"/>`
          : ''
      }`;
  }).join('');
  s.setAttribute(
    'aria-label',
    S.map((r, i) =>
      r.n ? `${visaoHoras === 'pos' ? i + 1 + 'ª' : lab(i) || i + 'h'}: ${r.w} vitórias, ${r.l} derrotas` : '',
    )
      .filter(Boolean)
      .join('; '),
  );
  const B =
    visaoHoras === 'hora'
      ? TURNOS.map(([t, a, z]) => [t, G.slice(a, z).flat()])
      : visaoHoras === 'dia'
        ? G.map((g, i) => [DIAS[(i + 1) % 7], g])
        : [
            ['Nas três primeiras', G.slice(0, 3).flat()],
            ['Da 4ª à 7ª', G.slice(3, 7).flat()],
            ['Da 8ª em diante', G.slice(7).flat()],
          ];
  const T = balanco(L);
  const C = B.filter(([, g]) => g.length >= 4 && L.length - g.length >= 4)
    .map(([t, g]) => {
      const r = balanco(g);
      const o = score(T.n - r.n, T.w - r.w);
      return { t, r, o, d: r.r - o.r, ...guess(r.r - o.r, (r.n * o.n) / T.n, (T.w + 1) / (T.n + 2)) };
    })
    .sort((a, b) => b.sure - a.sure);
  const z = C[0];
  const mais = S.reduce((m, r, i) => (r.n > S[m].n ? i : m), 0);
  $('hr-h').textContent =
    z && z.sure >= 0.7
      ? `${z.t} você ${z.sure >= 0.88 ? (z.d > 0 ? 'rende mais' : 'rende menos') : z.d > 0 ? 'parece render mais' : 'parece render menos'}`
      : 'Quando você joga';
  $('hrn').innerHTML = html`
    ${
      z && z.sure >= 0.7
        ? `${z.t}: ${placar(z.r.w, z.r.l)}, ${porcentoForte(z.r.r)}. No resto, ${porcentoForte(z.o.r)}. ${NIVEL[z.sure >= 0.88 ? 2 : 1]}, ainda não é prova.`
        : C.length > 1
          ? `Nada se destaca além da sorte. Por enquanto, não dá pra culpar ${visaoHoras === 'hora' ? 'o relógio' : visaoHoras === 'dia' ? 'o calendário' : 'o cansaço'}.`
          : `${visaoHoras === 'hora' ? `Seu horário mais comum é ${mais}h.` : visaoHoras === 'dia' ? `${DIAS[(mais + 1) % 7]} é quando você mais joga.` : 'Suas sessões ainda são curtas.'} Falta partida fora daí pra comparar.`
    }
    ${v > 1 ? ` Cada quadrado vale ${v} partidas.` : ''}`;
}

$('hrt').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b) {
    marcaBotao($('hrt'), b);
    visaoHoras = b.dataset.h;
    relogio();
  }
});

// barra do gráfico não é <button>: Enter e Espaço precisam virar toque
$('hrs').addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.l) {
    e.preventDefault();
    e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  }
});

// e se você tivesse parado?
function parou() {
  const A = [1, 2, 3].map(k => [k, parar(atuais, k)]);
  const L = A[1][1];
  const r = balanco(L);
  const e = $('pr');
  e.hidden = L.length < 3;
  if (e.hidden) return;
  const guarda = registro('parou');
  const s = r.l - r.w;
  const v = vale(...A.map(x => balanco(x[1])));
  e.innerHTML = html`
    <h2>
      ${
        r.n < 6
          ? 'Quando a sessão azeda'
          : s >= 2
            ? 'Devia ter parado'
            : s <= -2
              ? 'Teimosia que compensa'
              : 'Insistiu pra nada'
      }
    </h2>
    <p class="sub">
      Tudo que você jogou na mesma sessão depois de perder várias seguidas. ${
        s > 0
          ? `Parar na segunda derrota teria te poupado ${plural(s, 'derrota', 'derrotas')} de saldo.`
          : s < 0
            ? `Continuar depois da segunda te rendeu ${plural(-s, 'vitória', 'vitórias')} de saldo.`
            : 'Continuar depois da segunda deu empate: ganhou e perdeu igual.'
      }
      ${r.n < 10 ? ' Com tão pouca partida, é história, não regra.' : ''}
    </p>
    ${A.filter(x => x[1].length)
      .map(
        ([k, a]) => html`
          <button class="dc" data-l="${guarda(`Depois de ${plural(k, 'derrota', 'derrotas seguidas')}`, a)}">
            <span class="q">
              <span>Depois de ${k === 1 ? 'uma derrota' : k + ' seguidas'}</span>
              <span>${placar(balanco(a).w, balanco(a).l)}</span>
            </span>
            ${quad(balanco(a), v)}
          </button>`,
      )
      .join('')}`;
}
