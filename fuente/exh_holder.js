/* Control de castillos (4.3) EXHAUSTIVO: cada castillo × bloques de Ishida 0..3 × bloques de Tokugawa 0..3 × disco (Ishida) presente o no × titular previo (0/1).
 * Modelo del texto: «un castillo está controlado por un jugador si tiene bloques/unidades allí y el rival no; si ninguno tiene unidades, vuelve a su alineación natural;
 * en un asedio (ambos presentes) el castillo conserva a su titular (el que estaba dentro)». Los discos cuentan como unidades de su bando (8.9.3). */
const G=require('./engine.js'); const D=require('./data.js');
const src=require('fs').readFileSync('scenarios.js','utf8'); eval(src.match(/function put[\s\S]*?\n/)[0]); eval(src.match(/function clear[\s\S]*?\n/)[0]);
let n=0,bad=0,ex=[];
for(const L of D.locs.filter(l=>l.castle!==undefined)) for(let a=0;a<=3;a++) for(let b=0;b<=3;b++) for(const disk of (L.id==='osaka'||L.id==='ueda'?[0,1]:[0])) for(const prev of [0,1]){
  const g=new G(6); clear(g,L.id);
  g.blocks.filter(x=>x.side===0&&x.kind==='inf').slice(0,a).forEach(x=>put(g,x.id,L.id));
  g.blocks.filter(x=>x.side===1&&x.kind==='inf').slice(0,b).forEach(x=>put(g,x.id,L.id));
  const dk=Object.keys(g.disks).filter(k=>g.disks[k].loc===L.id);
  Object.keys(g.disks).forEach(k=>{ if(g.disks[k].loc===L.id) g.disks[k].alive=!!disk; });
  const du=disk&&dk.length?1:0;
  g.holder[L.id]=prev; g.updateHolder(L.id); n++;
  const ua=a+du, ub=b; let exp;
  if(ua>0&&ub===0) exp=0; else if(ub>0&&ua===0) exp=1; else if(ua===0&&ub===0) exp=L.castle; else exp=prev;
  if(g.holder[L.id]!==exp){ bad++; if(ex.length<8) ex.push(L.id+' a'+a+' b'+b+' disco'+disk+' previo'+prev+' esperado '+exp+' motor '+g.holder[L.id]); }
}
console.log('castillos exhaustivo: casos',n,'discrepancias',bad); ex.forEach(e=>console.log(' ',e));

require('./indice/reg.js').rec('exh_holder','exhaustivo',typeof bad!=='undefined'&&bad===0&&n>0,'modelo exhaustivo '+n+' casos');
