/* Refuerzo (6.2) EXHAUSTIVO: semana 2..7 × castillos de cada bando 0..N × recursos × mano 0..9 × bolsa suficiente.
 * Modelo del texto: descartar mitad (redondeando abajo); robar 5 (+1 a quien controla MÁS castillos); bloques = 2 (sem. 2-4) o 1 (sem. 5-7) +1 a quien controla MÁS recursos (empate: ambos). */
const G=require('./engine.js'); const D=require('./data.js');
const CAS=G.CASTLES, RES=G.RESOURCES; let n=0,bad=0,ex=[];
for(let week=2;week<=7;week++) for(const cc of [[0,0],[1,0],[0,1],[3,3],[4,2],[2,4],[4,4],[5,4]]) for(const rr of [[0,0],[2,2],[3,1],[1,3],[0,2]]) for(const h of [0,1,2,5,7,9]){
  const g=new G(11); g.week=week;
  CAS.forEach(c=>g.holder[c]=undefined);
  let k=0; [0,1].forEach(s=>{ for(let i=0;i<cc[s];i++) g.holder[CAS[k++]]=s; });
  RES.forEach(r=>g.cube[r]=undefined); k=0; [0,1].forEach(s=>{ for(let i=0;i<rr[s];i++) g.cube[RES[k++]]=s; });
  [0,1].forEach(s=>{ g.hand[s]=[]; });
  [0,1].forEach(s=>{ g.drawCards(s,h); }); const hs=[g.hand[0].length,g.hand[1].length], bag=[g.bag[0].length,g.bag[1].length], rec=[g.rec[0].length,g.rec[1].length];
  const it=g.reinforcement(); let r=it.next(); while(!r.done){ const q=r.value; r=it.next(q.kind==='discardHalf'?q.hand.slice(0,q.n).map(c=>c.uid):undefined); }
  for(const s of [0,1]){ n++;
    const expH=hs[s]-Math.floor(hs[s]/2)+5+(cc[s]>cc[1-s]?1:0);
    const base=week<=4?2:1, expB=Math.min(bag[s],base+(rr[s]>=rr[1-s]?1:0));
    const gotH=g.hand[s].length, gotB=g.rec[s].length-rec[s];
    if(gotH!==expH||gotB!==expB){ bad++; if(ex.length<8) ex.push('sem'+week+' lado'+s+' cast'+cc+' rec'+rr+' mano'+h+' esp '+expH+'/'+expB+' motor '+gotH+'/'+gotB); } } }
console.log('refuerzo exhaustivo: casos',n,'discrepancias',bad); ex.forEach(e=>console.log(' ',e));

require('./indice/reg.js').rec('exh_reinf','exhaustivo',typeof bad!=='undefined'&&bad===0&&n>0,'modelo exhaustivo '+n+' casos');
