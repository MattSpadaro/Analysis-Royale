// Funções puras: recebem partidas em ordem cronológica, devolvem métricas.
const wins=a=>{let w=0;for(const b of a)if(b.win)w++;return w};
const rate=a=>a.length?wins(a)/a.length:null;
const mean=a=>{let s=0,n=0;for(const x of a)if(typeof x==='number'){s+=x;n++}return n?s/n:null};
const score=(n,w)=>({n,w,l:n-w,r:n?w/n:null}),rec=a=>score(a.length,wins(a));
const dkey=d=>[...d].sort((a,b)=>a-b).join('-');
const avgCost=d=>mean(d.map(i=>CARDS[i]?.[1]));
function merge(docs){
  const seen=new Map(),out=[];
  for(const d of [...docs].sort((a,b)=>String(a.at).localeCompare(String(b.at))))
    for(const b of [...(d.battles||[])].reverse()){
      if(!Array.isArray(b.md)||!Array.isArray(b.od))continue;
      const k=[b.o,b.hp,b.ohp,dkey(b.od)].join('|');
      const n={...b,m:b.m==='Estrada'?'Troféus':b.m,win:b.c>b.oc,deck:dkey(b.md),ts:ms(b.t),ac:avgCost(b.od)};
      // mesma partida só se o horário bater (ou faltar em uma das duas)
      const L=seen.get(k)||[],old=L.find(x=>!x.t||!b.t||x.t===b.t&&(x.n||0)===(b.n||0));
      if(old){Object.assign(old,b.t?n:{...n,...old});continue}
      L.push(n);seen.set(k,L);out.push(n);
    }
  // sem horário = mais antigas; o resto em ordem de jogo
  return out.map((b,i)=>[b,i]).sort(([a,i],[b,j])=>(a.t||'').localeCompare(b.t||'')||i-j).map(([b],i,A)=>{const p=i?A[i-1][0]:null,near=p&&b.ts-p.ts<=36e5;b.i=i;b.pos=b.t?near?(p.pos||1)+1:1:0;b.prev=near?p.win:null;return b});
}
function streaks(a){
  let w=0,l=0,mw=0,ml=0;const aw=[],al=[],al2=[];
  a.forEach((b,i)=>{
    if(i){(a[i-1].win?aw:al).push(b)}
    if(l>=2)al2.push(b);
    if(b.win){w++;l=0}else{l++;w=0}
    mw=Math.max(mw,w);ml=Math.max(ml,l);
  });
  return{best:mw,worst:ml,now:w||-l,afterWin:rec(aw),afterLoss:rec(al),afterTwo:rec(al2)};
}
const isSpell=i=>i>=28e6&&i<29e6,isBuild=i=>i>=27e6&&i<28e6;
const P0=i=>isSpell(i)&&CARDS[i]?.[1]!=null&&CARDS[i][1]<=2,P1=i=>isSpell(i)&&CARDS[i]?.[1]>=4,P2=i=>!isSpell(i)&&CARDS[i]?.[1]>=6;
const num=x=>typeof x==='number';
// Fatores testados. f: true/false, ou null se a partida não tem o dado. fase: rival (deck dele), voce (seu momento), durante (com a partida rolando).
const FEATS=[
 {id:'barato',fase:'rival',nome:'Rival com feitiço de até 2 de elixir',f:b=>b.od.some(P0),card:P0,txt:'contra decks com feitiço de até 2 de elixir',grupo:'feitico'},
 {id:'barato2',fase:'rival',nome:'Rival com 2 ou mais feitiços baratos',f:b=>b.od.filter(P0).length>=2,card:P0,txt:'contra decks com 2 ou mais feitiços de até 2 de elixir',grupo:'feitico'},
 {id:'caro',fase:'rival',nome:'Rival com feitiço de 4 ou mais',f:b=>b.od.some(P1),card:P1,txt:'contra decks com feitiço de 4 ou mais de elixir',grupo:'pesado'},
 {id:'construcao',fase:'rival',nome:'Rival com construção',f:b=>b.od.some(isBuild),card:isBuild,txt:'contra decks com construção',grupo:'construcao'},
 {id:'tanque',fase:'rival',nome:'Rival com tropa de 6 ou mais',f:b=>b.od.some(P2),card:P2,txt:'contra decks com tropa ou construção de 6 ou mais de elixir',grupo:'tanque'},
 {id:'rapido',fase:'rival',nome:'Rival com deck rápido, média até 3,3',f:b=>b.ac<=3.3,txt:'contra decks rápidos, com custo médio até 3,3',grupo:'custo'},
 {id:'lento',fase:'rival',nome:'Rival com deck pesado, média de 4 ou mais',f:b=>b.ac>=4,txt:'contra decks pesados, com custo médio de 4 ou mais',grupo:'custo'},
 {id:'nivel',fase:'rival',nome:'Rival com cartas de nível maior que as suas',f:b=>num(b.nv)&&num(b.onv)?b.onv-b.nv>=.25:null,txt:'contra rivais com cartas de nível maior',grupo:'nivel'},
 {id:'tilt',fase:'voce',nome:'Vindo de uma derrota na mesma sessão',f:b=>b.prev==null?null:!b.prev,txt:'quando você vem de uma derrota',grupo:'momento'},
 {id:'maratona',fase:'voce',nome:'Da 6ª partida seguida em diante',f:b=>b.pos?b.pos>=6:null,txt:'da 6ª partida seguida em diante',grupo:'momento'},
 {id:'madrugada',fase:'voce',nome:'Entre meia-noite e 6 da manhã',f:b=>b.t?new Date(b.ts).getHours()<6:null,txt:'quando você joga de madrugada',grupo:'momento'},
 {id:'vazou',fase:'durante',nome:'Você vazou mais elixir que o rival',f:b=>num(b.lk)&&num(b.olk)?b.lk>b.olk:null,txt:'quando você vaza mais elixir que o rival',grupo:'elixir'},
];
function byCard(a){const m={};for(const b of a)for(const i of b.od)(m[i]??=[]).push(b);
  return Object.entries(m).map(([id,x])=>({id:+id,list:x,...rec(x)}))}
