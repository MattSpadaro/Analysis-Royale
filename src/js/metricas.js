// Funções puras: recebem partidas em ordem cronológica, devolvem métricas. Nada aqui mexe na tela.

const wins = a => {
  let w = 0;
  for (const b of a) if (b.win) w++;
  return w;
};

const rate = a => (a.length ? wins(a) / a.length : null);

const mean = a => {
  let s = 0;
  let n = 0;
  for (const x of a)
    if (typeof x === 'number') {
      s += x;
      n++;
    }
  return n ? s / n : null;
};

const score = (n, w) => ({ n, w, l: n - w, r: n ? w / n : null });
// a ranqueada conta pontos, o caminho conta troféus
const unidade = b => (b.m === 'Ranqueada' ? 'pontos' : 'troféus');

const balanco = a => score(a.length, wins(a));
const chaveDeck = d => [...d].sort((a, b) => a - b).join('-');
const avgCost = d => mean(d.map(i => CARDS[i]?.[1]));

// carta principal: a primeira desta lista que o deck tiver. As que mandam no plano do deck vêm antes das que só acompanham.
const MAIN = [
  27000008, 27000002, 26000009, 26000029, 26000067, 26000085, 26000060, 26000003, 26000024, 26000028, 28000010,
  26000006, 26000059, 26000051, 26000021, 27000013, 28000004, 26000107, 26000036, 26000058, 26000032, 26000056,
  26000047, 26000055, 26000004, 26000033,
];

const mainCard = d => MAIN.find(i => d.includes(i)) || 0;

// as cartas que dão nome e rosto ao deck: a principal ou, sem ela, as duas mais caras
const capaDeck = ids => {
  const h = mainCard(ids);
  return h ? [h] : [...ids].sort((a, b) => (CARDS[b]?.[1] || 0) - (CARDS[a]?.[1] || 0)).slice(0, 2);
};

// mesmo deck com até 2 cartas trocadas e a mesma principal é a mesma família
function families(a) {
  const m = new Map();
  const L = [];
  for (const b of a) {
    const x = m.get(b.deck);
    if (x) x.n++;
    else m.set(b.deck, { k: b.deck, ids: b.md, n: 1 });
  }
  for (const d of [...m.values()].sort((p, q) => q.n - p.n)) {
    const g = L.find(l => mainCard(l.ids) === mainCard(d.ids) && d.ids.filter(i => l.ids.includes(i)).length >= 6);
    if (g) d.f = g.k;
    else {
      d.f = d.k;
      L.push(d);
    }
  }
  for (const b of a) b.fam = m.get(b.deck).f;
}

function merge(docs) {
  const seen = new Map();
  const out = [];
  for (const d of [...docs].sort((a, b) => String(a.at).localeCompare(String(b.at))))
    for (const b of [...(d.battles || [])].reverse()) {
      if (!Array.isArray(b.md) || !Array.isArray(b.od)) continue;
      const k = [b.o, b.hp, b.ohp, chaveDeck(b.od)].join('|');
      const n = {
        ...b,
        m: b.m === 'Estrada' ? 'Troféus' : b.m,
        win: b.c > b.oc,
        deck: chaveDeck(b.md),
        ts: horarioMs(b.t),
        ac: avgCost(b.od),
        arq: mainCard(b.od),
      };
      // mesma partida só se o horário bater (ou faltar em uma das duas)
      const L = seen.get(k) || [];
      const old = L.find(x => !x.t || !b.t || (x.t === b.t && (x.n || 0) === (b.n || 0)));
      if (old) {
        Object.assign(old, b.t ? n : { ...n, ...old });
        continue;
      }
      L.push(n);
      seen.set(k, L);
      out.push(n);
    }
  families(out);
  // sem horário = mais antigas; o resto em ordem de jogo
  return out
    .map((b, i) => [b, i])
    .sort(([a, i], [b, j]) => (a.t || '').localeCompare(b.t || '') || i - j)
    .map(([b], i, A) => {
      const p = i ? A[i - 1][0] : null;
      const near = p && b.ts - p.ts <= 36e5;
      b.i = i;
      b.pos = b.t ? (near ? (p.pos || 1) + 1 : 1) : 0;
      b.prev = near ? p.win : null;
      b.gap = near ? b.ts - p.ts : null;
      b.pfam = near ? p.fam : null;
      return b;
    });
}

