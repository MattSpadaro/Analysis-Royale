// Imagens para mandar aos amigos e a folha que mostra a prévia.

// ---- imagens para compartilhar: desenhadas no aparelho, 1080 x 1350 ----
const LARGURA = 1080;

const ALTURA = 1350;
const cvar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const imagens = {};

const imagem = u =>
  (imagens[u] ??= new Promise(r => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => r(i);
    i.onerror = () => r(null);
    i.src = u;
    setTimeout(() => r(null), 4000);
  }));

function board(cx = 0.6) {
  const c = document.createElement('canvas');
  c.width = LARGURA;
  c.height = ALTURA;
  const x = c.getContext('2d');
  x.fillStyle = '#000';
  x.fillRect(0, 0, LARGURA, ALTURA);
  const g = x.createLinearGradient(0, 0, 0, ALTURA);
  g.addColorStop(0, '#332c21');
  g.addColorStop(0.9, '#000');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(LARGURA * cx, 0);
  x.lineTo(LARGURA * (cx + 0.18), 0);
  x.lineTo(LARGURA * (cx + 0.6), ALTURA);
  x.lineTo(LARGURA * (cx - 0.65), ALTURA);
  x.fill();
  return [c, x];
}

// o Safari ignora a largura da fonte dentro de imagens: a condensada entra como família própria
let estreita;

const condensada = () =>
  (estreita ??= (async () => {
    const css = await (
      await fetch('https://fonts.googleapis.com/css2?family=Anybody:wdth,wght@75,800..900&display=swap')
    ).text();
    await Promise.all(
      css
        .split('@font-face')
        .slice(1)
        .map(async b => {
          const u = b.match(/url\(([^)]+)\)/)?.[1];
          const r = b.match(/unicode-range:([^;]+)/)?.[1];
          if (u)
            document.fonts.add(
              await new FontFace('AnybodyC', `url(${u})`, {
                weight: '800 900',
                ...(r && { unicodeRange: r.trim() }),
              }).load(),
            );
        }),
    );
  })().catch(() => {}));

const face = (x, s, w, st, fam) => {
  x.font = `${w} ${s}px ${st === 'condensed' && fam === 'Anybody' ? 'AnybodyC, ' : ''}${fam}, Archivo, sans-serif`;
  try {
    x.fontStretch = st;
  } catch {}
};

function text(
  x,
  t,
  px,
  py,
  size,
  { w = 800, color = cvar('--ink'), st = 'condensed', align = 'left', max = 0, fam = 'Anybody' } = {},
) {
  x.fillStyle = color;
  x.textAlign = align;
  face(x, size, w, st, fam);
  if (max) {
    const m = x.measureText(t).width;
    if (m > max) face(x, (size * max) / m, w, st, fam);
  }
  x.fillText(t, px, py);
  return x.measureText(t).width;
}

const quebra = (x, t, max) => {
  const L = [];
  let l = '';
  for (const w of t.split(' ')) {
    const n = l ? l + ' ' + w : w;
    if (l && x.measureText(n).width > max) {
      L.push(l);
      l = w;
    } else l = n;
  }
  L.push(l);
  return L;
};

// a maior letra em que a frase cabe na caixa
function cartaz(
  x,
  t,
  px,
  py,
  W,
  H,
  { max = 150, w = 900, st = 'condensed', fam = 'Anybody', lh = 1.02, base = 0, align = 'left', color } = {},
) {
  let s = max;
  let L;
  for (; s > 30; s -= 3) {
    face(x, s, w, st, fam);
    L = quebra(x, t, W);
    if (L.length * s * lh <= H && L.every(l => x.measureText(l).width <= W)) break;
  }
  face(x, s, w, st, fam);
  if (L.length > 1)
    for (let q = W * 0.97; q > W * 0.5; q *= 0.97) {
      const M = quebra(x, t, q);
      if (M.length > L.length) break;
      L = M;
    }
  const h = L.length * s * lh;
  const y = base ? py + H - h : py;
  L.forEach((l, i) => text(x, l, px, y + s * 0.82 + i * s * lh, s, { w, st, fam, align, color }));
  return h;
}

