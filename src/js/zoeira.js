// A bandeira de cada jogador e todas as frases. O tom segue a prova: sem prova, a frase admite que pode ser sorte.

// ---- bandeira: desenhada a partir da tag, sempre igual para o mesmo jogador. Azul e vermelho ficam de fora: são vitória e derrota. ----
const hash = t => {
  let h = 2166136261;
  for (const c of String(t)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
};

const TINTAS = [
  ['#d9a521', '#17140f'],
  ['#6f42b8', '#efe8d9'],
  ['#1e7f58', '#e0b23a'],
  ['#efe8d9', '#17140f'],
  ['#b23f92', '#17140f'],
  ['#8c5b2c', '#efe8d9'],
  ['#1a8f8a', '#17140f'],
  ['#7f8f2b', '#efe8d9'],
  ['#6f42b8', '#d9a521'],
  ['#17140f', '#1e9a6c'],
  ['#4c2250', '#e59ac8'],
  ['#efe8d9', '#1a7f7a'],
  ['#d9a521', '#4c2250'],
  ['#2c2a27', '#efe8d9'],
];

const PECAS = [
  'M50 0H100V150H50Z',
  'M0 78L50 34L100 78V110L50 66L0 110Z',
  'M0 0H34L100 100V150H66L0 50Z',
  'M50 0H100V75H50ZM0 75H50V150H0Z',
  'M0 0L50 110L100 0Z',
  'M0 40H100V88H0Z',
  'M0 0H16V150H0ZM84 0H100V150H84ZM0 0H100V14H0Z',
  'M0 0H100V30H0ZM0 60H100V90H0ZM0 120H100V150H0Z',
  'M50 4L96 52L50 100L4 52Z',
  'M0 0H25V150H0ZM50 0H75V150H50Z',
];

let fid = 0;

const colors = seed => {
  const h = hash(seed);
  const [a, b] = TINTAS[h % TINTAS.length];
  const r = (h >>> 12) & 1;
  return { base: r ? b : a, peca: r ? a : b, d: PECAS[(h >>> 6) % PECAS.length] };
};

const flag = (seed, badge, anos = 0) => {
  const { base, peca, d } = colors(seed);
  const id = 'f' + fid++;
  const n = ESCUDOS[badge];
  const y = anos
    ? Array.from({ length: Math.min(anos, 14) }, (_, i) => `<path d="M0 ${10 + i * 8}h9v3h-9z" fill="#fff"/>`).join('')
    : '';
  return html`
    <span class="fg" aria-hidden="true">
      <svg viewBox="0 0 100 150">
        <clipPath id="${id}">
          <path d="M0 0H100V150L50 124L0 150Z"/>
        </clipPath>
        <g clip-path="url(#${id})">
          <path d="M0 0H100V150H0Z" fill="${base}"/>
          <path d="${d}" fill="${peca}"/>
          ${n ? '<circle cx="50" cy="65" r="36" fill="#000" opacity=".5"/>' : ''}
          <path d="M22 0H34L30 150H16ZM62 0H78L84 150H66Z" fill="#000" opacity=".13"/>
          ${y}
        </g>
        <path d="M0 0H100V5H0Z" fill="#f5f0e6"/>
      </svg>
      ${n ? `<img src="arte/b/${n}.webp" alt="" loading="lazy">` : ''}
    </span>`;
};

// ---- zoeira: toda frase sai de um número real. Varia com a quantidade de partidas, não a cada toque. ----
const sorteia = (L, seed) => L[hash(seed) % L.length];

// Vexames: cada um só entra se for verdade nos dados de quem está na tela. Do pior para o mais leve.
// Quem é do topo é zoado pelo excesso; "fraco" só vale abaixo do normal da própria pessoa.
function vexames(a, c, RV = [], AN = analyze(a), nivel = nivelDe(c)) {
  const V = [];
  const add = (ok, t, card) => {
    if (ok) V.push({ t, card });
  };
  const elite = nivel === 'elite';
  const normal = vidaToda(c);
  const r = balanco(a);
  const s = streaks(a);
  for (const [, t] of frasesDeCarreira(c, nivel)) V.push({ t });
  add(s.best >= 7, `${s.best} vitórias seguidas. Nessa hora ninguém reclamou de emparelhamento, né?`);
  const fregues = AN.filter(x => x.ehCarta && x.diff > 0 && x.yes.n >= 6 && x.yes.r >= 0.7 && prova(x)).sort(
    (x, y) => y.sure - x.sure,
  )[0];
  add(
    fregues,
    fregues && `${nomeCarta(fregues.id)}: ${fregues.yes.w} vitórias em ${fregues.yes.n}. O mínimo era mandar flores.`,
    fregues?.id,
  );
  const D = a.filter(b => !b.win);
  const G = a.filter(b => b.win);
  const e = endings(a);
  const max = (L, f) => L.reduce((m, b) => (!m || f(b) > f(m) ? b : m), null);
  const sum = (L, f) => L.reduce((t, b) => t + f(b), 0);
  const vdt = (w, l) => `${w}V ${l}D`;
  // nome de rival só entra se vocês já se enfrentaram mais de uma vez; de quem passou uma vez ninguém lembra
  for (const x of RV.slice(0, 3)) V.push({ t: zoaRival(x), rv: x });
  const dorme = max(
    D.filter(b => ehNumero(b.olk) && b.olk > LARGOU),
    b => b.olk,
  );
  add(
    dorme,
    dorme &&
      sorteia(
        [
          `O rival jogou ${decimal(dorme.olk)} de elixir fora, largado, e você perdeu mesmo assim.`,
          `Já perdeu pra um celular em cima da mesa: ${decimal(dorme.olk)} de elixir vazado do lado de lá.`,
          `O cara vazou ${decimal(dorme.olk)} de elixir e te ganhou. Imagina se ele tivesse jogado.`,
        ],
        dorme.o + dorme.t,
      ),
  );
  const quase = max(
    D.filter(b => b.otw && ending(b) === 0),
    b => -weak(b.otw),
  );
  add(
    quase,
    quase &&
      sorteia(
        [
          `Perdeu com a torre do cara em ${milhar(weak(quase.otw))} de vida. Um espirro resolvia.`,
          `Faltou ${milhar(weak(quase.otw))} de vida pra você ganhar. Pra perder, não faltou nada.`,
          `A torre dele ficou com ${milhar(weak(quase.otw))}. Você ficou com a história pra contar.`,
        ],
        quase.o + quase.t,
      ),
  );
  const ses = lastSession(a);
  const sr = balanco(ses);
  add(ses.length >= 4 && sr.l > sr.w, `Última sessão: ${vdt(sr.w, sr.l)}. Dava pra ter parado bem antes.`);
  const DK = byDeck(a).filter(d => d.n >= 6);
  const dp = DK.length > 1 && DK.reduce((m, d) => (d.r < m.r ? d : m));
  const dr = dp && balanco(a.filter(b => b.fam !== dp.key));
  const dg = dp && guess(dp.r - dr.r, (dp.n * dr.n) / a.length, 0.5);
  add(
    dp && dp.r < 0.5 && dr.r > dp.r && dg.sure >= 0.7,
    dp &&
      `Com ${nomesDecks[dp.key] || 'um dos seus decks'} você faz ${vdt(dp.w, dp.l)}. Com o resto, ${vdt(dr.w, dr.l)}. E continua escolhendo ele.`,
    dp && mainCard(dp.ids),
  );
  // carta e deck só viram vexame se o número aponta para isso além da sorte; com pista fraca, a frase admite
  const M = {};
  for (const b of a) if (b.arq) (M[b.arq] ??= []).push(b);
  const car = Object.entries(M)
    .filter(([, L]) => L.length >= 4)
    .map(([i, L]) => ({ i: +i, ...balanco(L), x: compare(L, a) }))
    .filter(x => x.l >= x.w && x.x.diff < 0 && x.x.sure >= 0.7)
    .sort((x, y) => y.x.sure - x.x.sure)[0];
  if (car) {
    const n = nomeCarta(car.i);
    const x = vdt(car.w, car.l);
    const f = car.x.sure >= 0.88;
    add(1, f ? `${n} aparece e você já sabe o final. ${x}.` : `${x} contra ${n}. Pode ser azar. Pode ser você.`, car.i);
    add(f && c.cargo === 'leader' && c.cla, `Líder do ${c.cla}. Contra ${n}, ${x}. Que exemplo pra tropa.`, car.i);
    add(
      f && c.cargo === 'coLeader' && c.cla,
      `Colíder do ${c.cla}. Contra ${n}, ${x}. Ainda bem que não é o líder.`,
      car.i,
    );
  }
  const pior = AN.filter(
    x => x.ehCarta && x.id !== car?.i && x.diff < 0 && x.yes.n >= 4 && x.yes.l >= x.yes.w && prova(x),
  ).sort((x, y) => y.sure - x.sure);
  if (pior[0]) {
    const x = pior[0];
    const { w, l, n } = x.yes;
    add(
      1,
      prova(x) >= 2
        ? `${nomeCarta(x.id)}: ${plural(l, 'derrota', 'derrotas')} em ${n}. O rival nem precisa jogar a carta, é só mostrar.`
        : l === n
          ? `Enfrentou ${nomeCarta(x.id)} ${n} vezes. Perdeu as ${n}. Pode ser azar. ${n} vezes.`
          : `${nomeCarta(x.id)}: ${plural(l, 'derrota', 'derrotas')} em ${n}. Ainda dá pra chamar de azar, mas anda logo.`,
      x.id,
    );
  }
  if (pior[1] && prova(pior[1]) >= 2) {
    const x = pior[1].yes;
    add(1, `Tem gente com medo de altura. Você tem de ${nomeCarta(pior[1].id)}: ${vdt(x.w, x.l)}.`, pior[1].id);
  }
  const tres = D.filter(b => b.oc === 3).length;
  add(tres >= 2, `Levou três coroas ${tres} vezes. Nem o Rei ficou pra ver.`);
  const rb = e.rob.filter(robbed).at(-1);
  const fio = e.rob.map(b => Math.min(...sobrou(b))).sort((x, y) => x - y)[0];
  add(fio < 600, `A torre dele ficou com ${milhar(fio || 0)} de vida, e você perdeu. Dorme com essa.`);
  const R = rb && robbed(rb);
  add(R, R && `Tirou ${milhar(R[0])} de vida, tomou só ${milhar(R[1])} e perdeu mesmo assim. Isso não é azar, é dom.`);
  const menor = max(
    D.filter(b => ehNumero(b.tr) && ehNumero(b.otr) && b.tr - b.otr >= 100),
    b => b.tr - b.otr,
  );
  add(menor, menor && `Perdeu pra um cara com ${milhar(menor.tr - menor.otr)} ${unidade(menor)} a menos. Ele deve ter printado.`);
  const niv = D.filter(b => ehNumero(b.nv) && ehNumero(b.onv) && b.nv - b.onv >= 0.5);
  add(
    niv.length,
    niv.length === 1
      ? 'Já perdeu com cartas de nível maior que as do rival. Nem com vantagem.'
      : `${niv.length} derrotas com cartas de nível maior que as do rival. Nem com vantagem.`,
  );
  const tur = D.filter(b => {
    const t = towers(b.otw, b.otp);
    return t && t.every(x => x >= 0.999);
  }).length;
  add(
    tur,
    tur === 1
      ? 'Teve derrota em que você não arranhou uma torre. Foi a passeio.'
      : `${tur} derrotas sem arranhar uma torre. Foi a passeio.`,
  );
  add(s.now <= -2, `${-s.now} derrotas seguidas neste exato momento. Fecha o app. O outro.`);
  add(s.worst >= 3 && s.now > -2, `Já perdeu ${s.worst} seguidas. E em cada uma pensou: "agora vai".`);
  const lix = max(
    a.filter(b => ehNumero(b.lk) && b.lk > LARGOU),
    b => b.lk,
  );
  add(
    lix,
    lix &&
      `Jogou ${decimal(lix.lk)} de elixir fora numa partida só. Dava ${Math.floor(lix.lk / 4)} Corredores. Não saiu nenhum.`,
    26000021,
  );
  const tot = sum(
    a.filter(b => ehNumero(b.lk)),
    b => b.lk,
  );
  add(
    tot >= 70,
    `${milhar(Math.round(tot))} de elixir jogados fora em ${a.length} partidas. São ${Math.floor(tot / 7)} P.E.K.K.As que nunca nasceram.`,
    26000004,
  );
  const dd = c.d && Math.round((c.d * 3) / 1440);
  add(!elite && dd >= 2, `${milhar(c.d || 0)} derrotas na vida. A uns 3 minutos cada, são ${dd} dias inteiros só perdendo.`);
  add(
    nivel !== 'forte' && !elite && c.ms?.length >= 3,
    sorteia(
      [
        `${c.ms?.length} cartas com maestria no máximo. Agora só falta o jogador.`,
        `Maestria no máximo em ${c.ms?.length} cartas. As cartas aprenderam mais que você.`,
      ],
      c.b + 'm',
    ),
  );
  add(
    !elite && nivel !== 'forte' && c.anos >= 5,
    sorteia(
      [`${c.anos} anos de jogo. Tem criança que nasceu depois e já te ganha.`, `${c.anos} anos treinando pra isso.`],
      c.b + 'a',
    ),
  );
  add(
    !elite && c.anos <= 2 && c.d > 1000,
    `${plural(c.anos || 0, 'ano', 'anos')} de conta e ${milhar(c.d || 0)} derrotas. São ${Math.round(c.d / c.dias)} por dia. Todo dia.`,
  );
  const db = c.b && Math.round((c.b * 3) / 1440);
  add(
    db >= 7,
    sorteia(
      [
        `${milhar(c.b || 0)} batalhas. São uns ${db} dias da sua vida olhando pra uma ponte.`,
        `${db} dias inteiros dentro da arena, somando tudo. Dava pra ter aprendido violão.`,
      ],
      c.b + 'b',
    ),
  );
  const tl = AN.find(x => x.id === 'tilt');
  const mad = AN.find(x => x.id === 'madrugada');
  const mar = AN.find(x => x.id === 'maratona');
  add(
    tl && tl.yes.n >= 8 && tl.diff < 0 && tl.sure >= 0.7,
    tl &&
      `Depois de perder, você ganha só ${porcento(tl.yes.r)} da próxima. Depois de ganhar, ${porcento(tl.no.r)}. Vai beber uma água.`,
  );
  add(
    mar && mar.yes.n >= 8 && mar.diff < 0 && mar.sure >= 0.7,
    mar && `Da sexta partida seguida em diante: ${vdt(mar.yes.w, mar.yes.l)}. O dedo continua, a cabeça foi dormir.`,
  );
  const nt = a.filter(b => b.t && new Date(b.ts).getHours() < 6);
  const nr = balanco(nt);
  add(
    nt.length >= 6 && mad && mad.diff < 0 && mad.sure >= 0.7,
    `De madrugada você faz ${vdt(nr.w, nr.l)}. Perdeu a partida e o sono.`,
  );
  add(nt.length >= 5 && nr.l < nr.w, `${nt.length} partidas de madrugada. O despertador vai cobrar.`);
  const mp = Math.max(0, ...a.map(b => b.pos || 0));
  add(mp >= 10, `${mp} partidas numa sentada só. A cadeira pediu demissão.`);
  const F = byDeck(a);
  add(
    a.length >= 15 && F[0].n / a.length >= 0.7,
    `${porcento(F[0]?.n / a.length)} das partidas com o mesmo deck. Coragem de trocar também é habilidade.`,
  );
  add(!elite && F.length >= 5, `${F.length} decks diferentes. E o problema continua sendo o mesmo em todos.`);
  add(
    c.des >= 9 && c.des < 12,
    `Seu recorde em desafio é ${c.des} vitórias. O máximo é 12. Sempre falta um pouquinho, né?`,
  );
  add(c.des === 0, 'Zero vitórias em desafio na vida. Zero. Nem por engano.');
  add(
    c.cla && c.doa != null && c.doa < 1000 && c.anos,
    `${milhar(c.doa || 0)} cartas doadas na vida. O ${c.cla} te mantém por educação.`,
  );
  add(
    c.emo >= 60,
    sorteia(
      [
        `${c.emo} emotes na coleção. Nenhum deles defende torre.`,
        `${c.emo} emotes. Pelo menos na provocação você tá preparado.`,
      ],
      c.b + 'e',
    ),
  );
  const ult = a.filter(b => b.m === 'Troféus' && ehNumero(b.tr) && ehNumero(b.dt)).at(-1);
  const ag = ult && ult.tr + ult.dt;
  add(
    ag && c.rec - ag >= 200,
    `Recorde de ${milhar(c.rec || 0)} troféus. Hoje tem ${milhar(ag || 0)}. Envelheceu mal.`,
  );
  const lar = G.filter(b => ehNumero(b.olk) && b.olk > LARGOU).length;
  add(lar >= 2, `${lar} das suas vitórias foram com o rival largado. Doce de criança também conta.`);
  add(
    e.win[0].length >= 3,
    `${e.win[0].length} vitórias com a torre pedindo socorro. Você chama de controle, eu chamo de susto.`,
  );
  // pesado só quando está abaixo do que a própria pessoa costuma fazer
  add(
    r.n >= 15 && normal != null && r.r < normal - 0.06,
    `Na vida você ganha ${porcento(normal)}. Nestas ${r.n}, ${porcento(r.r)}. Emprestou o celular pra quem?`,
  );
  add(
    !elite && r.n >= 15 && r.r < 0.47 && (normal == null || r.r < normal - 0.03),
    `${porcento(r.r)} de vitória em ${r.n} partidas. Tem gente que te chama de sobremesa.`,
  );
  add(
    !elite && r.n >= 15 && r.r >= 0.47 && r.r < 0.57,
    `${porcento(r.r)} de vitória em ${r.n} partidas. Uma moeda faz quase isso e não gasta bateria.`,
  );
  add(
    r.n >= 15 && r.r >= 0.62,
    elite
      ? `${porcento(r.r)} de vitória em ${r.n} partidas. Deixa um pouco pros outros.`
      : `${porcento(r.r)} de vitória em ${r.n} partidas. Ou você joga muito, ou o jogo tá com pena.`,
  );
  const us = new Set(a.flatMap(b => b.md)).size;
  add(
    c.col >= 100 && a.length >= 20 && us <= c.col * 0.4,
    `${c.col} cartas na coleção. Nas últimas ${a.length} partidas você usou ${us}. O resto é decoração.`,
  );
  const nl = mean(a.filter(b => ehNumero(b.nv) && ehNumero(b.onv)).map(b => b.nv - b.onv));
  add(
    !elite && c.mx >= 25 && r.r < 0.55 && a.length >= 20 && nl >= -0.05,
    `${c.mx} cartas no nível máximo e ${porcento(r.r)} de vitória. O problema não era o nível.`,
  );
  add(c.cn >= 10 && c.cd > c.cn * 0.7, `${c.cd}º de ${c.cn} em doações no ${c.cla} esta semana. O clã é de quem?`);
  const fz = (seasonStart(seasonStart(Date.now()) + 36 * 864e5) - Date.now()) / 864e5;
  add(
    c.lga < c.lgp && fz > 0 && fz <= 7,
    `Faltam ${Math.ceil(fz)} dias de temporada. Na passada você fechou na liga ${c.lgp}. Agora tá na ${c.lga}. Boa sorte.`,
  );
  const pr = parar(a, 2);
  const pp = balanco(pr);
  add(
    pp.n >= 6 && pp.l - pp.w >= 2,
    `Depois de duas derrotas seguidas, você insistiu: ${vdt(pp.w, pp.l)}. O botão de fechar é de graça.`,
  );
  add(s.now >= 3, `${s.now} vitórias seguidas. Aproveita, porque isso não costuma ser você.`);
  if (!V.length) add(1, `${plural(r.n, 'partida', 'partidas')} aqui. Ainda tô juntando prova contra você.`);
  return V;
}

// o que conta como cada caso, dito como se a pessoa nunca tivesse visto
const OQUE_E = {
  barato: 'O rival leva no deck um feitiço de até 2 de elixir.',
  barato2: 'O rival leva no deck dois ou mais feitiços de até 2 de elixir.',
  caro: 'O rival leva no deck um feitiço de 4 ou mais de elixir.',
  construcao: 'O rival leva no deck qualquer construção.',
  tanque: 'O rival leva no deck uma tropa ou construção de 6 ou mais de elixir.',
  rapido: 'O deck do rival custa em média até 3,3 de elixir.',
  lento: 'O deck do rival custa em média 4 ou mais de elixir.',
  nivel: 'As cartas do rival são de nível maior que as suas.',
  espelho: 'O rival joga com a mesma carta principal que você.',
  torre: 'O rival não usa a Princesa da Torre.',
  tilt: 'A partida logo depois de uma derrota.',
  trocou: 'Você perdeu, trocou de deck e jogou de novo.',
  pressa: 'Você perdeu e entrou na próxima quase na hora.',
  maratona: 'Da sexta partida seguida em diante, sem parar.',
  madrugada: 'Partidas entre meia-noite e 6 da manhã.',
};

const NOME_DO_CASO = {
  barato2: 'Dois feitiços de 2',
  barato: 'Feitiço de 2',
  caro: 'Feitiço caro',
  lento: 'Deck pesado',
  rapido: 'Deck rápido',
  tanque: 'Tanque grande',
  construcao: 'Construção',
  nivel: 'Nível maior que o seu',
  espelho: 'O seu próprio deck',
  torre: 'Torre diferente',
  tilt: 'Logo depois de perder',
  trocou: 'Trocar de deck',
  pressa: 'Voltar correndo',
  maratona: 'Da 6ª partida em diante',
  madrugada: 'De madrugada',
};

const nomeDoCaso = x => (x.ehCarta ? nomeCarta(x.id) : NOME_DO_CASO[x.id] || x.nome);

const ehHabito = x => x.fase === 'voce';

// de quem são os decks que levam este feitiço
const donosDe = x => {
  const m = {};
  for (const b of x.list) if (b.arq && b.arq !== x.id) (m[b.arq] ??= []).push(b);
  return Object.entries(m)
    .map(([i, L]) => ({ id: +i, ...balanco(L) }))
    .filter(d => d.n >= 2);
};

const quemTePega = x => donosDe(x).filter(d => d.l > d.w).sort((a, b) => b.l - b.w - (a.l - a.w) || b.n - a.n)[0];

function zoaPadrao(x, bad) {
  const C = x.ehCarta ? nomeCarta(x.id) : '';
  const { w, l, n } = x.yes;
  // com prova, os tipos de deck e os hábitos têm frase própria
  const B = {
    barato: 'Um feitiço de 2 de elixir. Dois. É isso que tá te tirando do sério.',
    barato2: 'Dois feitiços de 2 de elixir no deck dele e você já vai pra casa.',
    caro: 'Vê um feitiço caro e desaba junto com a torre.',
    construcao: 'Uma construção parada no meio da arena. Parada. E ela ganha.',
    tanque: 'Aparece um grandão e você lembra que tem compromisso.',
    rapido: 'Deck rápido na sua frente e você fica assistindo.',
    lento: 'Deck lento, pesado, previsível. E te ganha.',
    nivel: 'As cartas dele são de nível maior. Essa eu deixo você reclamar.',
    tilt: 'Perdeu uma, já entrega a próxima junto. Combo.',
    maratona: 'Da sexta em diante quem joga é o seu dedo, sem você.',
    madrugada: 'De madrugada sua conta vira doação.',
    espelho: 'Contra o seu próprio deck você apanha. O deck é bom, então.',
    trocou: 'Perde, culpa o deck, troca e perde de novo. Não era o deck.',
    pressa: 'Perde e já aperta de novo. Com raiva, e com o mesmo resultado.',
    torre: 'Nem a torre do cara é a normal, e você não se adaptou.',
  };
  const G = {
    barato: 'Feitiço de 2 não te assusta. Só o resto.',
    barato2: 'Dois feitiços de 2 do outro lado e você janta.',
    caro: 'O cara guarda elixir pro feitiço grande e você guarda a vitória.',
    construcao: 'Construção do rival pra você é decoração.',
    tanque: 'Quanto maior o bicho, mais bonito o tombo.',
    rapido: 'Deck rápido? Rápido pra perder.',
    lento: 'Deck pesado você derruba antes de ele acordar.',
    nivel: 'Nível maior que o seu e apanha igual. Respeito.',
    tilt: 'Perder te deixa com raiva, e com raiva você presta.',
    maratona: 'Você só esquenta na sexta. Motor a diesel.',
    madrugada: 'De madrugada você vira gente.',
    espelho: 'Contra o seu próprio deck você ganha. Você joga ele melhor que os outros. Dói dizer isso.',
    trocou: 'Perdeu, trocou de deck e ganhou. Talvez a culpa fosse dele mesmo.',
    pressa: 'Perde e volta na hora, com sangue no olho. E funciona.',
    torre: 'Torre diferentona do outro lado. Caiu igual.',
  };
  const pv = prova(x);
  const perdeu = `${plural(l, 'derrota', 'derrotas')} em ${n}`;
  const ganhou = `${plural(w, 'vitória', 'vitórias')} em ${n}`;
  const q = x.ehCarta ? C : nomeDoCaso(x);
  const mau = bad && l > w;
  // nome no plural pede verbo no plural: "Bárbaros entram"
  const s = (um, varios) => (/^\S+s( |$)/.test(C) ? varios : um);
  // no mural, cada uma pega a próxima frase da lista, para não repetir
  const diz = L => (x.vez == null ? sorteia(L, x.id + n) : L[x.vez % L.length]);
  if (!bad && x.yes.r < 0.5) return `É o melhor que você tem, e nem assim passa da metade: ${porcento(x.yes.r)}.`;
  // a frase forte só sai quando o número sustenta: ganhar 57% não é apanhar
  if (bad && !mau)
    return diz([
      `${q}: você ganha, mas suando. ${porcento(x.yes.r)} aqui, ${porcento(x.no.r)} no resto.`,
      `${q} e você cai de ${porcento(x.no.r)} pra ${porcento(x.yes.r)}. Ninguém viu. A gente viu.`,
      `${q}: dá pra ganhar, não dá pra se gabar. ${porcento(x.yes.r)}, contra ${porcento(x.no.r)} no resto.`,
      `${q}: você ganha e sai precisando de um abraço. ${porcento(x.yes.r)}, e no resto ${porcento(x.no.r)}.`,
    ]);
  // feitiço não ganha partida sozinho: a frase vai atrás de quem joga com ele
  if (mau && x.ehCarta && isSpell(x.id) && pv < 3) {
    const d = quemTePega(x);
    const quem = d && nomeCarta(d.id);
    return d
      ? diz([
          `${C} é só cúmplice. O problema atende por ${quem}: ${d.l} a ${d.w} pra ele.`,
          `Não é ${C}. É ${quem} com ${C}: você perde de ${d.l} a ${d.w}.`,
        ])
      : `Ninguém tem medo de ${C}. Mas quem joga com isso já te ganhou ${l} de ${n}.`;
  }
  if (bad) {
    if (!pv) return diz([`${perdeu}. Ainda dá pra chamar de azar.`, `${perdeu}. Cedo pra te acusar, mas tô de olho.`]);
    if (x.ehCarta)
      return diz([
        `${C} ${s('entra', 'entram')} na arena e você já procura a saída. ${perdeu}.`,
        `${C}: ${perdeu}. Coincidência tem limite.`,
        `Tem gente com medo de barata. Você tem medo de ${C}. ${perdeu}.`,
        `${C} ${s('te viu e sorriu', 'te viram e sorriram')}. ${perdeu}.`,
        `${C} nem ${s('bate', 'batem')} na porta. Já ${s('tem', 'têm')} a chave. ${perdeu}.`,
      ]);
    if (pv >= 2 && B[x.id]) return B[x.id];
    return ehHabito(x)
      ? diz([`${q}, é você contra você, e você perde. ${perdeu}.`, `${q}: ${perdeu}. O rival nem precisou se esforçar.`])
      : diz([`${q} do outro lado e o plano some. ${perdeu}.`, `${q}: ${perdeu}. Tem cheiro de trauma.`]);
  }
  if (!pv) return `${ganhou}. Pode ser só sorte. Aproveita.`;
  if (x.ehCarta)
    return diz([
      `${C}? Pode mandar mais. ${ganhou}.`,
      `${C}: ${ganhou}. Devia ser proibido te enfrentar com isso.`,
      `Alguém ainda usa ${C} contra você. Coragem. ${ganhou}.`,
      `${C} do outro lado e você já respira melhor. ${ganhou}.`,
      `${ganhou} contra ${C}. O mínimo era mandar flores.`,
    ]);
  if (pv >= 2 && G[x.id]) return G[x.id];
  return ehHabito(x)
    ? `${q}, você rende: ${ganhou}. Ninguém entende, mas funciona.`
    : diz([`${q} do outro lado e você agradece. ${ganhou}.`, `${q}: ${ganhou}. Obrigado pela visita.`]);
}

const zoaFator = x =>
  x.state === 'nada'
    ? sorteia(
        [
          'Com ou sem isso, você rende igual. Procura outra desculpa.',
          'Não muda nada. O problema continua sendo você.',
          'Testado e reprovado. Essa não cola mais.',
        ],
        x.id,
      )
    : x.state === 'ruim'
      ? sorteia(['Tá bom, essa é verdade. Pode reclamar.', 'Confirmado: isso te atrapalha mesmo.'], x.id)
      : sorteia(
          ['Confirmado: isso te favorece. Finge que foi habilidade.', 'Aqui os números te elogiam. Eu não.'],
          x.id,
        );

const zoaFim = (e, W, D) => {
  const f = e.loss[0].length;
  const a = e.loss[2].length;
  const g = e.win[2].length;
  const h = e.win[0].length;
  return D >= 8 && a / D >= 0.4
    ? 'Quando perde, perde com gosto'
    : D >= 8 && f / D >= 0.4
      ? 'Perde por pouco. Perde, mas por pouco'
      : W >= 8 && g / W >= 0.35
        ? 'Quando ganha, humilha'
        : W >= 8 && h / W >= 0.4
          ? 'Ganha no sufoco, mas ganha'
          : 'Como a cortina fecha';
};

function zoaPartida(b) {
  const p = b.o + b.t;
  const e = ending(b);
  const me = towers(b.tw, b.tp);
  const he = towers(b.otw, b.otp);
  const intact = t => t && t.every(x => x >= 0.999);
  if (b.win) {
    if (b.c === 3 && !b.oc)
      return sorteia(
        ['Três a zero. Ele tá até agora procurando o controle.', 'Três a zero. Teve clã saindo do clã.'],
        p,
      );
    if (e === 0)
      return `${tiebreak(b) ? 'Foi pro desempate e sobrou' : 'Sobrou'} ${milhar(weak(b.tw))} de vida na sua torre mais fraca. Mais um feitiço e era você chorando.`;
    if (intact(me)) return 'Nem um arranhão nas suas torres. Quem é você?';
    if (b.oc) return 'Trocou torre e saiu na frente. Teve emoção, teve sofrimento.';
    return sorteia(['Trabalho limpo. Estranho, mas limpo.', 'Ganhou. Tira print.'], p);
  }
  if (b.oc === 3 && !b.c)
    return sorteia(['Três coroas na cabeça. Essa eu fingiria que não vi.', 'Foi rápido e doeu. Três coroas.'], p);
  const r = robbed(b);
  if (r) return `Você tirou ${milhar(r[0])} de vida, ele tirou ${milhar(r[1])}. E ele ganhou. Clash.`;
  if (e === 0)
    return `${tiebreak(b) ? 'Perdeu no desempate. ' : ''}A torre dele ficou com ${milhar(weak(b.otw))} de vida. Faltou um tiquinho. Sempre falta.`;
  if (intact(he)) return 'Não encostou numa torre dele. Foi só assistir.';
  if (ehNumero(b.lk) && b.lk > LARGOU) return `Vazou ${decimal(b.lk)} de elixir. Foi buscar água e não voltou.`;
  if (ehNumero(b.lk) && ehNumero(b.olk) && b.lk >= 5 && b.lk > b.olk)
    return `Vazou ${decimal(b.lk)} de elixir. Dava pra outro deck.`;
  if (b.c) return `Derrubou ${b.c === 1 ? 'uma' : 'duas'}, perdeu mais. Matemática cruel.`;
  return sorteia(['Aconteceu. De novo.', 'O rival agradece os troféus.'], p);
}

// mudança de aproveitamento de antes para depois de um balanceamento
function zoaPatch(a, z, k, own) {
  const d = Math.round((z.r - a.r) * 100);
  const few = Math.min(a.n, z.n) < 8 ? ' Com tão pouca partida, ainda é só pista.' : '';
  if (Math.abs(d) < 5) {
    const n = a.n + z.n;
    return semEfeito({ diff: z.r - a.r, margem: margem((a.n * z.n) / n, (a.w + z.w + 1) / (n + 2)) })
      ? 'Mudaram a carta e pra você não mudou nada.'
      : 'Quase igual até aqui. Ainda não dá pra saber se mudou alguma coisa.' + few;
  }
  const up = d > 0;
  const t = `Desde então você ganha ${Math.abs(d)} pontos ${up ? 'a mais' : 'a menos'}.`;
  return (
    t +
    (own
      ? up
        ? k < 0
          ? ' Enfraqueceram e você melhorou. Explica essa.'
          : ' Agradece à Supercell.'
        : k > 0
          ? ' Fortaleceram a sua carta e você piorou. Parabéns.'
          : ' Tiraram a sua muleta.'
      : up
        ? ' Obrigado pelo presente, Supercell.'
        : ' Pode xingar o balanceamento.') +
    few
  );
}

// quem você já enfrentou mais de uma vez
const zoaRival = x => {
  const o = [...String(x.o)].slice(0, 18).join('').trim().replace(/ /g, '\u00a0');
  const { w, l, n } = x;
  const v = n === 2 ? 'duas vezes' : n + ' vezes';
  const p = w > l ? `${w} a ${l}` : `${l} a ${w}`;
  const s = x.id + n;
  if (x.amigo)
    return w > l
      ? sorteia(
          [
            `${o} é da casa e apanha igual: ${p} pra você. Manda isso no clã.`,
            `${p} em cima de ${o}. Amizade é amizade, torre à parte.`,
          ],
          s,
        )
      : l > w
        ? sorteia(
            [
              `${o} é da casa e manda em você: ${p}. Constrangedor no chat.`,
              `${p} pra ${o}. E você ainda vai ter que ver ele no clã amanhã.`,
            ],
            s,
          )
        : `${o} e você: ${p}. O clã inteiro esperando o desempate.`;
  if (!w)
    return sorteia(
      [
        `Encontrou ${o} ${v} e perdeu todas. Já pode chamar de pai.`,
        `${o} te achou ${v}. Ganhou todas. Coincidência é que não é.`,
      ],
      s,
    );
  if (!l)
    return sorteia(
      [
        `${o} cruzou com você ${v} e não levou uma. Freguês.`,
        `Enfrentou ${o} ${v}. Ganhou todas. Ele já te reconhece pelo medo.`,
      ],
      s,
    );
  return w > l
    ? `${o} insiste em voltar: ${p} pra você.`
    : l > w
      ? `${o} de novo. ${p} pra ele. Virou rotina.`
      : `${o} e você: ${p}. Isso pede desempate.`;
};

// você contra um jogador específico, pela carreira
const zoaVersus = (x, y, o, s) =>
  x == null || y == null
    ? `${o} de um lado, você do outro.`
    : y - x >= 0.08
      ? sorteia(
          [
            `${o} ganha ${porcento(y)} na vida. Você, ${porcento(x)}. Pega um banquinho e assiste.`,
            `${porcento(x)} contra ${porcento(y)} na carreira. ${o} nem sabe que você existe.`,
            `Na carreira, ${porcento(y)} a ${porcento(x)} pra ${o}. O sonho é livre.`,
          ],
          s,
        )
      : x - y >= 0.08
        ? sorteia(
            [
              `${porcento(x)} contra ${porcento(y)} na carreira. Pode contar vantagem, mas confere o nível dos rivais.`,
              `Na carreira você ganha mais que ${o}: ${porcento(x)} a ${porcento(y)}. Tira print.`,
            ],
            s,
          )
        : `${porcento(x)} você, ${porcento(y)} ${o}. Tão perto que dá briga.`;