function streaks(a) {
  let w = 0;
  let l = 0;
  let mw = 0;
  let ml = 0;
  const aw = [];
  const al = [];
  const al2 = [];
  a.forEach((b, i) => {
    if (i) {
      (a[i - 1].win ? aw : al).push(b);
    }
    if (l >= 2) al2.push(b);
    if (b.win) {
      w++;
      l = 0;
    } else {
      l++;
      w = 0;
    }
    mw = Math.max(mw, w);
    ml = Math.max(ml, l);
  });
  return { best: mw, worst: ml, now: w || -l };
}

// a API põe estas entre os feitiços, mas são tropas
const isSpell = i => i >= 28e6 && i < 29e6 && !['Heal Spirit', 'Spirit Empress'].includes(CARDS[i]?.[0]);

const isBuild = i => i >= 27e6 && i < 28e6;
const feiticoBarato = i => isSpell(i) && CARDS[i]?.[1] != null && CARDS[i][1] <= 2;
const feiticoCaro = i => isSpell(i) && CARDS[i]?.[1] >= 4;
const cartaPesada = i => !isSpell(i) && CARDS[i]?.[1] >= 6;
const ehNumero = x => typeof x === 'number';

// Acima de 10 de elixir vazado quase sempre alguém largou a partida ou caiu. A partida conta no placar, mas fica fora das contas de elixir.
const LARGOU = 10;

const hasLeak = b => ehNumero(b.lk) && ehNumero(b.olk);
const gone = b => hasLeak(b) && Math.max(b.lk, b.olk) > LARGOU;
const played = b => hasLeak(b) && !gone(b);

