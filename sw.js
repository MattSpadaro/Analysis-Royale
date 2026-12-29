// Abre sem internet com a última versão vista. Com internet, a página vem sempre da rede: nunca prende numa versão velha.
const C='app-1';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET')return;
  const font=u.hostname==='fonts.gstatic.com'||u.hostname==='fonts.googleapis.com',mine=u.origin===location.origin;if(!font&&!mine||u.pathname.includes('/data/'))return;
  const key=r.mode==='navigate'?new Request(u.origin+u.pathname):r;
  e.respondWith((async()=>{const c=await caches.open(C),old=await c.match(key);if(font&&old)return old;
    try{const x=await fetch(r);if(x.ok)e.waitUntil(c.put(key,x.clone()));return x}catch(err){if(old)return old;throw err}})())});