async function banner(x, px, py, w, seed, badge, anos = 0) {
  const k = w / 100;
  const { base, peca, d } = colors(seed);
  const n = ESCUDOS[badge];
  x.save();
  x.translate(px, py);
  x.scale(k, k);
  const out = new Path2D('M0 0H100V150L50 124L0 150Z');
  x.save();
  x.clip(out);
  x.fillStyle = base;
  x.fillRect(0, 0, 100, 150);
  x.fillStyle = peca;
  x.fill(new Path2D(d));
  if (n) {
    x.fillStyle = '#00000080';
    x.beginPath();
    x.arc(50, 65, 36, 0, 7);
    x.fill();
  }
  x.fillStyle = '#00000021';
  x.fill(new Path2D('M22 0H34L30 150H16ZM62 0H78L84 150H66Z'));
  x.fillStyle = '#fff';
  for (let i = 0; i < Math.min(anos, 14); i++) x.fillRect(0, 10 + i * 8, 9, 3);
  x.restore();
  x.fillStyle = '#f5f0e6';
  x.fillRect(0, 0, 100, 5);
  if (n) {
    const i = await imagem(`arte/b/${n}.webp`);
    if (i) {
      const s = Math.min(58 / i.width, 58 / i.height);
      x.drawImage(i, 50 - (i.width * s) / 2, 65 - (i.height * s) / 2, i.width * s, i.height * s);
    }
  }
  x.restore();
}

const TEXTO_COMUM = { w: 600, fam: 'Archivo', st: 'normal' };
const textoApagado = () => ({ ...TEXTO_COMUM, color: cvar('--mut') });

const foot = x => {
  x.fillStyle = '#3a352c';
  x.fillRect(60, ALTURA - 112, LARGURA - 120, 2);
  text(x, 'Analysis Royale', 60, ALTURA - 58, 34, { w: 900 });
  text(x, 'mattspadaro.github.io/Analysis-Royale', LARGURA - 60, ALTURA - 60, 26, {
    ...textoApagado(),
    align: 'right',
  });
};

// arte grande quando existe; se não, o recorte da folha de cartas do site
async function card(x, i, px, py, w, v = 0) {
  const h = w * 1.2;
  const n = 'arte/c/' + slugCarta(CARDS[i]?.[0] || '');
  const U =
    SPRITE.m[i] == null
      ? [v && `data/arte/${i}-${v}.png`, `data/arte/${i}-0.png`]
      : [v && ARTE_PROPRIA[i]?.[v], v && n + (v === 2 ? '-hero' : '-ev1') + '.webp', n + '.webp'];
  for (const u of U) {
    const a = u && (await imagem(u));
    if (a) {
      const q = Math.min(w / a.width, h / a.height) * (SPRITE.m[i] == null ? 1.22 : 1);
      const W = a.width * q;
      const H = a.height * q;
      x.drawImage(a, px + (w - W) / 2, py + (h - H) / 2, W, H);
      return h;
    }
  }
  const j = SPRITE.m[i];
  const s = j != null && (await imagem('cards.webp'));
  if (!s) {
    x.fillStyle = cvar('--off');
    x.fillRect(px, py, w, h);
    cartaz(x, nomeCarta(i), px + 10, py + h * 0.3, w - 20, h * 0.5, { max: 40, w: 700, fam: 'Archivo', st: 'normal' });
    return h;
  }
  const sw = s.width / SPRITE.n;
  const sh = s.height / SPRITE.rows;
  x.drawImage(s, (j % SPRITE.n) * sw, Math.floor(j / SPRITE.n) * sh, sw, sh, px, py, w, (w * sh) / sw);
  return h;
}

const deckTo = async (x, ids, px, py, w, gap, e, cols = 4) => {
  await Promise.all(
    ids.map((i, j) => card(x, i, px + (j % cols) * (w + gap), py + Math.floor(j / cols) * (w * 1.2 + gap), w, e?.[i])),
  );
};

