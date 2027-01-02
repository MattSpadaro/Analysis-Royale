// A aba Meta: o que o topo joga, sempre medido contra as suas partidas. As outras visões ficam em tops.js.

let metaSemanas = null; // data/meta.json: o robô soma toda partida de top, por semana
let temporadas = null; // data/temporadas.json: uso no top 1.000 ao fim de cada temporada, do SQURS
let pedidoMeta = null;

const getMeta = () =>
  (pedidoMeta ??= Promise.all([
    buscaJson('data/meta.json').then(d => (metaSemanas = d.semanas)),
    buscaJson('data/temporadas.json').then(d => (temporadas = d)),
  ]).then(
    () => {
      if (aba() === 'meta' && visaoTops === 'alta' && carregou && atuais.length) {
        telaPintada.meta = 0;
        pinta('meta');
      }
    },
    () => {
      pedidoMeta = null;
      $('mt').innerHTML = '<p class="sub" style="margin-top:28px">Os números do topo não abriram. Toque em outra aba e volte.</p>';
    },
  ));

// "26000000" é a carta comum, "26000000-1" a evolução e "26000000-2" o herói
const partesDe = k => k.split('-').map(Number).concat(0).slice(0, 2);
const nomeVersao = (i, v) => nomeCarta(i) + ['', ', evolução', ', herói'][v];
const ehTorre = i => i >= 159e6;
const versaoEm = (formas, i) => (formas?.[i] === 2 ? 2 : formas?.[i] ? 1 : 0);
// partida sem horário é de antes da coleta automática e não diz a versão de cada carta
const enfrentou = (b, i, v) => !!b.t && (ehTorre(i) ? b.otp === i : b.od.includes(i) && versaoEm(b.oe, i) === v);
const contraVersao = k => {
  const [i, v] = partesDe(k);
  return atuais.filter(b => enfrentou(b, i, v));
};

const mesDe = m =>
  new Date(+m.slice(0, 4), m.slice(4) - 1, 15).toLocaleDateString('pt-BR', { month: 'long' });

// De onde vem o "antes e agora": duas semanas cheias do nosso robô ou, enquanto elas não existem, as duas últimas temporadas.
function janela() {
  const fechadas = Object.keys(metaSemanas)
    .sort()
    .filter(s => Date.parse(s + 'T00:00Z') + 7 * 864e5 <= Date.now() && metaSemanas[s].mundo?.n >= 6000)
    .slice(-2);
  if (fechadas.length === 2) {
    const uso = (s, k) => ((metaSemanas[s].mundo.cartas[k]?.[0] || 0) / metaSemanas[s].mundo.n) * 100;
    const [a, z] = fechadas;
    return {
      chaves: Object.keys(metaSemanas[z].mundo.cartas),
      antes: k => uso(a, k),
      agora: k => uso(z, k),
      minimo: 4, // são uns 200 jogadores: meia dúzia trocando de deck já mexe no número
      texto: `Uso nos 200 melhores do mundo, da semana de ${diaMes(a)} para a de ${diaMes(z)}.`,
    };
  }
  const n = temporadas.meses.length;
  return {
    chaves: Object.keys(temporadas.cartas),
    antes: k => temporadas.cartas[k][n - 2] || 0,
    agora: k => temporadas.cartas[k][n - 1] || 0,
    minimo: 2.5,
    mes: mesDe(temporadas.meses[n - 1]),
    texto: `Uso nos 1.000 melhores do mundo, do fim da temporada de ${mesDe(temporadas.meses[n - 2])} para o da de ${mesDe(temporadas.meses[n - 1])}.`,
  };
}

const colunas = (valores, rotulos) => {
  const m = Math.max(...valores.map(v => v || 0), 1);
  return html`
    <span class="tmp${rotulos ? ' gde' : ''}" aria-hidden="true">
      ${valores
        .map(
          (v, n) => html`
            <span>
              ${rotulos ? `<b>${v == null ? '' : Math.round(v)}</b>` : ''}
              <i style="height:${v ? Math.max(4, (v / m) * 100) : 0}%"></i>
              ${rotulos ? `<em>${rotulos[n]}</em>` : ''}
            </span>`,
        )
        .join('')}
    </span>`;
};

const creditoSqurs = () =>
  '<p class="m" style="margin-top:14px">Uso por temporada: <a style="color:inherit" href="https://blog.squrs.com/clashroyale/" target="_blank" rel="noopener">SQURS</a>, de Alpe.</p>';

const pontos = d => `${d > 0 ? '+' : '−'}${decimal(Math.abs(d))} pontos`;