function byDeck(a){const m={};a.forEach(b=>(m[b.deck]??=[]).push(b));
  return Object.entries(m).map(([key,x])=>({key,ids:x[0].md,list:x,...rec(x),lk:mean(x.map(b=>b.lk))})).sort((p,q)=>q.n-p.n)}

// Geral = ranqueada + troféus (e partidas antigas sem modo conhecido)
const byMode=(a,m)=>a.filter(b=>m?b.m===m:!b.m||b.m==='Ranqueada'||b.m==='Troféus');
const byPeriod=(a,p,now=Date.now())=>p==='s'?lastSession(a):p==='7'?a.filter(b=>now-b.ts<7*864e5):a;
// mesmo deck separado pela combinação de evolução e herói usada
function byEvo(a){const g={};a.filter(b=>b.me).forEach(b=>(g[Object.entries(b.me).sort().join(';')]??=[]).push(b));
  return Object.values(g).map(x=>({me:x[0].me,list:x,...rec(x)})).sort((p,q)=>q.n-p.n)}
// horário da API: 20261229T100000.000Z
const ms=t=>t?Date.parse(t.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d).*/,'$1-$2-$3T$4:$5:$6Z')):NaN;
function lastSession(a,gap=60){
  let i=a.length-1;if(i<0||!a[i].t)return[];
  while(i>0&&a[i-1].t&&a[i].ts-a[i-1].ts<=gap*6e4)i--;
  return a.slice(i);
}
const rolling=(a,n=10)=>a.slice(n-1).map((_,i)=>rate(a.slice(i,i+n)));

