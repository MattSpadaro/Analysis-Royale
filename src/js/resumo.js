// A aba Resumo e o índice que acompanha a rolagem.

function session(st) {
  const a = lastSession(atuais);
  $('ls1').hidden = a.length < 2 || filtroPeriodo === 's';
  if ($('ls1').hidden) return;
  const guarda = registro('sessao');
  const r = balanco(a);
  const d = new Date(horarioMs(a[0].t));
  const o = rate(atuais.slice(0, -a.length));
  $('ls1').innerHTML = html`
    <div class="hd">
      <h2>Última sessão</h2>
      <span class="m">
        ${d.toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
      </span>
    </div>
    <button class="fr" data-l="${guarda('Última sessão', a)}" aria-label="Ver as partidas da última sessão">${a.map(b => `<i class="${b.win ? '' : 'l'}"></i>`).join('')}</button>
    <p>
      ${placar(r.w, r.l)}, ${porcentoForte(r.r)}
      ${o == null ? '' : `. Antes dela: ${porcentoForte(o)}`}
    </p>
    <p class="m" style="margin-top:6px">
      Sequência atual: <b class="${st.now > 0 ? 'w' : 'l'}">${Math.abs(st.now)}${st.now > 0 ? 'V' : 'D'}</b>. Recordes: <b class="w">${st.best}V</b> e <b class="l">${st.worst}D</b>.
    </p>`;
}

// o que já aconteceu vale com qualquer quantidade de partidas
function fatos() {
  const n = atuais.length;
  const C = byCard(atuais).sort((a, b) => b.n - a.n)[0];
  const D = byDeck(atuais)[0];
  const s = (f, a = atuais) => a.reduce((t, b) => t + f(b), 0);
  const lk = atuais.filter(played);
  const me = mean(lk.map(b => b.lk));
  const he = mean(lk.map(b => b.olk));
  const to = registro('fatos');
  const e = endings(atuais);
  const q = [...e.win[0], ...e.loss[0]].sort((a, b) => a.i - b.i);
  const F = [
    [
      `<span class="pc">${art(C.id)}</span>`,
      `${esc(nomeCarta(C.id))} é a carta que mais te persegue: ${C.n} de ${n} partidas. ${placar(C.w, C.l)}`,
      to('Contra ' + nomeCarta(C.id), C.list),
    ],
    [
      `<span class="num">${s(b => b.c)}–${s(b => b.oc)}</span>`,
      'coroas: as que você fez e as que tomou',
      to('Todas', atuais),
    ],
    lk.length && [
      `<span class="num">${decimal(me)}</span>`,
      `de elixir jogado fora por partida. O rival joga ${decimal(he)}. ${Math.abs(me - he) < 0.3 || lk.length < 10 ? 'Empate técnico.' : me < he ? 'Pelo menos nisso você ganha.' : 'Até nisso você perde.'}`,
      to(
        'Onde você mais vazou',
        [...lk].sort((a, b) => a.lk - b.lk),
      ),
    ],
    q.length
      ? [
          `<span class="num">${q.length}</span>`,
          `${q.length === 1 ? 'partida decidida' : 'partidas decididas'} por um fio: ${placar(e.win[0].length, e.loss[0].length)}`,
          to('Por um fio', q),
        ]
      : [
          `<span class="num">${porcentoGrande(D.n / n)}</span>`,
          `das partidas com ${esc(nomesDecks[D.key])}. ${placar(D.w, D.l)}`,
          to(nomesDecks[D.key], D.list),
        ],
  ].filter(Boolean);
  $('fato').innerHTML = html`
    <h2>Fato consumado</h2>
    <p class="sub">Isso já aconteceu. Não precisa jogar mais nada pra saber.</p>
    <div class="ft">
      ${F.map(([a, t, l]) => `<button data-l="${l}">${a}<span>${t}</span></button>`).join('')}
    </div>`;
}

