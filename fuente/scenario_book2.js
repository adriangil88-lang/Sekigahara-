// Ejemplo de arrollada del reglamento GMT (7.4.2, p. 8): el defensor tiene un bloque; el jugador activo mueve un apilamiento de dos bloques y luego otro de dos.
// "En ese momento ocurre la arrollada, el bloque defensor es eliminado y el apilamiento activo puede seguir moviéndose. El primer apilamiento contribuyó a la arrollada, pero ya se ha movido y no puede volver a moverse."
const G=require('./engine.js'); const D=require('./data.js');
const src=require('fs').readFileSync('scenarios.js','utf8'); eval(src.match(/function put[\s\S]*?\n/)[0]); eval(src.match(/function clear[\s\S]*?\n/)[0]);
let ok=0,bad=0; const __REG=require('./indice/reg.js'); const t=(n,d,c,x)=>{ __REG.rec('scenario_book2',n,!!c,d); if(c) ok++; else { bad++; console.log('✗',n,d,x||''); } };
const adj=l=>D.edges.filter(e=>e[0]===l||e[1]===l).map(e=>e[0]===l?e[1]:e[0]);
const plain=l=>l.castle===undefined;
let TR=null; for(const X of D.locs.filter(plain)){ const all=adj(X.id), n=all.filter(i=>plain(D.locs.find(l=>l.id===i))); if(n.length>=3&&all.length>=4){ const z=all.find(i=>!n.slice(0,3).includes(i)); TR=[X.id,n[0],n[1],n[2],z]; break; } }
t('B.0','existe un lugar con cuatro vecinos (tres sin castillo)',!!TR);
const [X,S1,S2,Y,Z]=TR; const side=1;
function setup(seed){ const g=new G(seed); [X,S1,S2,Y,Z].forEach(l=>clear(g,l));
  g.blocks.filter(b=>b.side===0&&b.kind==='inf').slice(0,1).forEach(b=>put(g,b.id,X));
  const mine=g.blocks.filter(b=>b.side===1&&b.kind==='inf'); mine.slice(0,2).forEach(b=>put(g,b.id,S1)); mine.slice(2,4).forEach(b=>put(g,b.id,S2));
  g.hand[1]=g.cards.filter(c=>c.side===1).slice(0,5); g.usedSeg={}; g.activated={}; g.blocks.forEach(b=>{b.moved=false;b.fresh=false;b.arr=null;});
  return {g,A:mine.slice(0,2).map(b=>b.id),B:mine.slice(2,4).map(b=>b.id)}; }
function run(g,plan){ const it=g.execMove(side,plan); let r=it.next(); while(!r.done) r=it.next(null); }
{ const {g,A,B}=setup(31);
  const pA={src:S1,blocks:A,path:[X],force:null,drops:[],forks:[]}; t('B.1','el primer apilamiento (2 bloques) puede entrar donde hay 1 enemigo (para ahí, sin arrollar: 2 < 4)',g.validateMove(side,pA)===null,String(g.validateMove(side,pA)));
  run(g,pA); t('B.2','con 2 contra 1 no hay arrollada: el enemigo sigue',g.blocksAt(X,0).length===1);
  const pB={src:S2,blocks:B,path:[X,Y],force:g.hand[1][0].uid,drops:[],forks:[]}; const e=g.validateMove(side,pB);
  t('B.3','el segundo apilamiento (2 + 2 ya presentes = 4 contra 1; con una marcha forzada para tener alcance) arrolla al llegar y PUEDE SEGUIR moviéndose',e===null,String(e));
  run(g,pB); t('B.4','el bloque defensor queda eliminado',g.blocksAt(X,0).length===0);
  t('B.5','el segundo apilamiento siguió hasta el tercer lugar',B.every(i=>g.blocks[i].loc===Y));
  t('B.6','el primer apilamiento contribuyó y se queda donde estaba',A.every(i=>g.blocks[i].loc===X));
  const e2=g.validateMove(side,{src:X,blocks:A,path:[Z],force:g.hand[1][1].uid,drops:[],forks:[]}); t('B.7','el primer apilamiento ya se ha movido y no puede volver a moverse (por una ruta libre, con marcha forzada)',e2==="ya movido"||/mov/i.test(String(e2)),String(e2)); }
console.log('Ejemplo de arrollada del libro: '+ok+' OK, '+bad+' fallos');
