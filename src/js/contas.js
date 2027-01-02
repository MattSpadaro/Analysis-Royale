// Quem está na tela: tag, lista de contas, link e instalação.

const cleanTag = v =>
  v
    .trim()
    .replace(/^.*[?&]p=/i, '')
    .replace(/[#\s]/g, '')
    .toUpperCase()
    .replace(/O/g, '0');

const link = t => location.origin + location.pathname + '?p=' + t;

const contasDoAparelho = () => {
  try {
    return JSON.parse(localStorage.getItem('contas') || '[]').filter(a => /^[0289PYLQGRJCUV]{3,14}$/.test(a?.tag));
  } catch {
    return [];
  }
};

const ehProfissional = t => profissionais.some(p => p.tag === t);
const nivelAtual = () => nivelDe(perfil || {}, ehProfissional(CONTA.tag));

// abrir o perfil de um profissional não troca a conta que o ícone do app abre
const remember = () => {
  if (ehProfissional(CONTA.tag)) return;
  try {
    localStorage.setItem(
      'contas',
      JSON.stringify(
        [{ tag: CONTA.tag, nome: CONTA.nome }, ...contasDoAparelho().filter(a => a.tag !== CONTA.tag)].slice(0, 12),
      ),
    );
  } catch {}
};

const who = () => {
  $('who').textContent = CONTA.nome;
  $('avt').innerHTML = CONTA.tag ? flag(CONTA.tag) : '';
  document.title = CONTA.nome + ' | Analysis Royale';
};

const accRow = a => html`
  <button class="op cta" data-acc="${esc(a.tag)}" aria-pressed="${a.tag === CONTA.tag}">
    ${flag(a.tag)}
    <span>
      <b>${esc(a.nome)}</b>
      <br>
      <span class="m">#${esc(a.tag)}</span>
    </span>
  </button>`;

const linhasProfissionais = () =>
  profissionais.length ? '<h3 class="fase">Profissionais</h3>' + profissionais.map(accRow).join('') : '';

const people = async () =>
  (contasServidor ??= API
    ? await buscaJson(API + '/contas').then(
        x => x.contas,
        () => [],
      )
    : []);

const semRepetir = (...l) => {
  const m = new Map();
  l.flat().forEach(a => {
    if (a?.tag && !m.has(a.tag)) m.set(a.tag, a);
  });
  return [...m.values()];
};

$('acc').addEventListener('click', () => {
  open({
    tipo: 'contas',
    title: 'Contas',
    html: () => {
      const L = semRepetir(
        [{ tag: CONTA.tag, nome: CONTA.nome }],
        contasDoAparelho(),
        contasIndice,
        contasServidor || [],
      ).filter(a => !ehProfissional(a.tag));
      return (
        (API
          ? '<form class="tf" data-tf style="padding-top:8px"><input name="t" id="actag" aria-label="Tag do jogador" placeholder="Colar outra tag" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20" required><button>Ver</button><p class="l m" role="alert"></p></form>'
          : '') +
        L.map(accRow).join('') +
        linhasProfissionais() +
        html`
          <button class="btn" id="shr">Compartilhar o link de ${esc(CONTA.nome)}</button>
          ${
            convitePWA
              ? '<button class="btn" id="inst">Instalar no celular</button>'
              : ehIOS
                ? '<p class="m" style="padding:14px 0;border-top:1px solid var(--ln)">Pra virar app no iPhone: no Safari, toque em Compartilhar e em Adicionar à Tela de Início.</p>'
                : ''
          }
          <button class="btn" id="how">Como funciona</button>
          <p class="m" style="margin-top:12px">${textoUltima}</p>`
      );
    },
  });
  const s = stack.at(-1);
  if (!contasServidor)
    people().then(() => {
      if (stack.at(-1) === s && !$('actag')?.value) paint($('shc').scrollTop);
    });
});

document.addEventListener('input', e => {
  if (e.target.id === 'hitag') {
    const t = cleanTag(e.target.value);
    $('hfl').innerHTML = flag(t.length > 2 ? t : '?');
  }
});

document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-tf]');
  if (!f) return;
  e.preventDefault();
  const t = cleanTag(f.t.value);
  const m = f.querySelector('p');
  const b = f.querySelector('button');
  if (!/^[0289PYLQGRJCUV]{3,14}$/.test(t)) {
    m.textContent = 'Essa tag não parece certa. Ela só usa 0 2 8 9 P Y L Q G R J C U V.';
    return;
  }
  m.textContent = '';
  b.disabled = true;
  b.textContent = 'Buscando';
  try {
    await baixarFicha(t, await fichaGuardada(t));
    if (await gravacao) recemBaixada.marca(t);
    location.href = link(t);
  } catch (x) {
    m.textContent =
      x instanceof TypeError || !x.message ? 'Sem conexão com o servidor. Tente de novo em um minuto.' : x.message;
    b.disabled = false;
    b.textContent = 'Ver';
  }
});

