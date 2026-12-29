// Funções puras: recebem partidas em ordem cronológica, devolvem métricas.
const rate=a=>a.length?a.filter(b=>b.win).length/a.length:null;
const mean=a=>{a=a.filter(x=>typeof x==='number');return a.length?a.reduce((s,x)=>s+x,0)/a.length:null};
const rec=a=>({n:a.length,w:a.filter(b=>b.win).length,l:a.filter(b=>!b.win).length,r:rate(a)});
const dkey=d=>[...d].sort((a,b)=>a-b).join('-');
const avgCost=d=>mean(d.map(i=>CARDS[i]?.[1]));
function merge(docs){
  const seen=new Map(),out=[];
  for(const d of [...docs].sort((a,b)=>String(a.at).localeCompare(String(b.at))))
    for(const b of [...(d.battles||[])].reverse()){
      if(!Array.isArray(b.md)||!Array.isArray(b.od))continue;
      const k=[b.o,b.hp,b.ohp,dkey(b.od)].join('|');
      const n={...b,m:b.m==='Estrada'?'Troféus':b.m,win:b.c>b.oc,deck:dkey(b.md)};
      if(seen.has(k)){Object.assign(seen.get(k),n);continue}
      seen.set(k,n);out.push(n);
    }
  return out;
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
const FEATS=[
 ['Rival com feitiço de até 2 de elixir',b=>b.od.some(P0),P0],
 ['Rival com feitiço de 4 ou mais',b=>b.od.some(P1),P1],
 ['Rival com construção',b=>b.od.some(isBuild),isBuild],
 ['Rival com carta de 6 ou mais',b=>b.od.some(P2),P2],
 ['Deck rival com média até 3,3',b=>avgCost(b.od)<=3.3],
 ['Deck rival com média de 4 ou mais',b=>avgCost(b.od)>=4],
 ['Você vazou 2 ou mais de elixir',b=>typeof b.lk==='number'?b.lk>=2:null],
 ['Você vazou mais que o rival',b=>typeof b.lk==='number'&&typeof b.olk==='number'?b.lk>b.olk:null],
];
function gaps(a,min=4){
  return FEATS.map(([name,f])=>{const y=[],n=[];a.forEach(b=>{const v=f(b);if(v===true)y.push(b);if(v===false)n.push(b)});
    return{name,yes:rec(y),no:rec(n),gap:y.length&&n.length?rate(y)-rate(n):0}})
   .filter(x=>x.yes.n>=min&&x.no.n>=min).sort((p,q)=>Math.abs(q.gap)-Math.abs(p.gap));
}
function byCard(a){const m={};a.forEach(b=>new Set(b.od).forEach(i=>(m[i]??=[]).push(b)));
  return Object.entries(m).map(([id,x])=>({id:+id,...rec(x)}))}
function byDeck(a){const m={};a.forEach(b=>(m[b.deck]??=[]).push(b));
  return Object.entries(m).map(([key,x])=>({key,ids:x[0].md,...rec(x),lk:mean(x.map(b=>b.lk))})).sort((p,q)=>q.n-p.n)}

// Geral = ranqueada + troféus (e partidas antigas sem modo conhecido)
const byMode=(a,m)=>a.filter(b=>m?b.m===m:!b.m||b.m==='Ranqueada'||b.m==='Troféus');
const byPeriod=(a,p,now=Date.now())=>p==='s'?lastSession(a):p==='7'?a.filter(b=>b.t&&now-ms(b.t)<7*864e5):a;
// mesmo deck separado pela combinação de evolução e herói usada
function byEvo(a){const g={};a.filter(b=>b.me).forEach(b=>(g[Object.entries(b.me).sort().join(';')]??=[]).push(b));
  return Object.values(g).map(x=>({me:x[0].me,list:x,...rec(x)})).sort((p,q)=>q.n-p.n)}
// horário da API: 20261229T100000.000Z
const ms=t=>t?Date.parse(t.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d).*/,'$1-$2-$3T$4:$5:$6Z')):NaN;
function lastSession(a,gap=60){
  let i=a.length-1;if(i<0||!a[i].t)return[];
  while(i>0&&a[i-1].t&&ms(a[i].t)-ms(a[i-1].t)<=gap*6e4)i--;
  return a.slice(i);
}
const rolling=(a,n=10)=>a.slice(n-1).map((_,i)=>rate(a.slice(i,i+n)));
