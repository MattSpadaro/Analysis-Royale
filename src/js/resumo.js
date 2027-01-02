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
    ${aperto(a)}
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

// a partida da sessão que mais mexe com a pessoa: derrota por um sopro ou vitória no susto
function aperto(a) {
  const L = a
    .filter(b => b.tw && b.otw && Math.abs(b.c - b.oc) === 1)
    .map(b => ({ b, v: b.win ? vivas(b.tw) : sobrou(b) }))
    .filter(x => x.v.length)
    .map(x => ({ b: x.b, m: Math.min(...x.v) }))
    .sort((x, y) => x.m - y.m);
  const x = L[0];
  if (!x || x.m > 2000) return '';
  const t = x.b.win
    ? x.m < FIO
      ? `Ganhou com uma torre em ${milhar(x.m)} de vida. Ufa.`
      : `Ganhou por pouco: sua torre mais fraca ficou com ${milhar(x.m)}.`
    : `A que doeu: a torre dele ficou com ${milhar(x.m)}.`;
  return html`
    <button class="roubo" data-m="${x.b.i}" style="border:0;padding-top:4px">
      <b class="rbf">${t}</b>
      ${cena(x.b)}
    </button>`;
}

const vivas = tw => tw.slice(1).filter(x => x > 0);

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
      `${esc(nomeCarta(C.id))} ${C.l > C.w ? 'é a carta que mais te persegue' : 'é a carta que mais aparece, e apanha'}: ${C.n} de ${n} partidas. ${placar(C.w, C.l)}`,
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

// ---- o quase: ninguém lembra do rival nem do deck, lembra da torre que ficou de pé com um sopro de vida ----
const menor = b => Math.min(...sobrou(b));
const porDor = L =>
  // duas torres quase no chão doem mais que uma
  // abaixo de 200 de vida nada dói mais: essas vêm antes, da menor para a maior
  [...L].sort((a, b) => {
    const [x, y] = [menor(a), menor(b)];
    return x < 200 || y < 200 ? x - y : dorDe(b) - dorDe(a);
  });
const dorDe = b => {
  const t = towers(b.otw, b.otp).slice(1).filter(x => x > 0);
  return (1 - Math.min(...t)) * 2 + (t.length > 1 ? (1 - Math.max(...t)) * 1.5 : 0.6) + (robbed(b) ? 0.3 : 0);
};

// as torres como elas ficaram: as dele em cima, as suas embaixo
const cena = b => html`
  <span class="cna">
    <span><span class="cnt">${torres(b.otw, 1, b.otp)}</span><em>Torres dele</em></span>
    <span><span class="cnt">${torres(b.tw, 1, b.tp)}</span><em>As suas</em></span>
  </span>`;

const frasedoQuase = b => {
  const [x, y] = [...sobrou(b)].sort((a, b) => a - b);
  const rb = robbed(b);
  return y && y < FIO
    ? `As duas quase no chão: ${milhar(x)} de um lado, ${milhar(y)} do outro. Não caiu nenhuma.`
    : x < 200
      ? `${milhar(x)} de vida. Um espirro derrubava.`
      : x < FIO
        ? sorteia([`Sobrou ${milhar(x)} na torre dele. Você ainda pensa nisso.`, `${milhar(x)} de vida entre você e outro final.`, `Faltou ${milhar(x)}. Só isso.`], b.ts)
        : `Você tirou ${milhar(rb[0])} e ele ${milhar(rb[1])}. Adivinha quem levou.`;
};