const placarNaImagem = (x, w, l, px, py, s, align = 'left') => {
  const a = `${w}V`;
  const b = `${l}D`;
  face(x, s, 800, 'condensed', 'Anybody');
  const A = x.measureText(a).width;
  const g = s * 0.3;
  const B = x.measureText(b).width;
  const x0 = align === 'left' ? px : align === 'right' ? px - A - g - B : px - (A + g + B) / 2;
  text(x, a, x0, py, s, { color: cvar('--win') });
  text(x, b, x0 + A + g, py, s, { color: cvar('--los') });
};

async function topo(x, fw = 230) {
  const p = perfil || {};
  await banner(x, 60, 0, fw, CONTA.tag, p.esc, p.anos);
  const l = 60 + fw + 40;
  const W = LARGURA - l - 60;
  text(x, CONTA.nome, l, 150, 92, { w: 900, st: 'normal', max: W });
  if (p.cla) text(x, p.cla, l + 2, 206, 34, { ...textoApagado(), max: W });
}

async function drawVexame(v) {
  if (v.rv) return drawRival(v.rv);
  const [c, x] = board();
  await topo(x);
  if (v.card) await card(x, v.card, LARGURA - 60 - 190, 262, 190);
  cartaz(x, v.t, 58, 540, LARGURA - 116, ALTURA - 540 - 160, { max: 168, base: 1 });
  foot(x);
  return c;
}

async function drawPlacar() {
  const [c, x] = board();
  const r = balanco(atuais);
  const l = atuais.slice(-50);
  const s = (LARGURA - 120 - 24 * 7) / 25;
  await topo(x);
  const n = text(x, String(Math.round(r.r * 100)), 48, 790, 480, { w: 900 });
  text(x, '%', 58 + n, 790, 220, { w: 900 });
  placarNaImagem(x, r.w, r.l, 60, 910, 96);
  text(
    x,
    plural(r.n, 'partida', 'partidas') + ($('fdot').hidden ? '' : '. ' + $('upd').textContent + '.'),
    60,
    972,
    34,
    { ...textoApagado(), max: LARGURA - 120 },
  );
  l.forEach((b, i) => {
    x.fillStyle = cvar(b.win ? '--win' : '--los');
    x.fillRect(60 + (i % 25) * (s + 7), 1040 + Math.floor(i / 25) * (s + 7), s, s);
  });
  text(
    x,
    l.length < r.n
      ? `As últimas ${l.length}, da mais antiga pra mais nova`
      : 'Uma por uma, da mais antiga pra mais nova',
    60,
    1040 + Math.ceil(l.length / 25) * (s + 7) + 36,
    28,
    textoApagado(),
  );
  foot(x);
  return c;
}

async function drawDeck(d) {
  const [c, x] = board();
  await topo(x, 170);
  const w = (LARGURA - 120 - 3 * 18) / 4;
  cartaz(x, nomesDecks[d.key] || 'Meu deck', 58, 290, 600, 170, { max: 84, base: 1 });
  text(x, porcento(d.r), LARGURA - 60, 455, 170, { w: 900, align: 'right' });
  await deckTo(x, d.ids, 60, 500, w, 18, atuais.filter(b => b.fam === d.key && b.me).at(-1)?.me);
  placarNaImagem(x, d.w, d.l, 60, 1190, 72);
  text(x, `custo médio ${decimal(avgCost(d.ids))}`, LARGURA - 60, 1186, 34, { ...textoApagado(), align: 'right' });
  foot(x);
  return c;
}

async function drawRival(r) {
  const [c, x] = board(0.41);
  const p = perfil || {};
  await banner(x, 60, 0, 330, CONTA.tag, p.esc, p.anos);
  await banner(x, LARGURA - 390, 0, 330, r.id, r.ob);
  text(x, CONTA.nome, 225, 565, 46, { ...TEXTO_COMUM, w: 700, align: 'center', max: 400 });
  text(x, r.o, LARGURA - 225, 565, 46, { ...TEXTO_COMUM, w: 700, align: 'center', max: 400 });
  for (const [t, cx] of [
    [p.cla, 225],
    [r.og, LARGURA - 225],
  ])
    if (t) text(x, t, cx, 612, 30, { ...textoApagado(), align: 'center', max: 400 });
  text(x, `${r.w}–${r.l}`, LARGURA / 2, 890, 330, { w: 900, align: 'center' });
  cartaz(x, zoaRival(r), LARGURA / 2, 950, LARGURA - 120, 250, { max: 76, w: 800, align: 'center' });
  foot(x);
  return c;
}

