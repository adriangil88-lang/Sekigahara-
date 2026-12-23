/* Fin de partida (2.1, 2.2) EXHAUSTIVO. Modelo del texto: fin de la semana 7 sin ganador instantáneo → 2 PV por castillo + 1 por recurso; más PV gana; empate → Ishida.
 * Victoria instantánea: Tokugawa si cae Ishida Mitsunari (o Hideyori capturado); Ishida si cae Tokugawa Ieyasu; si ambas en la misma batalla gana Ishida. */
const G=require('./engine.js'); let n=0,bad=0,ex=[]; const rep=m=>{bad++; if(ex.length<8) ex.push(m);};
const CAS=G.CASTLES, RES=G.RESOURCES;
function finish(g){ g.reinforcement=function*(){}; g.turnOrder=function*(){}; g.movementPhase=function*(){}; g.combatPhase=function*(){}; const it=g.run(); let r=it.next(); while(!r.done) r=it.next(); return r.value; }
let seed=1; const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff;};
for(let m=0;m<512;m++) for(let j=0;j<12;j++){
  const g=new G(2); const holders=CAS.map((c,i)=>(m>>i)&1);
  const cubes=RES.map(()=>{const x=Math.floor(rnd()*3); return x===2?null:x;});
  if(j===0) cubes.fill(null); if(j===1) cubes.fill(0); if(j===2) cubes.fill(1);
  CAS.forEach((c,i)=>g.holder[c]=holders[i]); RES.forEach((r,i)=>g.cube[r]=cubes[i]);
  const v=[0,1].map(s=>2*holders.filter(h=>h===s).length+cubes.filter(c=>c===s).length);
  const res=finish(g); n++;
  const exp=v[1]>v[0]?1:0;
  if(res.winner!==exp) rep('PV '+v+' esperado '+exp+' motor '+res.winner+' ('+res.reason+')');
  if(!(g.reason||'').includes('Ishida '+v[0]+' - Tokugawa '+v[1])) rep('razón PV '+g.reason+' vs '+v);
  if(g.vp(0)!==v[0]||g.vp(1)!==v[1]) rep('vp() '+[g.vp(0),g.vp(1)]+' vs '+v);
}
for(const ishD of [0,1]) for(const ieyD of [0,1]) for(const hide of [0,1]){
  const g=new G(4); const ish=g.blocks.find(b=>b.clan==='Ishida'&&b.kind==='leader'), iey=g.blocks.find(b=>b.clan==='Tokugawa'&&b.kind==='leader');
  if(ishD) ish.loc='dead'; if(ieyD) iey.loc='dead'; if(hide) g.disks.hideyori.alive=false;
  g.noteInstant(); let w=null; try{ g.checkInstant(); }catch(e){ w=e.winner; } n++;
  const exp=ieyD?0:(ishD||hide?1:null);
  if(w!==exp) rep('instantánea ish'+ishD+' iey'+ieyD+' hide'+hide+' esperado '+exp+' motor '+w);
}
console.log('fin de partida exhaustivo: casos',n,'discrepancias',bad); ex.forEach(e=>console.log(' ',e));

require('./indice/reg.js').rec('exh_end','exhaustivo',typeof bad!=='undefined'&&bad===0&&n>0,'modelo exhaustivo '+n+' casos');
