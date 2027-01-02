// Abertura: carrega dados, junta as fontes e decide o que mostrar primeiro.

if ('serviceWorker' in navigator)
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));

function load(docs) {
  todas = merge(docs);
  carregou = true;
  nomesDecks = {};
  const D = byDeck(todas);
  const used = {};
  rivais = reencontros(
    todas,
    perfil?.cla,
    semRepetir(contasDoAparelho(), contasIndice, contasServidor || [])
      .map(a => a.tag)
      .filter(t => t !== CONTA.tag),
  );
  D.forEach(d => {
    const base = nomeDeck(d.ids);
    let n = base;
    if (used[n]) {
      const x = d.ids.filter(i => !used[base].includes(i)).map(i => base + ' com ' + nomeCarta(i));
      n = x.find(y => !used[y]);
      for (let i = 2; !n || used[n]; i++) n = (x[0] || base) + ' ' + i;
    }
    used[n] = d.ids;
    nomesDecks[d.key] = n;
  });
  if (!nomesDecks[filtroDeck]) filtroDeck = '';
  const z = todas.filter(b => b.t).at(-1);
  textoUltima = z ? `Última partida ${quandoFoi(z.t)}.` : '';
  draw();
  uso.abriu(CONTA.tag);
  (window.requestIdleCallback || (f => setTimeout(f, 1500)))(() => {
    if (atuais.length) preparaImagens();
    getTopo();
    getMeta();
  });
}

let larguraDesenhada = 0;

const observaLargura = new ResizeObserver(() =>
  requestAnimationFrame(() => {
    const w = $('main').clientWidth;
    if (w !== larguraDesenhada && carregou && atuais.length) {
      larguraDesenhada = w;
      telaPintada = {};
      pinta(aba());
    }
  }),
);

// só a largura interessa: um bloco de altura zero não avisa quando a página cresce
observaLargura.observe($('larg'));

const fail = () => {
  if (!carregou) {
    $('zoa').textContent = 'As partidas não abriram. Confira sua internet.';
    document.body.classList.add('erro');
    $('again').hidden = false;
  }
};

$('again').addEventListener('click', () => location.reload());

// enquanto os dados não chegam: a bandeira já é da pessoa, porque nasce da tag
const wait = () => {
  document.body.classList.add('wait');
  document.body.dataset.v = 'resumo';
  marca('resumo');
  $('main').hidden = false;
  $('cena').innerHTML = flag(CONTA.tag) + '<span class="cv"></span>';
  $('nome').textContent = CONTA.nome;
  $('esq').innerHTML = Array.from({ length: 25 }, (_, i) => `<i style="animation-delay:${i * 40}ms"></i>`).join('');
  $('zoa').textContent = 'Puxando suas partidas. Vai juntando as desculpas.';
  fitName();
  setTimeout(() => {
    if (!carregou) $('zoa').textContent = 'O servidor do jogo está lento. Ainda tentando.';
  }, 6000);
};

const prazoAbertura = setTimeout(fail, 15000);

const buscaJson = async u => {
  const x = await fetch(u, { cache: 'no-cache' });
  if (!x.ok) throw 0;
  return x.json();
};

// cópia no aparelho: a tela abre na hora e a rede só traz o que mudou
const guardadoEDepoisRede = async (u, use) => {
  const old = await guardado(u);
  const net = buscaJson(u).then(
    v => {
      use(v);
      guardar(u, v);
    },
    () => {},
  );
  if (old) use(old);
  else await net;
};

let pedidoTops = null;

// o resumo pronto do robô; a lista de partidas (getTops) só é baixada para o recorte "seu deck"
let pedidoTopo = null;
let numerosDoTopo = null;

const getTopo = () =>
  (pedidoTopo ??= buscaJson('data/topo.json').then(
    d => {
      numerosDoTopo = d;
      if (!$('v-meta').hidden) draw();
    },
    () => {
      pedidoTopo = null;
      $('tn').textContent = 'Os números dos tops não abriram. Toque em outra aba e volte.';
    },
  ));

const getTops = () =>
  (pedidoTops ??= buscaJson('data/tops.json').then(
    d => {
      partidasTops = enriquece(d.battles);
      if (!$('v-meta').hidden) draw();
    },
    () => {
      pedidoTops = null;
      $('tn').textContent = 'As partidas dos tops não abriram. Toque em outra aba e volte.';
    },
  ));

const addPatch = p => {
  for (const i in p) BALANCEAMENTO[i] = p[i];
};

const addCards = c => {
  for (const [i, [n, e, ...u]] of Object.entries(c)) {
    CARDS[i] ??= [n, e, n];
    const r = ['common', 'rare', 'epic', 'legendary', 'champion'].indexOf(String(u[3]).toLowerCase());
    if (r >= 0) RARIDADE[i] = r;
    ARTES[i] = u.slice(0, 3).map((x, v) => formaLocal(n, v) || (/^https:\/\/api-assets\.clashroyale\.com\/[\w\/.\-]+$/.test(x) ? x : null));
  }
};

