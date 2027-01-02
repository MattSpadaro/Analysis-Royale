// A aba Resumo.

function session(st) {
  const a = lastSession(atuais);
  const historico = '<button class="btn" data-hist data-u="historico do resumo" style="margin-top:14px">Ver todas as partidas</button>';
  $('ls1').hidden = false;
  if (a.length < 2) {
    $('ls1').innerHTML = '<h2>Histórico</h2>' + historico;
    return;
  }
  const guarda = registro('sessao');
  const r = balanco(a);
  const d = new Date(horarioMs(a[0].t));
  const o = rate(atuais.slice(0, -a.length));
  $('ls1').innerHTML = html`
    <div class="tte">
      <div>
        <h2>Última sessão</h2>
        <span class="m">
          ${d.toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>
    </div>
    <button class="fr" data-l="${guarda('Última sessão', a)}" aria-label="Ver as partidas da última sessão">${a.map(b => `<i class="${b.win ? '' : 'l'}"></i>`).join('')}</button>
    <p>
      ${placar(r.w, r.l)}, ${porcentoForte(r.r)}
      ${o == null ? '' : `. Antes dela: ${porcentoForte(o)}`}
    </p>
    <p class="m" style="margin-top:6px">
      Sequência atual: <b class="${st.now > 0 ? 'w' : 'l'}">${Math.abs(st.now)}${st.now > 0 ? 'V' : 'D'}</b>. Recordes: <b class="w">${st.best}V</b> e <b class="l">${st.worst}D</b>.
    </p>
    ${historico}`;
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

// ---- o assalto: você bateu mais e perdeu. É o que mais dói, então vem primeiro e maior ----
function assalto(L) {
  if (!L.length) return '';
  const guarda = registro('assalto');
  const A = L.map(b => ({ b, r: robbed(b) })).sort((x, y) => y.r[0] - y.r[1] - (x.r[0] - x.r[1]));
  const soma = A.reduce((t, x) => t + x.r[0] - x.r[1], 0);
  const mx = Math.max(...A.flatMap(x => x.r));
  const caso = ({ b, r: [fez, levou] }) => html`
    <button class="roubo" data-m="${b.i}">
      <span class="rbc">${capaDeck(b.od).slice(0, 1).map(i => art(i, b.oe?.[i])).join('')}</span>
      <span class="rbt">
        <span class="lb"><i style="width:${(fez / mx) * 100}%"></i><em>${milhar(fez)} você tirou</em></span>
        <span class="lb t"><i style="width:${(levou / mx) * 100}%"></i><em>${milhar(levou)} ele tirou</em></span>
        <span class="m">Perdeu de ${+b.oc} a ${+b.c}${b.t ? ', ' + quandoFoi(b.t) : ''}</span>
      </span>
    </button>`;
  return html`
    <div class="asl" data-u="assalto">
      <span class="feixe"></span>
      <img class="fgr g" src="arte/p/bandit.webp" alt="" loading="lazy">
      <div class="ctt">
        <span class="ver">${plural(A.length, 'assalto sofrido', 'assaltos sofridos')}</span>
        <strong>${A.length === 1 ? 'Você bateu mais e saiu sem nada.' : 'Você bateu mais em todas. E perdeu todas.'}</strong>
        <p class="sub">Somando, foram ${porcentoForteTexto(milhar(soma))} de vida a mais que os ladrões tiraram de você. O jogo só conta torre no chão.</p>
        <button class="shr" id="aslc" style="margin:0 0 20px">Compartilhar</button>
        ${A.slice(0, 3).map(caso).join('')}
        ${A.length > 3 ? `<button class="btn" data-l="${guarda('Assaltos', L)}">Ver os ${A.length} assaltos</button>` : ''}
      </div>
    </div>`;
}

$('asl').addEventListener('click', e => {
  if (!e.target.closest('#aslc')) return;
  const L = endings(atuais).rob;
  mostrar([{ n: 'Assalto', t: `Bati mais e perdi mesmo assim, ${L.length === 1 ? 'uma vez' : L.length + ' vezes'}.`, d: () => drawAssalto(L) }]);
});

const porcentoForteTexto = t => `<b style="color:var(--ink)">${t}</b>`;

function finais() {
  const e = endings(atuais);
  const W = e.win.flat().length;
  const D = e.loss.flat().length;
  $('fim').hidden = e.n < 5;
  if (e.n < 5) return;
  const guarda = registro('finais');
  $('asl').innerHTML = assalto(e.rob);
  $('to-h').textContent = zoaFim(e, W, D);
  $('to-s').textContent = `Como suas partidas acabaram, torre por torre.${e.n < atuais.length ? ` Vale para ${e.n} de ${atuais.length}: as mais antigas não têm esse dado.` : ''}`;
  const T = [
    ['Por um fio', 'O vencedor ficou com uma torre abaixo de 1.000 de vida', 'bomber', [...e.win[0], ...e.loss[0]]],
    ['Por uma torre', 'Uma coroa de diferença, sem susto', 'knight', [...e.win[1], ...e.loss[1]]],
    ['Atropelo', 'Duas ou três coroas de diferença', 'mega_knight', [...e.win[2], ...e.loss[2]]],
    ['No desempate', 'As torres perdendo vida sozinhas até uma cair', 'royal_ghost', e.tie],
  ];
  $('to').innerHTML = html`
    <div class="fns">
      ${T.filter(t => t[3].length)
        .map(([t, d, f, L]) => {
          const r = balanco(L);
          return html`
            <button data-l="${guarda(t, L.sort((a, b) => a.i - b.i))}">
              <img src="arte/p/${f}.webp" alt="" loading="lazy">
              <b>${t}</b>
              <span class="fnn">${placar(r.w, r.l)}</span>
              <span class="bvd"><i style="flex:${r.w}"></i><i class="l" style="flex:${r.l}"></i></span>
              <span class="m">${d}</span>
            </button>`;
        })
        .join('')}
    </div>`;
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

// ---- o placar do topo: tem período próprio, para o gráfico não virar um novelo ----
const MIN_TEMPORADA = 5; // temporada que acabou de virar não mostra nada

function partidasDoPlacar(a = atuais) {
  const p = periodoResumo;
  return p === '50' ? a.slice(-50) : byPeriod(a, p);
}

function placarDoTopo() {
  // se o filtro de cima já escolheu o período, é ele que vale
  $('prs').hidden = !!filtroPeriodo;
  if (periodoResumo === 't' && !escolheuPeriodo && partidasDoPlacar().length < MIN_TEMPORADA) periodoResumo = '50';
  const a = filtroPeriodo ? atuais : partidasDoPlacar();
  $('prs')
    .querySelectorAll('button')
    .forEach(b => b.setAttribute('aria-pressed', b.dataset.pr === periodoResumo));
  const r = balanco(a);
  $('wr').innerHTML = porcentoGrande(r.r);
  $('rc').innerHTML = r.n
    ? html`
      <span class="w">${plural(r.w, 'vitória', 'vitórias')}</span>
      <br>
      <span class="l">${plural(r.l, 'derrota', 'derrotas')}</span>`
    : 'Nenhuma partida';
  $('tr').innerHTML = r.n > 10 ? `${porcentoForte(rate(a.slice(-10)))} nas últimas 10` : '';
  $('form').toggleAttribute('hidden', !r.n);
  form(a);
  ligas();
}

let escolheuPeriodo = false;

$('prs').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  periodoResumo = b.dataset.pr;
  escolheuPeriodo = true;
  uso.soma('periodo do resumo:' + (b.textContent || '').toLowerCase());
  placarDoTopo();
});

