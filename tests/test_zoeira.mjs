// Um jogador sem fraqueza nenhuma (resultado sorteado) quase não pode receber acusação forte. E nenhuma frase pode sair quebrada.
import {readFileSync} from 'node:fs';import assert from 'node:assert';
const R=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8'),CARDS=JSON.parse(R('src/cards.json')),T=JSON.parse(R('data/tops.json')).battles;
const pc=r=>Math.round(r*100)+'%',k=x=>Number(x).toLocaleString('pt-BR'),f1=x=>x.toFixed(1).replace('.',','),nm=i=>CARDS[i]?.[2]||'Carta '+i,pl=(n,a,b)=>k(n)+' '+(n===1?a:b);
const M=new Function('CARDS','nomesDecks','ESCUDOS','decimal','porcento','milhar','nomeCarta','plural',R('src/js/metricas.js')+R('src/js/nivel.js')+R('src/js/zoeira.js')+';return{merge,analyze,patterns,vexames,zoaPadrao,zoaPartida,zoaPatch,prova}')(CARDS,{},{},f1,pc,k,nm,pl);
let s=11;const rnd=()=>(s=(s*1103515245+12345)%2147483648)/2147483648;
const jogador=(n,p)=>{const L=[];let t=Date.UTC(2026,11,1);for(let i=0;i<n;i++){t+=rnd()<.12?9*36e5:24e4;const w=rnd()<p,z=T[rnd()*T.length|0];L.push({t:new Date(t).toISOString().replace(/[-:]/g,''),o:'r'+i,ot:'T'+i,c:w?1:0,oc:w?0:1,md:T[rnd()<.7?0:5].md,od:z.od,hp:i,ohp:i,lk:rnd()*14,olk:rnd()*14,m:'Troféus',nv:15.5+rnd(),onv:15.5+rnd(),tr:14000,otr:14000-rnd()*300,dt:w?30:-30,tw:[7728,rnd()*4858|0,4858],otw:[7728,4406]})}return M.merge([{battles:L.reverse()}])};
const P={cla:'Clã',cargo:'leader',anos:7,dias:2700,v:8000,d:6000,b:14000,rec:15000,col:124,mx:47,lga:5,lgp:7,cn:40,cd:39,cds:0,des:11,emo:234,ms:Array(9)},forte=/já sabe o final|nem precisa jogar|medo de altura|exemplo pra tropa/;
let falso=0,N=100;for(let i=0;i<N;i++)falso+=M.vexames(jogador(60,.5),{}).some(v=>forte.test(v.t));
assert.ok(falso<=15,`acusação forte falsa em ${falso}% das contas`);
let frases=0;for(const n of[1,2,5,15,40,150])for(const p of[0,.3,.5,.7,1])for(const perfil of[P,{}]){const a=jogador(n,p),A=M.analyze(a),Q=M.patterns(A);
  for(const t of[...M.vexames(a,perfil,[],A).map(v=>v.t),...Q.bad.map(x=>M.zoaPadrao(x,1)),...Q.good.map(x=>M.zoaPadrao(x,0)),...a.map(M.zoaPartida)]){frases++;assert.ok(t&&!/undefined|NaN|null|\[object|Infinity/.test(t),t)}}
// "Não muda nada" só com prova: a margem inteira dentro de 5 pontos. Com poucas partidas, nunca; com milhares e sorteio puro, tem que aparecer.
const nada=n=>M.analyze(jogador(n,.5)).filter(x=>x.state==='nada');
for(const n of[40,150,400])for(let i=0;i<5;i++)assert.equal(nada(n).length,0,`disse que não muda nada com ${n} partidas`);
const prova=nada(9000);assert.ok(prova.length>0);for(const x of prova)assert.ok(Math.abs(x.diff)+x.margem<=.05,x.id);
const c=(n,w)=>({n,w,l:n-w,r:w/n});
assert.match(M.zoaPatch(c(10,5),c(10,5),1),/Ainda não dá pra saber/);assert.match(M.zoaPatch(c(3000,1500),c(3000,1510),1),/não mudou nada/);
console.log(`OK, ${falso}% de acusação forte falsa, ${frases} frases conferidas`);
if(process.argv[2])for(const f of process.argv.slice(2)){const d=JSON.parse(readFileSync(f)),a=M.merge([{battles:d.battles}]).filter(b=>['Ranqueada','Troféus'].includes(b.m)),A=M.analyze(a),Q=M.patterns(A);console.log('\n'+d.nome,a.length);for(const v of M.vexames(a,d.perfil,[],A))console.log(' ',v.t);console.log(' >',Q.bad.map(x=>M.zoaPadrao(x,1)+' ['+M.prova(x)+']').join(' | '))}