$('hil').addEventListener('click', e => {
  const a = e.target.closest('[data-acc]');
  if (a) location.href = link(a.dataset.acc);
});

$('dlg').addEventListener('click', async e => {
  const a = e.target.closest('[data-acc]');
  if (a) {
    location.href = link(a.dataset.acc);
    return;
  }
  const b = e.target.closest('#shr');
  if (!b) return;
  const u = link(CONTA.tag);
  try {
    if (navigator.share) await navigator.share({ title: CONTA.nome + ' no Analysis Royale', url: u });
    else {
      await navigator.clipboard.writeText(u);
      b.textContent = 'Link copiado';
    }
  } catch (x) {
    if (x.name !== 'AbortError') b.textContent = u;
  }
});

let textoUltima = '';
let convitePWA = null;
const ehIOS = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone;

addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  convitePWA = e;
});

addEventListener('appinstalled', () => (convitePWA = null));

$('dlg').addEventListener('click', e => {
  if (e.target.id === 'inst' && convitePWA) {
    convitePWA.prompt();
    convitePWA = null;
    e.target.remove();
  }
});

const como = () =>
  open({
    tipo: 'como funciona',
    title: 'Como funciona',
    html: () => {
      const T = todas.filter(b => b.t);
      const f = x =>
        new Date(horarioMs(x)).toLocaleString('pt-BR', {
          day: 'numeric',
          month: 'long',
          hour: '2-digit',
          minute: '2-digit',
        });
      return html`
        <div style="display:grid;gap:14px">
          <p>
            <b>Você só joga.</b> Um robô busca suas partidas a cada hora, com o app aberto ou fechado.${API ? ' Ao abrir, ele também busca na hora.' : ''}
          </p>
          <p>
            <b>Nada se apaga.</b> O jogo só informa as últimas 30 partidas, e 30 partidas levam mais de uma hora. O robô passa antes disso, guarda cada uma aqui, e o histórico cresce a partir de agora. Partidas de antes disso não dá para recuperar.
          </p>
          ${
            furosNaColeta
              ? html`
                <p>
                  <b>Pode faltar partida.</b> Em ${plural(furosNaColeta, 'momento', 'momentos')} você jogou mais rápido do que o robô conseguiu buscar.
                </p>`
              : ''
          }
          <p>
            <b>Duas cópias.</b> Suas partidas ficam no banco do app e numa cópia de segurança diária em outro serviço.
          </p>
          <p>
            <b>O que conta.</b> Geral soma Ranqueada e Troféus. Guerra, amistosas e eventos ficam guardados, mas fora das contas.
          </p>
          ${
            API_USO
              ? html`
                <p>
                  <b>O app conta o uso.</b> Quais abas abrem, quanto tempo ficam, onde tocam e o que dá erro. Vai com um código sorteado do seu aparelho, sem seu nome, sem sua tag e sem seu endereço de internet.
                </p>
                <button class="sec" id="usb" aria-pressed="${uso.ligado()}">${uso.ligado() ? 'Parar de contar o meu uso' : 'Voltar a contar o meu uso'}</button>`
              : ''
          }
          ${
            T.length
              ? html`
                <p class="m">
                  ${todas.length} partidas guardadas. Primeira com horário: ${f(T[0].t)}. Mais recente: ${f(T.at(-1).t)}.
                </p>`
              : ''
          }
        </div>`;
    },
  });

$('dlg').addEventListener('click', e => {
  if (e.target.id !== 'usb') return;
  uso.liga(!uso.ligado());
  paint($('shc').scrollTop);
});

$('cmo').addEventListener('click', como);
