// EJEMPLO DE MOVIMIENTO del reglamento GMT (7.3, p. 7), con la geometría real del mapa (Osaka–Kioto–Minakuchi–Kuwana en autopista) y los números del texto del libro.
const G=require('./engine.js'); const D=require('./data.js');
const src=require('fs').readFileSync('scenarios.js','utf8'); eval(src.match(/function put[\s\S]*?\n/)[0]); eval(src.match(/function clear[\s\S]*?\n/)[0]);
let ok=0,bad=0; const __REG=require('./indice/reg.js'); const t=(n,d,c,x)=>{ __REG.rec('scenario_book3',n,!!c,d); if(c) ok++; else { bad++; console.log('✗',n,d,x||''); } };
const side=0; const L=id=>D.locs.find(l=>l.id===id);
const edge=(a,b)=>D.edges.find(e=>(e[0]===a&&e[1]===b)||(e[0]===b&&e[1]===a));
const adj=l=>D.edges.filter(e=>e[0]===l||e[1]===l).map(e=>e[0]===l?e[1]:e[0]);
function fresh(seed,locs){ const g=new G(seed); locs.forEach(l=>clear(g,l)); g.hand[side]=g.cards.filter(c=>c.side===side).slice(0,5); g.usedSeg={}; g.activated={}; g.blocks.forEach(b=>{b.moved=false;b.fresh=false;b.arr=null;}); return g; }
const inf=(g,n,s=side)=>g.blocks.filter(b=>b.side===s&&b.kind==='inf').slice(0,n);
const plan=(src,ids,path)=>({src,blocks:ids,path,force:null,drops:[],forks:[]});
const run=(g,p)=>{ const it=g.execMove(side,p); let r=it.next(); while(!r.done) r=it.next(null); };
// geometría del diagrama
t('M.0','Osaka–Kioto, Kioto–Minakuchi y Minakuchi–Kuwana son autopista; Osaka es castillo de Ishida',[['osaka','kyoto'],['kyoto','minakuchi'],['minakuchi','kuwana']].every(([a,b])=>edge(a,b)&&edge(a,b)[2]===1)&&L('osaka').castle===0);
// A: 5 bloques en el castillo amigo; 1 base + 1 autopista + 1 liderazgo − 1 por 5–8 bloques = 2 lugares; con un bloque menos (4) serían 3 y llegaría a Kuwana
{ const g=fresh(41,['osaka','kyoto','minakuchi','kuwana','sawayama']); g.holder.osaka=0; const A=inf(g,5).map(b=>{put(g,b.id,'osaka');return b.id;});
  const e2=g.validateMove(side,plan('osaka',A,['kyoto','minakuchi'])); t('M.A1','A mueve 2 lugares por la autopista con el castillo como liderazgo (5 bloques)',e2===null,String(e2));
  const e3=g.validateMove(side,plan('osaka',A,['kyoto','minakuchi','kuwana'])); t('M.A2','con 5 bloques NO puede llegar a Kuwana (3 lugares)',e3==='movimiento excedido',String(e3));
  const A4=A.slice(0,4); const e4=g.validateMove(side,plan('osaka',A4,['kyoto','minakuchi','kuwana'])); t('M.A3','si deja un bloque atrás (4 bloques) sí llega a Kuwana (3 lugares)',e4===null,String(e4));
  // B: 4 bloques en Sawayama; tras A, el tramo Kioto–Minakuchi ya está usado
  const B=inf(g,12).slice(5,9).map(b=>{put(g,b.id,'sawayama');return b.id;});
  const eB0=g.validateMove(side,plan('sawayama',B,['kyoto','minakuchi'])); t('M.B0','antes de mover A, B podría ir Sawayama–Kioto–Minakuchi (2 lugares por autopista con la capital Kioto como liderazgo)',eB0===null,String(eB0));
  run(g,plan('osaka',A,['kyoto','minakuchi']));
  const eB1=g.validateMove(side,plan('sawayama',B,['kyoto','minakuchi'])); t('M.B1','tras A, B no puede usar la autopista Kioto–Minakuchi (ningún tramo dos veces en una fase)',eB1==='tramo ya usado',String(eB1));
  const eB2=g.validateMove(side,plan('sawayama',B,['kyoto'])); t('M.B2','B puede terminar su movimiento en Kioto',eB2===null,String(eB2)); }
// C: un solo bloque sin liderazgo se mueve un único lugar (sin autopista)
{ const start=D.locs.find(l=>l.castle===undefined&&!l.res&&!l.rec&&adj(l.id).some(n=>edge(l.id,n)[2]===0&&L(n).castle===undefined&&adj(n).some(m=>m!==l.id&&L(m).castle===undefined&&edge(n,m)[2]===0)));
  const n1=adj(start.id).find(n=>edge(start.id,n)[2]===0&&L(n).castle===undefined&&adj(n).some(m=>m!==start.id&&L(m).castle===undefined&&edge(n,m)[2]===0)); const n2=adj(n1).find(m=>m!==start.id&&L(m).castle===undefined&&edge(n1,m)[2]===0);
  const g=fresh(42,[start.id,n1,n2]); const [b]=inf(g,1); put(g,b.id,start.id);
  t('M.C1','C: un bloque suelto sin liderazgo puede mover un lugar',g.validateMove(side,plan(start.id,[b.id],[n1]))===null);
  const e=g.validateMove(side,plan(start.id,[b.id],[n1,n2])); t('M.C2','C: …pero no dos',e==='movimiento excedido',String(e));
  // D: con el bloque líder, base 1 + 1 liderazgo = 2 lugares (sin autopista)
  const ld=g.blocks.find(x=>x.side===side&&x.kind==='leader'); put(g,ld.id,start.id);
  t('M.D1','D: con un bloque líder el apilamiento mueve dos lugares',g.validateMove(side,plan(start.id,[b.id,ld.id],[n1,n2]))===null,String(g.validateMove(side,plan(start.id,[b.id,ld.id],[n1,n2]))));
  const n3=adj(n2).find(m=>m!==n1&&edge(n2,m)&&edge(n2,m)[2]===0);
  if(n3){ const e3=g.validateMove(side,plan(start.id,[b.id,ld.id],[n1,n2,n3])); t('M.D2','D: …y no tres',e3==='movimiento excedido'||e3==='ruta sobrante',String(e3)); }
  // E: con liderazgo pero recorrido que no es todo autopista: no cuenta el bono de autopista → 2 lugares
  const g2=fresh(43,['osaka','kyoto','ayabe']); g2.holder.osaka=0; const E=inf(g2,2).map(x=>{put(g2,x.id,'osaka');return x.id;});
  const mixed=adj('kyoto').find(n=>n!=='osaka'&&edge('kyoto',n)[2]===0); if(mixed){ clear(g2,mixed);
    t('M.E1','E: liderazgo pero camino mixto (autopista + camino): solo 2 lugares',g2.validateMove(side,plan('osaka',E,['kyoto',mixed]))===null,String(g2.validateMove(side,plan('osaka',E,['kyoto',mixed])))); 
    const hn=adj(mixed).find(n=>n!=='kyoto'&&L(n).castle===undefined); if(hn){ clear(g2,hn); const e3=g2.validateMove(side,plan('osaka',E,['kyoto',mixed,hn])); t('M.E2','E: …y no tres',e3==='movimiento excedido',String(e3)); } } }
console.log('Ejemplo de movimiento del libro: '+ok+' OK, '+bad+' fallos');