// Fatores testados. f: true/false, ou null se a partida não tem o dado. fase: rival (deck dele), voce (seu momento), durante (com a partida rolando).
const FEATS = [
  {
    id: 'barato',
    par: ['Rival com feitiço de 2', 'Rival sem feitiço de 2'],
    fr: ['Quando o rival tem um feitiço de 2 de elixir no deck', 'Quando ele não tem'],
    fase: 'rival',
    nome: 'Rival com feitiço de 2 de elixir',
    f: b => b.od.some(feiticoBarato),
    card: feiticoBarato,
    txt: 'contra decks com feitiço de 2 de elixir',
    grupo: 'feitico',
  },
  {
    id: 'barato2',
    par: ['Rival com dois ou mais', 'Rival com um ou nenhum'],
    fr: ['Quando o rival tem dois ou mais feitiços de 2 de elixir no deck', 'Quando ele tem um ou nenhum'],
    fase: 'rival',
    nome: 'Rival com dois feitiços de 2 de elixir',
    f: b => b.od.filter(feiticoBarato).length >= 2,
    card: feiticoBarato,
    txt: 'contra decks com dois ou mais feitiços de 2 de elixir',
    grupo: 'feitico',
  },
  {
    id: 'caro',
    par: ['Rival com feitiço de 4+', 'Rival sem feitiço de 4+'],
    fr: ['Quando o rival tem um feitiço de 4 ou mais de elixir no deck', 'Quando ele não tem'],
    fase: 'rival',
    nome: 'Rival com feitiço de 4 ou mais de elixir',
    f: b => b.od.some(feiticoCaro),
    card: feiticoCaro,
    txt: 'contra decks com feitiço de 4 ou mais de elixir',
    grupo: 'pesado',
  },
  {
    id: 'construcao',
    par: ['Rival com construção', 'Rival sem construção'],
    fr: ['Quando o rival tem uma construção no deck', 'Quando ele não tem'],
    fase: 'rival',
    nome: 'Rival com construção',
    f: b => b.od.some(isBuild),
    card: isBuild,
    txt: 'contra decks com construção',
    grupo: 'construcao',
  },
  {
    id: 'tanque',
    par: ['Rival com carta de 6+', 'Rival sem carta de 6+'],
    fr: ['Quando o rival tem uma tropa ou construção de 6 ou mais de elixir no deck', 'Quando ele não tem'],
    fase: 'rival',
    nome: 'Rival com carta de 6 ou mais de elixir',
    f: b => b.od.some(cartaPesada),
    card: cartaPesada,
    txt: 'contra decks com tropa ou construção de 6 ou mais de elixir',
    grupo: 'tanque',
  },
  {
    id: 'rapido',
    par: ['Deck até 3,3 de média', 'Deck acima de 3,3'],
    fr: ['Quando o deck do rival custa até 3,3 de elixir em média', 'Quando custa mais que isso'],
    fase: 'rival',
    nome: 'Rival com deck rápido',
    f: b => b.ac <= 3.3,
    txt: 'contra decks rápidos, com custo médio até 3,3',
    grupo: 'custo',
  },
  {
    id: 'lento',
    par: ['Deck de 4 ou mais de média', 'Deck abaixo de 4'],
    fr: ['Quando o deck do rival custa 4 ou mais de elixir em média', 'Quando custa menos que isso'],
    fase: 'rival',
    nome: 'Rival com deck pesado',
    f: b => b.ac >= 4,
    txt: 'contra decks pesados, com custo médio de 4 ou mais',
    grupo: 'custo',
  },
  {
    id: 'nivel',
    par: ['Cartas dele maiores', 'Iguais ou menores'],
    fr: ['Quando as cartas do rival são de nível maior que as suas', 'Quando são iguais ou menores'],
    fase: 'rival',
    nome: 'Rival com cartas de nível maior',
    f: b => (ehNumero(b.nv) && ehNumero(b.onv) ? b.onv - b.nv >= 0.25 : null),
    txt: 'contra rivais com cartas de nível maior',
    grupo: 'nivel',
  },
  {
    id: 'espelho',
    par: ['Mesma carta principal', 'Outra carta principal'],
    fr: ['Quando o rival usa a mesma carta principal que você', 'Quando usa outra'],
    fase: 'rival',
    nome: 'Rival com a mesma carta principal que você',
    f: b => (b.arq ? b.arq === mainCard(b.md) : null),
    txt: 'contra rivais com a mesma carta principal que a sua',
    grupo: 'espelho',
  },
  {
    id: 'torre',
    par: ['Outra tropa de torre', 'Princesa da Torre'],
    fr: ['Quando o rival usa outra tropa de torre no lugar da Princesa', 'Quando ele usa a Princesa da Torre'],
    fase: 'rival',
    nome: 'Rival com outra tropa de torre',
    f: b => (b.otp ? b.otp !== PRINCESA : null),
    txt: 'contra rivais com outra tropa de torre',
    grupo: 'torre',
  },
  {
    id: 'tilt',
    par: ['Você perdeu a anterior', 'Você ganhou a anterior'],
    fr: ['Quando você acabou de perder e joga outra na mesma sessão', 'Quando você acabou de ganhar'],
    fase: 'voce',
    nome: 'Vindo de uma derrota',
    f: b => (b.prev == null ? null : !b.prev),
    txt: 'quando você vem de uma derrota',
    grupo: 'momento',
  },
  {
    id: 'trocou',
    par: ['Perdeu e trocou de deck', 'Perdeu e manteve'],
    fr: ['Quando você perde e troca de deck na partida seguinte', 'Quando mantém o mesmo'],
    fase: 'voce',
    nome: 'Trocar de deck depois de perder',
    f: b => (b.prev === false ? b.pfam !== b.fam : null),
    txt: 'quando você perde e troca de deck',
    grupo: 'troca',
  },
  {
    id: 'pressa',
    par: ['Voltou em até 6 minutos', 'Esperou mais'],
    fr: ['Quando você perde e já entra em outra em seguida', 'Quando dá uma respirada antes'],
    fase: 'voce',
    nome: 'Entrar em outra logo depois de perder',
    f: b => (b.prev === false ? b.gap <= 36e4 : null),
    txt: 'quando você perde e já entra em outra',
    grupo: 'pressa',
  },
  {
    id: 'maratona',
    par: ['Da 6ª partida em diante', 'Da 1ª à 5ª partida'],
    fr: ['Da sexta partida seguida em diante', 'Nas cinco primeiras'],
    fase: 'voce',
    nome: 'Da 6ª partida seguida em diante',
    f: b => (b.pos ? b.pos >= 6 : null),
    txt: 'da 6ª partida seguida em diante',
    grupo: 'momento',
  },
  {
    id: 'madrugada',
    par: ['Entre 0h e 6h', 'No resto do dia'],
    fr: ['Quando você joga entre meia-noite e 6 da manhã', 'No resto do dia'],
    fase: 'voce',
    nome: 'De madrugada',
    f: b => (b.t ? new Date(b.ts).getHours() < 6 : null),
    txt: 'quando você joga de madrugada',
    grupo: 'momento',
  },
  {
    id: 'vazou',
    par: ['Você vazou mais', 'Você vazou menos ou igual'],
    fr: ['Quando você deixa vazar mais elixir que o rival', 'Quando vaza menos ou igual'],
    fase: 'durante',
    nome: 'Você vazou mais elixir que o rival',
    f: b => (played(b) ? b.lk > b.olk : null),
    txt: 'quando você vaza mais elixir que o rival',
    grupo: 'elixir',
  },
];

