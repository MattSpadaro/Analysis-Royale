// Os fatores testados: selo, frase, quadradinhos, régua e a folha que explica cada um.

const chip = x =>
  x.real
    ? x.diff > 0
      ? ['bom', 'Aqui você se cria']
      : ['ruim', 'Desculpa aceita']
    : x.state === 'nada'
      ? ['nada', 'Desculpa furada']
      : x.sure >= 0.88
        ? ['forte', x.diff > 0 ? 'Deve te ajudar' : 'Deve te atrapalhar']
        : x.sure >= 0.7
          ? ['', x.diff > 0 ? 'Talvez ajude' : 'Talvez atrapalhe']
          : ['', x.conf >= 1 ? 'Não dá pra saber' : 'Cedo pra dizer'];

const NIVEL = ['Palpite', 'Pista', 'Indício forte', 'Confirmado'];

const medidor = (x, t) => {
  const n = x.state === 'nada' ? 3 : prova(x);
  return html`
    <span class="prv">
      ${[1, 2, 3].map(i => `<i${i <= n ? ' class="on"' : ''}></i>`).join('')}
      ${t || (x.state === 'nada' ? 'Não muda nada' : NIVEL[n])}
    </span>`;
};

const etiqueta = x => {
  const [c, t] = chip(x);
  return `<span class="vd ${c}">${t}</span>`;
};

const palpite = x =>
  x.real || x.state === 'nada'
    ? zoaFator(x)
    : x.sure < 0.7
      ? 'Por enquanto a diferença ainda pode ser só sorte.'
      : `Chance de isso ser verdade, e não sorte: ${Math.min(9, Math.round(x.sure * 10))} em 10.`;

// a frase que resume o gráfico sem precisar de legenda
const frase = (x, eu = 'você ganha') =>
  `${x.fr[0]}, ${eu} ${porcentoForte(x.yes.r)} das partidas. ${x.fr[1]}, ${porcentoForte(x.no.r)}.`;

// as cartas de que o fator fala, as que você mais enfrentou
const quais = x => {
  if (!x.card || x.ehCarta) return '';
  const L = byCard(x.list)
    .filter(c => x.card(c.id))
    .sort((a, b) => b.n - a.n)
    .slice(0, 8);
  return L.length ? `<span class="quais">${L.map(c => art(c.id)).join('')}</span>` : '';
};

// régua de 0 a 100: o ponto é o que aconteceu, a faixa é onde o número de verdade deve estar
function regua(x) {
  const W = 340;
  const X = v => 10 + v * (W - 20);
  const R = [
    [x.par[0], x.yes, 62],
    [x.par[1], x.no, 152],
  ];
  const [a, b] = range(x.yes.w, x.yes.n);
  const [c, d] = range(x.no.w, x.no.n);
  const lo = Math.max(a, c);
  const hi = Math.min(b, d);
  const mid = v => Math.min(W - 62, Math.max(62, X(v)));
  return html`
    <svg class="eixo" viewBox="0 0 ${W} 224" style="margin-top:14px" role="img" aria-label="${x.par[0]}: entre ${porcento(a)} e ${porcento(b)}. ${x.par[1]}: entre ${porcento(c)} e ${porcento(d)}.">
      ${hi > lo ? `<path d="M${X(lo)} 44H${X(hi)}V186H${X(lo)}Z" fill="var(--off)"/>` : ''}
      ${R.map(([t, r, y]) => {
        const [m, n] = range(r.w, r.n);
        const c = `var(--${r.r >= 0.5 ? 'win' : 'los'})`;
        return html`
          <text class="n" x="10" y="${y - 32}">${esc(t)}</text>
          <path d="M${X(m)} ${y - 5}H${X(n)}V${y + 5}H${X(m)}Z" fill="${c}" opacity=".45"/>
          <circle cx="${X(r.r)}" cy="${y}" r="8" fill="${c}"/>
          <text x="${X(m)}" y="${y + 23}" text-anchor="${m < 0.12 ? 'start' : 'middle'}">${porcento(m)}</text>
          <text x="${X(n)}" y="${y + 23}" text-anchor="${n > 0.88 ? 'end' : 'middle'}">${porcento(n)}</text>
          <text class="n" x="${X(r.r)}" y="${y - 13}" text-anchor="${r.r > 0.9 ? 'end' : r.r < 0.1 ? 'start' : 'middle'}">${porcento(r.r)}</text>`;
      }).join('')}
      <text x="${mid((lo + hi) / 2)}" y="206" text-anchor="middle">${
        hi > lo ? 'as duas faixas se encostam aqui' : 'as faixas não se encostam'
      }</text>
    </svg>`;
}