function finais() {
  const e = endings(atuais);
  const W = e.win.flat().length;
  const D = e.loss.flat().length;
  $('fim').hidden = e.n < 5;
  if (e.n < 5) return;
  const guarda = registro('finais');
  const T = [
    ['Por um fio', 'Quem ganhou tinha uma torre com menos de 1.000 de vida.'],
    ['Por uma torre', 'Uma coroa de diferença, sem susto no fim.'],
    ['Atropelo', 'Duas ou três coroas de diferença.'],
  ];
  const G = T.map((_, i) => score(e.win[i].length + e.loss[i].length, e.win[i].length));
  const v = vale(...G);
  $('to-h').textContent = zoaFim(e, W, D);
  $('to-s').textContent =
    `Como suas partidas acabaram, olhando torre por torre.${e.n < atuais.length ? ` Vale para ${e.n} de ${atuais.length}: as mais antigas não têm esse dado.` : ''}`;
  $('to').innerHTML =
    T.map(([t, d], i) =>
      G[i].n
        ? html`
          <button class="dc" data-l="${guarda(
            t,
            [...e.win[i], ...e.loss[i]].sort((a, b) => a.i - b.i),
          )}">
            <span class="q">
              <span>${t}</span>
              <span>${placar(G[i].w, G[i].l)}</span>
            </span>
            <span class="m">${d}</span>
            ${quad(G[i], v)}
          </button>`
        : '',
    ).join('') +
    (e.rob.length
      ? html`
        <button class="dc" data-l="${guarda('Assalto', e.rob)}">
          <span class="q">
            <span>Assalto</span>
            <span class="num l">${e.rob.length}</span>
          </span>
          <span class="m">Você tirou bem mais vida que o rival e perdeu mesmo assim, porque ele levou a torre.</span>
        </button>`
      : '') +
    (e.tie.length
      ? html`
        <button class="dc" data-l="${guarda('Desempate', e.tie)}">
          <span class="q">
            <span>Foi pro desempate</span>
            <span>${placar(balanco(e.tie).w, balanco(e.tie).l)}</span>
          </span>
          <span class="m">Aquela hora em que as torres vão perdendo vida sozinhas.</span>
          ${quad(balanco(e.tie))}
        </button>`
      : '');
}

// placares: linha é você, coluna é o rival
function placares() {
  const guarda = registro('placares');
  const g = {};
  for (const b of atuais) (g[b.c + '-' + b.oc] ??= []).push(b);
  const m = Math.max(...Object.values(g).map(a => a.length));
  $('plc').innerHTML = html`
    <div class="plc">
      <span></span>
      ${[0, 1, 2, 3].map(o => `<span class="m">${o}</span>`).join('')}
      ${[3, 2, 1, 0]
        .map(
          c =>
            `<span class="m">${c}</span>` +
            [0, 1, 2, 3]
              .map(o => {
                const a = g[c + '-' + o];
                return c === o || (c === 3 && o === 3)
                  ? '<i class="x"></i>'
                  : a
                    ? html`
                      <button data-l="${guarda(`Placar ${c} a ${o}`, a)}" style="--a:${Math.round(12 + (54 * a.length) / m)}%;--c:var(--${c > o ? 'win' : 'los'})" aria-label="${c} a ${o}: ${plural(a.length, 'partida', 'partidas')}">${a.length}</button>`
                    : '<i></i>';
              })
              .join(''),
        )
        .join('')}
      <span></span>
      <span class="m" style="grid-column:2/-1">coroas dele</span>
    </div>`;
}

// o que aconteceu desde a última vez que este aparelho abriu esta conta
let vistoAte = null;