function byCard(a) {
  const m = {};
  for (const b of a) for (const i of b.od) (m[i] ??= []).push(b);
  return Object.entries(m).map(([id, x]) => ({ id: +id, list: x, ...balanco(x) }));
}

// um item por família; ids é a versão mais usada
function byDeck(a) {
  const m = {};
  for (const b of a) (m[b.fam || b.deck] ??= []).push(b);
  return Object.entries(m)
    .map(([key, x]) => ({
      key,
      ids: key
        .split('-')
        .map(Number)
        .sort((p, q) => x[0].md.indexOf(p) - x[0].md.indexOf(q)),
      list: x,
      ...balanco(x),
      lk: mean(x.filter(played).map(b => b.lk)),
    }))
    .sort((p, q) => q.n - p.n);
}

function byList(a) {
  const m = {};
  for (const b of a) (m[b.deck] ??= []).push(b);
  return Object.entries(m)
    .map(([key, x]) => ({ key, ids: x[0].md, list: x, ...balanco(x) }))
    .sort((p, q) => q.n - p.n);
}

// dentro de um tipo de deck rival, quais cartas a mais mudam o seu resultado
function company(a, main, min) {
  return byCard(a)
    .filter(c => c.id !== main && c.n >= min && a.length - c.n >= min)
    .map(c => {
      const T = balanco(a);
      const y = score(c.n, c.w);
      const n = score(T.n - c.n, T.w - c.w);
      const d = y.r - n.r;
      return { id: c.id, list: c.list, yes: y, no: n, diff: d, ...guess(d, (y.n * n.n) / T.n, (T.w + 1) / (T.n + 2)) };
    })
    .sort((p, q) => q.sure - p.sure);
}

// Geral = ranqueada + troféus (e partidas antigas sem modo conhecido)
// 'Outros' junta evento, amistosa, duelo e guerra: aparece se pedir, mas nunca entra na conta geral
const MODO_PRINCIPAL = m => !m || m === 'Ranqueada' || m === 'Troféus';

const byMode = (a, m) => a.filter(b => (m === 'Outros' ? !MODO_PRINCIPAL(b.m) : m ? b.m === m : !b.m || b.m === 'Ranqueada' || b.m === 'Troféus'));

const byPeriod = (a, p, now = Date.now()) =>
  p === 's' ? lastSession(a) : p === 't' ? a.filter(b => b.ts >= seasonStart(now)) : a;

// temporada: começa na primeira segunda-feira do mês, perto das 9h UTC
function seasonStart(now) {
  const f = (y, m) => {
    const d = new Date(Date.UTC(y, m, 1, 9));
    return d.setUTCDate(1 + ((8 - d.getUTCDay()) % 7));
  };
  const d = new Date(now);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  const s = f(y, m);
  return now >= s ? s : f(y, m - 1);
}

// mesmo deck separado pela combinação de evolução e herói usada
function byEvo(a) {
  const g = {};
  a.filter(b => b.me).forEach(b => (g[Object.entries(b.me).sort().join(';')] ??= []).push(b));
  return Object.values(g)
    .map(x => ({ me: x[0].me, list: x, ...balanco(x) }))
    .sort((p, q) => q.n - p.n);
}

// horário da API: 20261229T100000.000Z
const horarioMs = t =>
  t ? Date.parse(t.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d).*/, '$1-$2-$3T$4:$5:$6Z')) : NaN;

function lastSession(a, gap = 60) {
  let i = a.length - 1;
  if (i < 0 || !a[i].t) return [];
  while (i > 0 && a[i - 1].t && a[i].ts - a[i - 1].ts <= gap * 6e4) i--;
  return a.slice(i);
}

const rolling = (a, n = 10) => a.slice(n - 1).map((_, i) => rate(a.slice(i, i + n)));