// trilha: onde você está, a meta de confiança boa e a do veredito
const trilha = x => {
  if (x.goal > 600)
    return '<p class="m" style="margin-top:12px">Isso quase não acontece com você. O palpite melhora, mas devagar.</p>';
  const n = x.used;
  const g = x.good;
  const f = x.goal;
  const P = v => Math.min(100, (v / f) * 100);
  const ok = n >= g;
  const fl = (v, t, on) => html`
    <span class="mt2${v === f ? ' z' : ''}${on ? ' on' : ''}" style="left:${P(v)}%">
      <u></u>
      <span>
        <b>${v}</b> ${t}
      </span>
    </span>`;
  return html`
    <span class="tri" role="img" aria-label="Você tem ${n} partidas. Confiança boa com ${g}, veredito com ${f}.">
      <i style="width:${P(n)}%"></i>
      ${fl(g, 'confiança boa', ok)}
      ${fl(f, 'veredito', n >= f)}
    </span>
    <span class="m" style="display:block">
      ${
        n >= f
          ? x.real || x.state === 'nada'
            ? `${n} partidas. Julgado.`
            : `${n} partidas, e o júri ainda não se decidiu.`
          : ok
            ? `Você tem ${n}: a confiança já é boa. Faltam ${f - n} pro veredito.`
            : `Você tem ${n}. Mais ${g - n} e a confiança já fica boa.`
      }
    </span>`;
};

let analises = [];

const caso = (x, i) => html`
  <button class="dc" data-x="${i}">
    <span class="q">
      <span>${x.nome}</span>
      ${etiqueta(x)}
    </span>
    <span class="frs">${frase(x)}</span>
    ${quais(x)}
    ${dupla(x)}
    <p class="pal">${esc(palpite(x))} </p>
    ${trilha(x)}
    <span class="ent">Entender esse gráfico</span>
  </button>`;

// versão curta, para os que não têm sinal forte
const curto = (x, i) => html`
  <button class="lnk" data-x="${i}">
    <span>
      ${x.nome}
      <br>
      <span class="m">Sem isso, ${porcento(x.no.r)}. ${plural(x.yes.n, 'partida', 'partidas')}.</span>
      ${medidor(x, chip(x)[1])}
    </span>
    <span class="num">${porcentoGrande(x.yes.r)}</span>
  </button>`;

// os fatores deste filtro: contados uma vez, lidos pelo Resumo e por Meu jogo
const analisar = () => (analises = memoAnalises ??= analyze(atuais));

const linhaPadrao = (x, bad) => {
  const up = t => t[0].toUpperCase() + t.slice(1);
  const c =
    x.ehCarta || !x.card
      ? []
      : byCard(x.list)
          .filter(c => x.card(c.id))
          .sort((a, b) => b.n - a.n)
          .slice(0, 4);
  const im = x.ehCarta ? x.id : c[0]?.id;
  return html`
    <article class="pt">
      <button class="pr${im ? '' : ' na'}" data-x="${analises.indexOf(x)}">
        ${im ? `<span class="cc">${art(im)}</span>` : ''}
        <span>
          <b>${esc(zoaPadrao(x, bad))}</b>
          <span class="m">${up(x.txt)}, ${placar(x.yes.w, x.yes.l)}</span>
          ${medidor(x)}
        </span>
        <span class="num">${porcentoGrande(x.yes.r)}</span>
      </button>
      ${
        c.length > 1
          ? `<span class="quais">${c
              .slice(1)
              .map(c => art(c.id))
              .join('')}</span>`
          : ''
      }
    </article>`;
};