async function drawMatch(b) {
  const [c, x] = board(0.41);
  const col = cvar(b.win ? '--win' : '--los');
  const r = b.enc && rivais.find(r => r.id === b.enc[1]);
  const w = 112;
  const g = 8;
  await topo(x, 170);
  text(x, `${+b.c}–${+b.oc}`, LARGURA / 2, 590, 330, { w: 900, align: 'center', color: col });
  cartaz(x, zoaPartida(b), LARGURA / 2, 640, LARGURA - 120, 200, { max: 72, w: 800, align: 'center' });
  text(x, 'Meu deck', 60, 895, 32, { ...TEXTO_COMUM, w: 700, max: 4 * w });
  text(x, r ? r.o : 'Deck do rival', LARGURA - 60 - 4 * w - 3 * g, 895, 32, { ...TEXTO_COMUM, w: 700, max: 4 * w });
  await deckTo(x, b.md, 60, 920, w, g, b.me);
  await deckTo(x, b.od, LARGURA - 60 - 4 * w - 3 * g, 920, w, g, b.oe);
  foot(x);
  return c;
}

// o cartaz de uma desculpa: o mesmo da página, do tamanho de um story
async function drawCaso(x, lado) {
  const [c, k] = board(0.41);
  const f = arquivoDaFigura(x);
  const im = f && (await imagem(f));
  if (im) {
    const q = Math.min(820 / im.width, 620 / im.height);
    k.drawImage(im, (LARGURA - im.width * q) / 2, 40 + (620 - im.height * q) / 2, im.width * q, im.height * q);
  } else if (x.ehCarta) await card(k, x.id, LARGURA / 2 - 220, 70, 440);
  cartaz(k, zoaPadrao(x, lado === 'contra'), 58, 690, LARGURA - 116, 290, { max: 118, base: 1 });
  placarNaImagem(k, x.yes.w, x.yes.l, 60, 1085, 84);
  text(k, `${porcento(x.yes.r)} aqui, ${porcento(x.no.r)} no resto`, LARGURA - 60, 1082, 34, {
    ...textoApagado(),
    align: 'right',
  });
  const v = Math.ceil(x.yes.n / 48);
  const Q = [
    ...Array(Math.round(x.yes.w / v)).fill('--win'),
    ...Array(Math.round(x.yes.l / v)).fill('--los'),
  ];
  if (x.yes.l > x.yes.w) Q.reverse();
  const s = (LARGURA - 120 - 23 * 7) / 24;
  Q.forEach((cor, i) => {
    k.fillStyle = cvar(cor);
    k.fillRect(60 + (i % 24) * (s + 7), 1118 + Math.floor(i / 24) * (s + 7), s, s);
  });
  text(k, 'de ' + CONTA.nome, LARGURA - 60, ALTURA - 128, 30, { ...textoApagado(), align: 'right', max: 500 });
  foot(k);
  return c;
}

// as três torres de um lado, com a vida que sobrou em cada uma
function torresNaImagem(k, tw, tp, x0, y0, nome) {
  const t = towers(tw, tp);
  const H = [190, 140, 140];
  const X = { 1: 0, 0: 155, 2: 310 };
  for (const i of [1, 0, 2]) {
    const x = x0 + X[i];
    const y = y0 + 190;
    k.fillStyle = cvar('--off');
    k.strokeStyle = cvar('--mut');
    if (t[i]) {
      k.fillRect(x, y - H[i], 130, H[i]);
      const h = H[i] * Math.max(t[i], 0.05);
      k.fillStyle = tw[i] < FIO ? '#e8b23a' : cvar('--ink');
      k.fillRect(x, y - h, 130, h);
    } else {
      k.setLineDash([10, 8]);
      k.lineWidth = 3;
      k.strokeRect(x + 2, y - H[i] + 2, 126, H[i] - 4);
      k.setLineDash([]);
    }
    text(k, t[i] ? milhar(tw[i]) : 'caiu', x + 65, y + 38, 32, { align: 'center', color: tw[i] && tw[i] < FIO ? '#e8b23a' : cvar('--ink') });
  }
  text(k, nome, x0, y0 + 272, 28, textoApagado());
}

