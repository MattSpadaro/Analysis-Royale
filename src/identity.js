// ---- bandeira: desenhada a partir da tag, sempre igual para o mesmo jogador. Azul e vermelho ficam de fora: são vitória e derrota. ----
const hash=t=>{let h=2166136261;for(const c of String(t))h=Math.imul(h^c.codePointAt(0),16777619);h^=h>>>15;h=Math.imul(h,2246822507);return(h^h>>>13)>>>0};
const TINTAS=[['#d9a521','#17140f'],['#6f42b8','#efe8d9'],['#1e7f58','#e0b23a'],['#efe8d9','#17140f'],['#b23f92','#17140f'],['#8c5b2c','#efe8d9'],['#1a8f8a','#17140f'],['#7f8f2b','#efe8d9'],['#6f42b8','#d9a521'],['#17140f','#1e9a6c'],['#4c2250','#e59ac8'],['#efe8d9','#1a7f7a'],['#d9a521','#4c2250'],['#2c2a27','#efe8d9']];
const PECAS=['M50 0H100V150H50Z','M0 78L50 34L100 78V110L50 66L0 110Z','M0 0H34L100 100V150H66L0 50Z','M50 0H100V75H50ZM0 75H50V150H0Z','M0 0L50 110L100 0Z','M0 40H100V88H0Z','M0 0H16V150H0ZM84 0H100V150H84ZM0 0H100V14H0Z','M0 0H100V30H0ZM0 60H100V90H0ZM0 120H100V150H0Z','M50 4L96 52L50 100L4 52Z','M0 0H25V150H0ZM50 0H75V150H50Z'];
let fid=0;
const flag=(seed,badge,anos=0)=>{const h=hash(seed),[a,b]=TINTAS[h%TINTAS.length],d=PECAS[(h>>>6)%PECAS.length],r=(h>>>12)&1,id='f'+fid++,n=BADGE[badge];
  const y=anos?Array.from({length:Math.min(anos,14)},(_,i)=>`<path d="M0 ${10+i*8}h9v3h-9z" fill="#fff"/>`).join(''):'';
  return`<span class="fg" aria-hidden="true"><svg viewBox="0 0 100 150"><clipPath id="${id}"><path d="M0 0H100V150L50 124L0 150Z"/></clipPath><g clip-path="url(#${id})"><path d="M0 0H100V150H0Z" fill="${r?b:a}"/><path d="${d}" fill="${r?a:b}"/>${n?'<circle cx="50" cy="65" r="36" fill="#000" opacity=".5"/>':''}<path d="M22 0H34L30 150H16ZM62 0H78L84 150H66Z" fill="#000" opacity=".13"/>${y}</g><path d="M0 0H100V5H0Z" fill="#f5f0e6"/></svg>${n?`<img src="https://royaleapi.github.io/cr-api-assets/badges/${n}.png" alt="" loading="lazy">`:''}</span>`};

// ---- zoeira: toda frase sai de um número real. Varia com a quantidade de partidas, não a cada toque. ----
const um=(L,seed)=>L[hash(seed)%L.length];
function zoaDia(a,all,c){const r=rec(a),s=streaks(a),L=[],e=endings(a),D=e.loss.flat().length,fio=e.loss[0].length,tres=a.filter(b=>!b.win&&b.oc===3).length,noite=a.filter(b=>b.t&&new Date(b.ts).getHours()<6).length;
  if(s.now<=-3)L.push(`${-s.now} derrotas seguidas. O rival nem precisa mais ler seu nome.`,`${-s.now} derrotas seguidas. Já tentou jogar com a tela ligada?`);
  else if(s.now>=4)L.push(`${s.now} vitórias seguidas. Aproveita, porque isso não costuma ser você.`,`${s.now} vitórias seguidas. Quem é você e o que fez com o dono dessa conta?`);
  else{
    if(r.n>=15&&r.r>=.62)L.push(`${pc(r.r)} de vitória. Ou você joga muito, ou tão te dando rival de treino.`);
    if(r.n>=15&&r.r<.47)L.push(`${pc(r.r)} de vitória. Tem gente que te chama de sobremesa.`);
    if(r.n>=15&&r.r>=.47&&r.r<.55)L.push(`${pc(r.r)} de vitória. Uma moeda faria igual e gastaria menos bateria.`);
    if(c.anos>=5&&c.d)L.push(`${c.anos} anos de jogo e ${k(c.d)} derrotas. Isso não é hobby, é teimosia.`);
    if(c.anos&&c.anos<=2&&c.d>1000)L.push(`${pl(c.anos,'ano','anos')} de conta e já ${k(c.d)} derrotas. Precoce.`);
    if(c.band>=150)L.push(`${c.band} bandeiras na coleção. Pano pra passar você tem de sobra.`);
    if(c.cla&&c.doa!=null&&c.doa<1000&&c.anos)L.push(`${k(c.doa)} cartas doadas na vida. ${c.cla} agradece a presença.`);
    if(tres>=3)L.push(`Levou três coroas ${tres} vezes. Nem o Rei quis ficar pra ver.`);
    if(D>=5&&fio/D>=.4)L.push(`${fio} das ${D} derrotas foram por um fio. Perdeu bonito. Mas perdeu.`);
    if(noite>=5&&noite/a.length>=.25)L.push(`${noite} partidas de madrugada. Dormir também é uma condição de vitória.`);
  }
  return um(L.length?L:[`${pl(r.n,'partida','partidas')} aqui. Ainda tô juntando prova contra você.`],ME.tag+all.length)}