// ---- comparação justa ----
// Só entram partidas em que você usou o mesmo deck, no mesmo modo, com e sem o fator (Mantel-Haenszel).
const layer = b => (b.fam || b.deck) + '|' + (b.m || '');

const layers = a => {
  const m = {};
  for (const b of a) {
    const s = (m[layer(b)] ??= [0, 0]);
    s[0] += b.win;
    s[1]++;
  }
  return m;
};

const erfc = x => {
  const t = 1 / (1 + 0.3275911 * x);
  return (
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)
  );
};

// faixa onde o aproveitamento real deve estar, com 90% de confiança (Wilson)
const range = (w, n, z = 1.645) => {
  if (!n) return [0, 1];
  const c = (w + (z * z) / 2) / (n + z * z);
  const h = (z * Math.sqrt((w * (n - w)) / n + (z * z) / 4)) / (n + z * z);
  return [Math.max(0, c - h), Math.min(1, c + h)];
};

const GOAL = 30;
const GOOD = 10;

// peso em que a margem de erro da diferença cai para uns 15 pontos (veredito) e uns 25 (confiança boa)
// Palpite com pouca partida: parte da ideia de que quase todo fator muda pouco (uns 7 pontos) e deixa os seus jogos puxarem.
// Os 7 vêm de medir 63 jogadores reais contra os mesmos resultados embaralhados (29/12/2026): o efeito verdadeiro fica entre 5 e 10.
// sure = chance de o efeito ser mesmo para esse lado; size = tamanho provável.
function guess(d, W, p) {
  if (!W) return { sure: 0.5, size: 0 };
  const v = (p * (1 - p)) / W;
  const t = 0.0049;
  const m = (d * t) / (t + v);
  const sd = Math.sqrt((t * v) / (t + v));
  return { sure: 1 - erfc(Math.abs(m) / sd / Math.SQRT2) / 2, size: Math.abs(m) };
}

function compare(yes, all, total = layers(all)) {
  const Y = layers(yes);
  let a = 0;
  let n1 = 0;
  let c = 0;
  let n0 = 0;
  let W = 0;
  let D = 0;
  let E = 0;
  let V = 0;
  const ok = new Set();
  for (const k in Y) {
    const [x, m] = Y[k];
    const [w, N] = total[k];
    const z = N - m;
    const y = w - x;
    if (!z) continue;
    ok.add(k);
    a += x;
    n1 += m;
    c += y;
    n0 += z;
    W += (m * z) / N;
    D += (x * z - y * m) / N;
    E += x - (m * w) / N;
    V += N > 1 ? (m * z * w * (N - w)) / (N * N * (N - 1)) : 0;
  }
  const chi = V ? Math.max(0, Math.abs(E) - 0.5) ** 2 / V : 0;
  const p = (a + c + 1) / (n1 + n0 + 2);
  return {
    ...guess(D / W, W, p),
    margem: margem(W, p),
    yes: score(n1, a),
    no: score(n0, c),
    diff: W ? D / W : 0,
    z: Math.sqrt(chi) * Math.sign(D),
    p: erfc(Math.sqrt(chi / 2)),
    conf: Math.min(1, W / GOAL),
    used: n1 + n0,
    total: all.length,
    good: W ? Math.ceil(((n1 + n0) * GOOD) / W / 5) * 5 : 1 / 0,
    goal: W ? Math.ceil(((n1 + n0) * GOAL) / W / 10) * 10 : 1 / 0,
    ok,
  };
}

// "Não muda nada" exige prova: a margem de 90% da diferença inteira dentro de 5 pontos para cada lado.
// Isso pede umas 1.000 partidas. Antes disso, a resposta honesta é "ainda não dá pra saber".
const BANDA = 0.05;

const margem = (W, p) => (W ? 1.645 * Math.sqrt((p * (1 - p)) / W) : 1);
const semEfeito = x => Math.abs(x.diff) + x.margem <= BANDA;

// Muitos testes de uma vez acham coincidências: Benjamini-Hochberg segura isso em 10%.
function judge(L) {
  const s = [...L].sort((x, y) => x.p - y.p);
  let cut = 0;
  s.forEach((x, i) => {
    if (x.p <= (0.1 * (i + 1)) / s.length) cut = i + 1;
  });
  s.forEach((x, i) => {
    x.real = i < cut && (x.yes.r - x.no.r) * x.diff > 0;
    x.state = x.real ? (x.diff > 0 ? 'bom' : 'ruim') : semEfeito(x) ? 'nada' : 'cedo';
  });
  return L;
}

