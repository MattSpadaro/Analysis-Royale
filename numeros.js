// Página dos números: lê as somas do servidor de uso e desenha. Não guarda nada.
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const num = n => Math.round(n || 0).toLocaleString('pt-BR');
const tempo = s => (s < 60 ? Math.round(s) + ' s' : s < 3600 ? Math.floor(s / 60) + ' min ' + Math.round(s % 60) + ' s' : (s / 3600).toFixed(1).replace('.', ',') + ' h');
const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '–');
const grande = (v, t) => `<div><b>${v}</b><span class="m">${t}</span></div>`;

const lista = (titulo, sub, L, valor, texto, nome = x => x.nome) => {
  const m = Math.max(...L.map(valor), 1);
  return `<section><h2>${titulo}</h2><p>${sub}</p>${
    L.map(x => `<div class="l"><span>${esc(nome(x))}</span><span>${texto(x)}</span><i style="width:${(valor(x) / m) * 100}%"></i></div>`).join('') ||
    '<p style="margin-top:10px">Nada ainda.</p>'
  }</section>`;
};
const grafico = L => {
  const m = Math.max(...L.map(x => x[1]), 1);
  return `<div class="g">${L.map(([t, v]) => `<div>${v ? num(v) : ''}<i style="height:${v ? Math.max(3, (v / m) * 80) : 0}%"></i>${t}</div>`).join('')}</div>`;
};
const diaMes = d => new Date(d * 864e5).toISOString().slice(5, 10).split('-').reverse().join('/');

const BLOCOS = {
  lig: 'Por liga', prs: 'Período do placar', odk: 'Ordem das cartas', odd: 'Virar a ordem', larry: 'Pasta do Larry', rep: 'Figurinha repetida', vis: 'Desde a última visita', ls1: 'Última sessão', dg: 'O que mais te derruba', fato: 'Fato consumado', desc: 'Desculpas testadas', gd: 'Onde você se cria',
  hr: 'Quando você joga', pr: 'Devia ter parado', ev: 'Evolução', tf: 'Troféus', lkb: 'Elixir jogado fora', fim: 'Como a cortina fecha', subindo: 'Subindo no topo',
  cardapio: 'Outro cardápio', seudeck: 'Seu deck no topo', repetidos: 'Figurinha repetida', t1: 'Você e os tops', t2: 'O que pesa mais em você', t3: 'Carta a carta com os tops',
  t4: 'O que eles usam e você não', t5: 'O que eles enfrentam', vxn: 'Próximo vexame', shz: 'Compartilhar vexame', acc: 'Trocar de conta', flt: 'Filtro', cena: 'Bandeira (carreira)',
  fenv: 'Enviar imagem', fsal: 'Salvar imagem', shx: 'Fechar folha', shb: 'Voltar na folha', qs: 'Buscar carta', how: 'Como funciona', cmo: 'Como funciona (rodapé)', shr: 'Compartilhar link',
};
const ABAS = { resumo: 'Resumo', desculpas: 'Desculpas', cartas: 'Cartas', meta: 'Meta', decks: 'Decks', contra: 'Contra', jogo: 'Meu jogo', entrada: 'Tela de entrada' };
const bonito = x => { const s = x.nome.slice(x.nome.indexOf(':') + 1); return (/^toque/.test(x.nome) && ABAS[s] ? ABAS[s] + ', fora de bloco' : ABAS[s]) || BLOCOS[s] || s.replace(/^(contra|jogo|meta|desculpas|cartas|decks) /, (_, a) => ABAS[a] + ': ').replace(/^./, c => c.toUpperCase()); };

