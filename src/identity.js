// ---- bandeira: desenhada a partir da tag, sempre igual para o mesmo jogador. Azul e vermelho ficam de fora: são vitória e derrota. ----
const hash=t=>{let h=2166136261;for(const c of String(t))h=Math.imul(h^c.codePointAt(0),16777619);h^=h>>>15;h=Math.imul(h,2246822507);return(h^h>>>13)>>>0};
const TINTAS=[['#d9a521','#17140f'],['#6f42b8','#efe8d9'],['#1e7f58','#e0b23a'],['#efe8d9','#17140f'],['#b23f92','#17140f'],['#8c5b2c','#efe8d9'],['#1a8f8a','#17140f'],['#7f8f2b','#efe8d9'],['#6f42b8','#d9a521'],['#17140f','#1e9a6c'],['#4c2250','#e59ac8'],['#efe8d9','#1a7f7a'],['#d9a521','#4c2250'],['#2c2a27','#efe8d9']];
const PECAS=['M50 0H100V150H50Z','M0 78L50 34L100 78V110L50 66L0 110Z','M0 0H34L100 100V150H66L0 50Z','M50 0H100V75H50ZM0 75H50V150H0Z','M0 0L50 110L100 0Z','M0 40H100V88H0Z','M0 0H16V150H0ZM84 0H100V150H84ZM0 0H100V14H0Z','M0 0H100V30H0ZM0 60H100V90H0ZM0 120H100V150H0Z','M50 4L96 52L50 100L4 52Z','M0 0H25V150H0ZM50 0H75V150H50Z'];
let fid=0;
const colors=seed=>{const h=hash(seed),[a,b]=TINTAS[h%TINTAS.length],r=(h>>>12)&1;return{base:r?b:a,peca:r?a:b,d:PECAS[(h>>>6)%PECAS.length]}};
const flag=(seed,badge,anos=0)=>{const {base,peca,d}=colors(seed),id='f'+fid++,n=BADGE[badge];
  const y=anos?Array.from({length:Math.min(anos,14)},(_,i)=>`<path d="M0 ${10+i*8}h9v3h-9z" fill="#fff"/>`).join(''):'';
  return`<span class="fg" aria-hidden="true"><svg viewBox="0 0 100 150"><clipPath id="${id}"><path d="M0 0H100V150L50 124L0 150Z"/></clipPath><g clip-path="url(#${id})"><path d="M0 0H100V150H0Z" fill="${base}"/><path d="${d}" fill="${peca}"/>${n?'<circle cx="50" cy="65" r="36" fill="#000" opacity=".5"/>':''}<path d="M22 0H34L30 150H16ZM62 0H78L84 150H66Z" fill="#000" opacity=".13"/>${y}</g><path d="M0 0H100V5H0Z" fill="#f5f0e6"/></svg>${n?`<img src="https://royaleapi.github.io/cr-api-assets/badges/${n}.png" alt="" loading="lazy">`:''}</span>`};