function subindo() {
  const J = janela();
  const L = J.chaves
    .map(k => ({ k, a: J.antes(k), z: J.agora(k) }))
    .filter(x => x.z - x.a >= J.minimo && x.z >= 4)
    .map(x => ({ ...x, ...balanco(contraVersao(x.k)) }))
    .sort((x, y) => y.z - y.a - (x.z - x.a));
  const pior = L.filter(x => x.n >= 4 && x.l > x.w).sort((x, y) => isSpell(partesDe(x.k)[0]) - isSpell(partesDe(y.k)[0]) || y.l - y.w - (x.l - x.w))[0];
  const linhaAlta = x => {
    const [i, v] = partesDe(x.k);
    return html`
      <button class="cx" data-tc="${x.k}">
        <span class="cc">${art(i, v)}</span>
        <span class="cx1">
          <b>${esc(nomeVersao(i, v))}</b>
          <span class="m">${x.n ? `${!v && !ehTorre(i) && x.n < (contraCarta()[i]?.n || 0) ? 'Você contra a normal' : 'Você contra'}: ${placar(x.w, x.l)}` : 'Ainda não te enfrentou'}</span>
        </span>
        <span class="cx2">
          <span class="num">${Math.round(x.z)}<small>%</small></span>
          <span class="m">${pontos(x.z - x.a)}</span>
        </span>
      </button>`;
  };
  return html`
    <div class="sf" data-u="subindo">
      <h2>
        ${
          pior
            ? `${esc(nomeVersao(...partesDe(pior.k)))} ${J.mes ? 'subiu em ' + J.mes : 'está em alta'}. E já te ganha de ${pior.l} a ${pior.w}`
            : 'O que está subindo no topo'
        }
      </h2>
      <p class="sub">${J.texto} Toque numa carta pra ver a história dela.</p>
      ${L.slice(0, 6).map(linhaAlta).join('') || '<p class="sub">Nada mudou muito. O topo também tem preguiça.</p>'}
      ${
        L.length > 6
          ? `<details class="mais">${verMais(`Ver mais ${plural(L.length - 6, 'carta', 'cartas')} em alta`, L.slice(6).map(x => partesDe(x.k)[0]))}${L.slice(6).map(linhaAlta).join('')}</details>`
          : ''
      }
    </div>`;
}

// O que os tops enfrentaram nas duas últimas semanas com partidas, somado. Aqui comum, evolução e herói contam como a mesma carta.
function rivaisDoTopo() {
  const soma = { n: 0, cartas: {} };
  for (const s of Object.keys(metaSemanas).sort().slice(-2)) {
    const g = metaSemanas[s].mundo;
    if (!g) continue;
    soma.n += g.n;
    for (const k in g.cartas) {
      const [i] = partesDe(k);
      soma.cartas[i] = (soma.cartas[i] || 0) + g.cartas[k][2];
    }
  }
  return soma;
}

function cardapio() {
  if (atuais.length < 20) return '';
  const T = rivaisDoTopo();
  const meus = {};
  for (const b of atuais) for (const i of b.od) meus[i] = (meus[i] || 0) + 1;
  const n = atuais.length;
  const L = [...new Set([...Object.keys(meus), ...Object.keys(T.cartas)])]
    .filter(k => !ehTorre(+k))
    .map(k => {
      const c = (meus[k] || 0) / n;
      const a = (T.cartas[k] || 0) / T.n;
      const p = ((meus[k] || 0) + (T.cartas[k] || 0)) / (n + T.n);
      // quantas vezes a diferença passa do que a sorte explica; são mais de 120 cartas, então a régua é alta
      return { k, c, a, z: (c - a) / Math.sqrt(p * (1 - p) * (1 / n + 1 / T.n)) };
    });
  const seu = L.filter(x => x.z >= 3).sort((x, y) => y.c - y.a - (x.c - x.a)).slice(0, 5);
  const deles = L.filter(x => x.z <= -2.5).sort((x, y) => y.a - y.c - (x.a - x.c)).slice(0, 4);
  if (!seu.length && !deles.length) return '';
  const mx = Math.max(...[...seu, ...deles].flatMap(x => [x.c, x.a]));
  const barra = x => {
    const i = +x.k;
    const r = balanco(atuais.filter(b => b.od.includes(i)));
    return html`
      <button class="bar2" data-card="${i}">
        <span class="cc">${art(i)}</span>
        <span>
          <b>${esc(nomeCarta(i))}</b>${r.n ? ' ' + placar(r.w, r.l) : ''}
          <span class="lb">
            <i style="width:${(x.c / mx) * 100}%"></i>
            <em>${porcento(x.c)} você</em>
          </span>
          <span class="lb t">
            <i style="width:${(x.a / mx) * 100}%"></i>
            <em>${porcento(x.a)} tops</em>
          </span>
        </span>
      </button>`;
  };
  return html`
    <div class="sf" data-u="cardapio">
      <h2>Seu andar tem outro cardápio</h2>
      <p class="sub">Em quantas partidas a carta aparece do outro lado: contra você e contra os melhores do mundo.</p>
      ${seu.length ? `<h3 class="fase">Você enfrenta mais do que eles</h3>${seu.map(barra).join('')}` : ''}
      ${deles.length ? `<h3 class="fase">Eles enfrentam, você quase não vê</h3>${deles.map(barra).join('')}` : ''}
    </div>`;
}