function assalto(L) {
  if (!L.length) return '';
  const guarda = registro('assalto');
  const A = porDor(L);
  const soma = A.reduce((t, b) => t + menor(b), 0);
  const caso = b => html`
    <button class="roubo" data-m="${b.i}">
      <b class="rbf">${frasedoQuase(b)}</b>
      ${cena(b)}
      <span class="m">Perdeu de ${+b.oc} a ${+b.c}${b.t ? ', ' + quandoFoi(b.t) : ''}</span>
    </button>`;
  return html`
    <div class="asl" data-u="assalto">
      <span class="feixe"></span>
      <img class="fgr g" src="arte/p/bandit.webp" alt="" loading="lazy">
      <div class="ctt">
        <span class="ver">${plural(A.length, 'assalto sofrido', 'assaltos sofridos')}</span>
        <strong>${A.length === 1 ? 'Essa era sua.' : `Essas ${A.length} eram suas.`}</strong>
        <p class="sub">${
          A.length > 1
            ? `Somando as ${A.length}, faltou derrubar ${porcentoForteTexto(milhar(soma))} de vida.${soma < 4858 ? ' É menos que uma torre inteira.' : ''}`
            : `Faltou derrubar ${porcentoForteTexto(milhar(soma))} de vida.`
        }</p>
        ${caso(A[0])}
        <button class="shr" id="aslc" style="margin:4px 0 20px">Compartilhar</button>
        ${A.slice(1, 3).map(caso).join('')}
        ${A.length > 3 ? `<button class="btn" data-l="${guarda('Assaltos', L)}">Ver os ${A.length} assaltos</button>` : ''}
      </div>
    </div>`;
}

$('asl').addEventListener('click', e => {
  if (!e.target.closest('#aslc')) return;
  const L = porDor(endings(atuais).rob);
  mostrar([{ n: 'Assalto', t: `${frasedoQuase(L[0])} E eu perdi.`, d: () => drawAssalto(L) }]);
});

const porcentoForteTexto = t => `<b style="color:var(--ink)">${t}</b>`;

// ---- o outro lado: as vezes em que a torre quase no chão era a sua, e você levou ----
const escapou = b => b.win && b.tw && b.otw && b.c - b.oc === 1 && vivas(b.tw).length > 0 && Math.min(...vivas(b.tw)) < FIO;

function ladrao(n) {
  const L = atuais.filter(escapou).sort((a, b) => Math.min(...vivas(a.tw)) - Math.min(...vivas(b.tw)));
  if (!L.length) return '';
  const guarda = registro('ladrao');
  const b = L[0];
  return html`
    <div class="asl ldr" data-u="voce roubou">
      <span class="feixe"></span>
      <div class="ctt">
        <span class="ver">${plural(L.length, 'assalto seu', 'assaltos seus')}</span>
        <strong>${n ? (L.length > n ? 'Mas você rouba mais.' : 'E você também rouba.') : 'O ladrão é você.'}</strong>
        <p class="sub">${n ? `Te roubaram ${n}. Você roubou ${L.length}.` : ''} Ganhou por uma coroa, com uma torre sua abaixo de 1.000 de vida.</p>
        <button class="roubo" data-m="${b.i}">
          <b class="rbf">Sua torre ficou com ${milhar(Math.min(...vivas(b.tw)))}. Você ganhou de ${+b.c} a ${+b.oc}.</b>
          ${cena(b)}
        </button>
        ${L.length > 1 ? `<button class="btn" data-l="${guarda('Você roubou', L)}">Ver os ${L.length}</button>` : ''}
      </div>
    </div>`;
}

let vistoAssalto = false;

function assaltos() {
  const rob = atuais.filter(quase);
  const e = $('asl');
  e.innerHTML = assalto(rob) + ladrao(rob.length);
  e.hidden = !e.innerHTML;
  // a torre desce do cheio até onde parou, uma vez por visita
  const alvo = e.querySelector('.roubo .cnt');
  if (!alvo || !rob.length || vistoAssalto || calmo.matches) return;
  new IntersectionObserver(
    ([x], o) => {
      if (!x.isIntersecting) return;
      o.disconnect();
      vistoAssalto = true;
      despenca(alvo);
    },
    { threshold: 0.9 },
  ).observe(alvo);
}

function despenca(alvo) {
  const cheias = alvo.querySelectorAll('path[data-vida]');
  cheias.forEach(p => {
    const v = +p.dataset.vida;
    if (v > 0.97) return;
    p.style.transformOrigin = 'bottom';
    p.style.transformBox = 'fill-box';
    p.animate([{ transform: `scaleY(${1 / v})` }, { transform: 'scaleY(1)' }], { duration: 900, easing: 'cubic-bezier(.5,0,.9,.6)' });
  });
  alvo.animate([0, -5, 5, -3, 3, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 320, delay: 900 });
}

