/* Mazos (3.x y línea 230 del reglamento): se roba del mazo; si se agota y hay que robar, se baraja el descarte para formar un mazo nuevo (nunca la mano).
 * EXHAUSTIVO: bando × tamaño del mazo 0..6 × descarte 0..6 × mano 0..3 × robar 0..14. Modelo: robadas = min(n, mazo+descarte); la mano crece en lo robado;
 * el total de cartas se conserva y no hay duplicados ni cartas del otro bando; solo hay reshuffle si hacía falta (n > mazo y descarte > 0). */
const G=require('./engine.js'); let n=0,bad=0,ex=[]; const rep=m=>{bad++; if(ex.length<8) ex.push(m);};
for(const side of [0,1]) for(let dk=0;dk<=6;dk++) for(let ds=0;ds<=6;ds++) for(let hd=0;hd<=3;hd++) for(let d=0;d<=14;d++){
  const g=new G(8); const all=g.cards.filter(c=>c.side===side&&c.type!=='lc').map(c=>c.uid).concat(g.cards.filter(c=>c.side===side&&c.type==='lc').map(c=>c.uid));
  const pick=(a,b)=>all.slice(a,b).map(u=>g.cards[u]);
  if(dk+ds+hd>all.length) continue;
  g.deck[side]=pick(0,dk); g.disc[side]=pick(dk,dk+ds); g.hand[side]=pick(dk+ds,dk+ds+hd);
  const evs=[]; const emit=g.emit; g.emit=function(t,x){ if(t==='reshuffle') evs.push(x); return emit.apply(this,arguments); };
  const got=g.drawCards(side,d); n++;
  const exp=Math.min(d,dk+ds); const needReshuffle=d>dk&&ds>0;
  const uids=[].concat(g.deck[side],g.disc[side],g.hand[side]).map(c=>c.uid);
  if(got!==exp) rep('robadas '+got+' esp '+exp+' mazo'+dk+' desc'+ds+' n'+d);
  if(g.hand[side].length!==hd+exp) rep('mano '+g.hand[side].length+' esp '+(hd+exp));
  if(uids.length!==dk+ds+hd||new Set(uids).size!==uids.length) rep('conservación/duplicados mazo'+dk+' desc'+ds+' n'+d);
  if(g.hand[side].some(c=>c.side!==side)) rep('carta del otro bando');
  if((evs.length>0)!==needReshuffle) rep('reshuffle '+evs.length+' esp '+needReshuffle+' mazo'+dk+' desc'+ds+' n'+d);
  if(!needReshuffle&&g.disc[side].length!==ds) rep('descarte tocado sin necesidad');
  if(needReshuffle&&exp>0&&g.hand[side].slice(0,hd).map(c=>c.uid).join()!==pick(dk+ds,dk+ds+hd).map(c=>c.uid).join()) rep('la mano previa cambió');
}
console.log('mazos exhaustivo: casos',n,'discrepancias',bad); ex.forEach(e=>console.log(' ',e));

require('./indice/reg.js').rec('exh_deck','exhaustivo',typeof bad!=='undefined'&&bad===0&&n>0,'modelo exhaustivo '+n+' casos');