const hello = m => {
  clearTimeout(prazoAbertura);
  document.body.classList.remove('wait');
  document.body.classList.add('hello');
  $('hfl').innerHTML = flag('?');
  $('hi').hidden = false;
  $('main').hidden = true;
  uso.tela('entrada');
  $('hi').querySelector('[role=alert]').textContent = m || '';
  const list = () => {
    const L = semRepetir(contasDoAparelho(), contasIndice, contasServidor || []).filter(a => !ehProfissional(a.tag));
    $('hil').innerHTML =
      (L.length ? '<h2 style="margin-top:28px">Ou escolha uma conta</h2>' + L.map(accRow).join('') : '') +
      linhasProfissionais();
  };
  list();
  people().then(list);
};

(async () => {
  const Q = new URLSearchParams(location.search);
  const T = cleanTag(Q.get('p') || '') || (Q.has('app') && contasDoAparelho()[0]?.tag) || '';
  const idx = guardadoEDepoisRede('data/indice.json', v => (contasIndice = v));
  const pros = guardadoEDepoisRede('data/jogadores.json', v => {
    profissionais = v;
    if (carregou && aba() === 'meta' && visaoTops === 'meus') {
      versaoDados++;
      pinta('meta');
    }
  });
  if (!T) {
    await Promise.all([idx, pros]);
    return hello();
  }
  guardadoEDepoisRede('data/patches.json', addPatch);
  const cards = guardadoEDepoisRede('data/cards.json', addCards);
  const part = {};
  CONTA = { tag: T, nome: contasDoAparelho().find(a => a.tag === T)?.nome || '#' + T };
  who();
  wait();
  const show = () => {
    if (stack.length) {
      late = show;
      return;
    }
    clearTimeout(prazoAbertura);
    load(Object.values(part));
  };
  const put = async (k, d) => {
    if (d.nome && !d.nome.startsWith('#')) {
      CONTA.nome = d.nome;
      who();
    }
    if (d.perfil) perfil = d.perfil;
    if (d.furos) furosNaColeta = d.furos;
    part[k] = d;
    await Promise.all([cards, pros]);
    if (d.battles.length || carregou) {
      remember();
      show();
    }
  };
  let ficha = null;
  const usar = async f => {
    const mudou =
      !ficha || f.aberto !== ficha.aberto || f.blocos.length !== ficha.blocos.length || !!f.perfil !== !!ficha.perfil;
    ficha = f;
    if (mudou) await put('api', { ...f, battles: await partidasDaFicha(f) });
  };
  // sem servidor o app continua com a cópia guardada, mas diz de quando ela é
  const avisa = parado => {
    $('avs').hidden = !parado;
    $('avs').querySelector('span').textContent = ficha?.at
      ? `Sem atualizar desde ${quandoFoi(ficha.at.replace(/[-:]/g, ''))}.`
      : 'O servidor não respondeu. Só estão aqui as partidas antigas.';
  };
  const fresh = async () => {
    try {
      const f = await baixarFicha(T, ficha);
      await usar(f);
      avisa(!!f.atrasado);
    } catch (e) {
      if (carregou || ficha) avisa(true);
      else semServidor = true;
      throw e;
    }
  };
  let semServidor = false;
  $('avs').querySelector('button').addEventListener('click', () => {
    $('avs').querySelector('span').textContent = 'Tentando de novo.';
    fresh().catch(() => {});
  });
  const old = API && (await fichaGuardada(T));
  if (old) await usar(old);
  let err = null;
  const servidor = API && !(old && recemBaixada.usa(T)) ? fresh().catch(e => (uso.soma('falha:servidor ' + (e.s || 'sem conexão')), (err = e))) : Promise.resolve();
  // as antigas esperam a ficha: sozinhas, mostrariam por um instante um placar incompleto
  const site = idx.then(() => {
    if (!contasIndice.some(a => a.tag === T)) return;
    return buscaJson(`data/p/${T}.antigas.json`).then(
      async d => {
        if (!old) await servidor;
        await put('antigas', d);
      },
      () => {},
    );
  });
  await Promise.all([site, servidor]);
  if (semServidor && carregou) avisa(true);
  const any = Object.values(part).some(d => d.battles.length);
  if (!any) {
    if (err) {
      if (err.s === 404 || err.s === 400)
        try {
          localStorage.setItem('contas', JSON.stringify(contasDoAparelho().filter(a => a.tag !== T)));
        } catch {}
      CONTA.tag = '';
      return hello(err.s ? err.message : 'Sem conexão com o servidor. Tente de novo em um minuto.');
    }
    clearTimeout(prazoAbertura);
    load([]);
  }
  let lt = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (API && !document.hidden && Date.now() - lt > 6e4) {
      lt = Date.now();
      fresh().catch(() => {});
    }
  });
})().catch(fail);