// ---- contas a acertar: quem te bateu em sequência, a vingança, e a sequência boa que morreu por pouco ----
function contas() {
  const m = {};
  for (const b of atuais) if (b.arq) (m[b.arq] ??= []).push(b);
  const guarda = registro('contas');
  const V = [];
  const A = [];
  for (const [i, L] of Object.entries(m)) {
    let k = 0;
    while (k < L.length && !L.at(-1 - k).win) k++;
    if (k >= 2) A.push({ i: +i, k, L: L.slice(-k) });
    else if (!k) {
      let w = 0;
      while (w < L.length && L.at(-1 - w).win) w++;
      const R = L.slice(0, -w);
      let d = 0;
      while (d < R.length && !R.at(-1 - d).win) d++;
      if (d >= 2) V.push({ i: +i, k: d, L: L.slice(-w - d), b: L.at(-w) });
    }
  }
  A.sort((a, b) => b.k - a.k);
  V.sort((a, b) => b.k - a.k || b.b.ts - a.b.ts);
  // sequência assassinada: 3 ou mais vitórias, e a derrota que acabou com ela foi um quase
  const S = [];
  let n = 0;
  for (const b of atuais) {
    if (b.win) n++;
    else {
      if (n >= 3 && quase(b) && menor(b) < FIO) S.push({ b, n });
      n = 0;
    }
  }
  S.sort((a, b) => b.n - a.n || menor(a.b) - menor(b.b));
  $('cta').hidden = !A.length && !V.length && !S.length;
  const nota = (x, t, d, pago) => html`
    <button class="nta${pago ? ' pg' : ''}" data-l="${guarda(nomeCarta(x.i), x.L)}">
      ${figura({ ehCarta: true, id: x.i })}
      <span>
        <b>${t}</b>
        <span class="rsc">${'<i></i>'.repeat(Math.min(x.k, 8))}</span>
        <span class="m">${d}</span>
      </span>
    </button>`;
  $('cta').innerHTML = html`
    <h2>Contas a acertar</h2>
    <p class="sub">Um risco por derrota seguida contra o mesmo deck. Uma vitória zera a conta.</p>
    ${A.slice(0, 2).map(x => nota(x, `${esc(nomeCarta(x.i))} te ${/^(\S+s|Três)( |$)/.test(nomeCarta(x.i)) ? 'devem' : 'deve'} ${x.k}`, `${x.k} derrotas seguidas. A próxima é sua.`)).join('')}
    ${V[0] ? nota(V[0], `${esc(nomeCarta(V[0].i))}: vingado`, `Te bateu ${V[0].k} vezes seguidas. ${V[0].b.t ? quandoFoi(V[0].b.t).replace(/^./, c => c.toUpperCase()) + ', acabou' : 'Acabou'}: ${+V[0].b.c} a ${+V[0].b.oc}.`, 1) : ''}
    ${
      S[0]
        ? html`
          <button class="roubo" data-m="${S[0].b.i}" style="margin-top:20px">
            <b class="rbf">${S[0].n} vitórias seguidas. Morreu por ${milhar(menor(S[0].b))} de vida.</b>
            <span class="fr" style="margin:0">${'<i></i>'.repeat(Math.min(S[0].n, 9))}<i class="l"></i></span>
            ${cena(S[0].b)}
          </button>`
        : ''
    }`;
}

function finais() {
  const e = endings(atuais);
  const W = e.win.flat().length;
  const D = e.loss.flat().length;
  $('fim').hidden = e.n < 5;
  if (e.n < 5) return;
  const guarda = registro('finais');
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

// ---- caminho dos troféus, ranqueada e o resto: cada um com a sua taxa, e o toque muda o app inteiro ----
function modos() {
  const do_ = m => {
    const a = byPeriod(byMode(todas, m), filtroPeriodo).filter(b => !filtroDeck || b.fam === filtroDeck);
    return balanco(filtroPeriodo ? a : partidasDoPlacar(a));
  };
  $('mds').innerHTML = MODOS.map(([m, t]) => {
    const r = do_(m);
    const on = filtroModo === m;
    return html`
      <button data-md="${m}" aria-pressed="${on}"${r.n || on ? '' : ' disabled'}>
        <span>${t}</span>
        <b>${r.n ? porcento(r.r) : '–'}</b>
      </button>`;
  }).join('');
}

$('mds').addEventListener('click', e => {
  const b = e.target.closest('[data-md]');
  if (!b) return;
  trocaModo(b.dataset.md);
  uso.soma('modo do resumo:' + (b.dataset.md || 'geral').toLowerCase());
  semPular('mds', draw);
});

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
  modos();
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
  const no = lado && e.querySelector('.lgc');
  const antes = no && { no, altura: no.offsetHeight };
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
  if (lado && antes && !calmo.matches) trocaLiga(e.querySelector('.lgc'), antes, lado);
}