function analyze(a, min = 5) {
  const tot = layers(a);
  const L = [];
  for (const q of FEATS) {
    const pool = [];
    const yes = [];
    for (const b of a) {
      const v = q.f(b);
      if (v == null) continue;
      pool.push(b);
      if (v) yes.push(b);
    }
    if (yes.length && yes.length < pool.length)
      L.push({ ...q, list: yes, rest: pool, ...compare(yes, pool, layers(pool)) });
  }
  for (const c of byCard(a))
    if (c.n >= min && c.n < a.length)
      L.push({
        id: c.id,
        ehCarta: true,
        par: ['Rival com ' + (CARDS[c.id]?.[2] || 'ela'), 'Rival sem ela'],
        fr: ['Quando o rival tem ' + (CARDS[c.id]?.[2] || 'essa carta') + ' no deck', 'Quando ele não tem'],
        fase: 'rival',
        nome: 'Contra ' + (CARDS[c.id]?.[2] || 'Carta ' + c.id),
        txt: 'contra ' + (CARDS[c.id]?.[2] || 'Carta ' + c.id),
        grupo: 'carta',
        card: i => i === c.id,
        list: c.list,
        rest: a,
        ...compare(c.list, a, tot),
      });
  return judge(L);
}

// Nível de prova: 0 palpite, 1 pista, 2 quase certo, 3 confirmado. O tom do texto segue isto.
const prova = x => (x.real ? 3 : x.sure >= 0.88 ? 2 : x.sure >= 0.7 ? 1 : 0);

// O que mais separa vitória de derrota antes de a partida começar. "Durante" fica fora: perder também faz vazar.
function patterns(L, min = 5) {
  const pick = (s, max) => {
    const seen = new Set();
    return L.filter(x => x.fase !== 'durante' && x.yes.n >= min && x.no.n >= min && x.diff * s >= 0.12)
      .sort((p, q) => q.sure - p.sure || (q.diff - p.diff) * s)
      .filter(x => !seen.has(x.grupo) && seen.add(x.grupo))
      .slice(0, max);
  };
  return { bad: pick(-1, 3), good: pick(1, 2) };
}

// O que os números dizem hoje, sem esperar certeza: 'nada' não muda, 'contra' e 'favor' com força 1 (pende) ou 2 (pesa).
function leitura(x) {
  const lado = x.diff < 0 ? 'contra' : 'favor';
  if (x.real) return { lado, forca: 3 };
  if (x.state === 'nada' || Math.abs(x.diff) < 0.05) return { lado: 'nada', forca: x.state === 'nada' ? 3 : 1 };
  return { lado, forca: x.sure >= 0.7 ? 2 : 1 };
}

// Torres de um lado, cada uma de 0 a 1: [Rei, princesa, princesa]. Torre no nível 15 tem menos vida que no 16.
const KING = [7728, 7032];

const PRINCESA = 159000000;
const CHEIA = { [PRINCESA]: [4858, 4424], 159000002: [4406, 4012], 159000001: [4164, 3792] };

// Cada tropa de torre tem a sua vida cheia. Sem o dado, dá para saber pela torre que terminou intacta.
const tropa = (tw, tp) => tp || Object.keys(CHEIA).find(t => tw.slice(1).some(x => CHEIA[t].includes(x))) || 0;

const towers = (tw, tp) => {
  if (!tw) return null;
  const f = KING.indexOf(tw[0]) === 1 ? 1 : 0;
  const P = CHEIA[tropa(tw, tp)] || CHEIA[PRINCESA];
  const q = (x, m) => Math.min(1, (x || 0) / m);
  return [q(tw[0], KING[f]), q(tw[1], P[f]), q(tw[2], P[f])];
};

// Torre mais fraca de pé, em vida. É ela que decide: quem perde por uma coroa estava a essa distância de empatar.
const weak = tw => Math.min(...tw.filter(x => x > 0));

const FIO = 1000;

// 0 por um fio, 1 por uma torre, 2 atropelo (2 ou mais coroas de diferença), null sem o dado
function ending(b) {
  if (Math.abs(b.c - b.oc) > 1) return 2;
  const w = b.win ? b.tw : b.otw;
  return w ? (weak(w) < FIO ? 0 : 1) : null;
}

