// Troca de aba por toque, por link e deslizando o dedo.

const TELAS = { resumo, desculpas, cartas, meta, decks };
const ORDEM = Object.keys(TELAS);
// endereços das abas de antes, para link guardado não cair no lugar errado
const ANTIGAS = { contra: 'cartas', jogo: 'decks', partidas: 'resumo', tops: 'meta' };
const aba = () => {
  const h = location.hash.slice(1);
  return TELAS[h] ? h : ANTIGAS[h] || 'resumo';
};
const calmo = matchMedia('(prefers-reduced-motion:reduce)');
let semLiga = []; // o mesmo filtro, sem a liga: o quadro das ligas precisa de todas
let versaoDados = 0;
let telaPintada = {};
let rolagemDaAba = {};

const pinta = h => {
  if (telaPintada[h] !== versaoDados) {
    telaPintada[h] = versaoDados;
    TELAS[h]();
    uso.olha();
  }
};

const marca = (h, p = ORDEM.indexOf(h)) => {
  const n = document.querySelector('nav');
  n.style.setProperty('--p', p);
  n.querySelectorAll('a').forEach(a =>
    a.hash === '#' + h ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'),
  );
};

function mostra(h) {
  solta();
  document.body.classList.remove('wait');
  document.body.dataset.v = h;
  uso.tela(h);
  $('qs').hidden = h !== 'cartas';
  if ($('qs').hidden) busca(false);
  for (const x of ORDEM) $('v-' + x).hidden = x !== h;
  marca(h);
  pinta(h);
}

function draw() {
  if (!carregou) return;
  const P = byMode(todas, filtroModo);
  semLiga = byPeriod(P, filtroPeriodo).filter(b => !filtroDeck || b.fam === filtroDeck);
  atuais = filtroLiga ? semLiga.filter(b => b.lg === filtroLiga && b.m === 'Ranqueada') : semLiga;
  memoContraCarta = null;
  memoCartas = null;
  memoAnalises = null;
  scope();
  versaoDados++;
  $('none').hidden = !!atuais.length;
  $('none').textContent = todas.length
    ? 'Nada aqui com esses filtros. Troca o deck, o modo ou o período.'
    : 'Nenhuma partida guardada ainda. Jogue uma partida e volte aqui.';
  $('main').hidden = !atuais.length;
  if (!atuais.length) {
    document.body.classList.remove('wait');
    document.body.dataset.v = '';
    return;
  }
  mostra(aba());
}

// redesenha sem mexer no lugar do bloco em que a pessoa tocou, mesmo que o que está acima mude de altura
function semPular(id, f) {
  const antes = $(id).getBoundingClientRect().top;
  f();
  scrollBy(0, $(id).getBoundingClientRect().top - antes);
}

