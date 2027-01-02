// Topo do Resumo: bandeira, nome do tamanho da tela e a zoeira do dia.

// bandeira, clã e carreira; o vexame do dia e o nome vêm junto
function palco() {
  const c = perfil || {};
  const q = [
    ['anos', c.anos ? plural(c.anos, 'ano', 'anos') : '', 'de jogo'],
    ['v', c.v && milhar(c.v), 'vitórias na vida'],
    ['b', c.b && milhar(c.b), 'batalhas'],
  ].filter(x => x[1]);
  $('cena').innerHTML =
    flag(CONTA.tag, c.esc, c.anos) +
    html`
      <span class="cv">
        ${c.cla ? `<span class="cla" style="color:var(--ink)">${esc(c.cla)}</span>` : ''}
        ${q.map(x => `<span><b style="color:var(--ink)">${x[1]}</b>${x[2]}</span>`).join('')}
      </span>`;
  if (bandeiraCaiu) $('cena').classList.remove('cai');
  bandeiraCaiu = 1;
  $('nome').textContent = CONTA.nome;
  vexame();
  fitName();
}

// começa em um diferente a cada visita; o botão passa para o próximo
let listaVexames = [];

let vexameAtual = -1;

function vexame(step = 0) {
  listaVexames = vexames(atuais, perfil || {}, rivais, analises, nivelAtual())
    .map((v, i) => [v.rv ? -9 + i : hash(CONTA.tag + v.t.slice(0, 9)) % 997, v])
    .sort((a, b) => a[0] - b[0])
    .map(x => x[1]);
  if (vexameAtual < 0) {
    try {
      vexameAtual = +localStorage.getItem('vexame') || 0;
      localStorage.setItem('vexame', vexameAtual + 1);
    } catch {
      vexameAtual = 0;
    }
  }
  vexameAtual = (vexameAtual + step) % listaVexames.length;
  const z = $('zoa');
  const t = listaVexames[vexameAtual].t;
  if (step && z.animate && !matchMedia('(prefers-reduced-motion:reduce)').matches)
    z.animate([{ opacity: 1 }, { opacity: 0 }], 90).onfinish = () => {
      z.textContent = t;
      z.animate(
        [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' },
      );
    };
  else z.textContent = t;
  $('vxn').innerHTML = html`
    <svg viewBox="0 0 24 24">
      <path d="M5 12h13M12 5l7 7-7 7"/>
    </svg>
    <span>${vexameAtual + 1}/${listaVexames.length}</span>`;
  $('vxn').hidden = listaVexames.length < 2;
}

$('vxn').addEventListener('click', () => vexame(1));

function fitName() {
  const e = $('nome');
  const W = e.parentNode.clientWidth - 32;
  if (W < 60) return;
  const n = [...CONTA.nome].length;
  const st = Math.max(62, Math.min(150, 150 - (n - 4) * 13));
  e.style.fontStretch = st + '%';
  e.style.fontSize = '100px';
  const r = document.createRange();
  r.selectNodeContents(e);
  const w = r.getBoundingClientRect().width || 1;
  e.style.fontSize = Math.min(150, (100 * W) / w) + 'px';
}

document.fonts?.addEventListener('loadingdone', () => {
  if (!$('v-resumo').hidden) fitName();
});

const CARGOS = { leader: 'Líder', coLeader: 'Colíder', elder: 'Ancião', member: 'Membro' };

$('cena').addEventListener('click', () => {
  const c = perfil || {};
  const N = [
    [c.anos && plural(c.anos, 'ano', 'anos'), c.dias ? `${milhar(c.dias)} dias de conta` : 'de jogo'],
    [c.v && milhar(c.v), 'vitórias'],
    [c.d && milhar(c.d), 'derrotas'],
    [c.b && milhar(c.b), 'batalhas'],
    [c.tc && milhar(c.tc), 'vitórias de 3 coroas'],
    [c.rec && milhar(c.rec), 'recorde de troféus'],
    [c.doa && milhar(c.doa), 'cartas doadas'],
    [c.band && milhar(c.band), 'bandeiras na coleção'],
    [c.emo && milhar(c.emo), 'emotes'],
    [c.mx && c.col && `${c.mx} de ${c.col}`, 'cartas no nível máximo'],
    [c.lga && 'Liga ' + c.lga, c.lgp ? `na ranqueada. Temporada passada: ${c.lgp}` : 'na ranqueada'],
    [c.cds > 0 && c.cd + 'º de ' + c.cn, 'em doações no clã esta semana'],
  ].filter(x => x[0]);
  open({
    tipo: 'carreira',
    title: CONTA.nome,
    html: () => html`
      <div style="width:150px;margin:0 auto">${flag(CONTA.tag, c.esc, c.anos)}</div>
      <p style="text-align:center;margin-top:12px">
        <b>${esc(c.cla || 'Sem clã')}</b>
        ${CARGOS[c.cargo] ? `<br><span class="m">${CARGOS[c.cargo]}</span>` : ''}
      </p>
      ${
        N.length
          ? `<div class="nn">${N.map(x => `<p><b>${x[0]}</b><span class="m">${x[1]}</span></p>`).join('')}</div>`
          : '<p class="sub">A carreira ainda não carregou. Abre de novo em um minuto.</p>'
      }
      ${
        c.ms?.length
          ? html`
            <h3 class="fase">Maestrias no máximo</h3>
            <p class="sub" style="margin:0">${plural(c.ms.length, 'carta que você levou', 'cartas que você levou')} até o fim.</p>
            <div class="ms">
              ${c.ms
                .map(
                  u => html`
                    <img src="https://api-assets.clashroyale.com/playerbadges/512/${esc(u)}.png" alt="" loading="lazy">`,
                )
                .join('')}
            </div>`
          : ''
      }
      <p class="m" style="margin-top:22px">O jogo não libera a bandeira de verdade. Esta o app cria a partir da sua tag: as cores e o desenho são só seus, o escudo é do seu clã e cada risco na lateral é um ano de jogo.</p>`,
  });
});
