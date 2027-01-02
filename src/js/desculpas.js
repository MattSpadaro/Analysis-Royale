// Os fatores testados: selo, frase, quadradinhos, régua e a folha que explica cada um.

// o veredito de hoje em poucas palavras; nunca fica em cima do muro
const VEREDITO = {
  nada: ['', 'Até hoje, não muda nada', 'Até hoje, não muda nada', 'Não te afeta'],
  contra: ['', 'Pende contra você', 'Até hoje, te atrapalha', 'Te atrapalha, confirmado'],
  favor: ['', 'Pende a seu favor', 'Até hoje, te ajuda', 'Te ajuda, confirmado'],
};
const sentenca = x => {
  const v = leitura(x);
  if (x.yes.n < 5) return `Só ${plural(x.yes.n, 'partida', 'partidas')}. O Larry riu.`;
  if (v.lado === 'contra' && !x.real && x.yes.w > x.yes.l) return 'Você ganha, mas menos que o seu normal';
  return VEREDITO[v.lado][v.forca];
};

const NIVEL = ['Palpite', 'Pista', 'Indício forte', 'Confirmado'];

const medidor = (x, t) => {
  const n = x.state === 'nada' ? 3 : prova(x);
  return html`
    <span class="prv">
      ${[1, 2, 3].map(i => `<i${i <= n ? ' class="on"' : ''}></i>`).join('')}
      ${t || (x.state === 'nada' ? 'Não muda nada' : NIVEL[n])}
    </span>`;
};

const palpite = x => {
  if (x.real || x.state === 'nada') return zoaFator(x);
  const d = Math.round(Math.abs(x.diff) * 100);
  return leitura(x).lado === 'nada'
    ? `Comparando só partida parecida, a diferença é de ${plural(d, 'ponto', 'pontos')}. Procura outro culpado.`
    : `Comparando só partida parecida, você ganha ${plural(d, 'ponto', 'pontos')} a ${x.diff < 0 ? 'menos' : 'mais'}. Chance de ser pra esse lado mesmo: ${Math.max(5, Math.min(9, Math.round(x.sure * 10)))} em 10.`;
};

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
        hi > lo ? (leitura(x).lado === 'nada' ? 'as duas caem no mesmo lugar' : 'aqui elas ainda se encostam') : 'as faixas não se encostam'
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
    <span class="tri" role="img" aria-label="Você tem ${n} partidas. Confiança boa com ${g}, certeza com ${f}.">
      <i style="width:${P(n)}%"></i>
      ${fl(g, 'confiança boa', ok)}
      ${fl(f, 'certeza', n >= f)}
    </span>
    <span class="m" style="display:block">
      ${
        n >= f
          ? x.real || x.state === 'nada'
            ? `${n} partidas. Julgado.`
            : `${n} partidas. Este é o veredito de hoje. Se as próximas mudarem a conta, ele muda junto.`
          : ok
            ? `Você tem ${n}: a confiança já é boa. ${f - n === 1 ? 'Falta 1' : 'Faltam ' + (f - n)} pra certeza.`
            : `Você tem ${n}. Mais ${g - n} e a confiança já fica boa.`
      }
    </span>`;
};

let analises = [];

// os fatores deste filtro: contados uma vez, lidos pelo Resumo e pelas Desculpas
const analisar = () => (analises = memoAnalises ??= analyze(atuais));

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

// as derrotas do caso que foram por pouco, com as torres
const doeram = x => {
  const L = porDor(x.list.filter(quase)).slice(0, 2);
  return L.length
    ? `<h3 class="fase">${L.length > 1 ? 'As que mais doeram' : 'A que mais doeu'}</h3>${L.map(b => `<button class="roubo" data-m="${b.i}"><b class="rbf">${frasedoQuase(b)}</b>${cena(b)}</button>`).join('')}`
    : '';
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
    title: nomeDoCaso(x),
    html() {
      return html`
        <div class="prt ${leitura(x).lado}">
          <span class="feixe"></span>
          ${figura(x)}
          <h1 class="snt ${leitura(x).lado}">${sentenca(x)}</h1>
        </div>
        <div class="dbl">
          <p><b class="num">${porcentoGrande(x.yes.r)}</b><span class="m">${esc(x.par[0])}</span>${placar(x.yes.w, x.yes.l)}</p>
          <p><b class="num">${porcentoGrande(x.no.r)}</b><span class="m">${esc(x.par[1])}</span>${placar(x.no.w, x.no.l)}</p>
        </div>
        <p>${esc(palpite(x))}</p>
        ${quais(x)}
        ${doeram(x)}
        ${versoes(x)}
        ${x.ehCarta ? patch(x.id, x.list) : ''}
        <details class="mais">
          <summary class="vms"><b>Como a gente sabe</b></summary>
        ${h('Suas partidas, uma por uma')}
        ${q(frase(x))}
        <div class="big">${dupla(x)}</div>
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
                : leitura(x).lado === 'nada'
                  ? 'As duas faixas caem quase no mesmo lugar. Por isso o veredito é que não muda nada.'
                  : 'As faixas ainda se encostam, então o veredito de hoje pode virar.',
        )}
        ${trilha(x)}
        ${x.fase === 'voce' ? '' : h('E os tops do mundo?') + `<div id="${id}">${q('Buscando.')}</div>`}
        ${h('É justo comparar?')}
        ${q(
          `É você contra você: só entrou partida com o mesmo deck seu (até 2 cartas trocadas ainda é o mesmo) e no mesmo modo dos dois lados. Deu ${x.used} de ${x.total} partidas, com ${plural(ds, 'deck', 'decks')}. ${ig ? `Nível das cartas do rival: ${sg(a)} em “${x.par[0].toLowerCase()}”, ${sg(z)} em “${x.par[1].toLowerCase()}”. ${Math.abs(a - z) < 0.25 ? 'Parecido, então é justo.' : 'É diferente, então parte disso pode ser nível.'}` : 'O nível das cartas só começou a ser guardado em 29/12.'} O que não dá pra medir: se o rival joga bem.`,
        )}
        </details>
        ${h('Partidas do primeiro grupo')}
        ${rows(L, this)}`;
    },
  });
  if (x.fase !== 'voce')
    getTopo().then(() => {
      const e = $(id);
      if (!e || !numerosDoTopo) return;
      const P = numerosDoTopo.provas[x.id];
      const y = P && { ...x, ...P, yes: score(...P.sim), no: score(...P.nao) };
      if (!y) {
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
