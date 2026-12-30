// Dados de um jogador: baixa em pacotes, guarda no aparelho ainda empacotado e só abre o que mudou.
// Uma ficha é { tag, nome, at, perfil?, furos?, blocos: [texto], aberto: texto }. Blocos fechados nunca mudam.

const guardado = async url => {
  try { return await (await (await caches.open('dados')).match(url))?.json(); } catch { /* sem espaço ou janela anônima */ }
};
const guardar = async (url, valor) => {
  try { await (await caches.open('dados')).put(url, new Response(JSON.stringify(valor))); } catch { /* segue sem guardar */ }
};

const chaveDaFicha = tag => API + '/f3/' + tag;
const fichaGuardada = async tag => {
  const f = await guardado(chaveDaFicha(tag));
  return Array.isArray(f?.blocos) ? f : null;
};

// Pede ao servidor só os blocos que faltam. Lança Error com a mensagem do servidor e o código em "s".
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
  const ficha = { tag: t, nome, at, furos, perfil: parte.perfil || antes?.perfil, blocos, aberto: parte.aberto };
  guardar(chaveDaFicha(tag), ficha);
  return ficha;
}

const abertos = new Map(); // texto do bloco fechado -> partidas, para não abrir duas vezes na mesma visita
async function partidasDaFicha(ficha) {
  const listas = await Promise.all(ficha.blocos.map(texto => {
    if (!abertos.has(texto)) abertos.set(texto, unpack(texto));
    return abertos.get(texto);
  }));
  return [...listas.flat(), ...await unpack(ficha.aberto)].reverse(); // mais nova primeiro
}
