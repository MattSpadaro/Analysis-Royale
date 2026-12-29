// ---- imagem para compartilhar: desenhada no aparelho, 1080 x 1350 ----
const CW=1080,CH=1350,cvar=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const img=u=>new Promise(r=>{const i=new Image();i.crossOrigin='anonymous';i.onload=()=>r(i);i.onerror=()=>r(null);i.src=u;setTimeout(()=>r(null),4000)});
function board(){const c=document.createElement('canvas');c.width=CW;c.height=CH;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,CW,CH);x.fillStyle='#1b1814';x.beginPath();x.moveTo(CW*.6,0);x.lineTo(CW*.78,0);x.lineTo(CW*1.2,CH);x.lineTo(CW*-.05,CH);x.fill();return[c,x]}
function text(x,t,px,py,size,{w=800,color=cvar('--ink'),st='condensed',align='left',max=0,fam='Anybody'}={}){x.fillStyle=color;x.textAlign=align;try{x.fontStretch=st}catch{}const set=s=>x.font=`${w} ${s}px ${fam}, Archivo, sans-serif`;set(size);if(max){const m=x.measureText(t).width;if(m>max){size*=max/m;set(size)}}x.fillText(t,px,py);return x.measureText(t).width}
function para(x,t,px,py,size,max,lh,o){try{x.fontStretch='normal'}catch{}x.font=`600 ${size}px Archivo, sans-serif`;let l='';const L=[];for(const w of t.split(' ')){if(x.measureText(l+w).width>max&&l){L.push(l.trim());l=''}l+=w+' '}L.push(l.trim());L.forEach((s,i)=>text(x,s,px,py+i*lh,size,{w:600,fam:'Archivo',st:'normal',...o}));return L.length*lh}
async function banner(x,px,py,w,seed,badge,anos=0){const k=w/100,{base,peca,d}=colors(seed),n=BADGE[badge];x.save();x.translate(px,py);x.scale(k,k);const out=new Path2D('M0 0H100V150L50 124L0 150Z');x.save();x.clip(out);x.fillStyle=base;x.fillRect(0,0,100,150);x.fillStyle=peca;x.fill(new Path2D(d));if(n){x.fillStyle='#00000080';x.beginPath();x.arc(50,65,36,0,7);x.fill()}x.fillStyle='#00000021';x.fill(new Path2D('M22 0H34L30 150H16ZM62 0H78L84 150H66Z'));x.fillStyle='#fff';for(let i=0;i<Math.min(anos,14);i++)x.fillRect(0,10+i*8,9,3);x.restore();x.fillStyle='#f5f0e6';x.fillRect(0,0,100,5);
  if(n){const i=await img(`https://royaleapi.github.io/cr-api-assets/badges/${n}.png`);if(i){const s=Math.min(58/i.width,58/i.height);x.drawImage(i,50-i.width*s/2,65-i.height*s/2,i.width*s,i.height*s)}}x.restore()}
const foot=x=>text(x,'mattspadaro.github.io/Analysis-Royale',60,CH-56,30,{w:600,fam:'Archivo',st:'normal',color:cvar('--mut')});
// carta recortada da folha de cartas do próprio site
async function card(x,i,px,py,w){const j=SP.m[i];if(j==null)return 0;const s=await img('cards.webp');if(!s)return 0;const sw=s.width/SP.n,sh=s.height/SP.rows,h=w*sh/sw;x.drawImage(s,j%SP.n*sw,Math.floor(j/SP.n)*sh,sw,sh,px,py,w,h);return h}
async function drawMe(){const [c,x]=board(),W=cvar('--win'),L=cvar('--los'),p=PF||{},v=VX[vi];
  await banner(x,60,0,270,ME.tag,p.esc,p.anos);
  text(x,ME.nome,380,215,110,{w:900,st:'normal',max:CW-440});if(p.cla)text(x,p.cla,384,275,38,{w:600,fam:'Archivo',st:'normal',color:cvar('--mut'),max:CW-440});
  let px=56,has=0;if(v.card)has=await card(x,v.card,56,470,250);if(has)px=350;
  if(v.big)text(x,v.big,px,has?700:730,290,{w:900,color:v.bom?cvar('--ink'):L,max:CW-px-60});
  para(x,v.t,60,880,60,CW-120,76,{});
  const l=cur.slice(-30),s=Math.min(28,(CW-120)/l.length-5);l.forEach((b,i)=>{x.fillStyle=b.win?W:L;x.fillRect(60+i*(s+5),CH-150,s,s)});foot(x);return c}
async function drawMatch(b){const [c,x]=board(),W=cvar('--win'),L=cvar('--los'),p=PF||{},col=b.win?W:L;
  await banner(x,60,0,380,ME.tag,p.esc,p.anos);await banner(x,CW-440,0,380,b.ot||b.o,b.ob);
  text(x,ME.nome,250,650,52,{w:700,fam:'Archivo',st:'normal',align:'center',max:400});text(x,b.o,CW-250,650,52,{w:700,fam:'Archivo',st:'normal',align:'center',max:400});
  for(const [t,cx] of [[p.cla,250],[b.og,CW-250]])if(t)text(x,t,cx,700,32,{w:500,fam:'Archivo',st:'normal',color:cvar('--mut'),align:'center',max:400});
  text(x,`${+b.c}–${+b.oc}`,CW/2,960,280,{w:900,align:'center',color:col});text(x,b.win?'Vitória':'Derrota',CW/2,1030,50,{align:'center',color:col});
  para(x,zoaPartida(b),CW/2,1120,42,CW-160,54,{align:'center'});foot(x);return c}
async function share(btn,draw){const t=btn.textContent;btn.disabled=true;btn.textContent='Montando a imagem';try{await document.fonts.ready;const c=await draw(),blob=await new Promise(r=>c.toBlob(r,'image/png')),f=new File([blob],'analysis-royale.png',{type:'image/png'}),url=link(ME.tag);
  if(navigator.canShare?.({files:[f]}))await navigator.share({files:[f],text:url});else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}btn.textContent=t}catch(e){btn.textContent=e.name==='AbortError'?t:'Não deu pra montar. Toque de novo'}btn.disabled=false}
