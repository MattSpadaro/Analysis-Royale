// Conta como o app é usado, para saber o que melhorar. Nunca leva nome, tag nem nada das partidas.
//
// Uma visita é um pacote só: { i visita, a aparelho, v versão, s sistema, n navegador, p instalado, o origem, c conta,
// d segundos com a tela acesa, m ms até abrir, e { evento: vezes }, x [erros] }. Ele sai quando a pessoa larga o app
// e sai de novo, maior, se ela voltar em até 30 minutos. O servidor fica com o maior.

const uso = (() => {
  const PAUSA = 30 * 6e4;
  const le = (onde, k) => {
    try {
      return onde.getItem(k);
    } catch {
      return null;
    }
  };
  const poe = (onde, k, v) => {
    try {
      onde.setItem(k, v);
    } catch {}
  };
  const sorteio = n =>
    [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
  const escolha = () => le(localStorage, 'uso');
  // quem pediu ao navegador para não ser seguido já começa desligado; robô de teste também
  const ligado = () =>
    !!API_USO && (escolha() === '1' || (escolha() !== '0' && !navigator.globalPrivacyControl && !navigator.webdriver));

  const ua = navigator.userAgent;
  const primeiro = (L, padrao) => (L.find(([r]) => r.test(ua)) || [0, padrao])[1];
  const SISTEMA = primeiro(
    [
      [/Android/, 'android'],
      [/iPhone|iPad|iPod/, 'ios'],
      [/Windows/, 'windows'],
      [/Mac OS/, 'mac'],
      [/Linux|CrOS/, 'linux'],
    ],
    'outro',
  );
  const NAVEGADOR = primeiro(
    [
      [/Instagram/, 'instagram'],
      [/FBAN|FBAV/, 'facebook'],
      [/; wv\)/, 'dentro de app'],
      [/SamsungBrowser/, 'samsung'],
      [/EdgA?\//, 'edge'],
      [/OPR\//, 'opera'],
      [/Firefox|FxiOS/, 'firefox'],
      [/Chrome|CriOS/, 'chrome'],
      [/Safari/, 'safari'],
    ],
    'outro',
  );
  const instalado = () => matchMedia('(display-mode:standalone)').matches || navigator.standalone === true;
  const origem = () => {
    if (instalado()) return 'icone';
    let h = '';
    try {
      h = new URL(document.referrer).hostname;
    } catch {}
    if (h === location.hostname) h = '';
    const r = [
      [/whatsapp|wa\.me/, 'whatsapp'],
      [/instagram/, 'instagram'],
      [/google/, 'google'],
      [/github/, 'github'],
    ].find(([x]) => x.test(h));
    return r ? r[1] : h ? 'outro site' : new URLSearchParams(location.search).has('p') ? 'link' : 'direto';
  };

  let V = null; // a visita de agora
  let tela = '';
  let marco = 0; // desde quando a tela atual está contando tempo
  let mudou = false;

  const comeca = () => {
    let a = le(localStorage, 'aparelho');
    if (!/^[0-9a-f]{16}$/.test(a || '')) poe(localStorage, 'aparelho', (a = sorteio(8)));
    V = {
      i: sorteio(8),
      a,
      v: VERSAO,
      s: SISTEMA,
      n: NAVEGADOR,
      p: +instalado(),
      o: origem(),
      c: 'nenhuma',
      d: 0,
      m: 0,
      e: {},
      x: [],
    };
    mudou = true;
  };
  const acha = () => {
    if (!ligado()) return false;
    if (!V) {
      try {
        const g = JSON.parse(le(sessionStorage, 'visita'));
        if (g && Date.now() - g.fim < PAUSA && g.V.v === VERSAO) V = g.V;
      } catch {}
      if (!V) comeca();
    }
    return true;
  };

  const soma = (nome, n = 1) => {
    if (!acha()) return;
    if (!(nome in V.e) && Object.keys(V.e).length >= 90) return;
    V.e[nome] = (V.e[nome] || 0) + n;
    mudou = true;
  };
  // passa para a conta o tempo da tela que estava aberta
  const bate = () => {
    const agora = Date.now();
    const s = marco ? Math.min(3600, (agora - marco) / 1e3) : 0;
    marco = document.hidden ? 0 : agora;
    if (!s || !tela || !acha()) return;
    V.d += s;
    V.e['tempo:' + tela] = (V.e['tempo:' + tela] || 0) + s;
    mudou = true;
  };

  const manda = V => {
    const e = Object.fromEntries(Object.entries(V.e).map(([k, n]) => [k, Math.round(n)]));
    const texto = JSON.stringify({ ...V, d: Math.round(V.d), e });
    return navigator.onLine !== false && navigator.sendBeacon?.(API_USO + '/', texto);
  };
  const larga = () => {
    bate();
    if (!V || !ligado() || !mudou) return;
    mudou = false;
    poe(sessionStorage, 'visita', JSON.stringify({ V, fim: Date.now() }));
    if (!manda(V)) poe(localStorage, 'uso-fila', JSON.stringify(V)); // sem internet: vai na próxima
  };
  let saiu = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      larga();
      saiu = Date.now();
      return;
    }
    marco = Date.now();
    if (saiu && Date.now() - saiu > PAUSA) {
      const c = V?.c;
      V = null;
      if (acha()) {
        V.c = c || 'nenhuma';
        soma('aba:' + tela);
      }
    }
  });
  addEventListener('pagehide', larga);

  // um bloco conta como visto depois de 1 segundo ocupando boa parte da tela
  const esperando = new Map();
  const olho = new IntersectionObserver(
    L => {
      for (const x of L) {
        const e = x.target;
        const cheio = x.isIntersecting && (x.intersectionRatio >= 0.6 || x.intersectionRect.height > innerHeight * 0.4);
        if (cheio && !esperando.has(e))
          esperando.set(
            e,
            setTimeout(() => {
              if (!document.hidden && !stack.length) soma('visto:' + nomeDe(e));
              olho.unobserve(e);
            }, 1000),
          );
        else if (!cheio) {
          clearTimeout(esperando.get(e));
          esperando.delete(e);
        }
      }
    },
    { threshold: [0, 0.2, 0.4, 0.6, 0.8] },
  );
  const nomeDe = e => e.dataset.u || e.id;
  const observados = new WeakSet();

  // erro sem dado de ninguém: some endereço, tag e número comprido
  const erro = t => {
    if (!acha() || V.x.length >= 5) return;
    const limpo = String(t)
      .replace(/https?:\S+/g, 'URL')
      .replace(/#?\b[0289PYLQGRJCUV]{5,}\b/g, 'TAG')
      .replace(/\d{4,}/g, 'N')
      .slice(0, 140);
    if (!V.x.includes(limpo)) V.x.push(limpo);
    mudou = true;
  };
  addEventListener('error', e => erro(e.message ? e.message + (e.lineno ? ' @' + e.lineno + ':' + e.colno : '') : 'arquivo que não abriu'));
  addEventListener('unhandledrejection', e => erro(e.reason?.message || e.reason || 'promessa'));

  // todo toque em algo que responde, com o nome do bloco onde estava
  document.addEventListener(
    'click',
    e => {
      const b = e.target.closest?.('button, a, summary, [role=button]');
      if (!b || b.closest('nav')) return;
      const casa = b.closest('.sf, [data-u]');
      const nome = b.dataset.u || b.id || (stack.length ? 'folha ' + (stack.at(-1).tipo || 'outra') : casa && nomeDe(casa)) || tela;
      soma('toque:' + nome);
    },
    true,
  );

  {
    const fila = le(localStorage, 'uso-fila');
    if (fila && ligado() && navigator.onLine !== false) {
      try {
        if (manda(JSON.parse(fila))) localStorage.removeItem('uso-fila');
      } catch {}
    }
  }

  return {
    soma,
    ligado,
    // troca de tela: fecha o tempo da anterior e conta a abertura
    tela(h) {
      if (h === tela) return;
      bate();
      tela = h;
      soma('aba:' + h);
    },
    olha() {
      for (const e of document.querySelectorAll('#main .sf[id], #main [data-u]'))
        if (!observados.has(e) && nomeDe(e)) {
          observados.add(e);
          olho.observe(e);
        }
    },
    abriu(tag) {
      if (!acha()) return;
      V.m ||= Math.round(performance.now());
      if (!le(localStorage, 'uso-conta') && !ehProfissional(tag)) poe(localStorage, 'uso-conta', tag);
      V.c = ehProfissional(tag) ? 'profissional' : le(localStorage, 'uso-conta') === tag ? 'sua' : 'outra';
      mudou = true;
    },
    liga(sim) {
      poe(localStorage, 'uso', sim ? '1' : '0');
      if (sim) return;
      V = null;
      try {
        for (const k of ['aparelho', 'uso-conta', 'uso-fila']) localStorage.removeItem(k);
        sessionStorage.removeItem('visita');
      } catch {}
    },
  };
})();