// A liga que sai vai para um lado enquanto a nova chega do outro; a cor de uma se dissolve na da outra.
function trocaLiga(novo, velho, lado) {
  const alto = novo.offsetHeight;
  const de = velho.altura;
  const v = velho.no;
  v.classList.add('saindo');
  novo.append(v);
  const curva = 'cubic-bezier(.22,.8,.24,1)';
  const anda = (el, quadros, t, atraso = 0) =>
    el?.animate(quadros, { duration: t, delay: atraso, easing: curva, fill: 'backwards' });
  const x = d => `translate3d(${d}px,0,0)`;
  const opaco = k => getComputedStyle(novo.querySelector(k)).opacity;
  novo.animate([{ height: de + 'px' }, { height: alto + 'px' }], { duration: 420, easing: curva });
  anda(novo.querySelector('.mch'), [{ opacity: 0 }, { opacity: opaco('.mch') }], 420);
  anda(novo.querySelector('.lgi'), [{ transform: `${x(lado * 220)} rotate(${lado * 14}deg) scale(.72)`, opacity: 0 }, { transform: 'none', opacity: opaco('.lgi') }], 480);
  anda(novo.querySelector('.lgt'), [{ transform: x(lado * 64), opacity: 0 }, { transform: 'none', opacity: 1 }], 340, 130);
  anda(novo.querySelector('.lgn'), [{ transform: x(lado * 40), opacity: 0 }, { transform: 'none', opacity: 1 }], 340, 170);
  const some = (k, d, t) => {
    const el = v.querySelector(k);
    el?.animate([{ transform: 'none', opacity: getComputedStyle(el).opacity }, { transform: d, opacity: 0 }], { duration: t, easing: 'cubic-bezier(.4,0,.8,.4)', fill: 'forwards' });
  };
  some('.mch', 'none', 420);
  some('.lgi', `${x(-lado * 200)} rotate(${-lado * 14}deg) scale(.72)`, 260);
  some('.lgt', x(-lado * 40), 130);
  some('.lgn', x(-lado * 24), 130);
  setTimeout(() => v.remove(), 430);
}

const passaLiga = l => {
  const antes = ligaNaTela;
  ligaNaTela = Math.max(1, Math.min(7, l));
  if (ligaNaTela !== antes) ligas(Math.sign(ligaNaTela - antes));
};

// deslizar o cartaz também troca; o símbolo acompanha o dedo
{
  let d = null;
  const solta = () => d?.img && (d.img.style.transform = '');
  $('lig').addEventListener(
    'touchstart',
    e => {
      d = e.target.closest('.lgc') && e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, img: $('lig').querySelector('.lgi') } : null;
    },
    { passive: true },
  );
  $('lig').addEventListener(
    'touchmove',
    e => {
      if (!d) return;
      const dx = e.touches[0].clientX - d.x;
      if (!d.vai && Math.abs(e.touches[0].clientY - d.y) > Math.abs(dx)) return (d = null);
      d.vai ||= Math.abs(dx) > 10;
      d.dx = dx;
      if (d.vai) d.img.style.transform = `translate3d(${dx * 0.5}px,0,0)`;
    },
    { passive: true },
  );
  $('lig').addEventListener('touchend', () => {
    solta();
    if (d && Math.abs(d.dx) > 45) passaLiga(ligaNaTela - Math.sign(d.dx));
    d = null;
  });
  $('lig').addEventListener('touchcancel', () => {
    solta();
    d = null;
  });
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
    passaLiga(v ? +v.dataset.lv : ligaNaTela + +p.dataset.lp);
  }
});

function resumo() {
  placarDoTopo();
  session(streaks(atuais));
  fatos();
  fraquezas();
  assaltos();
  contas();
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