async function drawAssalto(L) {
  const [c, k] = board(0.41);
  const im = await imagem('arte/p/bandit.webp');
  if (im) {
    const q = Math.min(860 / im.width, 600 / im.height);
    k.drawImage(im, (LARGURA - im.width * q) / 2, 40 + (600 - im.height * q) / 2, im.width * q, im.height * q);
  }
  const b = L[0];
  cartaz(k, frasedoQuase(b), 58, 650, LARGURA - 116, 250, { max: 104, base: 1 });
  torresNaImagem(k, b.otw, b.otp, 60, 880, 'torres dele');
  torresNaImagem(k, b.tw, b.tp, LARGURA / 2 + 30, 880, 'as minhas');
  text(k, `E eu perdi de ${+b.oc} a ${+b.c}.`, 60, 1216, 34, textoApagado());
  text(k, 'de ' + CONTA.nome, LARGURA - 60, ALTURA - 128, 30, { ...textoApagado(), align: 'right', max: 500 });
  foot(k);
  return c;
}

// retrospectiva: o que a temporada foi até agora, só com o que está guardado
const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

function temporada() {
  const G = byMode(todas, '');
  let ini = seasonStart(Date.now());
  let a = G.filter(b => b.ts >= ini);
  if (a.length < 15) {
    const f = ini;
    ini = seasonStart(ini - 1);
    a = G.filter(b => b.ts >= ini && b.ts < f);
  }
  if (a.length < 15) return null;
  const r = balanco(a);
  const s = streaks(a);
  const D = byDeck(a)[0];
  const m = {};
  for (const b of a) if (b.arq) (m[b.arq] ??= []).push(b);
  const A = Object.entries(m)
    .filter(([, L]) => L.length >= 4)
    .map(([i, L]) => ({ i: +i, ...balanco(L) }));
  const ruim = [...A].sort((x, y) => x.r - y.r || y.n - x.n)[0];
  const bom = [...A].sort((x, y) => y.r - x.r || y.n - x.n)[0];
  const d = new Date(a[0].ts);
  return {
    a,
    r,
    s,
    D,
    ruim: ruim && ruim.l >= ruim.w && ruim.r < r.r ? ruim : null,
    bom: bom && bom !== ruim && bom.r > r.r ? bom : null,
    mes: MESES[new Date(ini).getUTCMonth()],
    desde:
      a[0].ts - ini > 2 * 864e5
        ? `Partidas guardadas desde ${d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}`
        : 'Temporada inteira',
  };
}

async function drawTemporada(T) {
  const [c, x] = board();
  const { r, s, D } = T;
  await topo(x, 170);
  text(x, 'Temporada de ' + T.mes, 58, 350, 92, { w: 900, max: LARGURA - 116 });
  text(x, T.desde + '.', 60, 398, 30, textoApagado());
  text(x, porcento(r.r), 52, 610, 210, { w: 900 });
  placarNaImagem(x, r.w, r.l, LARGURA - 60, 560, 84, 'right');
  text(x, plural(r.n, 'partida', 'partidas'), LARGURA - 60, 606, 32, { ...textoApagado(), align: 'right' });
  const bl = (t, v, px) => {
    text(x, v, px, 712, 64, { w: 900 });
    text(x, t, px, 752, 28, textoApagado());
  };
  bl('maior sequência', s.best + ' vitórias', 60);
  bl('pior sequência', plural(s.worst, 'derrota', 'derrotas'), 570);
  text(x, 'Deck da temporada', 60, 836, 32, { ...TEXTO_COMUM, w: 700 });
  placarNaImagem(x, D.w, D.l, LARGURA - 60, 836, 40, 'right');
  await deckTo(x, D.ids, 60, 856, 111, 10.3, D.list.filter(b => b.me).at(-1)?.me, 8);
  const c2 = async (t, o, px) => {
    if (!o) return;
    const h = await card(x, o.i, px, 1050, 130);
    text(x, t, px + 150, 1085, 30, textoApagado());
    text(x, nomeCarta(o.i), px + 150, 1130, 40, { w: 800, max: 310 });
    placarNaImagem(x, o.w, o.l, px + 150, 1180, 40);
  };
  await c2('Carrasco', T.ruim, 60);
  await c2('Freguês', T.bom, T.ruim ? 570 : 60);
  foot(x);
  return c;
}