function vai(h, lado = 0) {
  const a = aba();
  if (h === a) {
    scrollTo({ top: 0, behavior: calmo.matches ? 'auto' : 'smooth' });
    return;
  }
  uso.soma(lado ? 'troca:deslizando' : 'troca:tocando');
  rolagemDaAba[a] = scrollY;
  history.pushState(null, '', '#' + h);
  setD(0);
  if (!carregou || !atuais.length) return;
  mostra(h);
  scrollTo(0, rolagemDaAba[h] || 0);
  if (!lado && !calmo.matches)
    $('v-' + h).animate(
      [
        { transform: `translateX(${ORDEM.indexOf(h) > ORDEM.indexOf(a) ? 28 : -28}px)`, opacity: 0.2 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' },
    );
}

document.querySelector('nav').addEventListener('click', e => {
  const a = e.target.closest('a');
  if (a) {
    e.preventDefault();
    vai(a.hash.slice(1));
  }
});

// deslizar para os lados: a aba vizinha acompanha o dedo
let arrasto = null;

function solta() {
  if (!arrasto) return;
  for (const x of ORDEM) $('v-' + x).removeAttribute('style');
  document.querySelector('nav').classList.remove('arr');
  arrasto = null;
}

{
  const M = $('main');
  const limpa = () => {
    if (!arrasto?.on) {
      arrasto = null;
      return;
    }
    const a = arrasto.a;
    solta();
    mostra(a);
  };
  M.addEventListener(
    'touchstart',
    e => {
      if (arrasto?.fim) return;
      if (arrasto) limpa();
      const t = e.touches[0];
      const r = e.target.closest('.tb');
      if (
        e.touches.length > 1 ||
        innerWidth >= 820 ||
        e.target.closest('.lgc') ||
        t.clientX < 20 ||
        t.clientX > innerWidth - 20 ||
        (r && r.scrollWidth > r.clientWidth + 2)
      )
        return;
      arrasto = { x: t.clientX, y: t.clientY, a: aba(), dx: 0, H: [[0, performance.now()]] };
    },
    { passive: true },
  );
  const poe = (d, anim) => {
    const i = ORDEM.indexOf(arrasto.a);
    const W = innerWidth;
    for (const k of [-1, 0, 1]) {
      const e = (ORDEM[i + k] && arrasto.p?.[k] !== undefined) || !k ? $('v-' + ORDEM[i + k]) : null;
      if (e) {
        e.style.transition = anim ? 'transform .24s cubic-bezier(.2,.8,.2,1)' : 'none';
        e.style.transform = `translate3d(${d + k * W}px,0,0)`;
      }
    }
    const p = Math.max(0, Math.min(ORDEM.length - 1, i - d / W));
    marca(ORDEM[Math.round(p)], p);
  };
  M.addEventListener(
    'touchmove',
    e => {
      if (!arrasto || arrasto.fim) return;
      const t = e.touches[0];
      const dx = t.clientX - arrasto.x;
      const dy = t.clientY - arrasto.y;
      if (!arrasto.on) {
        if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
          arrasto = null;
          return;
        }
        if (Math.abs(dx) < 12 || Math.abs(dx) < 1.3 * Math.abs(dy)) return;
        arrasto.on = 1;
        arrasto.x0 = dx;
        arrasto.p = {};
        document.querySelector('nav').classList.add('arr');
      }
      let d = dx - arrasto.x0;
      const k = d < 0 ? 1 : -1;
      const h = ORDEM[ORDEM.indexOf(arrasto.a) + k];
      if (d && h && arrasto.p[k] === undefined) {
        arrasto.p[k] = h;
        const v = $('v-' + h);
        v.hidden = false;
        v.style.cssText = `position:absolute;left:16px;right:16px;top:${scrollY - (rolagemDaAba[h] || 0)}px;transform:translate3d(${k * innerWidth}px,0,0)`;
        pinta(h);
      }
      if (d && !h) d *= 0.25;
      arrasto.dx = d;
      arrasto.H.push([d, performance.now()]);
      if (arrasto.H.length > 5) arrasto.H.shift();
      poe(d);
    },
    { passive: true },
  );
  const fim = () => {
    if (!arrasto || arrasto.fim) return;
    if (!arrasto.on) {
      arrasto = null;
      return;
    }
    const [d0, t0] = arrasto.H[0];
    const v = (arrasto.dx - d0) / Math.max(1, performance.now() - t0);
    const k = arrasto.dx < 0 ? 1 : -1;
    const h = ORDEM[ORDEM.indexOf(arrasto.a) + k];
    const W = innerWidth;
    const sim =
      h &&
      (Math.abs(arrasto.dx) > W * 0.33 ||
        (Math.abs(v) > 0.35 && Math.sign(v) === Math.sign(arrasto.dx) && Math.abs(arrasto.dx) > 24));
    arrasto.fim = 1;
    const g = arrasto;
    document.querySelector('nav').classList.remove('arr');
    poe(sim ? -k * W : 0, !calmo.matches);
    if (sim) navigator.vibrate?.(8);
    setTimeout(
      () => {
        if (arrasto !== g) return;
        if (sim) {
          vai(h, 1);
        } else {
          solta();
          mostra(g.a);
        }
      },
      calmo.matches ? 0 : 240,
    );
  };
  M.addEventListener('touchend', fim);
  M.addEventListener('touchcancel', fim);
}

history.scrollRestoration = 'manual';

addEventListener('hashchange', () => {
  setD(0);
  if (carregou && atuais.length) mostra(aba());
  scrollTo(0, rolagemDaAba[aba()] || 0);
});

// atalho de um bloco para outra aba, sempre pelo começo dela
document.addEventListener('click', e => {
  const b = e.target.closest('[data-vai]');
  if (!b) return;
  rolagemDaAba[b.dataset.vai] = 0;
  vai(b.dataset.vai);
});
