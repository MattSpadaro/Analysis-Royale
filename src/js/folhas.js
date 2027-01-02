// Folhas que sobem por cima da tela: pilha, botão voltar, arrastar para fechar.

// folhas: cada número abre as partidas por trás dele
const stack = [];

function paint(top = 0) {
  const s = stack.at(-1);
  const d = $('dlg');
  if (!s) {
    if (d.open) {
      const y = d.style.transform || 'none';
      const fecha = () => {
        if (!stack.length && d.open) {
          d.close();
          d.style.transform = '';
        }
      };
      if (calmo.matches || !d.animate) fecha();
      else {
        d.classList.add('sai');
        const a = d.animate([{ transform: y }, { transform: 'translateY(100%)' }], {
          duration: 180,
          easing: 'ease-in',
          fill: 'forwards',
        });
        a.onfinish = () => {
          d.classList.remove('sai');
          fecha();
          a.cancel();
        };
      }
    }
    if (document.documentElement.classList.contains('lk')) {
      const y = -parseInt(document.body.style.top || 0);
      document.documentElement.classList.remove('lk');
      document.body.style.top = '';
      scrollTo(0, y);
    }
    return;
  }
  if (!d.open) {
    document.body.style.top = -scrollY + 'px';
    document.documentElement.classList.add('lk');
    d.showModal();
  }
  d.classList.toggle('cheia', !!s.cheia);
  $('sht').textContent = s.title;
  $('shc').innerHTML = s.html();
  $('shb').hidden = stack.length < 2;
  $('shc').scrollTop = top;
  $('sht').focus({ preventScroll: true });
  s.pronto?.();
}

function open(s) {
  uso.soma('folha:' + (s.tipo || 'outra'));
  if (stack.length) stack.at(-1).y = $('shc').scrollTop;
  stack.push(s);
  try {
    history.pushState({ d: stack.length }, '');
  } catch {}
  paint();
}

let late = null;

const setD = n => {
  if (n >= stack.length) return;
  for (const s of stack.splice(n)) s.fim?.();
  paint(stack.at(-1)?.y || 0);
  if (!n && late) {
    const f = late;
    late = null;
    f();
  }
};

let busy = 0;

function back(n) {
  if (busy) return;
  busy = 1;
  setTimeout(() => (busy = 0), 200);
  const to = Math.max(0, stack.length - n);
  try {
    history.go(-n);
  } catch {}
  setTimeout(() => setD(to), 120);
}

addEventListener('popstate', e => setD(e.state?.d || 0));
$('shb').addEventListener('click', () => back(1));
$('shx').addEventListener('click', () => back(stack.length));

$('dlg').addEventListener('cancel', e => {
  e.preventDefault();
  back(1);
});

$('dlg').addEventListener('click', e => {
  if (e.target === $('dlg')) back(stack.length);
});

const larga = m => {
  const d = $('dlg');
  if (m > 90) {
    back(stack.length);
    return;
  }
  if (!calmo.matches)
    d.animate([{ transform: d.style.transform || 'none' }, { transform: 'none' }], {
      duration: 180,
      easing: 'cubic-bezier(.2,.8,.2,1)',
    });
  d.style.transform = '';
};

{
  const c = $('shc');
  const d = $('dlg');
  let a = null;
  c.addEventListener(
    'touchstart',
    e => {
      const t = e.touches[0];
      a =
        c.scrollTop <= 0 && !(e.target.closest('.pg')?.scrollTop > 0) && e.touches.length === 1 && !e.target.closest('.fot,input')
          ? { x: t.clientX, y: t.clientY, m: 0 }
          : null;
    },
    { passive: true },
  );
  c.addEventListener(
    'touchmove',
    e => {
      if (!a) return;
      const t = e.touches[0];
      const y = t.clientY - a.y;
      const x = Math.abs(t.clientX - a.x);
      if (!a.on) {
        if (y < 0 || (x > 10 && x > y)) {
          a = null;
          return;
        }
        if (y < 8) return;
        a.on = 1;
      }
      if (e.cancelable) e.preventDefault();
      a.m = Math.max(0, y - 8);
      d.style.transform = `translateY(${a.m}px)`;
    },
    { passive: false },
  );
  const f = () => {
    if (a?.on) larga(a.m);
    a = null;
  };
  c.addEventListener('touchend', f);
  c.addEventListener('touchcancel', f);
}

{
  let y0 = null;
  const h = $('shh');
  const d = $('dlg');
  h.addEventListener('pointerdown', e => {
    if (!e.target.closest('button')) {
      y0 = e.clientY;
      h.setPointerCapture(e.pointerId);
    }
  });
  h.addEventListener('pointermove', e => {
    if (y0 != null) d.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`;
  });
  const up = e => {
    if (y0 == null) return;
    const m = e.clientY - y0;
    y0 = null;
    larga(m);
  };
  h.addEventListener('pointerup', up);
  h.addEventListener('pointercancel', () => {
    y0 = null;
    d.style.transform = '';
  });
}

const sum = a => {
  const q = balanco(a);
  return html`
    <div class="hl sum" style="padding-bottom:12px">
      <span class="num" style="font-size:48px">${porcentoGrande(q.r)}</span>
      <p>
        ${placar(q.w, q.l)}
        <br>
        <span class="m">${plural(q.n, 'partida', 'partidas')}</span>
      </p>
    </div>`;
};

const rows = (a, s) => {
  s.lim ??= 40;
  const n = a.length;
  return (
    a.slice(-s.lim).reverse().map(linhaPartida).join('') +
    (n > s.lim ? `<button class="btn" id="smore">Mostrar mais antigas (${n - s.lim})</button>` : '')
  );
};

const openList = (title, a) =>
  open({
    tipo: 'lista de partidas',
    title,
    html() {
      return sum(a) + rows(a, this);
    },
  });

$('shc').addEventListener('click', e => {
  if (e.target.id === 'how') como();
  if (e.target.id === 'smore') {
    stack.at(-1).lim += 40;
    paint($('shc').scrollTop);
  }
});
