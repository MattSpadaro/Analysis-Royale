// Ferramentas de texto e de tela usadas por todos os outros arquivos.

// Convenção nos arquivos daqui: b é uma partida, a é uma lista de partidas, w/l/n/r são vitórias, derrotas, total e aproveitamento.
// CARDS, SPRITE, ESCUDOS, API e BALANCEAMENTO entram na montagem (scripts/build.py).

// a folha de fontes entra como 'print' para não segurar a tela; quando chega, passa a valer
{
  const f = document.getElementById('fontes');
  const usa = () => (f.media = 'all');
  if (f.sheet) usa();
  else f.addEventListener('load', usa);
}

const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
// Texto com HTML em várias linhas: a quebra de linha e o recuo servem só para ler e não vão para a tela.
const semRecuo = new WeakMap();
const html = (partes, ...valores) => {
  if (!semRecuo.has(partes)) semRecuo.set(partes, partes.map(x => x.replace(/\n\s*/g, '')));
  const limpas = semRecuo.get(partes);
  return valores.reduce((texto, v, i) => texto + v + limpas[i + 1], limpas[0]);
};

const nomeCarta = i => CARDS[i]?.[2] || 'Carta ' + i;
const porcento = r => (r == null ? '–' : Math.round(r * 100) + '%');
const decimal = x => (x == null ? '–' : x.toFixed(1).replace('.', ','));
const milhar = x => Number(x).toLocaleString('pt-BR');
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);

const nomeDeck = ids => capaDeck(ids).map(nomeCarta).join(' e ');

const semAcento = t =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f.\-]/g, '')
    .toLowerCase();

const placar = (w, l) => `<span class="vz"><b class="w">${w}V</b> <b class="l">${l}D</b></span>`;
const porcentoForte = x => `<b style="color:var(--ink)">${porcento(x)}</b>`;
const porcentoGrande = r => (r == null ? '–' : Math.round(r * 100) + '<small>%</small>');
const marcaBotao = (g, b) => g.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
// Cada bloco da tela guarda as suas próprias listas de partidas e zera só as suas ao se redesenhar. O botão leva "bloco:posição".
const LISTAS = {};

const registro = bloco => {
  const lista = (LISTAS[bloco] = []);
  return (titulo, partidas) => bloco + ':' + (lista.push([titulo, partidas]) - 1);
};

// o lado que tem mais vem primeiro: dá para ver quem está ganhando sem contar
const quadrados = (x, v = 1) => {
  const L = ['<i></i>'.repeat(Math.round(x.w / v)), '<i class="l"></i>'.repeat(Math.round(x.l / v))];
  return (x.l > x.w ? L.reverse() : L).join('');
};

// uma partida, um quadrado; com muitas, cada quadrado vale várias
const vale = (...x) => Math.ceil(Math.max(...x.map(y => y.n)) / 90) || 1;

const quad = (x, v = 1) => html`
  <span class="qd" role="img" aria-label="${x.w} vitórias e ${x.l} derrotas">
    ${quadrados(x, v)}
  </span>`;

const linha = (t, x, v) => html`
  <span class="ln2">
    <b>${t}</b>
    <span>${placar(x.w, x.l)}</span>
    <span class="num">${porcentoGrande(x.r)}</span>
    ${quad(x, v)}
  </span>`;

const dupla = (x, v = vale(x.yes, x.no)) =>
  linha(x.par[0], x.yes, v) +
  linha(x.par[1], x.no, v) +
  (v > 1 ? `<span class="m" style="display:block;margin-top:8px">Cada quadrado vale ${v} partidas.</span>` : '');
