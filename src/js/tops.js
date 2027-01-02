// Dentro da aba Meta: você contra os melhores ou contra um jogador escolhido.

let partidasTops = null;
let visaoTops = 'alta';
let topsJaTrocou = 0;

// quem dá para escolher: profissionais, quem usa o app e quem você colar
let profissionais = [];

let jogadorEscolhido = null;
let jogadoresColados = [];

try {
  jogadoresColados = JSON.parse(localStorage.getItem('jogadores') || '[]').filter(a =>
    /^[0289PYLQGRJCUV]{3,14}$/.test(a?.tag),
  );
} catch {}

const vida = p => (p?.v && p.d ? p.v / (p.v + p.d) : null);

function escolha() {
  const g = (t, L) =>
    L.length
      ? html`
        <h3 class="fase">${t}</h3>
        <div class="jg">
          ${L.map(
            a => html`
              <button data-jg="${esc(a.tag)}" aria-pressed="${jogadorEscolhido?.tag === a.tag}">
                ${flag(a.tag)}
                <span>${esc(a.nome)}</span>
              </button>`,
          ).join('')}
        </div>`
      : '';
  const am = semRepetir(jogadoresColados, contasDoAparelho(), contasServidor || [], contasIndice).filter(
    a => a.tag !== CONTA.tag && !profissionais.some(p => p.tag === a.tag),
  );
  return (
    g('Profissionais', profissionais.filter(p => p.tag !== CONTA.tag)) +
    g('Amigos e quem usa o app', am) +
    html`
      <form class="tf" id="jf" style="margin-top:20px">
        <input name="t" aria-label="Tag de outro jogador" placeholder="Outra tag" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20" required>
        <button>Comparar</button>
        <p class="m" id="je" role="alert"></p>
      </form>`
  );
}

async function jogador(tag) {
  uso.soma(profissionais.some(p => p.tag === tag) ? 'comparou:profissional' : 'comparou:outra pessoa');
  $('je') && ($('je').textContent = 'Buscando as partidas.');
  try {
    const antes = await fichaGuardada(tag);
    const d = await baixarFicha(tag, antes).catch(e => {
      if (e.s || !antes) throw e.s ? e : Error('Sem conexão. Tente de novo.');
      return antes;
    });
    const t = merge([{ ...d, battles: await partidasDaFicha(d) }]);
    jogadorEscolhido = {
      tag,
      nome: profissionais.find(p => p.tag === tag)?.nome || d.nome,
      pf: d.perfil || {},
      todas: t,
      a: byMode(t, ''),
    };
    if (!profissionais.some(p => p.tag === tag)) {
      jogadoresColados = semRepetir([{ tag, nome: d.nome }], jogadoresColados).slice(0, 20);
      try {
        localStorage.setItem('jogadores', JSON.stringify(jogadoresColados));
      } catch {}
    }
    versaoDados++;
    if (aba() === 'meta') {
      pinta('meta');
      $('t1').scrollIntoView({ behavior: calmo.matches ? 'auto' : 'smooth', block: 'start' });
    }
  } catch (e) {
    if ($('je')) $('je').textContent = e.message;
  }
}

$('t0').addEventListener('click', e => {
  const b = e.target.closest('[data-jg]');
  if (b) jogador(b.dataset.jg);
});

$('t1').addEventListener('click', e => {
  const b = e.target.closest('[data-perfil]');
  if (b) location.href = link(b.dataset.perfil);
});

$('t0').addEventListener('submit', e => {
  e.preventDefault();
  const t = cleanTag(e.target.t.value);
  /^[0289PYLQGRJCUV]{3,14}$/.test(t) ? jogador(t) : ($('je').textContent = 'Essa tag não parece certa.');
});

