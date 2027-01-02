// Gráficos de linha e de pontos do Resumo. Sem largura na tela, não desenham.

// saldo de vitórias menos derrotas: sobe em azul, desce em vermelho
function form(a) {
  const s = $('form');
  const W = s.clientWidth;
  const H = 180;
  const n = a.length;
  if (!W || !n) return;
  let t = 0;
  const v = [0, ...a.map(b => (t += b.win ? 1 : -1))];
  const hi = Math.max(...v, 1);
  const lo = Math.min(...v, -1);
  const X = i => 4 + (i * (W - 50)) / n;
  const Y = y => 12 + ((hi - y) * (H - 40)) / (hi - lo);
  const trecho = ganhou =>
    a.map((b, i) => (b.win === ganhou ? `M${X(i)} ${Y(v[i])}L${X(i + 1)} ${Y(v[i + 1])}` : '')).join('');
  s.innerHTML = html`
    <line x1="4" x2="${W - 46}" y1="${Y(0)}" y2="${Y(0)}" stroke="#4a443a" stroke-dasharray="3 4"/>
    <g fill="none" stroke-width="${n > 300 ? 1.6 : n > 100 ? 2.4 : 3.5}" stroke-linecap="round">
      <path d="${trecho(false)}" stroke="var(--los)"/>
      <path d="${trecho(true)}" stroke="var(--win)"/>
    </g>
    <circle cx="${X(n)}" cy="${Y(v[n])}" r="5" fill="var(--ink)"/>
    <text x="${X(n) + 9}" y="${Y(v[n]) + 6}" style="fill:var(--ink);font-weight:700;font-size:17px">${saldo(balanco(a))}</text>
    <text x="4" y="${H - 3}">${plural(n, 'partida', 'partidas')}</text>
    <text x="${X(n)}" y="${H - 3}" text-anchor="end">última</text>`;
}

function evo() {
  const R = rolling(atuais);
  const s = $('evo');
  $('ev').hidden = atuais.length < 20;
  const W = s.clientWidth;
  const H = 150;
  if (atuais.length < 20 || !W) return;
  const X = i => 4 + (i * (W - 52)) / (R.length - 1);
  const Y = v => 12 + (1 - v) * (H - 36);
  const z = R.at(-1);
  const d = z - R[0];
  const M = atuais.length >> 1;
  const p1 = balanco(atuais.slice(0, M));
  const p2 = balanco(atuais.slice(M));
  const gg = guess(p2.r - p1.r, (p1.n * p2.n) / atuais.length, Math.max(0.05, Math.min(0.95, rate(atuais))));
  $('ev-h').textContent = gg.sure < 0.8 ? 'Na mesma' : p2.r > p1.r ? 'Olha ele subindo' : 'Ladeira abaixo';
  s.innerHTML = html`
    <line x1="4" x2="${W - 48}" y1="${Y(0.5)}" y2="${Y(0.5)}" stroke="var(--mut)" stroke-dasharray="3 4"/>
    <text x="4" y="${H - 4}">linha: 50%</text>
    <path d="M${R.map((v, i) => X(i) + ' ' + Y(v)).join('L')}" fill="none" stroke="var(--win)" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="${X(R.length - 1)}" cy="${Y(z)}" r="5" fill="var(--${z >= 0.5 ? 'win' : 'los'})"/>
    <text x="${W - 38}" y="${Y(z) + 6}" style="font-weight:700;font-size:16px;fill:var(--${z >= 0.5 ? 'win' : 'los'})">${porcento(z)}</text>`;
  $('evn').innerHTML =
    `Aproveitamento de 10 em 10 partidas: começou em ${porcentoForte(R[0])}, chegou a ${porcentoForte(Math.max(...R))} e está em ${porcentoForte(z)}. Primeira metade: ${porcentoForte(p1.r)}. Segunda: ${porcentoForte(p2.r)}.${gg.sure < 0.8 ? ' Essa diferença ainda cabe na sorte.' : ''}`;
}