// ---- comparação justa ----
// Só entram partidas em que você usou o mesmo deck, no mesmo modo, com e sem o fator (Mantel-Haenszel).
const layer=b=>b.deck+'|'+(b.m||''),layers=a=>{const m={};for(const b of a){const s=m[layer(b)]??=[0,0];s[0]+=b.win;s[1]++}return m};
const erfc=x=>{const t=1/(1+.3275911*x);return((((1.061405429*t-1.453152027)*t+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-x*x)};
// faixa onde o aproveitamento real deve estar, com 90% de confiança (Wilson)
const range=(w,n,z=1.645)=>{if(!n)return[0,1];const c=(w+z*z/2)/(n+z*z),h=z*Math.sqrt(w*(n-w)/n+z*z/4)/(n+z*z);return[Math.max(0,c-h),Math.min(1,c+h)]};
const GOAL=30; // peso em que a margem de erro da diferença cai para uns 15 pontos
function compare(yes,all,total=layers(all)){
  const Y=layers(yes);let a=0,n1=0,c=0,n0=0,W=0,D=0,E=0,V=0;const ok=new Set();
  for(const k in Y){const [x,m]=Y[k],[w,N]=total[k],z=N-m,y=w-x;if(!z)continue;ok.add(k);
    a+=x;n1+=m;c+=y;n0+=z;W+=m*z/N;D+=(x*z-y*m)/N;E+=x-m*w/N;V+=N>1?m*z*w*(N-w)/(N*N*(N-1)):0}
  const chi=V?Math.max(0,Math.abs(E)-.5)**2/V:0;
  return{yes:score(n1,a),no:score(n0,c),diff:W?D/W:0,z:Math.sqrt(chi)*Math.sign(D),p:erfc(Math.sqrt(chi/2)),conf:Math.min(1,W/GOAL),
    used:n1+n0,total:all.length,miss:W&&W<GOAL?Math.ceil((n1+n0)*(GOAL/W-1)/5)*5:0,ok};
}
// Muitos testes de uma vez acham coincidências: Benjamini-Hochberg segura isso em 10%.
function judge(L){const s=[...L].sort((x,y)=>x.p-y.p);let cut=0;s.forEach((x,i)=>{if(x.p<=.1*(i+1)/s.length)cut=i+1});
  s.forEach((x,i)=>{x.real=i<cut&&(x.yes.r-x.no.r)*x.diff>0;x.state=x.real?(x.diff>0?'bom':'ruim'):x.conf>=1?'nada':'cedo'});return L}
function analyze(a){
  const tot=layers(a),L=[];
  for(const q of FEATS){const pool=[],yes=[];for(const b of a){const v=q.f(b);if(v==null)continue;pool.push(b);if(v)yes.push(b)}
    if(yes.length&&yes.length<pool.length)L.push({...q,list:yes,rest:pool,...compare(yes,pool)})}
  for(const c of byCard(a))if(c.n>=5&&c.n<a.length)L.push({id:c.id,ehCarta:true,fase:'rival',nome:'Contra '+(CARDS[c.id]?.[2]||'Carta '+c.id),txt:'contra '+(CARDS[c.id]?.[2]||'Carta '+c.id),grupo:'carta',card:i=>i===c.id,list:c.list,rest:a,...compare(c.list,a,tot)});
  return judge(L);
}
// O que mais separa vitória de derrota antes de a partida começar. "Durante" fica fora: perder também faz vazar.
function patterns(L,min=5){
  const pick=(s,max)=>{const seen=new Set();return L.filter(x=>x.fase!=='durante'&&x.yes.n>=min&&x.no.n>=min&&x.diff*s>=.12).sort((p,q)=>(q.z-p.z)*s||(q.diff-p.diff)*s).filter(x=>!seen.has(x.grupo)&&seen.add(x.grupo)).slice(0,max)};
  return{bad:pick(-1,3),good:pick(1,2)};
}
// Como as partidas acabaram, pela diferença de vida das torres em relação a torres inteiras.
function endings(a){const full=Math.max(1,...a.map(b=>Math.max(b.hp,b.ohp))),L=a.filter(b=>num(b.hp)&&num(b.ohp)),k=b=>{const d=Math.abs(b.hp-b.ohp)/full;return d<.15?0:d<.5?1:2};
  const f=w=>{const g=[[],[],[]];L.forEach(b=>{if(b.win===w)g[k(b)].push(b)});return g};return{full,fio:full*.15,win:f(true),loss:f(false)}}
