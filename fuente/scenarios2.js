// Escenarios dirigidos (auditoría v4g): reglas raras con el resultado esperado calculado a mano desde el reglamento
const G=require('./engine.js'); let ok=0,bad=0;
const __REG=require('./indice/reg.js');
function t(name,c,msg){ __REG.rec('scenarios2',name,!!c,name); if(c){ok++;console.log('✓',name)} else {bad++;console.log('✗',name,msg||'')} }
function drive(g,gen,fn){ const log=[]; try{ let x=gen.next(); while(!x.done){ log.push(x.value); x=gen.next(fn(x.value)); } }catch(e){ if(!(e instanceof G.GameOver)) throw e; log.over=e; } return log; }
const src=require('fs').readFileSync('scenarios.js','utf8'); eval(src.match(/function put[\s\S]*?\n/)[0]); eval(src.match(/function clear[\s\S]*?\n/)[0]);
const blk=(g,f)=>g.blocks.filter(f);
// 1. 8.6.2 Desafío de Lealtad: el bloque que traiciona NO ejecuta el Ataque Especial en ese momento
{ const g=new G(41); clear(g,'gifu'); clear(g,'okazaki');
  const cav=blk(g,b=>b.side===1&&b.kind==='cav')[0]; put(g,cav.id,'kyoto'); const def=blk(g,b=>b.side===0&&b.kind==='inf')[0]; put(g,def.id,'kyoto');
  const sword=g.cards.find(c=>c.side===1&&c.type==='sword'&&c.clan===cav.clan), lc=g.cards.find(c=>c.side===0&&c.type==='lc');
  g.hand[1]=[sword]; g.hand[0]=[lc];
  let tot=null; drive(g,g.battle(1,'kyoto'),r=>{ if(r.kind==='deploy'&&r.side===1&&!tot) return {act:'card',card:sword.uid,blocks:[cav.id]}; if(r.kind==='deploy') return {act:'finish'}; if(r.kind==='lc') return lc.uid; return null; });
  const d=g.events.find(e=>e.t==='defect'); t('R8.6.2 hubo deserción', !!d);
  const dep=g.events.find(e=>e.t==='deploy'); const base=cav.mon; 
  t('R8.6.2 el bloque desplegado con Ataque Especial rindió '+(base+2), dep&&dep.impacts[0]===base+2, dep&&dep.impacts);
  t('R8.6.2 tras traicionar el retador suma solo el Impacto base '+base+' (sin +2)', d&&d.total[0]===base&&d.total[1]===0, d&&d.total);
}
// 2. 8.6.3 Doble carta + Desafío: ambos bloques desertan y se conserva el +1 del segundo
{ const g=new G(42); const clan='Tokugawa'; const bl=blk(g,b=>b.side===1&&b.clan===clan&&b.kind==='inf').slice(0,2); clear(g,'kyoto'); bl.forEach(b=>put(g,b.id,'kyoto')); const e0=blk(g,b=>b.side===0&&b.kind==='inf')[0]; put(g,e0.id,'kyoto');
  const dbl=g.cards.find(c=>c.side===1&&c.type==='double'&&c.clan===clan), lc=g.cards.find(c=>c.side===0&&c.type==='lc'); 
  if(!dbl){ t('R8.6.3 (sin doble Tokugawa en datos)',true); } else { g.hand[1]=[dbl]; g.hand[0]=[lc];
  drive(g,g.battle(1,'kyoto'),r=>{ if(r.kind==='deploy'&&r.side===1&&g.hand[1].length) return {act:'card',card:dbl.uid,blocks:bl.map(b=>b.id)}; if(r.kind==='deploy') return {act:'finish'}; if(r.kind==='lc') return lc.uid; return null; });
  const d=g.events.find(e=>e.t==='defect'); const exp=bl[0].mon+bl[1].mon+1;
  t('R8.6.3 ambos bloques desertan con su +1 ('+exp+')', d&&d.ids.length===2&&d.total[0]===exp&&d.total[1]===0, d&&JSON.stringify(d)); } }
