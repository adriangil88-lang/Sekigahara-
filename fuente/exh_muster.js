/* Reclutar (7.2 + FAQ muster-overrun / muster-into-enemy-held-recruitment) EXHAUSTIVO.
 * Modelo independiente: B = un bloque cualquiera a cualquier lugar de reclutamiento propio; A = todos los bloques de la caja de un daimyo cuyo mon coincide con el lugar;
 * con enemigos (bloques o discos) solo si ya hay bloques propios; sin caja no hay opciones. Además ejecuta doMuster y comprueba el resultado. */
const G=require('./engine.js'); const D=require('./data.js');
const src=require('fs').readFileSync('scenarios.js','utf8'); eval(src.match(/function put[\s\S]*?\n/)[0]); eval(src.match(/function clear[\s\S]*?\n/)[0]);
let n=0,bad=0,ex=[]; const rep=m=>{bad++; if(ex.length<8) ex.push(m);};
const key=o=>o.mode==='B'?'B|'+o.block+'|'+o.loc:'A|'+o.clan+'|'+o.loc+'|'+o.blocks.slice().sort((a,b)=>a-b).join('.');
for(const side of [0,1]){
  const g0=new G(3); const inf=g0.blocks.filter(b=>b.side===side&&b.kind!=='leader'); const clans=[...new Set(inf.map(b=>b.clan))];
  const boxes=[[]]; clans.forEach(c=>{const bs=inf.filter(b=>b.clan===c); boxes.push([bs[0].id]); boxes.push(bs.map(b=>b.id));});
  for(let i=0;i<clans.length;i+=2){ const a=inf.filter(b=>b.clan===clans[i]),b2=inf.filter(b=>b.clan===clans[(i+1)%clans.length]); boxes.push([a[0].id,b2[0].id]); boxes.push(a.concat(b2).map(b=>b.id)); }
  for(const box of boxes) for(const L of D.locs.filter(l=>l.rec&&l.recSide===side)) for(let en=0;en<=2;en++) for(let own=0;own<=1;own++) for(const asDisk of [false,true]){
    if(asDisk&&en>0) continue; if(asDisk&&L.id!=='osaka'&&L.id!=='ueda') continue;
    const g=new G(9); clear(g,L.id);
    g.rec[side]=box.slice(); box.forEach(id=>{const b=g.blocks[id]; try{g.removeFromStack(b);}catch(e){} b.loc='rec';});
    g.blocks.filter(b=>b.side===1-side&&b.kind==='inf').slice(0,en).forEach(b=>put(g,b.id,L.id));
    g.blocks.filter(b=>b.side===side&&b.kind==='inf'&&!box.includes(b.id)).slice(0,own).forEach(b=>put(g,b.id,L.id));
    if(L.castle!==undefined) g.holder[L.id]=(en>0?1-side:side);
    const enemies=g.blocks.filter(b=>b.side===1-side&&b.loc===L.id).length+(g.diskList?g.diskList(L.id,1-side).length:0);
    const blocked=enemies>0&&own===0;
    const exp=new Set(); if(box.length&&!blocked){ const bb=box.map(i=>g.blocks[i]);
      D.locs.filter(l=>l.id===L.id).forEach(l=>{ bb.forEach(b=>exp.add('B|'+b.id+'|'+l.id)); l.rec.forEach(c=>{const same=bb.filter(b=>b.clan===c); if(same.length) exp.add('A|'+c+'|'+l.id+'|'+same.map(b=>b.id).sort((a,b)=>a-b).join('.'));}); }); }
    const got=new Set(g.musterOptions(side).filter(o=>o.loc===L.id).map(key)); n++;
    if(got.size!==exp.size||[...exp].some(x=>!got.has(x))) { rep(L.id+' side'+side+' caja'+box.length+' en'+en+' own'+own+' esperado '+[...exp].length+' motor '+got.size); continue; }
    // ejecución de cada opción: bloques colocados, salen de la caja, no se mueven, A muestra los bloques
    for(const o of g.musterOptions(side).filter(o=>o.loc===L.id)){ n++;
      const h=new G(9); clear(h,L.id); h.rec[side]=box.slice(); box.forEach(id=>{const b=h.blocks[id]; try{h.removeFromStack(b);}catch(e){} b.loc='rec';});
      h.blocks.filter(b=>b.side===1-side&&b.kind==='inf').slice(0,en).forEach(b=>put(h,b.id,L.id));
      h.blocks.filter(b=>b.side===side&&b.kind==='inf'&&!box.includes(b.id)).slice(0,own).forEach(b=>put(h,b.id,L.id));
      if(L.castle!==undefined) h.holder[L.id]=(en>0?1-side:side);
      const it=h.doMuster(side); let r=it.next(); let guard=0;
      while(!r.done&&guard++<20){ const q=r.value; r=it.next(q.kind==='muster'?o:undefined); }
      const placed=o.mode==='B'?[o.block]:o.blocks;
      if(!placed.every(id=>h.blocks[id].loc===L.id||h.blocks[id].loc==='dead'||h.blocks[id].loc==='rec'&&false)) { rep('colocación '+key(o)); }
      if(placed.some(id=>h.rec[side].includes(id))) rep('sigue en caja '+key(o));
      if(o.mode==='A'&&!placed.every(id=>h.blocks[id].known)) rep('A no mostrado '+key(o));
      if(o.mode==='B'&&h.blocks[o.block].known&&!g.blocks[o.block].known) rep('B mostrado '+key(o));
      if(h.rec[side].length!==box.length-placed.length) rep('caja final '+key(o));
    }
  }
}
console.log('reclutar exhaustivo: casos',n,'discrepancias',bad); ex.forEach(e=>console.log(' ',e));

require('./indice/reg.js').rec('exh_muster','exhaustivo',typeof bad!=='undefined'&&bad===0&&n>0,'modelo exhaustivo '+n+' casos');