function troph() {
  const a = atuais.filter(b => b.m === 'Troféus' && b.tr != null && b.dt != null);
  const s = $('tro');
  $('tf').hidden = a.length < 3;
  const W = s.clientWidth;
  const H = 130;
  if (a.length < 3 || !W) return;
  let t0 = a[0].tr;
  const v = [t0, ...a.map(b => (t0 += b.dt))];
  const z = a.at(-1).tr + a.at(-1).dt;
  const d = v.at(-1) - v[0];
  const hi = Math.max(...v);
  const lo = Math.min(...v);
  const X = i => 6 + (i * (W - 12)) / (v.length - 1);
  const Y = y => 22 + ((hi - y) * (H - 46)) / (hi - lo || 1);
  $('tf-h').textContent = filtroDeck ? 'Troféus com esse deck' : milhar(z) + ' troféus';
  $('tf-d').innerHTML = html`
    <b class="${d >= 0 ? 'w' : 'l'}">${d >= 0 ? '+' : '−'}${Math.abs(d)}</b> <span class="m">em ${a.length} partidas</span>`;
  s.innerHTML = html`
    <path d="M${v.map((y, i) => X(i) + ' ' + Y(y)).join('L')}" fill="none" stroke="var(--${d >= 0 ? 'win' : 'los'})" stroke-width="3" stroke-linejoin="round"/>
    <text x="${Math.min(W - 30, Math.max(30, X(v.indexOf(hi))))}" y="${Y(hi) - 8}" text-anchor="middle">${milhar(hi)}</text>
    <text x="${Math.min(W - 30, Math.max(30, X(v.indexOf(lo))))}" y="${Y(lo) + 18}" text-anchor="middle">${milhar(lo)}</text>`;
}

function sct() {
  const guarda = registro('elixir');
  const s = $('sct');
  const W = s.clientWidth;
  const H = 300;
  const L = atuais.filter(hasLeak);
  const a = L.filter(played).slice(-300);
  const me = L.filter(b => b.lk > LARGOU);
  const he = L.filter(b => b.olk > LARGOU && b.lk <= LARGOU);
  $('lkb').hidden = !L.length;
  if (!W || !L.length) return;
  // área normal de 0 a 10; quem passou disso vira uma bolinha com a contagem na beirada
  const x0 = 26;
  const x1 = W - 52;
  const y0 = H - 46;
  const y1 = 52;
  const X = v => x0 + (v * (x1 - x0)) / LARGOU;
  const Y = v => y0 - (v * (y0 - y1)) / LARGOU;
  const tk = [0, 2, 4, 6, 8, 10];
  const bola = (x, y, n) =>
    n
      ? html`
        <circle cx="${x}" cy="${y}" r="17" fill="var(--ink)"/>
        <text x="${x}" y="${y + 5}" text-anchor="middle" style="fill:#000;font-weight:800;font-size:15px">${n}</text>`
      : '';
  s.innerHTML =
    tk
      .map(
        t => html`
          <line x1="${x0}" x2="${x1}" y1="${Y(t)}" y2="${Y(t)}" stroke="var(--ln)"/>
          <text x="18" y="${Y(t) + 4}" text-anchor="end">${t}</text>
          <text x="${X(t)}" y="${y0 + 20}" text-anchor="middle">${t}</text>`,
      )
      .join('') +
    `<line x1="${X(0)}" y1="${Y(0)}" x2="${x1}" y2="${y1}" stroke="var(--mut)" stroke-dasharray="3 4"/>` +
    a
      .map(
        b => html`
          <circle cx="${X(b.lk)}" cy="${Y(b.olk)}" r="5.5" fill="var(--${b.win ? 'win' : 'los'})" fill-opacity=".8"/>`,
      )
      .join('') +
    bola((x0 + x1) / 2, 20, he.length) +
    (he.length ? `<text x="${(x0 + x1) / 2 + 25}" y="25">o rival passou de 10</text>` : '') +
    bola(W - 20, (y0 + y1) / 2, me.length) +
    (me.length
      ? html`
        <text x="${W - 20}" y="${(y0 + y1) / 2 + 36}" text-anchor="middle">você</text>
        <text x="${W - 20}" y="${(y0 + y1) / 2 + 51}" text-anchor="middle">+10</text>`
      : '') +
    html`
      <text x="${x1}" y="${H - 6}" text-anchor="end">vazado por você</text>
      <text x="0" y="${he.length ? 41 : 35}">vazado pelo rival</text>`;
  const u = a.filter(b => b.lk < b.olk).length;
  $('lkn').innerHTML = html`
    <b class="w">Azul</b> é vitória, <b class="l">vermelho</b> é derrota. Acima da linha, o rival vazou mais: ${u} de ${a.length}.`;
  const row = (t, g) => {
    if (!g.length) return '';
    const r = balanco(g);
    return html`
      <button class="lnk" data-l="${guarda(t, g)}">
        <span>
          ${t}
          <br>
          <span class="m">${plural(g.length, 'partida', 'partidas')}</span>
        </span>
        <span>${placar(r.w, r.l)}</span>
      </button>`;
  };
  $('lkg').innerHTML =
    me.length + he.length
      ? html`
        <h3 class="fase">Quando passa de 10</h3>
        <p class="sub" style="margin:0 0 6px">Jogar fora tanto elixir costuma ser gente que desistiu, caiu ou se distraiu. Conta no placar, mas fica fora do gráfico e das médias de elixir.</p>
        ${row('O rival passou de 10', he)}
        ${row('Você passou de 10', me)}`
      : '';
}