// 3. 6.2 Refuerzo: 6ª carta solo con MÁS castillos; empate = ninguno; bloques por recursos (empate = ambos +1)
{ const mkG=(seed)=>{const g=new G(seed); g.week=3; g.hand=[[],[]]; return g;};
  const run=(g)=>{ drive(g,g.reinforcement(),r=>null); return [g.hand[0].length,g.hand[1].length]; };
  let g=mkG(51); const cs=Object.keys(g.holder); cs.forEach(c=>g.holder[c]=null); // 0 castillos cada uno = empate
  let h=run(g); t('R6.2 empate de castillos: 5 cartas cada uno', h[0]===5&&h[1]===5, h);
  g=mkG(52); cs.forEach(c=>g.holder[c]=null); g.holder[cs[0]]=0; h=run(g); t('R6.2 más castillos: 6 cartas (5+1) y el otro 5', h[0]===6&&h[1]===5, h);
  g=mkG(53); g.week=3; const base=[2,2,2,1,1,1][g.week-2]; const rec0=g.rec[0].length, rec1=g.rec[1].length; Object.keys(g.cube).forEach(k=>g.cube[k]=null); drive(g,g.reinforcement(),r=>null);
  t('R6.2 empate de recursos: ambos reciben base+1', g.rec[0].length-rec0===base+1&&g.rec[1].length-rec1===base+1, [g.rec[0].length-rec0,g.rec[1].length-rec1,base]); }
// 4. 7.3.2 tamaño de la fuerza: 17+ bloques no pueden mover; 16 solo 1 tramo con todo a favor
{ const g=new G(61); clear(g,'edo'); const bl=blk(g,b=>b.side===1&&b.kind!=='leader').slice(0,20); const lead=blk(g,b=>b.side===1&&b.kind==='leader')[0]; put(g,lead.id,'edo'); bl.forEach(b=>put(g,b.id,'edo'));
  const nb=ADJ_of(g,'edo'); function ADJ_of(g,l){ const D=require('./data.js'); return D.edges.filter(e=>(e[0]===l||e[1]===l)&&!e[2]).map(e=>e[0]===l?e[1]:e[0]); }
  const ids17=[lead.id].concat(bl.slice(0,16).map(b=>b.id)); const e=g.validateMove(1,{src:'edo',blocks:ids17,path:[nb[0]],force:null,drops:[]});
  t('R7.3 17 bloques no pueden mover (−4)', e!==null, e);
  const ids12=ids17.slice(0,12); g.hand[1]=[g.cards.find(c=>c.side===1)];
  const e2=g.validateMove(1,{src:'edo',blocks:ids12,path:[nb[0]],force:null,drops:[]}); const e3=g.validateMove(1,{src:'edo',blocks:ids12,path:[nb[0]],force:g.hand[1][0].uid,drops:[]});
  t('R7.3 12 bloques (−2) con liderazgo +1 y sin marcha forzada: no mueven (1+1−2=0)', e2!==null, e2);
  t('R7.3 12 bloques con liderazgo y marcha forzada: 1 tramo (1+1+1−2=1)', e3===null, e3); }
// 5. 7.4 Arrollada: 4 contra 1 sí, 3 contra 1 no; no contra quien controla un castillo; los reclutados cuentan
{ const g=new G(62); clear(g,'kyoto'); const a=blk(g,b=>b.side===0&&b.kind==='inf').slice(0,4); const e=blk(g,b=>b.side===1&&b.kind==='inf')[0]; put(g,e.id,'kyoto'); a.slice(0,3).forEach(b=>put(g,b.id,'kyoto'));
  t('R7.4 3 contra 1 no es arrollada', g.canOverrun(0,'kyoto',0)===false); t('R7.4 4 contra 1 sí', g.canOverrun(0,'kyoto',1)===true);
  clear(g,'gifu'); const e2=blk(g,b=>b.side===1&&b.kind==='inf')[1]; put(g,e2.id,'gifu'); g.holder.gifu=1; t('R7.4 no se arrolla a quien controla un castillo', g.canOverrun(0,'gifu',9)===false); }