// você contra uma pessoa: carreira primeiro, porque milhares de partidas dizem mais que trinta
function versus() {
  const a = perfil || {};
  const b = jogadorEscolhido.pf;
  const x = vida(a);
  const y = vida(b);
  const R = rivais.find(r => r.id === jogadorEscolhido.tag);
  const rk = L => balanco(L.filter(b => b.m === 'Ranqueada'));
  const r1 = rk(atuais);
  const r2 = rk(jogadorEscolhido.todas);
  const L = [
    ['de vitória na vida', x, y, porcentoGrande],
    ['batalhas', a.b, b.b, milhar],
    ['anos de jogo', a.anos, b.anos, milhar],
    ['liga agora', a.lga, b.lga, milhar],
    ['cartas no máximo', a.mx, b.mx, milhar],
  ].filter(z => z[1] != null && z[2] != null);
  return html`
    <div class="face" style="margin-top:36px">
      <div>
        ${flag(CONTA.tag, a.esc, a.anos)}
        <b>${esc(CONTA.nome)}</b>
        <p class="m">${esc(a.cla || '')}</p>
      </div>
      <span class="num" style="font-size:34px">${R ? `${R.w}–${R.l}` : 'x'}</span>
      <div>
        ${flag(jogadorEscolhido.tag, b.esc, b.anos)}
        <b>${esc(jogadorEscolhido.nome)}</b>
        <p class="m">${esc(b.cla || '')}</p>
      </div>
    </div>
    <p style="text-align:center;font-weight:600;font-size:17px">${esc(
      zoaVersus(x, y, jogadorEscolhido.nome, CONTA.tag + jogadorEscolhido.tag),
    )}</p>
    <button class="shr" data-perfil="${esc(jogadorEscolhido.tag)}" data-u="abrir perfil">Abrir o perfil de ${esc(jogadorEscolhido.nome)}</button>
    <h3 class="fase">Na carreira</h3>
    <div class="du">
      <span class="m">Você</span>
      <span></span>
      <span class="m" style="text-align:end">${esc(jogadorEscolhido.nome)}</span>
    </div>
    ${L.map(
      ([t, p, q, g]) => html`
        <div class="du">
          <b class="num">${g(p)}</b>
          <span class="m">${t}</span>
          <b class="num">${g(q)}</b>
        </div>`,
    ).join('')}
    <h3 class="fase">Na ranqueada</h3>
    ${r1.n ? linha('Você', r1, vale(r1, r2)) : ''}
    ${
      r2.n
        ? linha(esc(jogadorEscolhido.nome), r2, vale(r1, r2))
        : `<p class="sub">${esc(jogadorEscolhido.nome)} não tem ranqueada guardada.</p>`
    }
    <p class="m" style="margin-top:10px">
      ${
        a.lga && b.lga && a.lga !== b.lga
          ? `Você está na liga ${a.lga} e ${esc(jogadorEscolhido.nome)} na ${b.lga}: são rivais de força bem diferente. `
          : ''
      }Placar parecido não quer dizer jogo parecido.
    </p>`;
}

// por que ganhar mais que os tops não é ser melhor que eles
function calma(A) {
  const u = balanco(atuais);
  const t = balanco(A);
  const [p, q] = range(u.w, u.n);
  const x = vida(perfil);
  const R = balanco(atuais.filter(b => b.m === 'Ranqueada'));
  const T = balanco(atuais.filter(b => b.m === 'Troféus'));
  const mais = u.r > t.r;
  return html`
    <h2>${mais ? 'Calma, campeão' : 'Você e os tops'}</h2>
    <p class="frs" style="font-weight:600">
      ${
        mais
          ? `Você ganha ${porcento(u.r)} e eles ${porcento(t.r)}. Não, você não é melhor que eles.`
          : `Você ganha ${porcento(u.r)}. Eles, ${porcento(t.r)}.`
      }
    </p>
    <p class="sub">
      O jogo te coloca contra gente do seu nível. Eles só pegam gente do nível deles${
        perfil?.lga
          ? perfil.lga >= 7
            ? ': vocês estão na mesma liga, a 7, mas eles disputam o topo do ranking'
            : `: você joga na liga ${perfil.lga}, eles na 7, disputando o topo do ranking`
          : ', disputando o topo do ranking'
      }. Aproveitamento mede se você está subindo, não quem joga mais.
    </p>
    <p class="sub">
      ${
        R.n && T.n
          ? `O seu: ranqueada ${placar(R.w, R.l)}, ${porcentoForte(R.r)}. Troféus ${placar(T.w, T.l)}, ${porcentoForte(T.r)}. `
          : ''
      }Com ${plural(u.n, 'partida', 'partidas')}, o seu número de verdade está entre ${porcentoForte(p)} e ${porcentoForte(q)}.${
        x != null ? ` Na vida toda, em ${milhar(perfil.v + perfil.d)} partidas, é ${porcentoForte(x)}.` : ''
      }
    </p>`;
}