// ---- zoeira: toda frase sai de um número real. Varia com a quantidade de partidas, não a cada toque. ----
const um=(L,seed)=>L[hash(seed)%L.length];
// Vexames: cada um só entra se for verdade nos dados de quem está na tela. Do pior para o mais leve.
// t: frase; big: número da imagem; card: carta da imagem; bom: não é derrota, então não sai em vermelho
function vexames(a,c,RV=[]){const V=[],add=(ok,t,big,card,bom)=>{if(ok)V.push({t,big,card,bom})},r=rec(a),s=streaks(a),D=a.filter(b=>!b.win),G=a.filter(b=>b.win),e=endings(a),max=(L,f)=>L.reduce((m,b)=>!m||f(b)>f(m)?b:m,null),sum=(L,f)=>L.reduce((t,b)=>t+f(b),0),vdt=(w,l)=>`${w}V ${l}D`;
  // nome de rival só entra se vocês já se enfrentaram mais de uma vez; de quem passou uma vez ninguém lembra
  for(const x of RV.slice(0,3))V.push({t:zoaRival(x),big:`${x.w}–${x.l}`,rv:x,bom:x.w>=x.l});
  const dorme=max(D.filter(b=>num(b.olk)&&b.olk>LARGOU),b=>b.olk);add(dorme,dorme&&`O rival jogou ${f1(dorme.olk)} de elixir fora, largado, e você perdeu mesmo assim.`,dorme&&f1(dorme.olk));
  const quase=max(D.filter(b=>b.otw&&ending(b)===0),b=>-weak(b.otw));add(quase,quase&&`Perdeu com a torre do cara em ${k(weak(quase.otw))} de vida. Um espirro resolvia.`,quase&&k(weak(quase.otw)));
  const ses=lastSession(a),sr=rec(ses);add(ses.length>=4&&sr.l>sr.w,`Última sessão: ${vdt(sr.w,sr.l)}. Dava pra ter parado bem antes.`,vdt(sr.w,sr.l));
  const DK=byDeck(a).filter(d=>d.n>=5),dp=DK.length>1&&DK.reduce((m,d)=>d.r<m.r?d:m);add(dp&&dp.r<.45,dp&&`Com ${names[dp.key]||'um dos seus decks'} você faz ${vdt(dp.w,dp.l)}. E continua escolhendo ele.`,dp&&vdt(dp.w,dp.l),dp&&mainCard(dp.ids));
  const M={};for(const b of a)if(b.arq)(M[b.arq]??=[]).push(b);const car=Object.entries(M).map(([i,L])=>({i:+i,...rec(L)})).filter(x=>x.n>=3&&x.l>x.w).sort((x,y)=>(y.l-y.w)-(x.l-x.w))[0];
  if(car){const n=nm(car.i),x=vdt(car.w,car.l);add(1,`${n} aparece e você já sabe o final. ${x}.`,x,car.i);add(c.cargo==='leader'&&c.cla,`Líder do ${c.cla}. Contra ${n}, ${x}. Que exemplo pra tropa.`,x,car.i);add(c.cargo==='coLeader'&&c.cla,`Colíder do ${c.cla}. Contra ${n}, ${x}. Ainda bem que não é o líder.`,x,car.i)}
  const pior=byCard(a).filter(x=>x.n>=4&&x.l/x.n>=.6&&x.id!==car?.i).sort((x,y)=>y.l/y.n-x.l/x.n||y.n-x.n);
  if(pior[0]){const x=pior[0];add(1,`${nm(x.id)}: ${pl(x.l,'derrota','derrotas')} em ${x.n}. O rival nem precisa jogar a carta, é só mostrar.`,vdt(x.w,x.l),x.id)}
  if(pior[1]){const x=pior[1];add(1,`Tem gente com medo de altura. Você tem de ${nm(x.id)}: ${vdt(x.w,x.l)}.`,vdt(x.w,x.l),x.id)}
  const tres=D.filter(b=>b.oc===3).length;add(tres>=2,`Levou três coroas ${tres} vezes. Nem o Rei ficou pra ver.`,`${tres}x`);
  const rb=e.rob.at(-1),R=rb&&robbed(rb);add(R,R&&`Tirou ${k(R[0])} de vida, tomou só ${k(R[1])} e perdeu mesmo assim. Isso não é azar, é dom.`,R&&k(R[0]));
  const menor=max(D.filter(b=>num(b.tr)&&num(b.otr)&&b.tr-b.otr>=100),b=>b.tr-b.otr);add(menor,menor&&`Perdeu pra um cara com ${k(menor.tr-menor.otr)} troféus a menos. Ele deve ter printado.`,menor&&'−'+k(menor.tr-menor.otr));
  const niv=D.filter(b=>num(b.nv)&&num(b.onv)&&b.nv-b.onv>=.5);add(niv.length,niv.length===1?'Já perdeu com cartas de nível maior que as do rival. Nem com vantagem.':`${niv.length} derrotas com cartas de nível maior que as do rival. Nem com vantagem.`,`${niv.length}x`);
  const tur=D.filter(b=>{const t=towers(b.otw);return t&&t.every(x=>x>=.999)}).length;add(tur,tur===1?'Teve derrota em que você não arranhou uma torre. Foi a passeio.':`${tur} derrotas sem arranhar uma torre. Foi a passeio.`,`${tur}x`);
  add(s.now<=-2,`${-s.now} derrotas seguidas neste exato momento. Fecha o app. O outro.`,`${-s.now}D`);
  add(s.worst>=3&&s.now>-2,`Já perdeu ${s.worst} seguidas. E em cada uma pensou: "agora vai".`,`${s.worst}D`);
  const lix=max(a.filter(b=>num(b.lk)&&b.lk>LARGOU),b=>b.lk);add(lix,lix&&`Jogou ${f1(lix.lk)} de elixir fora numa partida só. Dava ${Math.floor(lix.lk/4)} Corredores. Não saiu nenhum.`,lix&&f1(lix.lk),26000021);
  const tot=sum(a.filter(b=>num(b.lk)),b=>b.lk);add(tot>=70,`${k(Math.round(tot))} de elixir jogados fora em ${a.length} partidas. São ${Math.floor(tot/7)} P.E.K.K.As que nunca nasceram.`,k(Math.round(tot)),26000004);
  const dd=c.d&&Math.round(c.d*3/1440);add(dd>=2,`${k(c.d||0)} derrotas na vida. A uns 3 minutos cada, são ${dd} dias inteiros só perdendo.`,`${dd} dias`);
  add(c.ms?.length>=3,`${c.ms?.length} cartas com maestria no máximo. Agora só falta o jogador.`,`${c.ms?.length}`);
  add(c.anos>=5,`${c.anos} anos de jogo. Tem criança que nasceu depois e já te ganha.`,`${c.anos} anos`);
  add(c.anos<=2&&c.d>1000,`${pl(c.anos||0,'ano','anos')} de conta e ${k(c.d||0)} derrotas. São ${Math.round(c.d/c.dias)} por dia. Todo dia.`,k(c.d||0));
  const db=c.b&&Math.round(c.b*3/1440);add(db>=7,`${k(c.b||0)} batalhas. São uns ${db} dias da sua vida olhando pra uma ponte.`,`${db} dias`);
  const pos=a.filter(b=>b.prev===false),ln=pos.filter(b=>!b.win).length;add(pos.length>=5&&ln/pos.length>=.5,`Perdeu uma, perde a próxima em ${pc(ln/pos.length)} das vezes. Pelo menos é fiel.`,pc(ln/pos.length));
  const nt=a.filter(b=>b.t&&new Date(b.ts).getHours()<6),nr=rec(nt);add(nt.length>=3&&nr.l>=nr.w,`De madrugada você faz ${vdt(nr.w,nr.l)}. Perdeu a partida e o sono.`,vdt(nr.w,nr.l));
  add(nt.length>=5&&nr.l<nr.w,`${nt.length} partidas de madrugada. O despertador vai cobrar.`,`${nt.length}`,0,1);
  const mp=Math.max(0,...a.map(b=>b.pos||0));add(mp>=10,`${mp} partidas numa sentada só. A cadeira pediu demissão.`,`${mp}`,0,1);
  const F=byDeck(a);add(a.length>=15&&F[0].n/a.length>=.7,`${pc(F[0]?.n/a.length)} das partidas com o mesmo deck. Coragem de trocar também é habilidade.`,pc(F[0]?.n/a.length),0,1);
  add(F.length>=5,`${F.length} decks diferentes. E o problema continua sendo o mesmo em todos.`,`${F.length} decks`,0,1);
  add(c.des>=9&&c.des<12,`Seu recorde em desafio é ${c.des} vitórias. O máximo é 12. Sempre falta um pouquinho, né?`,`${c.des}/12`);
  add(c.des===0,'Zero vitórias em desafio na vida. Zero. Nem por engano.','0');
  add(c.cla&&c.doa!=null&&c.doa<1000&&c.anos,`${k(c.doa||0)} cartas doadas na vida. O ${c.cla} te mantém por educação.`,k(c.doa||0));
  add(c.emo>=60,`${c.emo} emotes na coleção. Nenhum deles defende torre.`,`${c.emo}`,0,1);
  const ult=a.filter(b=>num(b.tr)&&num(b.dt)).at(-1),ag=ult&&ult.tr+ult.dt;add(ag&&c.rec-ag>=200,`Recorde de ${k(c.rec||0)} troféus. Hoje tem ${k(ag||0)}. Envelheceu mal.`,`−${k((c.rec||0)-(ag||0))}`);
  const lar=G.filter(b=>num(b.olk)&&b.olk>LARGOU).length;add(lar>=2,`${lar} das suas vitórias foram com o rival largado. Doce de criança também conta.`,`${lar}`,0,1);
  add(e.win[0].length>=3,`${e.win[0].length} vitórias com a torre pedindo socorro. Você chama de controle, eu chamo de susto.`,`${e.win[0].length}`,0,1);
  add(r.n>=15&&r.r<.47,`${pc(r.r)} de vitória. Tem gente que te chama de sobremesa.`,pc(r.r));
  add(r.n>=15&&r.r>=.47&&r.r<.57,`${pc(r.r)} de vitória. Uma moeda faz quase isso e não gasta bateria.`,pc(r.r),0,1);
  add(r.n>=15&&r.r>=.62,`${pc(r.r)} de vitória. Ou você joga muito, ou o jogo tá com pena.`,pc(r.r),0,1);
  add(s.now>=3,`${s.now} vitórias seguidas. Aproveita, porque isso não costuma ser você.`,`${s.now}V`,0,1);
  if(!V.length)add(1,`${pl(r.n,'partida','partidas')} aqui. Ainda tô juntando prova contra você.`,`${r.n}`,0,1);
  return V}