function zoaPadrao(x,bad){const C=x.ehCarta?x.nome.replace(/^Contra /,''):'',{w,l,n}=x.yes,B={
  barato:'Um feitiço de 2 de elixir. Dois. É isso que tá te tirando do sério.',barato2:'O cara leva dois feitiços baratos e você já vai pra casa.',caro:'Vê um feitiço caro e desaba junto com a torre.',construcao:'Uma construção parada no meio da arena. Parada. E ela ganha.',tanque:'Aparece um grandão e você lembra que tem compromisso.',rapido:'Deck rápido na sua frente e você fica assistindo.',lento:'Deck lento, pesado, previsível. E te atropela.',nivel:'As cartas dele são de nível maior. Essa eu deixo você reclamar.',tilt:'Perdeu uma, já entrega a próxima junto. Combo.',maratona:'Da sexta em diante quem joga é o seu dedo, sem você.',madrugada:'De madrugada sua conta vira doação.'},
  G={barato:'Feitiço barato não te assusta. Só o resto.',barato2:'Dois feitiços baratos do outro lado e você janta.',caro:'O cara guarda 6 de elixir pra um feitiço e você guarda a vitória.',construcao:'Construção do rival pra você é decoração.',tanque:'Quanto maior o bicho, mais bonito o tombo.',rapido:'Deck rápido? Rápido pra perder.',lento:'Deck pesado você derruba antes de ele acordar.',nivel:'Nível maior que o seu e apanha igual. Respeito.',tilt:'Perder te deixa com raiva, e com raiva você presta.',maratona:'Você só esquenta na sexta. Motor a diesel.',madrugada:'De madrugada você vira gente.'};
  if(!x.ehCarta)return(bad?B:G)[x.id]||x.nome;
  return bad?um([`${C}: ${pl(w,'vitória','vitórias')} em ${n}. Isso já é trauma.`,`${C} entra na arena e você sai.`,`${C} manda lembranças. E a conta: ${pl(l,'derrota','derrotas')}.`,`Quem tem medo de ${C}? ${l} de ${n} vezes, você.`],C+n):um([`${C} do outro lado? Coitado.`,`${C}: ${pl(w,'vitória','vitórias')} em ${n}. Devia ser proibido te enfrentar com isso.`,`Alguém ainda usa ${C} contra você. Coragem.`],C+n)}
const zoaFator=x=>x.state==='nada'?um(['Com ou sem isso, você rende igual. Procura outra desculpa.','Não muda nada. O problema continua sendo você.','Testado e reprovado. Essa não cola mais.'],x.id):x.state==='ruim'?um(['Tá bom, essa é verdade. Pode reclamar.','Confirmado: isso te atrapalha mesmo.'],x.id):um(['Confirmado: isso te favorece. Finge que foi habilidade.','Aqui os números te elogiam. Eu não.'],x.id);
const zoaFim=(e,W,D)=>{const f=e.loss[0].length,a=e.loss[2].length,g=e.win[2].length,h=e.win[0].length;return D>=5&&a/D>=.35?'Quando perde, perde com gosto':D>=5&&f/D>=.4?'Perde por pouco. Perde, mas por pouco':W>=5&&g/W>=.3?'Quando ganha, humilha':W>=5&&h/W>=.4?'Ganha no sufoco, mas ganha':'Como a cortina fecha'};
function zoaPartida(b){const d=b.hp-b.ohp,p=b.o+b.t;if(b.win){if(d<0)return'Ganhou com menos vida que o rival. Isso tem outro nome, mas conta.';if(b.oc===0&&b.c===3)return um(['Três a zero. Ele tá até agora procurando o controle.','Três a zero. Teve clã saindo do clã.'],p);if(Math.abs(d)<2200)return'Ganhou no último suspiro. Conta igual.';return um(['Trabalho limpo. Estranho, mas limpo.','Ganhou. Tira print.'],p)}
  if(b.c===0&&b.oc===3)return um(['Três coroas na cabeça. Essa eu fingiria que não vi.','Foi rápido e doeu. Três coroas.'],p);if(d>0)return'Perdeu com mais vida que o rival. Isso é talento.';if(Math.abs(d)<2200)return'Faltou um tiquinho. Não ganhou, mas faltou um tiquinho.';if(num(b.lk)&&num(b.olk)&&b.lk>=5&&b.lk>b.olk)return`Vazou ${f1(b.lk)} de elixir. Dava pra outro deck.`;return um(['Aconteceu. De novo.','O rival agradece os troféus.'],p)}