function seuDeckNoTopo() {
  const D = byDeck(atuais)[0];
  const m = D.list.at(-1).me;
  const n = temporadas.meses.length - 1;
  const C = D.ids
    .map(i => {
      const v = versaoEm(m, i);
      const k = v ? `${i}-${v}` : String(i);
      const u = temporadas.cartas[k] || [];
      return { k, i, v, u, z: u[n] ?? 0 };
    })
    .sort((a, b) => b.z - a.z);
  const ordem = Object.values(temporadas.cartas).map(u => u[n] || 0).sort((a, b) => b - a);
  const moda = C.filter(c => c.z >= ordem[30]).length; // a torre ocupa uma vaga
  return html`
    <div class="sf" data-u="seudeck">
      <h2>${moda >= 5 ? 'Seu deck é o de todo mundo' : moda <= 2 ? 'Quase ninguém no topo joga assim' : 'Seu deck, na visão do topo'}</h2>
      <p class="sub">
        ${plural(moda, 'das suas 8 cartas está', 'das suas 8 cartas estão')} entre as 30 mais usadas do top 1.000. As colunas são as temporadas, de ${mesDe(temporadas.meses[0])} a ${mesDe(temporadas.meses[n])}.
      </p>
      ${C.map(
        c => html`
          <button class="cx" data-tc="${c.k}" data-own="1">
            <span class="cc">${art(c.i, c.v)}</span>
            <span class="cx1">
              <b>${esc(nomeVersao(c.i, c.v))}</b>
              ${c.u.length ? colunas(c.u) : '<span class="m">Sem registro no topo</span>'}
            </span>
            <span class="cx2"><span class="num">${Math.round(c.z)}<small>%</small></span></span>
          </button>`,
      ).join('')}
      ${creditoSqurs()}
    </div>`;
}

function emAlta() {
  if (!metaSemanas || !temporadas) {
    $('mt').innerHTML = '<p class="m" style="margin-top:16px">Abrindo os números do topo</p>';
    getMeta();
    return;
  }
  $('mt').innerHTML = subindo() + cardapio() + seuDeckNoTopo();
}

function historiaDaCarta(k, minha) {
  const [i, v] = partesDe(k);
  const u = temporadas.cartas[k] || [];
  const a = minha
    ? atuais.filter(b => b.md.includes(i) && versaoEm(b.me, i) === v)
    : contraVersao(k);
  const outras = [0, 1, 2]
    .filter(x => x !== v)
    .map(x => [x, temporadas.cartas[x ? `${i}-${x}` : i]?.at(-1)])
    .filter(x => x[1] != null);
  open({
    tipo: 'historia',
    title: nomeVersao(i, v),
    html() {
      return html`
        <div style="width:84px;margin:0 auto 12px">${art(i, v)}</div>
        ${
          u.length
            ? html`
              <h3 class="fase">Uso no top 1.000, em %</h3>
              ${colunas(u, temporadas.meses.map(m => mesDe(m).slice(0, 3)))}
              ${
                outras.length
                  ? `<p class="sub">Na última: ${outras.map(([x, z]) => `${['a comum', 'a evolução', 'o herói'][x]} em ${Math.round(z)}%`).join(', ')}.</p>`
                  : ''
              }
              ${creditoSqurs()}`
            : ''
        }
        <h3 class="fase">${minha ? 'Você jogando com ela' : 'Contra você'}</h3>
        ${a.length ? sum(a) + rows(a, this) : '<p class="sub" style="margin:0">Nenhuma partida com essa versão neste filtro.</p>'}`;
    },
  });
}

document.addEventListener('click', e => {
  const c = e.target.closest('[data-tc]');
  if (c) historiaDaCarta(c.dataset.tc, c.dataset.own);
});

function meta() {
  const alta = visaoTops === 'alta';
  $('mt').hidden = !alta;
  $('tn').hidden = alta;
  if (!alta) return tops();
  for (const i of ['t1', 't2', 't3', 't4', 't5']) $(i).hidden = true;
  $('t0').innerHTML = '';
  emAlta();
  // adianta a lista que só "Seu deck" usa: no toque ela já está aqui
  setTimeout(getTops, 1500);
}