// Resumo: só o que mais derruba
function fraquezas() {
  const P = patterns(analisar());
  $('dg').hidden = false;
  $('dg').innerHTML =
    html`
      <h2>O que mais te derruba</h2>
      <p class="sub">Os quadradinhos dizem quanta prova existe: palpite, pista, indício forte, confirmado.</p>` +
    (P.bad.slice(0, 3).map(x => linhaPadrao(x, 1)).join('') ||
      html`
        <p class="sub">
          ${
            atuais.length < 15
              ? `${plural(atuais.length, 'partida', 'partidas')} ainda é pouco pra te difamar com responsabilidade. Volta com umas 15.`
              : wins(atuais) === atuais.length
                ? 'Nada. Você não perdeu nenhuma. Tô procurando defeito até agora.'
                : wins(atuais) === 0
                  ? 'Tudo. Você perdeu todas, então a culpa tá bem distribuída.'
                  : 'Nada se destaca. Você perde de forma democrática.'
          }
        </p>`) +
    '<button class="btn" data-vai="desculpas" data-u="ver todas as desculpas">Ver todas as desculpas testadas</button>';
}

// Meu jogo: todas, com e sem prova
function desculpas() {
  const P = patterns(analisar());
  $('gd').hidden = !P.good.length;
  $('gd').innerHTML = '<h2>Onde você se cria</h2>' + P.good.map(x => linhaPadrao(x, 0)).join('');
  const peso = x => (x.real ? 10 : 0) + (x.state === 'nada' ? -1 : 0) + x.sure;
  const F = [
    ['rival', 'O deck do outro', ''],
    ['voce', 'A sua cabeça', ''],
    ['durante', 'Com a bola rolando', 'Isso acontece no meio da partida. É sintoma, não prova de culpa.'],
  ];
  const ver = x => !x.ehCarta && x.yes.n >= 3 && x.no.n >= 3;
  const top = new Set(
    analises
      .filter(ver)
      .sort((a, b) => peso(b) - peso(a))
      .slice(0, 1),
  );
  $('gp').innerHTML =
    [...top].map(x => caso(x, analises.indexOf(x))).join('') +
      F.map(([k, t, d]) => {
        const L = analises.filter(x => x.fase === k && ver(x) && !top.has(x)).sort((a, b) => peso(b) - peso(a));
        return L.length
          ? `<h3 class="fase">${t}</h3>${d ? `<p class="sub" style="margin:0 0 6px">${d}</p>` : ''}` +
              (M =>
                M[0].map(x => curto(x, analises.indexOf(x))).join('') +
                (M[1].length
                  ? html`
                    <details class="mais">
                      <summary>
                        ${M[0].length ? 'Mais ' : ''}
                        ${plural(M[1].length, 'desculpa sem prova ainda', 'desculpas sem prova ainda')}
                      </summary>
                      ${M[1].map(x => curto(x, analises.indexOf(x))).join('')}
                    </details>`
                  : ''))([
                L.filter(x => x.state === 'nada' || prova(x)),
                L.filter(x => x.state !== 'nada' && !prova(x)),
              ])
          : '';
      }).join('') || '<p class="sub">Joga mais um pouco. Nem desculpa você tem ainda.</p>';
}

let analisesTops = null;

// a mesma carta normal, evoluída e em herói joga diferente
const versoes = x => {
  if (!x.ehCarta) return '';
  const g = [[], [], []];
  for (const b of x.list) g[b.oe?.[x.id] === 2 ? 2 : b.oe?.[x.id] ? 1 : 0].push(b);
  if (g.filter(a => a.length).length < 2 && g[0].length) return '';
  return html`
    <h3 class="fase">Por versão da carta</h3>
    ${g
      .map((a, v) =>
        a.length
          ? html`
            <div class="cx" style="border:0;padding:10px 0">
              <span class="cc">${art(x.id, v)}</span>
              <span class="cx1">
                <b>${['Normal', 'Evoluída', 'Herói'][v]}</b>
                <span class="m">${plural(a.length, 'partida', 'partidas')}</span>
              </span>
              <span class="cx2">
                <span class="num">${porcentoGrande(rate(a))}</span>
                <span>${placar(wins(a), a.length - wins(a))}</span>
              </span>
            </div>`
          : '',
      )
      .join('')}`;
};