// ---- prévia: a pessoa vê e escolhe antes de mandar ----
const slug = 'analysis-royale.png';

function mostrar(desenhos) {
  // cada item: n nome, t texto, d desenha; ganha f arquivo e u endereço quando fica pronto
  const L = desenhos.map(x => ({ ...x }));
  let viva = true;
  const atual = () => {
    const f = $('fot');
    return L[
      f ? Math.max(0, Math.min(L.length - 1, Math.round(f.scrollLeft / (f.firstElementChild.offsetWidth + 12)))) : 0
    ];
  };
  const botoes = () => {
    if (!viva || !$('fenv')) return;
    const x = atual();
    $('fenv').disabled = $('fsal').disabled = !x.f;
    $('fenv').textContent = x.f ? 'Enviar' : x.erro ? 'Não deu pra montar' : 'Montando a imagem';
    $('shc')
      .querySelectorAll('.pts i')
      .forEach((e, i) => (e.className = L[i] === x ? 'on' : ''));
  };
  const foto = x => `<img src="${x.u}" alt="${esc(x.n)}">`;
  open({
    tipo: 'compartilhar',
    title: 'Compartilhar',
    html: () => html`
      <div class="fot" id="fot">
        ${L.map(
          (x, i) => `<figure data-i="${i}">${x.u ? foto(x) : ''}<figcaption>${esc(x.n)}</figcaption></figure>`,
        ).join('')}
      </div>
      ${
        L.length > 1
          ? `<div class="pts" aria-hidden="true">${L.map((x, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>`
          : ''
      }
      <div class="env">
        <button class="shr" id="fenv" disabled>Montando a imagem</button>
        <button class="sec" id="fsal" disabled>Salvar</button>
      </div>`,
    // a folha pode ser pintada de novo ao voltar de outra: os toques são religados sempre
    pronto() {
      $('fot').addEventListener('scroll', botoes, { passive: true });
      $('fenv').addEventListener('click', () => enviar(atual()));
      $('fsal').addEventListener('click', () => salvar(atual()));
      botoes();
    },
    // devolve a memória das imagens; a folga é para um "Salvar" que acabou de ser tocado
    fim() {
      viva = false;
      setTimeout(() => L.forEach(x => x.u && URL.revokeObjectURL(x.u)), 1e3);
    },
  });
  (async () => {
    await document.fonts.ready;
    await Promise.all(
      [
        condensada(),
        '900 90px Anybody',
        '800 90px Anybody',
        '900 condensed 90px Anybody',
        '800 condensed 90px Anybody',
        '600 40px Archivo',
        '700 40px Archivo',
      ].map(f => document.fonts.load(f, '0–9%VDãé').catch(() => {})),
    );
    await Promise.all(
      L.map(async (x, i) => {
        try {
          const c = await x.d();
          const b = await new Promise(r => c.toBlob(r, 'image/png'));
          if (!viva) return;
          x.f = new File([b], slug, { type: 'image/png' });
          x.u = URL.createObjectURL(b);
          $('fot')?.querySelector(`[data-i="${i}"]`)?.insertAdjacentHTML('afterbegin', foto(x));
        } catch {
          x.erro = 1;
        }
        botoes();
      }),
    );
  })();
}

const salvar = x => {
  uso.soma('envio:salvou ' + x.n.toLowerCase());
  const a = document.createElement('a');
  a.href = x.u;
  a.download = slug;
  a.click();
  if ($('fsal')) $('fsal').textContent = 'Salva';
};

// Nem todo navegador deixa uma página mandar imagem. Quando não deixa, o app diz isso e oferece o que funciona ali.
const mandaImagem = f => {
  try {
    return !!navigator.canShare?.({ files: [f] });
  } catch {
    return false;
  }
};

const texto = x => x.t + '\n' + link(CONTA.tag);

async function enviar(x) {
  uso.soma('envio:tentou ' + x.n.toLowerCase());
  if (!mandaImagem(x.f)) return plano(x);
  try {
    await navigator.share({ files: [x.f], text: texto(x) });
    uso.soma('envio:foi');
  } catch (e) {
    if (e.name === 'AbortError') return uso.soma('envio:desistiu');
    try {
      await navigator.share({ files: [x.f] });
      uso.soma('envio:foi');
    } catch (f) {
      if (f.name !== 'AbortError') plano(x, f.name);
    }
  }
}

function plano(x, erro) {
  uso.soma('envio:' + (erro ? 'recusado ' + erro : 'navegador não deixa'));
  const android = /Android/.test(navigator.userAgent);
  const dentro = /; wv\)|FBAN|FBAV|Instagram|Line\//.test(navigator.userAgent);
  const chrome =
    /Chrome\//.test(navigator.userAgent) && !/; wv\)|SamsungBrowser|OPR|EdgA|Firefox/.test(navigator.userAgent);
  const u = link(CONTA.tag);
  const copia = !!(navigator.clipboard?.write && window.ClipboardItem);
  open({
    tipo: 'envio que falhou',
    title: 'Mandar a imagem',
    html: () => html`
      <p class="sub" style="margin:0">
        ${
          dentro
            ? 'Você abriu o app dentro de outro aplicativo, e esse navegador interno não manda imagem.'
            : erro
              ? 'O celular recusou o envio da imagem.'
              : 'Este navegador não deixa um site mandar imagem direto.'
        } Qualquer um destes funciona:
      </p>
      ${
        android && !chrome
          ? html`
            <a class="shr lk" href="intent://${u.replace(/^https?:\/\//, '')}#Intent;scheme=https;package=com.android.chrome;end">Abrir no Chrome e enviar de lá</a>`
          : ''
      }
      ${copia ? '<button class="sec lk" id="pcop">Copiar a imagem e colar na conversa</button>' : ''}
      <button class="sec lk" id="psal">Salvar na galeria</button>
      <a class="sec lk" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(texto(x))}">Mandar só o texto pelo WhatsApp</a>
      ${erro ? `<p class="m" style="margin-top:14px">Código para eu consertar: ${esc(erro)}</p>` : ''}`,
  });
  $('pcop')?.addEventListener('click', async e => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': x.f })]);
      e.target.textContent = 'Copiada. Cole na conversa';
    } catch {
      e.target.textContent = 'Não deixou copiar';
    }
  });
  $('psal').addEventListener('click', e => {
    salvar(x);
    e.target.textContent = 'Salva';
  });
}