function zoaPadrao(x,bad){const C=x.ehCarta?x.nome.replace(/^Contra /,''):'',{w,l,n}=x.yes,B={
  barato:'Um feitiço de 2 de elixir. Dois. É isso que tá te tirando do sério.',barato2:'Dois feitiços de 2 de elixir no deck dele e você já vai pra casa.',caro:'Vê um feitiço caro e desaba junto com a torre.',construcao:'Uma construção parada no meio da arena. Parada. E ela ganha.',tanque:'Aparece um grandão e você lembra que tem compromisso.',rapido:'Deck rápido na sua frente e você fica assistindo.',lento:'Deck lento, pesado, previsível. E te ganha.',nivel:'As cartas dele são de nível maior. Essa eu deixo você reclamar.',tilt:'Perdeu uma, já entrega a próxima junto. Combo.',maratona:'Da sexta em diante quem joga é o seu dedo, sem você.',madrugada:'De madrugada sua conta vira doação.'},
  G={barato:'Feitiço de 2 não te assusta. Só o resto.',barato2:'Dois feitiços de 2 do outro lado e você janta.',caro:'O cara guarda elixir pro feitiço grande e você guarda a vitória.',construcao:'Construção do rival pra você é decoração.',tanque:'Quanto maior o bicho, mais bonito o tombo.',rapido:'Deck rápido? Rápido pra perder.',lento:'Deck pesado você derruba antes de ele acordar.',nivel:'Nível maior que o seu e apanha igual. Respeito.',tilt:'Perder te deixa com raiva, e com raiva você presta.',maratona:'Você só esquenta na sexta. Motor a diesel.',madrugada:'De madrugada você vira gente.'};
  // a frase forte só sai quando o número sustenta: ganhar 57% não é apanhar
  if(bad&&x.yes.r>=.5)return um([`Aqui você ganha sofrendo: ${pc(x.yes.r)}, contra ${pc(x.no.r)} no resto.`,`Ganha, mas suando. ${pc(x.yes.r)} aqui, ${pc(x.no.r)} no resto.`,`Dá pra ganhar, só não dá pra se gabar: ${pc(x.yes.r)}, contra ${pc(x.no.r)} no resto.`],x.id+'b');
  if(!bad&&x.yes.r<.5)return`É o melhor que você tem, e nem assim passa da metade: ${pc(x.yes.r)}.`;
  if(!x.ehCarta)return(bad?B:G)[x.id]||x.nome;
  return bad?um([`${C}: ${pl(w,'vitória','vitórias')} em ${n}. Isso já é trauma.`,`${C} entra na arena e você sai.`,`${C} manda lembranças. E a conta: ${pl(l,'derrota','derrotas')}.`,`Quem tem medo de ${C}? ${l} de ${n} vezes, você.`],C+n):um([`${C} do outro lado? Coitado.`,`${C}: ${pl(w,'vitória','vitórias')} em ${n}. Devia ser proibido te enfrentar com isso.`,`Alguém ainda usa ${C} contra você. Coragem.`],C+n)}
