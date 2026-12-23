/* Arrollar (8.? / FAQ overrun-*) EXHAUSTIVO: todos los lugares × bando × enemigos 0..5 × propios presentes 0..2 × llegan 0..17 × dueño del castillo.
 * Modelo independiente: sin bloques enemigos no hay arrollamiento (un disco solo lo impide); el dueño de un castillo es inmune; si no, propios ≥ 4 × enemigos. */
const G=require('./engine.js'); const D=require('./data.js');
const src=require('fs').readFileSync('scenarios.js','utf8'); eval(src.match(/function put[\s\S]*?\n/)[0]); eval(src.match(/function clear[\s\S]*?\n/)[0]);
let n=0,bad=0; const ex=[];
for(const L of D.locs){ for(const side of [0,1]) for(let en=0;en<=5;en++) for(let p=0;p<=2;p++) for(const holderIsEnemy of (L.castle!==undefined?[false,true]:[false])){
  const g=new G(7); clear(g,L.id); const enemy=1-side;
  const eb=g.blocks.filter(b=>b.side===enemy&&b.kind==='inf').slice(0,en); eb.forEach(b=>put(g,b.id,L.id));
  const mb=g.blocks.filter(b=>b.side===side&&b.kind==='inf').slice(0,p); mb.forEach(b=>put(g,b.id,L.id));
  if(L.castle!==undefined) g.holder[L.id]=holderIsEnemy?enemy:side;
  const disk=(L.id==='osaka'||L.id==='ueda')&&enemy===0;
  for(let k=0;k<=17;k++){ n++;
    const got=g.canOverrun(side,L.id,k);
    let exp; if(en===0) exp=false; else if(L.castle!==undefined&&holderIsEnemy) exp=false; else exp=(p+k)>=4*en;
    if(got!==exp){ bad++; if(ex.length<6) ex.push(L.id+' side'+side+' en'+en+' p'+p+' k'+k+' holderEnemy='+holderIsEnemy+' disk='+disk+' esperado '+exp+' motor '+got); } } } }
console.log('arrollar exhaustivo: casos',n,'discrepancias',bad); ex.forEach(e=>console.log(' ',e));

require('./indice/reg.js').rec('exh_overrun','exhaustivo',typeof bad!=='undefined'&&bad===0&&n>0,'modelo exhaustivo '+n+' casos');