// Com a tela parada, já busca a letra e as artes que as imagens usam: no toque em Compartilhar só falta desenhar.
const preparaImagens = () => {
  condensada();
  const d = byDeck(atuais)[0];
  const arqs = [...new Set(casosDe('contra').slice(0, 3).map(arquivoDaFigura))].filter(Boolean);
  arqs.forEach(imagem);
  if (d) for (const i of d.ids) if (SPRITE.m[i] != null) imagem(`arte/c/${slugCarta(CARDS[i][0])}.webp`);
};

const opcoes = () => {
  const v = listaVexames[vexameAtual];
  const d = byDeck(atuais)[0];
  const r = balanco(atuais);
  const T = temporada();
  const x = casosDe('contra')[0];
  return [
    { n: v.rv ? 'Reencontro' : 'Vexame', t: v.t, d: () => drawVexame(v) },
    {
      n: 'Placar',
      t: `${porcento(r.r)} de vitória em ${plural(r.n, 'partida', 'partidas')}: ${r.w}V ${r.l}D.`,
      d: drawPlacar,
    },
    ...(x ? [{ n: 'Desculpa', t: zoaPadrao(x, 1), d: () => drawCaso(x, 'contra') }] : []),
    { n: 'Deck mais usado', t: `${nomesDecks[d.key] || 'Meu deck'}: ${d.w}V ${d.l}D.`, d: () => drawDeck(d) },
    ...(T
      ? [{ n: 'Temporada', t: `Minha temporada de ${T.mes}: ${T.r.w}V ${T.r.l}D.`, d: () => drawTemporada(T) }]
      : []),
  ];
};