function visita() {
  const K = 'visto-' + CONTA.tag;
  const z = todas.filter(b => b.t).at(-1)?.ts;
  if (vistoAte === null) {
    try {
      vistoAte = +localStorage.getItem(K) || 0;
    } catch {
      vistoAte = 0;
    }
  }
  if (z)
    try {
      localStorage.setItem(K, z);
    } catch {}
  const L = vistoAte ? atuais.filter(b => b.ts > vistoAte) : [];
  const e = $('vis');
  e.hidden = !L.length || L.length === atuais.length;
  if (e.hidden) return;
  const r = balanco(L);
  const t = !r.l
    ? sorteia(['Sumiu e voltou ganhando. Quem é você?', 'Nenhuma derrota. Tô decepcionado.'], CONTA.tag + r.n)
    : !r.w
      ? sorteia(
          ['Eu saio por um minuto e você faz isso.', 'Zero vitórias. Melhor nem ter aberto o app.'],
          CONTA.tag + r.n,
        )
      : r.w > r.l
        ? 'Voltou no lucro. Não se acostuma.'
        : r.w < r.l
          ? 'Voltou no prejuízo. Nenhuma surpresa.'
          : 'Jogou tudo isso pra ficar no mesmo lugar.';
  e.innerHTML = html`
    <h2>Desde a última visita</h2>
    <button class="dc" style="border:0;padding-top:10px" data-l="${registro('visita')('Desde a última visita', L)}">
      <span class="q">
        <span>${t}</span>
        <span>${placar(r.w, r.l)}</span>
      </span>
      <span class="qd">${L.slice(-100)
        .map(b => `<i class="${b.win ? '' : 'l'}"></i>`)
        .join('')}</span>
    </button>`;
}

function resumo() {
  reenc();
  const r = balanco(atuais);
  const s = streaks(atuais);
  const ls = atuais.slice(-10);
  $('wr').innerHTML = porcentoGrande(r.r);
  $('rc').innerHTML = html`
    <span class="w">${plural(r.w, 'vitória', 'vitórias')}</span>
    <br>
    <span class="l">${plural(r.l, 'derrota', 'derrotas')}</span>`;
  $('tr').innerHTML = r.n > 10 ? `${porcentoForte(rate(ls))} nas últimas 10` : '';
  visita();
  session(s);
  fatos();
  gapsDraw();
  finais();
  placares();
  relogio();
  parou();
  form();
  sct();
  evo();
  troph();
  palco();
  indice();
  segue();
}

// índice do Resumo: pula para a parte e acompanha a rolagem
const PARTES = [
  ['fato', 'Fatos'],
  ['dg', 'Fraquezas'],
  ['hr', 'Hábitos'],
  ['desc', 'Desculpas'],
  ['fim', 'Desfechos'],
  ['ls1', 'Fase'],
  ['lkb', 'Elixir'],
];

let pulo = 0;

const indice = () => {
  $('ind').innerHTML = PARTES.filter(([i]) => !$(i).hidden)
    .map(([i, t], n) => `<button data-ir="${i}" aria-pressed="${!n}">${t}</button>`)
    .join('');
};

const segue = () => {
  if ($('v-resumo').hidden || pulo > Date.now()) return;
  const B = [...$('ind').children];
  const fim = innerHeight + scrollY >= document.body.scrollHeight - 4;
  let b = B[0];
  for (const x of B) if ($(x.dataset.ir).getBoundingClientRect().top < innerHeight * 0.4) b = x;
  if (fim) b = B.at(-1);
  aponta(b);
};

const aponta = b => {
  if (!b || b.getAttribute('aria-pressed') === 'true') return;
  marcaBotao($('ind'), b);
  $('ind').scrollTo({
    left: b.offsetLeft - $('ind').offsetLeft - innerWidth / 2 + b.offsetWidth / 2,
    behavior: calmo.matches ? 'auto' : 'smooth',
  });
};

$('ind').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  pulo = Date.now() + 900;
  aponta(b);
  $(b.dataset.ir).scrollIntoView({ behavior: calmo.matches ? 'auto' : 'smooth' });
});

let quadro = 0;

addEventListener(
  'scroll',
  () => {
    if (!quadro)
      quadro = requestAnimationFrame(() => {
        quadro = 0;
        segue();
      });
  },
  { passive: true },
);

new IntersectionObserver(([e]) => document.body.classList.toggle('nm', !e.isIntersecting), {
  rootMargin: '-56px 0px 0px',
}).observe($('nome'));