function julgamento(x) {
  const L = x.list.filter(b => x.ok.has(layer(b)));
  const N = x.rest.filter(b => x.ok.has(layer(b)) && !L.includes(b));
  const dn = a => mean(a.filter(b => ehNumero(b.nv) && ehNumero(b.onv)).map(b => b.onv - b.nv));
  const a = dn(L);
  const z = dn(N);
  const ds = new Set(L.map(b => b.fam)).size;
  const ig = a != null && z != null;
  const sg = v =>
    Math.abs(v) < 0.05 ? 'igual ao seu' : decimal(Math.abs(v)) + (v > 0 ? ' acima do seu' : ' abaixo do seu');
  const id = 'tp' + x.id;
  const h = t => `<h3 class="fase">${t}</h3>`;
  const q = t => `<p class="sub" style="margin:0">${t}</p>`;
  open({
    tipo: 'prova',
    title: x.nome,
    html() {
      return html`
        ${x.ehCarta ? `<div style="width:84px;margin:0 auto 14px">${art(x.id)}</div>` : ''}
        <p style="font-size:19px;line-height:1.35;font-weight:600">${esc(palpite(x))}</p>
        ${h('Suas partidas, uma por uma')}
        ${q(frase(x))}
        ${quais(x)}
        ${q(
          'Cada quadrado é uma partida sua: <b class="w">azul</b> você ganhou, <b class="l">vermelho</b> perdeu. V é vitória, D é derrota.',
        ).replace('margin:0', 'margin:12px 0 0')}
        <div class="big">${dupla(x)}</div>
        ${versoes(x)}
        ${x.ehCarta ? patch(x.id, x.list) : ''}
        ${h('Quanto disso é sorte?')}
        <p style="margin:0 0 8px">${medidor(x)}</p>
        ${q(
          'A bolinha é o que aconteceu até hoje. A faixa em volta é onde o seu número de verdade deve estar, tirando a sorte e o azar. Quanto mais partidas, mais curta ela fica.',
        )}
        ${regua(x)}
        ${q(
          x.real
            ? 'Mesmo contando a sorte, os dois grupos são diferentes.'
            : x.state === 'nada'
              ? 'Já tem bastante partida, e os dois grupos continuam parecidos.'
              : range(x.yes.w, x.yes.n)[0] > range(x.no.w, x.no.n)[1] ||
                  range(x.no.w, x.no.n)[0] > range(x.yes.w, x.yes.n)[1]
                ? 'As faixas nem se encostam, sinal bom de que é real. Só falta partida pra cravar.'
                : 'Enquanto as faixas se encostam, os dois grupos ainda podem ser iguais.',
        )}
        ${trilha(x)}
        ${x.fase === 'voce' ? '' : h('E os tops do mundo?') + `<div id="${id}">${q('Buscando.')}</div>`}
        ${h('É justo comparar?')}
        ${q(
          `É você contra você: só entrou partida com o mesmo deck seu (até 2 cartas trocadas ainda é o mesmo) e no mesmo modo dos dois lados. Deu ${x.used} de ${x.total} partidas, com ${plural(ds, 'deck', 'decks')}. ${ig ? `Nível das cartas do rival: ${sg(a)} em “${x.par[0].toLowerCase()}”, ${sg(z)} em “${x.par[1].toLowerCase()}”. ${Math.abs(a - z) < 0.25 ? 'Parecido, então é justo.' : 'É diferente, então parte disso pode ser nível.'}` : 'O nível das cartas só começou a ser guardado em 29/12.'} O que não dá pra medir: se o rival joga bem.`,
        )}
        ${h('Partidas do primeiro grupo')}
        ${rows(L, this)}`;
    },
  });
  if (x.fase !== 'voce')
    getTops().then(() => {
      const e = $(id);
      if (!e || !partidasTops) return;
      analisesTops ??= analyze(partidasTops);
      const y = analisesTops.find(y => y.id === x.id);
      if (!y || y.yes.n < 20 || y.no.n < 20) {
        e.innerHTML = q('Poucas partidas de tops com isso pra comparar.');
        return;
      }
      const m = y.diff * x.diff > 0;
      e.innerHTML =
        q(
          semEfeito(y)
            ? 'Pra eles não muda quase nada.'
            : y.sure < 0.7
              ? 'Nem com eles dá pra saber: a diferença ainda cabe na sorte.'
              : x.sure < 0.7
                ? `Eles ${y.diff > 0 ? 'ganham mais' : 'ganham menos'} assim.`
                : m
                  ? `Eles também ${y.diff > 0 ? 'ganham mais' : 'ganham menos'} assim. Não é só com você.`
                  : `Eles ${y.diff > 0 ? 'ganham mais' : 'ganham menos'} assim. Com você é o contrário.`,
        ) +
        html`
          <p class="frs">
            ${frase(y, 'eles ganham')
              .replace('você deixa', 'eles deixam')
              .replace('Quando vaza', 'Quando vazam')
              .replace('você', 'eles')}
          </p>` +
        dupla(y);
    });
}