// Desempate: as torres dos dois perdem vida juntas até uma cair, então os dois Reis acabam com a mesma vida, abaixo do cheio.
const tiebreak = b =>
  !!b.tw && !!b.otw && Math.abs(b.c - b.oc) === 1 && b.tw[0] === b.otw[0] && !KING.includes(b.tw[0]);

// Vida tirada de um lado, sem contar o que o desempate tirou. Só no nível 15 ou 16, onde a vida cheia é conhecida.
function damage(tw, b, nv, tp) {
  const PRIN = tw && CHEIA[tropa(tw, tp)];
  if (!PRIN || !(nv >= 15)) return null;
  const f = KING.indexOf(tw[0]) === 1 ? 1 : 0;
  const dr = tiebreak(b) ? KING[0] - tw[0] : 0;
  const up = [1, 2].filter(i => tw[i] > 0).length;
  return KING[f] + 2 * PRIN[f] - tw.reduce((a, x) => a + x, 0) - dr * (1 + up);
}

const robbed = b => {
  const a = damage(b.otw, b, b.onv, b.otp);
  const z = damage(b.tw, b, b.nv, b.tp);
  return !b.win && a != null && z != null && a - z >= 1500 ? [a, z] : null;
};

// Quase: perdeu por uma coroa e ele ficou com torre de princesa por um fio, ou você tirou bem mais vida e perdeu igual.
const sobrou = b => (b.otw ? b.otw.slice(1).filter(x => x > 0) : []);
const quase = b =>
  !b.win && b.tw && b.otw && b.oc - b.c === 1 && sobrou(b).length > 0 && (Math.min(...sobrou(b)) < FIO || !!robbed(b));

function endings(a) {
  const f = w => {
    const g = [[], [], []];
    for (const b of a) if (b.tw && b.win === w) g[ending(b)].push(b);
    return g;
  };
  return {
    win: f(true),
    loss: f(false),
    n: a.filter(b => b.tw).length,
    tie: a.filter(tiebreak),
    rob: a.filter(quase),
  };
}

// Reencontros: rivais que apareceram mais de uma vez, em qualquer modo. As rodadas de um mesmo duelo são um encontro só.
function reencontros(a, cla, tags = []) {
  const m = new Map();
  for (const b of a) {
    delete b.enc;
    if (!b.ot && b.m !== 'Amistosa') continue;
    const id = b.ot || 'nome:' + b.o;
    const g = m.get(id) || [];
    const u = g.at(-1);
    if (!g.length) m.set(id, g);
    if (u && b.m === 'Duelo' && u.L[0].m === 'Duelo' && b.ts - u.L.at(-1).ts <= 36e5) u.L.push(b);
    else g.push({ L: [b] });
  }
  const out = [];
  for (const [id, g] of m) {
    if (g.length < 2) continue;
    const L = g.flatMap(x => x.L);
    const b = L.at(-1);
    let w = 0;
    g.forEach((x, i) => {
      const v = x.L.filter(b => b.win).length;
      x.win = v * 2 > x.L.length;
      if (x.win) w++;
      for (const q of x.L) q.enc = [i + 1, id];
    });
    out.push({
      id,
      o: b.o,
      og: b.og,
      ob: b.ob,
      n: g.length,
      w,
      l: g.length - w,
      L,
      amigo: (!!cla && b.og === cla) || tags.includes(b.ot) || L.some(q => q.m === 'Amistosa'),
    });
  }
  return out.sort((x, y) => y.amigo - x.amigo || y.n - x.n || y.L.at(-1).ts - x.L.at(-1).ts);
}

// Partidas jogadas depois de k derrotas seguidas na mesma sessão (até 1 hora de pausa).
function parar(a, k) {
  const out = [];
  let s = 0;
  let on = 0;
  let p = 0;
  for (const b of a) {
    if (!b.t) {
      p = 0;
      continue;
    }
    if (!p || b.ts - p > 36e5) {
      s = 0;
      on = 0;
    }
    p = b.ts;
    if (on) out.push(b);
    s = b.win ? 0 : s + 1;
    if (s >= k) on = 1;
  }
  return out;
}

// Posição na sessão contada dentro do filtro
function posicao(a) {
  let p = 0;
  let n = 0;
  return a.map(b => {
    if (!b.t) return (p = 0);
    n = p && b.ts - p <= 36e5 ? n + 1 : 1;
    p = b.ts;
    return n;
  });
}