function pinta(d) {
  const g = d.geral, k = 1 / d.parte, E = p => d.eventos.filter(e => e.nome.startsWith(p + ':'));
  const pv = x => `${num(x.pessoas * k)} ${x.pessoas === 1 ? 'pessoa' : 'pessoas'}`;
  const pn = x => `${pv(x)}, ${num(x.n * k)}×`;
  const grupo = (p, t, s) => lista(t, s, E(p), x => x.n, pn, bonito);
  const dias = [];
  for (let i = d.hoje - d.dias + 1; i <= d.hoje; i++) dias.push(d.porDia.find(x => x.dia === i) || { dia: i, pessoas: 0, visitas: 0 });
  const passo = Math.ceil(dias.length / 10);
  const horas = Array.from({ length: 24 }, (_, h) => [h % 6 ? '' : h + 'h', (d.hora.find(x => x.nome === h)?.n || 0) * k]);
  const r = d.retorno, tempos = E('tempo'), nomes = { 0: 'No navegador', 1: 'Instalado' };
  $('tudo').innerHTML = `
    ${d.parte < 1 ? `<p>Muita visita: estes números vêm de ${Math.round(d.parte * 100)}% das pessoas, multiplicados.</p>` : ''}
    <div class="ns">
      ${grande(num(d.ativos.hoje), 'pessoas hoje')}${grande(num(d.ativos.semana), 'em 7 dias')}${grande(num(d.ativos.mes), 'em 30 dias')}${grande(num(d.ativos.novos), 'novas no período')}
      ${grande(num(g.visitas * k), 'visitas no período')}${grande(g.pessoas ? (g.visitas / g.pessoas).toFixed(1).replace('.', ',') : '–', 'visitas por pessoa')}
      ${grande(tempo(g.meio), 'visita típica')}${grande(tempo((g.seg || 0) * k), 'tempo somado')}${grande(pct(g.rapidas, g.visitas), 'saíram em menos de 10 s')}
      ${grande(g.abriu ? (g.abriu / 1e3).toFixed(1).replace('.', ',') + ' s' : '–', 'até abrir')}${grande(pct(g.comErro, g.visitas), 'visitas com erro')}
    </div>
    <h2>Quem volta</h2><p>Só conta quem já teve tempo de voltar. Com pouca gente, uma pessoa muda tudo.</p>
    <div class="ns">${grande(pct(r.volta1, r.base1), `no dia seguinte (${num(r.volta1)} de ${num(r.base1)})`)}${grande(pct(r.volta7, r.base7), `em até 7 dias (${num(r.volta7)} de ${num(r.base7)})`)}${grande(pct(r.volta30, r.base30), `entre 8 e 30 dias (${num(r.volta30)} de ${num(r.base30)})`)}</div>
    ${d.dias > 1 ? `<h2>Pessoas por dia</h2>${grafico(dias.map((x, i) => [(dias.length - 1 - i) % passo ? '' : diaMes(x.dia), x.pessoas * k]))}` : ''}
    <h2>Visitas por hora</h2>${grafico(horas)}
    <div class="cols">
      ${lista('Tempo em cada aba', 'Com a tela acesa.', tempos.sort((a, b) => b.n - a.n), x => x.n, x => `${pv(x)}, ${tempo(x.n * k)}`, bonito)}
      ${grupo('aba', 'Abas abertas', 'Pessoas e vezes.')}
      ${grupo('parte', 'Divisões dentro das abas', 'O que escolhem em cada aba.')}
      ${grupo('visto', 'Blocos vistos', 'Ficaram na tela por 1 segundo ou mais, no máximo uma vez por abertura.')}
      ${grupo('toque', 'Onde tocam', 'Todo botão, pelo bloco onde está.')}
      ${grupo('folha', 'Folhas abertas', 'O que sobe por cima da tela.')}
      ${grupo('envio', 'Compartilhar imagem', 'Tentou, foi, desistiu, salvou ou foi recusado.')}
      ${grupo('filtro', 'Filtros', 'Qual mudam.')}
      ${grupo('comparou', 'Comparações', 'Com quem se medem na Meta.')}
      ${grupo('troca', 'Como trocam de aba', 'Deslizando ou tocando.')}
      ${lista('De onde vêm', 'Ícone é o app instalado.', d.origem, x => x.n, pn)}
      ${lista('Conta que abrem', 'A primeira conta aberta no aparelho é a sua.', d.conta, x => x.n, pn)}
      ${lista('Instalado', '', d.instalado, x => x.n, pn, x => nomes[x.nome])}
      ${lista('Sistema', '', d.sistema, x => x.n, pn)}
      ${lista('Navegador', '', d.navegador, x => x.n, pn)}
      ${lista('Versão do app', '', d.versao, x => x.n, pn)}
      ${grupo('falha', 'Servidor falhou', 'O código é a resposta que veio.')}
      ${lista('Erros', 'Mensagem do navegador, sem tag e sem endereço.', d.erros, x => x.n, pn)}
    </div>
    <p style="margin-top:32px">Atualizado às ${new Date(d.em).toLocaleTimeString('pt-BR')}. Muda a cada 2 minutos.</p>`;
}

let vez = 0;
async function abre(dias) {
  const eu = ++vez;
  $('bt').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.d === dias));
  try {
    const { uso } = await (await fetch('data/config.json')).json();
    const r = await fetch(`${uso}/?dias=${dias}`);
    if (!r.ok) throw 0;
    const d = await r.json();
    if (eu === vez) pinta(d);
  } catch (e) {
    console.error(e);
    if (eu === vez) $('tudo').innerHTML = '<p>O servidor dos números não respondeu. Tente de novo em um minuto.</p>';
  }
}
$('bt').addEventListener('click', e => e.target.dataset.d && abre(+e.target.dataset.d));
abre(7);
