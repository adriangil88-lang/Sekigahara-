/* Mōri (9.3) EXHAUSTIVO. Modelo: por cada carta sacrificada (descartada) en el movimiento de Ishida, un bloque Mōri pasa de su caja a Osaka (boca arriba);
 * el último que llega siempre es el líder Mōri. Máx. de cartas = min(mano, bloques en la caja). Las cartas descartadas son exactamente las sacrificadas. */
const G=require('./engine.js'); let n=0,bad=0,ex=[]; const rep=m=>{bad++; if(ex.length<8) ex.push(m);};
const g0=new G(5); const allMori=g0.moriBox.slice(); const leaderId=allMori.find(i=>g0.blocks[i].kind==='leader');
for(let boxN=0;boxN<=allMori.length;boxN++) for(let hand=0;hand<=7;hand++) for(let ask=0;ask<=6;ask++) for(const pickLast of [0,1]){
  const g=new G(5);
  // caja: los primeros boxN bloques con el líder siempre al final de la lista de llegada
  const nl=allMori.filter(i=>i!==leaderId); const box=boxN===allMori.length?allMori.slice():nl.slice(0,boxN);
  g.moriBox=box.slice(); allMori.forEach(i=>{ if(!box.includes(i)){ const b=g.blocks[i]; b.loc='dead'; } });
  g.hand[0]=[]; g.drawCards(0,hand); const h0=g.hand[0].map(c=>c.uid), disc0=g.discard?g.discard[0].length:null;
  const max=Math.min(hand,box.length), nExp=Math.min(ask,max);
  const it=g.doMori(); let r=it.next(), asked=null, picks=0; let guard=0;
  while(!r.done&&guard++<50){ const q=r.value;
    if(q.kind==='moriSac'){ asked=q.max; r=it.next(h0.slice(0,ask)); }
    else if(q.kind==='moriPick'){ picks++; r=it.next(pickLast?q.options[q.options.length-1]:q.options[0]); }
    else r=it.next(); }
  n++;
  if(asked!==max) rep('máx '+asked+' esperado '+max+' (caja '+box.length+' mano '+hand+')');
  const arrived=box.filter(i=>g.blocks[i].loc==='osaka'), left=g.moriBox.length;
  if(arrived.length!==nExp||left!==box.length-nExp) rep('llegadas '+arrived.length+' esperado '+nExp+' caja '+box.length+' mano '+hand+' pide '+ask);
  if(g.hand[0].length!==hand-nExp) rep('cartas gastadas '+(hand-g.hand[0].length)+' esperado '+nExp);
  if(box.includes(leaderId)&&nExp<box.length&&g.blocks[leaderId].loc==='osaka') rep('el líder llegó antes del último');
  if(box.includes(leaderId)&&nExp===box.length&&nExp>0&&g.blocks[leaderId].loc!=='osaka') rep('el líder no llegó el último');
  if(!arrived.every(i=>g.blocks[i].known&&g.blocks[i].fresh)) rep('llegada no boca arriba / fresca');
}
console.log('Mōri exhaustivo: casos',n,'discrepancias',bad); ex.forEach(e=>console.log(' ',e));

require('./indice/reg.js').rec('exh_mori','exhaustivo',typeof bad!=='undefined'&&bad===0&&n>0,'modelo exhaustivo '+n+' casos');