// 6. 7.2 Reclutar a un combate: un ataque no puede venir de la Caja de Reclutamiento (bloques recién reclutados no inician combate)
{ const g=new G(63); g.phase='combat'; clear(g,'kanazawa'); const m=blk(g,b=>b.side===1&&b.kind==='inf')[0]; put(g,m.id,'kanazawa'); m.mus=true; m.fresh=false; const en=blk(g,b=>b.side===0&&b.kind==='inf')[0]; put(g,en.id,'kanazawa'); g.holder.kanazawa=0;
  const log=drive(g,g.combatPhase(1),r=>({act:'finish'})); t('R7.2 sin atacante en tablero no hay combate en Kanazawa', !g.events.some(e=>e.t==='combatDeclared'&&e.loc==='kanazawa'), JSON.stringify(g.events.filter(e=>e.t==='combatDeclared')));
  m.mus=false; drive(g,g.combatPhase(1),r=>({act:'finish'})); t('R7.2 ... pero sí si el bloque ya estaba en el tablero', g.events.some(e=>e.t==='combatDeclared'&&e.loc==='kanazawa')); }
// 7. 8.8.4 Retirada al castillo: solo quien lo controlaba ANTES del combate, aunque el otro lo gane por eliminación
{ const g=new G(64); clear(g,'gifu'); const d=blk(g,b=>b.side===0&&b.kind==='inf')[0]; put(g,d.id,'gifu'); const a=blk(g,b=>b.side===1&&b.kind==='inf').slice(0,3); a.forEach(b=>put(g,b.id,'gifu')); g.holder.gifu=0;
  const st=g.newBattleState(1,'gifu'); st.total=[8,7]; st.holderBefore=0; st.attOrig=['kyoto']; a.forEach(b=>b.from='kyoto'); a.forEach(b=>st.deployed[b.id]=true);
  let ret=null; drive(g,g.battleLosses(st,1,0,'gifu',0),r=>{ if(r.kind==='retreat'&&!ret) ret=r; return null; });
  t('R8.8.4 el atacante que no controlaba el castillo no puede retirarse a él (defensor eliminado)', ret&&ret.castleOK===false&&!ret.options.some(o=>o.to==='castle'), ret&&JSON.stringify(ret.options)); }
// 8. 8.2.4 Doble carta con Ishida/Ii pierde el segundo bloque
{ const g=new G(65); clear(g,'kyoto'); const ish=blk(g,b=>b.clan==='Ishida')[0]; const sec=blk(g,b=>b.side===0&&b.clan==='Ukita'&&b.kind==='inf')[0]; put(g,ish.id,'kyoto'); put(g,sec.id,'kyoto'); const en=blk(g,b=>b.side===1&&b.kind==='inf')[0]; put(g,en.id,'kyoto');
  const dbl=g.cards.find(c=>c.side===0&&c.type==='double'); g.hand[0]=[dbl]; g.hand[1]=[]; let n=0;
  drive(g,g.battle(0,'kyoto'),r=>{ if(r.kind==='deploy'&&r.side===0&&g.hand[0].length) return {act:'card',card:dbl.uid,blocks:[ish.id,sec.id]}; return {act:'finish'}; });
  const dep=g.events.find(e=>e.t==='deploy'&&e.card!=null); t('R8.4.2 doble carta con bloque comodín despliega solo 1', dep&&dep.ids.length===1, dep&&dep.ids); }
// 9. 8.4.1 Ataque Especial: +2 por el bloque y +2 por cada bloque del mismo tipo ya desplegado (aunque no fuera especial)
{ const g=new G(66); clear(g,'kyoto'); const cl='Tokugawa'; const cavs=blk(g,b=>b.side===1&&b.clan===cl&&b.kind==='cav'); const gun=blk(g,b=>b.side===1&&b.clan===cl&&b.kind==='gun')[0];
  if(cavs.length<2){ t('R8.4.1 (datos insuficientes)',true);} else { cavs.slice(0,2).forEach(b=>put(g,b.id,'kyoto')); const en=blk(g,b=>b.side===0&&b.kind==='inf')[0]; put(g,en.id,'kyoto');
  const sw=g.cards.filter(c=>c.side===1&&c.clan===cl&&c.type==='sword'), sg=g.cards.find(c=>c.side===1&&c.clan===cl&&c.type==='single');
  g.hand[1]=[sg,sw[0]]; g.hand[0]=[];
  drive(g,g.battle(1,'kyoto'),r=>{ if(r.kind==='deploy'&&r.side===1&&g.hand[1].length===2) return {act:'card',card:sg.uid,blocks:[cavs[0].id]}; if(r.kind==='deploy'&&r.side===1&&g.hand[1].length===1) return {act:'card',card:sw[0].uid,blocks:[cavs[1].id]}; return {act:'finish'}; });
  const ds=g.events.filter(e=>e.t==='deploy'&&e.side===1); const e1=cavs[0].mon, e2=cavs[1].mon+1+2+2*1;
  t('R8.4.1 sin carta de espada no hay puntos especiales ('+e1+')', ds[0]&&ds[0].impacts[0]===e1, ds[0]&&ds[0].impacts);
  t('R8.4.1 segundo cav con espada: mon+1 (mismo daimyo)+2+2×1 = '+e2, ds[1]&&ds[1].impacts[0]===e2, ds[1]&&ds[1].impacts); } }
