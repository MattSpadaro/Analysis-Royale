// Contas sobre as partidas dos tops. Roda no robô, que já entrega o resultado pronto, e na página quando o recorte é só seu.

const enriquece = L =>
  L.filter(b => Array.isArray(b.md) && Array.isArray(b.od)).map(b => ({
    ...b,
    win: b.c > b.oc,
    deck: chaveDeck(b.md),
    ac: avgCost(b.od),
    arq: mainCard(b.od),
  }));

// Tudo que a aba Meta precisa saber de um lado: os tops do mundo, os do Brasil, os do seu deck ou um jogador.
function resumeLado(A) {
  const vazou = L => mean(L.filter(played).map(b => b.lk));
  const conta = (L, chaves) => {
    const m = {};
    for (const b of L) for (const i of new Set(chaves(b))) m[i] = (m[i] || 0) + 1;
    return m;
  };
  return {
    n: A.length,
    w: wins(A),
    jogadores: new Set(A.map(b => b.p)).size,
    medidas: [
      rate(A),
      vazou(A),
      vazou(A.filter(b => b.win)),
      vazou(A.filter(b => !b.win)),
      mean(A.map(b => b.c)),
      mean(A.map(b => b.oc)),
      mean(A.map(b => b.nv)),
      mean(A.map(b => avgCost(b.md))),
    ],
    arqs: conta(A, b => (b.arq ? [b.arq] : [])),
    usa: conta(A, b => b.md),
    cartas: Object.fromEntries(byCard(A).map(c => [c.id, [c.n, c.w]])),
    // por situação: partidas com ela, vitórias com ela, partidas em que dá para saber, vitórias nelas
    fatores: Object.fromEntries(
      FEATS.filter(q => q.fase !== 'voce').map(q => {
        const U = A.filter(b => q.f(b) != null);
        const X = U.filter(b => q.f(b));
        return [q.id, [X.length, wins(X), U.length, wins(U)]];
      }),
    ),
  };
}

const par = x => [x.n, x.w];

function resumeTopo(partidas) {
  const T = enriquece(partidas);
  const arqs = {};
  for (const b of T) if (b.arq) (arqs[b.arq] ??= []).push(b);
  return {
    mundo: resumeLado(T.filter(b => b.g?.includes('mundo'))),
    br: resumeLado(T.filter(b => b.g?.includes('br'))),
    normal: rate(T),
    provas: Object.fromEntries(
      analyze(T)
        .filter(x => x.yes.n >= 20 && x.no.n >= 20)
        .map(x => [x.id, { sim: par(x.yes), nao: par(x.no), diff: x.diff, margem: x.margem, sure: x.sure }]),
    ),
    decks: Object.fromEntries(
      Object.entries(arqs)
        .filter(([, L]) => L.length >= 30)
        .map(([i, L]) => {
          const K = company(L, +i, 12).filter(x => x.sure >= 0.8);
          const tres = s =>
            K.filter(x => x.diff * s > 0)
              .slice(0, 3)
              .map(x => ({ id: x.id, sim: par(x.yes), nao: par(x.no) }));
          return [i, { n: L.length, w: wins(L), pior: tres(-1), melhor: tres(1) }];
        }),
    ),
  };
}