// ---- uma liga por vez: cor, símbolo e números dela. As sete existem sempre; sem partida, ela fica apagada ----
const COR_DA_LIGA = ['', '#b5372f', '#6b6a80', '#1f79c4', '#d08b21', '#b32145', '#2347d6', '#8a35d1'];
let ligaNaTela = 0;

function ligas(lado = 0) {
  const e = $('lig');
  const R = (filtroPeriodo ? semLiga : partidasDoPlacar(semLiga)).filter(b => b.m === 'Ranqueada');
  e.hidden = !semLiga.some(b => b.m === 'Ranqueada') && !filtroLiga;
  if (e.hidden) return;
  const G = Array.from({ length: 8 }, (_, l) => R.filter(b => b.lg === l));
  const comPartida = [7, 6, 5, 4, 3, 2, 1].find(l => G[l].length);
  const l = (ligaNaTela ||= filtroLiga || perfil?.lga || comPartida || 1);
  const L = G[l];
  const r = balanco(L);
  const s = streaks(L);
  const m = {};
  for (const b of L) if (b.arq) (m[b.arq] ??= []).push(b);
  const pior = Object.entries(m)
    .map(([i, a]) => ({ i: +i, ...balanco(a) }))
    .filter(x => x.l >= 2 && x.l > x.w)
    .sort((x, y) => y.l - y.w - (x.l - x.w))[0];
  const semDado = R.filter(b => !b.lg).length;
  const quando = { t: 'nesta temporada', 50: 'nas últimas 50 partidas', s: 'nesta sessão' }[filtroPeriodo || periodoResumo] || 'em tudo que está guardado';
  e.innerHTML = html`
    <div class="lgc${r.n ? '' : ' vazio'}" style="--c:${COR_DA_LIGA[l]}">
      <span class="mch"></span>
      <img class="lgi" src="arte/l/${l + 3}.webp" alt="">
      <div class="lgt">
        <h2>Liga ${l}</h2>
        <p class="m">${perfil?.lga === l ? 'Você está aqui' : perfil?.lga > l ? 'Você já passou por ela' : 'Ainda não chegou nela'}</p>
        ${
          r.n
            ? html`
              <p class="num lgr">${porcentoGrande(r.r)}</p>
              <p class="lgv">${placar(r.w, r.l)}</p>
              <p class="m">${quando}</p>`
            : `<p class="lgz">${perfil?.lga > l ? 'Passou voando. Nenhuma partida guardada daqui.' : 'Sem partida. O lugar tá reservado.'}</p>`
        }
      </div>
      ${
        r.n
          ? html`
            <div class="lgn">
              ${quad(r, vale(r))}
              <div class="nums">
                <p><b class="num">${saldo(r)}</b><span class="m">saldo</span></p>
                <p><b class="num">${s.best}</b><span class="m">maior sequência</span></p>
                ${pior ? `<p class="lgp"><span>${art(pior.i)}</span><span><b>${pior.l} a ${pior.w}</b><span class="m">quem mais te segura</span></span></p>` : ''}
              </div>
              <button class="sec" data-lg="${l}">${filtroLiga === l ? 'Voltar a ver tudo' : 'Ver o app só com a Liga ' + l}</button>
            </div>`
          : ''
      }
    </div>
    <div class="lgb">
      <button data-lp="-1" aria-label="Liga anterior"${l === 1 ? ' disabled' : ''}><svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8"/></svg></button>
      ${[1, 2, 3, 4, 5, 6, 7]
        .map(
          k =>
            `<button class="lgk${G[k].length ? '' : ' na'}" data-lv="${k}" aria-pressed="${k === l}" aria-label="Liga ${k}${G[k].length ? '' : ', sem partida'}"><img src="arte/l/${k + 3}.webp" alt=""></button>`,
        )
        .join('')}
      <button data-lp="1" aria-label="Próxima liga"${l === 7 ? ' disabled' : ''}><svg viewBox="0 0 24 24"><path d="M9 4l8 8-8 8"/></svg></button>
    </div>
    ${semDado ? `<p class="m" style="margin-top:12px">${plural(semDado, 'ranqueada antiga não diz', 'ranqueadas antigas não dizem')} em que liga foi. ${semDado === 1 ? 'Ela conta' : 'Elas contam'} no placar, mas não aqui.</p>` : ''}`;
  if (lado && !calmo.matches) {
    const op = { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' };
    e.querySelector('.lgi').animate([{ transform: `translateX(${lado * 90}px) scale(.8)`, opacity: 0 }, { transform: 'none', opacity: getComputedStyle(e.querySelector('.lgi')).opacity }], op);
    e.querySelector('.lgt').animate([{ transform: `translateX(${lado * 30}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], op);
  }
}

$('lig').addEventListener('click', e => {
  const f = e.target.closest('[data-lg]');
  const v = e.target.closest('[data-lv]');
  const p = e.target.closest('[data-lp]');
  if (f) {
    const l = +f.dataset.lg;
    filtroLiga = filtroLiga === l ? 0 : l;
    uso.soma('filtro:liga');
    semPular('lig', draw);
  } else if (v || p) {
    const antes = ligaNaTela;
    ligaNaTela = v ? +v.dataset.lv : Math.max(1, Math.min(7, antes + +p.dataset.lp));
    ligas(Math.sign(ligaNaTela - antes));
  }
});

function resumo() {
  placarDoTopo();
  session(streaks(atuais));
  fatos();
  fraquezas();
  finais();
  placares();
  evo();
  troph();
  repetidos();
  palco();
}

new IntersectionObserver(([e]) => document.body.classList.toggle('nm', !e.isIntersecting), {
  rootMargin: '-56px 0px 0px',
}).observe($('nome'));