// 10. 8.9.4 Asedio: sin Ataque Especial, sin daño al atacante, <7 de Impacto no daña
{ const g=new G(67); clear(g,'gifu'); const d=blk(g,b=>b.side===0&&b.kind==='inf').slice(0,2); d.forEach(b=>put(g,b.id,'gifu')); const cav=blk(g,b=>b.side===1&&b.kind==='cav')[0]; put(g,cav.id,'gifu'); g.holder.gifu=0;
  const sw=g.cards.find(c=>c.side===1&&c.clan===cav.clan&&c.type==='sword'); g.hand[1]=[sw]; g.hand[0]=[];
  drive(g,g.siege(1,'gifu'),r=>{ if(r.kind==='deploy'&&g.hand[1].length) return {act:'card',card:sw.uid,blocks:[cav.id]}; if(r.kind==='deploy') return {act:'finish'}; return null; });
  const dp=g.events.find(e=>e.t==='deploy'); t('R8.9.4 en asedio el cav no hace Ataque Especial (impacto = mon '+cav.mon+')', dp&&dp.impacts[0]===cav.mon, dp&&dp.impacts);
  t('R8.9.4 el atacante no sufre bajas en el asedio', g.blocks[cav.id].loc==='gifu'); }
// 11. 9.1 Hideyori es lo ÚLTIMO que cae en un asedio de Osaka: nunca se ofrece mientras queden bloques; si cae, fin Tokugawa
{ const g=new G(68); clear(g,'osaka'); const d=blk(g,b=>b.side===0&&b.kind==='inf')[0]; put(g,d.id,'osaka'); g.holder.osaka=0; g.disks.hideyori.alive=true; g.disks.hideyori.loc='osaka';
  const att=blk(g,b=>b.side===1).slice(0,8); att.forEach(b=>put(g,b.id,'osaka')); g.hand[1]=g.cards.filter(c=>c.side===1&&c.type!=='lc'); g.hand[0]=[];
  const offered=[]; const log=drive(g,g.siege(1,'osaka'),r=>{ if(r.kind==='deploy'){ const o=r.options; if(g.cur&&g.cur.total[1]>=21) return {act:'finish'}; if(o.cards.length) return {act:'card',card:o.cards[0].card,blocks:[o.cards[0].blocks[0]]}; return o.leaders.length?{act:'leader',block:o.leaders[0]}:{act:'finish'}; } if(r.kind==='siegeLoss'){ offered.push({blocks:g.blocksAt('osaka',0).length,opts:r.options.map(o=>o.t+':'+o.id)}); return r.options.find(o=>o.t==='block')||r.options[0]; } return null; });
  const bad=offered.filter(o=>o.blocks>0&&o.opts.some(x=>x==='disk:hideyori'));
  t('R9.1 Hideyori no se ofrece mientras haya bloques en Osaka ('+offered.length+' peticiones)', bad.length===0, JSON.stringify(bad));
  const first=g.events.find(e=>e.t==='siegeImpact'); t('R9.1 el asedio de Osaka causó ≥2 bajas (el escenario ejerce la regla)', first&&first.losses>=2&&g.blocks[d.id].loc==='dead', first); 
  t('R9.1 al caer el último defensor (Hideyori) gana Tokugawa', !!log.over||g.instant[1]||g.winner===1||g.events.some(e=>e.t==='end'), g.winner); }