function tops() {
  if (!partidasTops) {
    for (const i of ['t1', 't2', 't3', 't4', 't5']) $(i).hidden = true;
    $('tn').textContent = 'Abrindo partidas dos tops';
    getTops();
    return;
  }
  const um1 = visaoTops === 'meus';
  const eles = um1 ? jogadorEscolhido?.nome || '' : 'Tops';
  $('t0').innerHTML = um1 ? escolha() : '';
  if (um1 && !jogadorEscolhido) {
    for (const i of ['t1', 't2', 't3', 't4', 't5']) $(i).hidden = true;
    $('tn').textContent = '';
    return;
  }
  const D = byDeck(atuais)[0];
  const key = mainCard(D.ids);
  const share = b => b.md.filter(i => D.ids.includes(i)).length;
  const A = um1
    ? jogadorEscolhido.a
    : visaoTops === 'deck'
      ? partidasTops.filter(b => share(b) >= 4 && (!key || b.md.includes(key)))
      : partidasTops.filter(b => (b.g || []).includes(visaoTops));
  const few = A.length;
  const np = new Set(A.map(b => b.p)).size;
  if (few < (um1 ? 5 : 20)) {
    if (visaoTops === 'deck' && !topsJaTrocou) {
      topsJaTrocou = 1;
      visaoTops = 'mundo';
      marcaBotao($('tm'), $('tm').querySelector('[data-t=mundo]'));
      return tops();
    }
    A.length = 0;
  }
  $('tn').textContent =
    um1 && A.length
      ? ''
      : A.length
        ? `${milhar(A.length)} partidas de ${plural(np, 'jogador', 'jogadores')}${visaoTops === 'deck' ? ` com deck parecido com ${nomesDecks[D.key]}: ${key ? nomeCarta(key) + ' e ' : ''}4 ou mais cartas iguais` : ''}.`
        : um1
          ? `Só ${plural(few, 'partida guardada', 'partidas guardadas')} de ${eles} na ranqueada ou nos troféus. O robô continua juntando.`
          : visaoTops === 'deck'
            ? `Só ${plural(few, 'partida', 'partidas')} de tops com deck parecido com ${nomesDecks[D.key]}. É pouco para comparar; o número cresce a cada dia. Veja Mundo ou Brasil.`
            : 'Ainda sem partidas coletadas deste grupo.';
  for (const i of ['t1', 't2', 't3', 't4', 't5']) $(i).hidden = !A.length;
  if (!A.length) return;
  const W = a => a.filter(b => b.win);
  const L = a => a.filter(b => !b.win);
  const M = [
    ['aproveitamento, cada um contra o seu nível', rate, porcentoGrande],
    ['elixir vazado', a => mean(a.filter(played).map(b => b.lk)), decimal],
    [
      'vazado ao vencer',
      a =>
        mean(
          W(a)
            .filter(played)
            .map(b => b.lk),
        ),
      decimal,
    ],
    [
      'vazado ao perder',
      a =>
        mean(
          L(a)
            .filter(played)
            .map(b => b.lk),
        ),
      decimal,
    ],
    ['coroas feitas', a => mean(a.map(b => b.c)), decimal],
    ['coroas sofridas', a => mean(a.map(b => b.oc)), decimal],
    ['nível das cartas', a => mean(a.map(b => b.nv)), decimal],
    ['custo do deck', a => mean(a.map(b => avgCost(b.md))), decimal],
  ];
  $('t1').innerHTML =
    (um1 ? versus() : calma(A)) +
    html`
      <h3 class="fase">${um1 ? 'Nas partidas guardadas' : 'Lado a lado'}</h3>
      <div class="du">
        <span class="m">Você</span>
        <span></span>
        <span class="m" style="text-align:end">${esc(eles)}</span>
      </div>` +
    M.filter(([, f]) => f(atuais) != null && f(A) != null)
      .map(
        ([t, f, g]) => html`
          <div class="du">
            <b class="num">${g(f(atuais))}</b>
            <span class="m">${t}</span>
            <b class="num">${g(f(A))}</b>
          </div>`,
      )
      .join('');
  // o que cada lado enfrenta: parte das partidas em que o rival usa aquela carta principal
  const pt = a => {
    const m = {};
    for (const b of a) if (b.arq) m[b.arq] = (m[b.arq] || 0) + 1;
    return m;
  };
  const ma = pt(A);
  const mc = pt(atuais);
  const top = Object.entries(ma)
    .sort((x, y) => y[1] - x[1])
    .slice(0, 8)
    .map(([i, n]) => ({ i: +i, a: n / A.length, c: (mc[i] || 0) / atuais.length }));
  const mx = Math.max(...top.flatMap(x => [x.a, x.c]));
  $('t5').hidden = atuais.length < 10;
  $('t5').innerHTML = html`
    <h2>${um1 ? 'O que ele enfrenta' : 'O que eles enfrentam'}</h2>
    <p class="sub">
      Os decks que mais aparecem contra ${um1 ? esc(eles) : 'os tops'}, pela carta principal, e quanto aparecem contra você. ${
        atuais.length < 40 ? `Você tem só ${atuais.length} partidas, então o seu lado ainda balança.` : ''
      }
    </p>
    ${top
      .map(
        x => html`
          <div class="bar2">
            <span class="cc">${art(x.i)}</span>
            <span>
              <b>${esc(nomeCarta(x.i))}</b>
              <span class="lb">
                <i style="width:${(x.c / mx) * 100}%"></i>
                <em>${porcento(x.c)} você</em>
              </span>
              <span class="lb t">
                <i style="width:${(x.a / mx) * 100}%"></i>
                <em>${porcento(x.a)} ${um1 ? esc(eles) : 'tops'}</em>
              </span>
            </span>
          </div>`,
      )
      .join('')}`;
  // Comparar aproveitamento cru é injusto: cada um joga contra o seu nível. Aqui cada lado é comparado com o próprio normal.
  const dif = (L, T) => {
    const x = balanco(L);
    const n = T.length - x.n;
    return n ? x.r - (wins(T) - x.w) / n : null;
  };
  const mn = um1 ? 5 : 20;
  const pts = v => {
    const r = Math.round(v * 100);
    return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r);
  };
  const F = FEATS.filter(q => q.fase !== 'voce')
    .map(({ nome: t, f }) => {
      const U = atuais.filter(b => f(b) != null);
      const O = A.filter(b => f(b) != null);
      const x = U.filter(b => f(b));
      const y = O.filter(b => f(b));
      return {
        t,
        x,
        y,
        d: dif(x, U),
        e: dif(y, O),
        ok: x.length >= 6 && U.length - x.length >= 4 && y.length >= mn && O.length - y.length >= mn,
      };
    })
    .filter(z => z.ok)
    .sort((p, q) => p.d - p.e - (q.d - q.e));
  $('t2').hidden = !F.length;
  $('t2').innerHTML =
    html`
      <h2>O que pesa mais em você</h2>
      <p class="sub">Quantos pontos de aproveitamento cada situação tira ou dá, comparando cada um com o próprio normal. No meio, não muda nada.</p>` +
    F.map(({ t, x, d, e }) => {
      const X = v => Math.max(2, Math.min(98, 50 + v * 100));
      const r = balanco(x);
      return html`
        <div class="dmb">
          <div>
            <h3>${t}</h3>
            <b style="color:var(--ink)">${pts(d)}</b>
          </div>
          <svg height="16" aria-hidden="true">
            <line x1="0" x2="100%" y1="8" y2="8" stroke="var(--ln)" stroke-width="2"/>
            <line x1="50%" x2="50%" y1="1" y2="15" stroke="var(--mut)"/>
            <line x1="${Math.min(X(d), X(e))}%" x2="${Math.max(X(d), X(e))}%" y1="8" y2="8" stroke="var(--mut)" stroke-width="3"/>
            <circle cx="${X(e)}%" cy="8" r="5" fill="var(--sf)" stroke="var(--mut)" stroke-width="2"/>
            <circle cx="${X(d)}%" cy="8" r="6.5" fill="var(--ink)"/>
          </svg>
          <p class="m">Você: ${pts(d)} (${placar(r.w, r.l)}). ${esc(eles)}: ${pts(e)}.</p>
        </div>`;
    }).join('') +
    html`
      <p class="m" style="margin-top:12px">
        Ponto cheio é você, ponto vazio ${um1 ? `é ${esc(eles)}` : 'são os tops'}.${
          atuais.length < 100 ? ' Com poucas partidas suas, diferença pequena é sorte.' : ''
        }
        ${
          um1 && A.length < 100
            ? ` De ${esc(eles)} só há ${plural(A.length, 'partida guardada', 'partidas guardadas')} por enquanto, então o lado dele ainda balança muito.`
            : ''
        }
      </p>`;
  const mine = Object.fromEntries(byCard(atuais).map(c => [c.id, c]));
  const C = byCard(A)
    .filter(c => c.n >= (um1 ? 4 : 10) && c.n < A.length && mine[c.id]?.n >= 4 && mine[c.id].n < atuais.length)
    .map(c => {
      const m = mine[c.id];
      return { c, m, d: dif(m.list, atuais), e: dif(c.list, A) };
    })
    .map(z => ({ ...z, z: (z.d - z.e) * Math.sqrt(z.m.n) }))
    .sort((x, y) => x.z - y.z)
    .slice(0, 12);
  $('t3').innerHTML = C.length
    ? html`
      <table>
        <thead>
          <tr>
            <th>Carta do rival</th>
            <th>Você</th>
            <th>${esc(eles)}</th>
          </tr>
        </thead>
        <tbody>
          ${C.map(
            ({ c, m, d, e }) => html`
              <tr>
                <td>
                  <span class="nmc">${art(c.id)}${esc(nomeCarta(c.id))}</span>
                </td>
                <td>
                  <span class="num">${pts(d)}</span>
                  <br>
                  ${placar(m.w, m.l)}
                </td>
                <td>
                  <span class="num">${pts(e)}</span>
                  <br>
                  ${placar(c.w, c.l)}
                </td>
              </tr>`,
          ).join('')}
        </tbody>
      </table>
      <p class="m" style="margin-top:10px">Pontos acima ou abaixo do normal de cada um quando a carta aparece.</p>`
    : '';
  $('t3').hidden = !C.length;
  const u = {};
  A.forEach(b => new Set(b.md).forEach(i => (u[i] = (u[i] || 0) + 1)));
  const N = Object.entries(u)
    .filter(([i]) => !D.ids.includes(+i))
    .sort((x, y) => y[1] - x[1])
    .slice(0, 8);
  $('t4').hidden = !N.length;
  $('t4').innerHTML = html`
    <h2>${um1 ? `O que ${esc(eles)} usa e você não` : 'O que eles usam e você não'}</h2>
    <p class="m">Parte das partidas ${um1 ? 'dele' : 'deles'} em que a carta aparece.</p>
    <div class="gr">
      ${N.map(
        ([i, n]) => html`
          <div class="cc">
            ${art(+i)}
            <p style="text-align:center;font-weight:700;margin-top:4px">${porcento(n / A.length)}</p>
          </div>`,
      ).join('')}
    </div>`;
}