const zoaFator=x=>x.state==='nada'?um(['Com ou sem isso, você rende igual. Procura outra desculpa.','Não muda nada. O problema continua sendo você.','Testado e reprovado. Essa não cola mais.'],x.id):x.state==='ruim'?um(['Tá bom, essa é verdade. Pode reclamar.','Confirmado: isso te atrapalha mesmo.'],x.id):um(['Confirmado: isso te favorece. Finge que foi habilidade.','Aqui os números te elogiam. Eu não.'],x.id);
const zoaFim=(e,W,D)=>{const f=e.loss[0].length,a=e.loss[2].length,g=e.win[2].length,h=e.win[0].length;return D>=5&&a/D>=.35?'Quando perde, perde com gosto':D>=5&&f/D>=.4?'Perde por pouco. Perde, mas por pouco':W>=5&&g/W>=.3?'Quando ganha, humilha':W>=5&&h/W>=.4?'Ganha no sufoco, mas ganha':'Como a cortina fecha'};
function zoaPartida(b){const p=b.o+b.t,e=ending(b),me=towers(b.tw),he=towers(b.otw),intact=t=>t&&t.every(x=>x>=.999);
  if(b.win){if(b.c===3&&!b.oc)return um(['Três a zero. Ele tá até agora procurando o controle.','Três a zero. Teve clã saindo do clã.'],p);if(e===0)return`${tiebreak(b)?'Foi pro desempate e sobrou':'Sobrou'} ${k(weak(b.tw))} de vida na sua torre mais fraca. Mais um feitiço e era você chorando.`;if(intact(me))return'Nem um arranhão nas suas torres. Quem é você?';if(b.oc)return'Trocou torre e saiu na frente. Teve emoção, teve sofrimento.';return um(['Trabalho limpo. Estranho, mas limpo.','Ganhou. Tira print.'],p)}
  if(b.oc===3&&!b.c)return um(['Três coroas na cabeça. Essa eu fingiria que não vi.','Foi rápido e doeu. Três coroas.'],p);const r=robbed(b);if(r)return`Você tirou ${k(r[0])} de vida, ele tirou ${k(r[1])}. E ele ganhou. Clash.`;if(e===0)return`${tiebreak(b)?'Perdeu no desempate. ':''}A torre dele ficou com ${k(weak(b.otw))} de vida. Faltou um tiquinho. Sempre falta.`;if(intact(he))return'Não encostou numa torre dele. Foi só assistir.';if(num(b.lk)&&b.lk>LARGOU)return`Vazou ${f1(b.lk)} de elixir. Foi buscar água e não voltou.`;if(num(b.lk)&&num(b.olk)&&b.lk>=5&&b.lk>b.olk)return`Vazou ${f1(b.lk)} de elixir. Dava pra outro deck.`;if(b.c)return`Derrubou ${b.c===1?'uma':'duas'}, perdeu mais. Matemática cruel.`;return um(['Aconteceu. De novo.','O rival agradece os troféus.'],p)}