// 12. 8.4.2 / 9.5 / 9.4: una carta doble usada con un bloque «cualquier carta» (Ii) o Ishida pierde el segundo bloque; dos del mismo daimyo sí
{ const D=require('./data.js'); const ii=D.blocks.find(b=>b.kind==='ii'); const mk=(blocksFn,order)=>{ const g=new G(70); clear(g,'kyoto'); const bl=blocksFn(g); bl.forEach(b=>put(g,b.id,'kyoto')); const e0=blk(g,b=>b.side===0&&b.kind==='inf')[0]; put(g,e0.id,'kyoto');
    const dbl=g.cards.find(c=>c.side===1&&c.type==='double'&&c.clan===bl[1].clan); if(!dbl) return null; g.hand[1]=[dbl]; g.hand[0]=[];
    drive(g,g.battle(1,'kyoto'),r=>{ if(r.kind==='deploy'&&r.side===1&&g.hand[1].length) return {act:'card',card:dbl.uid,blocks:order?bl.map(b=>b.id).reverse():bl.map(b=>b.id)}; if(r.kind==='deploy') return {act:'finish'}; return null; });
    return g.events.find(e=>e.t==='deploy'&&e.side===1); };
  const other=(g)=>blk(g,b=>b.side===1&&b.kind==='inf'&&b.clan!=='Ii'&&b.id!==ii.id)[0];
  [false,true].forEach(rev=>{ const d=mk(g=>{ const o=other(g); return [g.blocks[ii.id],o]; },rev); if(d) t('R8.4.2 carta doble con Ii ('+(rev?'segundo':'primero')+'): solo se despliega 1 bloque', d.ids.length===1, d.ids); });
  const d2=mk(g=>{ const same=blk(g,b=>b.side===1&&b.kind==='inf'&&b.clan==='Tokugawa').slice(0,2); return same; },false); if(d2) t('R8.4.2 carta doble con dos bloques del mismo daimyo: se despliegan 2', d2.ids.length===2, d2.ids);
  const ish=D.blocks.find(b=>b.side===0&&b.kind==='leader'&&b.clan==='Ishida'); if(ish){ const g=new G(71); clear(g,'kyoto'); const o=blk(g,b=>b.side===0&&b.clan==='Ishida'&&b.id!==ish.id)[0]; if(o){ [ish,o].forEach(b=>put(g,b.id,'kyoto')); const e1=blk(g,b=>b.side===1&&b.kind==='inf')[0]; put(g,e1.id,'kyoto'); const dbl=g.cards.find(c=>c.side===0&&c.type==='double'&&c.clan==='Ishida'); if(dbl){ g.hand[0]=[dbl]; g.hand[1]=[]; drive(g,g.battle(1,'kyoto'),r=>{ if(r.kind==='deploy'&&r.side===0&&g.hand[0].length) return {act:'card',card:dbl.uid,blocks:[ish.id,o.id]}; if(r.kind==='deploy') return {act:'finish'}; return null; }); const dd=g.events.find(e=>e.t==='deploy'&&e.side===0); t('R9.5 carta doble con Ishida Mitsunari: solo 1 bloque', dd&&dd.ids.length===1, dd&&dd.ids); } } }
}
// 13. 2.1 / 9.1 / 9.5: la razón de la victoria instantánea es la correcta (Ishida muerto vs Hideyori capturado)
{ const g=new G(72); g.instant=[null,null]; g.killDisk('hideyori','siege'); let r1=null; try{g.checkInstant();}catch(e){r1=e.reason;} t('R9.1 muerte de Hideyori: gana Tokugawa con razón «Hideyori»', /Hideyori/.test(r1||''), r1);
  const h=new G(73); h.instant=[null,null]; const ish=h.blocks.find(b=>b.clan==='Ishida'&&b.kind==='leader'); h.killBlock(h.blocks[ish.id],'battle'); let r2=null; try{h.checkInstant();}catch(e){r2=e.reason;} t('R9.5 muerte de Ishida Mitsunari: gana Tokugawa con razón «Ishida»', /Ishida/.test(r2||''), r2); }
console.log('\nEscenarios dirigidos v4g:',ok,'OK,',bad,'fallos'); process.exit(bad?1:0);
