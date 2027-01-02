// Abre sem internet com a última versão vista. Com internet, a página vem da rede e nunca prende numa versão velha.
// Se a rede passar de 3 segundos, abre a cópia guardada e a nova fica pronta para a próxima vez.
// Os dados das partidas não passam por aqui: a página cuida deles no cache "dados".
const CACHE = 'app-5';
const ESPERA = 3000;
const FONTES = ['fonts.gstatic.com', 'fonts.googleapis.com'];

self.addEventListener('install', evento => {
  self.skipWaiting();
  // já deixa a página guardada: a cópia da versão anterior sai daqui a pouco
  evento.waitUntil(caches.open(CACHE).then(cache => cache.add('./')).catch(() => {}));
});

self.addEventListener('activate', evento => evento.waitUntil((async () => {
  for (const nome of await caches.keys()) if (nome.startsWith('app-') && nome !== CACHE) await caches.delete(nome);
  await clients.claim();
})()));

self.addEventListener('fetch', evento => {
  const pedido = evento.request, url = new URL(pedido.url);
  if (pedido.method !== 'GET') return;
  const fonte = FONTES.includes(url.hostname), daqui = url.origin === location.origin;
  if (!fonte && !daqui || url.pathname.includes('/data/')) return;
  evento.respondWith(responde(evento, pedido, url, fonte));
});

async function responde(evento, pedido, url, fonte) {
  const cache = await caches.open(CACHE);
  // a página é a mesma para qualquer ?p=TAG
  const chave = pedido.mode === 'navigate' ? new Request(url.origin + url.pathname) : pedido;
  const copia = await cache.match(chave);
  // letra e arte não mudam: a cópia serve
  if ((fonte || url.pathname.includes('/arte/')) && copia) return copia;

  const rede = fetch(pedido).then(resposta => {
    if (resposta.ok) evento.waitUntil(cache.put(chave, resposta.clone()));
    return resposta;
  });
  if (!copia) return rede;
  evento.waitUntil(rede.catch(() => {}));
  const demora = new Promise(pronto => setTimeout(pronto, ESPERA, copia));
  return Promise.race([rede.catch(() => copia), demora]);
}
