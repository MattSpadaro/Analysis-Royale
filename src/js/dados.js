// Dados de um jogador: baixa em pacotes, guarda no aparelho ainda empacotado e só abre o que mudou.
// Uma ficha é { tag, nome, at, perfil?, furos?, blocos: [texto], aberto: texto }. Blocos fechados nunca mudam.

const guardado = async url => {
  try { return await (await (await caches.open('dados')).match(url))?.json(); } catch { /* sem espaço ou janela anônima */ }
};
// devolve se conseguiu guardar
const guardar = async (url, valor) => {
  try { await (await caches.open('dados')).put(url, new Response(JSON.stringify(valor))); return true; } catch { return false; }
};
const lembrado = chave => {
  try { const v = JSON.parse(localStorage.getItem(chave)); return Array.isArray(v) ? v : []; } catch { return []; }
};

const chaveDaFicha = tag => API + '/f3/' + tag;
const fichaGuardada = async tag => {
  const f = await guardado(chaveDaFicha(tag));
  if (!Array.isArray(f?.blocos)) return null;
  usouFicha(tag);
  return f;
};

// O aparelho fica com as 12 fichas usadas por último. As contas da pessoa ("contas") nunca saem.
const MAX_FICHAS = 12;
function usouFicha(tag) {
  const lista = [tag, ...lembrado('fichas').filter(t => t !== tag)].slice(0, 40);
  try { localStorage.setItem('fichas', JSON.stringify(lista)); } catch { /* segue sem lembrar */ }
}
async function limparFichas() {
  try {
    const cache = await caches.open('dados'), contas = lembrado('contas').map(a => a?.tag), recentes = lembrado('fichas');
    const vez = tag => recentes.includes(tag) ? recentes.indexOf(tag) : Infinity;
    const fichas = [];
    for (const pedido of await cache.keys()) {
      const [, formato, tag] = pedido.url.match(/\/(f\d+)\/(\w+)$/) || [];
      if (formato === 'f3') fichas.push({ pedido, tag, vez: vez(tag) });
      else if (formato) await cache.delete(pedido); // formato antigo, que ninguém mais lê
    }
    fichas.sort((a, b) => a.vez - b.vez);
    for (const f of fichas.slice(MAX_FICHAS)) if (!contas.includes(f.tag)) await cache.delete(f.pedido);
  } catch { /* sem armazenamento não há o que limpar */ }
}

// Pede ao servidor só os blocos que faltam. Lança Error com a mensagem do servidor e o código em "s".
let gravacao = Promise.resolve(false); // a última gravação de ficha: espere por ela antes de sair da página
async function baixarFicha(tag, antes) {
  let blocos = antes?.blocos || [], parte;
  do {
    const resposta = await fetch(`${API}/j/${tag}?b=${blocos.length}`);
    parte = await resposta.json();
    if (!resposta.ok) throw Object.assign(new Error(parte.erro), { s: resposta.status });
    if (parte.fechados < blocos.length) { blocos = []; continue; } // a conta foi refeita no servidor
    blocos = [...blocos, ...parte.blocos];
    if (!parte.blocos.length) break;
  } while (blocos.length < parte.fechados);
  const { tag: t, nome, at, furos } = parte;
  const ficha = { tag: t, nome, at, furos, perfil: parte.perfil || antes?.perfil, blocos, aberto: parte.aberto, atrasado: parte.atrasado };
  usouFicha(tag);
  gravacao = guardar(chaveDaFicha(tag), ficha);
  gravacao.then(limparFichas);
  return ficha;
}

// Quem cola a tag baixa a ficha antes de trocar de página. Este recado, que vale uma vez, evita baixar tudo de novo na chegada.
const recemBaixada = {
  marca(tag) { try { sessionStorage.setItem('recem', tag + ' ' + Date.now()); } catch { /* baixa de novo */ } },
  usa(tag) {
    try {
      const [t, quando] = (sessionStorage.getItem('recem') || '').split(' ');
      sessionStorage.removeItem('recem');
      return t === tag && Date.now() - quando < 3e4;
    } catch { return false; }
  },
};

const abertos = new Map(); // texto do bloco fechado -> partidas, para não abrir duas vezes na mesma visita
async function partidasDaFicha(ficha) {
  const listas = await Promise.all(ficha.blocos.map(texto => {
    if (!abertos.has(texto)) abertos.set(texto, unpack(texto));
    return abertos.get(texto);
  }));
  return [...listas.flat(), ...await unpack(ficha.aberto)].reverse(); // mais nova primeiro
}