// mudança de aproveitamento de antes para depois de um balanceamento
function zoaPatch(a,z,k,own){const d=Math.round((z.r-a.r)*100),few=Math.min(a.n,z.n)<8?' Com tão pouca partida, ainda é só pista.':'';if(Math.abs(d)<5)return'Mudaram a carta e pra você não mudou nada.'+few;const up=d>0,t=`Desde então você ganha ${Math.abs(d)} pontos ${up?'a mais':'a menos'}.`;return t+(own?up?k<0?' Enfraqueceram e você melhorou. Explica essa.':' Agradece à Supercell.':k>0?' Fortaleceram a sua carta e você piorou. Parabéns.':' Tiraram a sua muleta.':up?' Obrigado pelo presente, Supercell.':' Pode xingar o balanceamento.')+few}

// quem você já enfrentou mais de uma vez
const zoaRival=x=>{const o=[...String(x.o)].slice(0,18).join('').trim().replace(/ /g,'\u00a0'),{w,l,n}=x,v=n===2?'duas vezes':n+' vezes',p=w>l?`${w} a ${l}`:`${l} a ${w}`,s=x.id+n;
  if(x.amigo)return w>l?um([`${o} é da casa e apanha igual: ${p} pra você. Manda isso no clã.`,`${p} em cima de ${o}. Amizade é amizade, torre à parte.`],s):l>w?um([`${o} é da casa e manda em você: ${p}. Constrangedor no chat.`,`${p} pra ${o}. E você ainda vai ter que ver ele no clã amanhã.`],s):`${o} e você: ${p}. O clã inteiro esperando o desempate.`;
  if(!w)return um([`Encontrou ${o} ${v} e perdeu todas. Já pode chamar de pai.`,`${o} te achou ${v}. Ganhou todas. Coincidência é que não é.`],s);
  if(!l)return um([`${o} cruzou com você ${v} e não levou uma. Freguês.`,`Enfrentou ${o} ${v}. Ganhou todas. Ele já te reconhece pelo medo.`],s);
  return w>l?`${o} insiste em voltar: ${p} pra você.`:l>w?`${o} de novo. ${p} pra ele. Virou rotina.`:`${o} e você: ${p}. Isso pede desempate.`};
