// Escenarios para ramas que la batería aleatoria no alcanza (técnica de cobertura, v5a). Esperados desde el reglamento.
const G=require('./engine.js'); let ok=0,bad=0;
const __REG=require('./indice/reg.js');
function t(name,c,msg){ __REG.rec('scenarios3',name,!!c,name); if(c){ok++;console.log('✓',name)} else {bad++;console.log('✗',name,msg||'')} }
function drive(g,gen,fn){ const log=[]; try{ let x=gen.next(); while(!x.done){ log.push(x.value); x=gen.next(fn(x.value)); } }catch(e){ if(!(e instanceof G.GameOver)) throw e; log.over=e; } return log; }
const src=require('fs').readFileSync('scenarios.js','utf8'); eval(src.match(/function put[\s\S]*?\n/)[0]); eval(src.match(/function clear[\s\S]*?\n/)[0]);
const D=require('./data.js'); const adj=l=>D.edges.filter(e=>(e[0]===l||e[1]===l)&&!e[2]).map(e=>e[0]===l?e[1]:e[0]);
const blk=(g,f)=>g.blocks.filter(f);
// 1. 7.4.1 / 9.3: el bloque Mōri que llega a Osaka suma para arrollar (4 contra 1) a los Tokugawa que haya allí
{ const g=new G(301); clear(g,'osaka'); const ish=blk(g,b=>b.side===0&&b.kind==='inf').slice(0,3); ish.forEach(b=>put(g,b.id,'osaka')); const tk=blk(g,b=>b.side===1&&b.kind==='inf')[0]; put(g,tk.id,'osaka'); g.holder.osaka=0;
  const m=blk(g,b=>b.side===0&&b.loc==='mori'&&b.kind!=='leader')[0]; drive(g,g.moriArrive(m),r=>null);
  t('R7.4.1/9.3 Mōri llega a Osaka: 3 Ishida + el Mōri (4) arrollan al único Tokugawa', g.blocks[tk.id].loc==='bag'||g.blocks[tk.id].loc==='dead'||!g.stack.osaka.includes(tk.id), g.blocks[tk.id].loc);
  const g2=new G(302); clear(g2,'osaka'); const i2=blk(g2,b=>b.side===0&&b.kind==='inf').slice(0,2); i2.forEach(b=>put(g2,b.id,'osaka')); const t2=blk(g2,b=>b.side===1&&b.kind==='inf')[0]; put(g2,t2.id,'osaka'); g2.holder.osaka=0;
  const m2=blk(g2,b=>b.side===0&&b.loc==='mori'&&b.kind!=='leader')[0]; drive(g2,g2.moriArrive(m2),r=>null);
  t('R7.4.1 con 3 contra 1 no hay arrollada', g2.stack.osaka.includes(t2.id)); }
// 2. 7.3 Un grupo no puede atravesar un enemigo que no puede arrollar (debe detenerse); si arrolla, sigue
{ const g=new G(311); const src_='edo'; clear(g,src_); const nb=adj(src_); const a=nb[0]; const next=adj(a).find(x=>x!==src_&&!nb.includes(x)); clear(g,a); clear(g,next);
  const mine=blk(g,b=>b.side===1&&b.kind==='inf').slice(0,2); mine.forEach(b=>put(g,b.id,src_)); const en=blk(g,b=>b.side===0&&b.kind==='inf')[0]; put(g,en.id,a); g.holder[a]=null;
  const ids=mine.map(b=>b.id);
  const e1=g.validateMove(1,{src:src_,blocks:ids,path:[a,next],force:null,drops:[]});
  t('R7.3 no puede pasar a través de un enemigo que no arrolla (2 contra 1)', e1==='debe detenerse ante el enemigo', e1);
  const e2=g.validateMove(1,{src:src_,blocks:ids,path:[a],force:null,drops:[]});
  t('R7.3 sí puede entrar en la casilla enemiga y detenerse', e2===null, e2);
  const m4=blk(g,b=>b.side===1&&b.kind==='inf').slice(2,6); m4.forEach(b=>put(g,b.id,src_)); const ids4=mine.concat(m4).map(b=>b.id).slice(0,4);
  const e3=g.validateMove(1,{src:src_,blocks:ids4,path:[a,next],force:null,drops:[]}); t('R7.3 4 contra 1 arrolla y sigue su camino', e3===null, e3);
  // soltar parte del grupo en la casilla enemiga sin dejar todo el grupo: no se puede seguir con el resto
  const e4=g.validateMove(1,{src:src_,blocks:ids.concat(m4.map(b=>b.id)).slice(0,3),path:[a,next],force:null,drops:[{at:0,ids:[ids[0]]}]});
  t('R7.3 soltar uno ante un enemigo no arrollable y seguir con el resto: ilegal', e4==='debe detenerse ante el enemigo', e4); }
// 3. 7.4.2 canOverrun: sin enemigos o solo con disco no se arrolla; castillo enemigo no se arrolla
{ const g=new G(321); clear(g,'kyoto'); t('R7.4 sin enemigo no hay arrollada', g.canOverrun(0,'kyoto',9)===false);
  clear(g,'osaka'); g.holder.osaka=1; t('R7.4 Hideyori solo (disco, 0 bloques) no se arrolla', g.canOverrun(1,'osaka',9)===false); }
// 4. 8.9 asedio con más bajas que defensores: caen todos, el exceso se pierde y no hay error
{ const g=new G(331); clear(g,'gifu'); const df=blk(g,b=>b.side===0&&b.kind==='inf')[0]; put(g,df.id,'gifu'); g.holder.gifu=0;
  const at=blk(g,b=>b.side===1&&b.clan==='Tokugawa'&&b.kind==='inf').slice(0,5); at.forEach(b=>put(g,b.id,'gifu'));
  g.hand[1]=g.cards.filter(c=>c.side===1&&c.clan==='Tokugawa'&&c.type==='single').slice(0,5); let k=0;
  drive(g,g.siege(1,'gifu'),r=>{ if(r.kind==='deploy'){ const c=r.options.cards[0]; if(c&&k<5){k++; return {act:'card',card:c.card,blocks:[c.blocks[0]]};} return {act:'finish'}; } if(r.kind==='siegeLoss') return r.options[0]; return null; });
  const si=g.events.find(e=>e.t==='siegeImpact'); t('R8.9 el asedio rinde ≥2 bajas (⌊impacto/7⌋) con un solo defensor', si&&si.losses>=2, JSON.stringify(si));
  t('R8.9 el único defensor cae y no quedan Ishida en Gifu', g.blocksAt('gifu',0).length===0); }
// 5. 6.3 puja con mano vacía: aporta 0 y no tiene carta que descartar
{ const g=new G(341); g.hand[0]=[]; const c=g.cards.find(c=>c.side===1); g.hand[1]=[c]; const asked=[]; drive(g,g.turnOrder(),r=>{ asked.push(r.side+r.kind); if(r.kind==='bid') return r.hand[0].uid; if(r.kind==='first') return 1; return null; });
  const b=g.events.find(e=>e.t==='bid'); t('R6.3 mano vacía no puja y gana quien tiene carta', b&&b.cards[0]===null&&b.winner===1&&g.hand[1].length===0, JSON.stringify(b)); t('R6.3 el ganador elige quién mueve primero', g.first===1); }
// 6. 5.x bolsa vacía: no se despliega nada
{ const g=new G(351); g.bag[0]=[]; t('Sin bloques en la bolsa drawBlockTo devuelve null', g.drawBlockTo(0,'kyoto')===null); }
// 7. takeCard con carta inexistente y killDisk repetido son inocuos
{ const g=new G(361); t('takeCard de carta no presente devuelve null', g.takeCard(0,99999)===null); g.killDisk('hideyori','x'); let thrown=false; try{ g.killDisk('hideyori','y'); }catch(e){ thrown=true; } const n0=g.events.length; g.killDisk('hideyori','z'); t('killDisk repetido no emite eventos nuevos', g.events.length===n0); }
// 8. 8.2.4 Loyalty Challenge no se ofrece al desplegar un líder sin carta
{ const g=new G(371); clear(g,'kyoto'); const ld=blk(g,b=>b.side===0&&b.kind==='leader')[0]; put(g,ld.id,'kyoto'); const en=blk(g,b=>b.side===1&&b.kind==='inf')[0]; put(g,en.id,'kyoto'); g.hand[1]=g.cards.filter(c=>c.type==='lc'&&c.side===1).slice(0,1);
  let asked=false; drive(g,g.battle(0,'kyoto'),r=>{ if(r.kind==='lc') asked=true; if(r.kind==='deploy'&&r.side===0&&!g.events.some(e=>e.t==='deploy')) return {act:'leader',block:ld.id}; return {act:'finish'}; });
  t('R8.2.4 líder sin carta es inmune al Desafío de Lealtad', !asked); }
// 9. cartas de Desafío de Lealtad no despliegan bloques; puja con ambas manos vacías; cajas vacías
{ const g=new G(381); const lc=g.cards.find(c=>c.type==='lc'&&c.side===0); t('R8.6 una carta de Desafío no despliega ningún bloque', g.blocks.filter(b=>b.side===0).every(b=>g.cardMatches(lc,b)===false));
  g.hand=[[],[]]; drive(g,g.turnOrder(),r=>r.kind==='first'?0:null); const b=g.events.find(e=>e.t==='bid'); t('R6.3 ambas manos vacías: nadie descarta y el motor sigue', b&&b.cards[0]===null&&b.cards[1]===null);
  const g2=new G(382); g2.rec[0]=[]; t('R7.2 caja de reclutamiento vacía: no hay opciones de reclutar', g2.musterOptions(0).length===0);
  g2.moriBox.length=0; drive(g2,g2.doMori(),r=>r.kind==='moriSac'?r.hand.map(c=>c.uid):null); t('R9.3 caja Mōri vacía: ningún bloque llega aunque se ofrezcan cartas', !g2.events.some(e=>e.t==='moriArrive')); }
// 10. 8.8.5 Retreats into Combat: el bando que se retira a un lugar con enemigos lo ataca de inmediato (él es el atacante)
{ const adjAll=l=>D.edges.filter(e=>e[0]===l||e[1]===l).map(e=>e[0]===l?e[1]:e[0]);
  const loc=D.locs.map(l=>l.id).find(l=>D.locs.find(x=>x.id===l).castle===undefined&&adjAll(l).length===2&&!D.locs.find(x=>x.id===l).res);
  const g=new G(391); const nb=adjAll(loc); clear(g,loc); nb.forEach(n=>clear(g,n));
  const df=blk(g,b=>b.side===0&&b.kind==='inf').slice(0,3); df.forEach(b=>put(g,b.id,loc)); const at=blk(g,b=>b.side===1&&b.kind==='inf').slice(0,3); at.forEach(b=>put(g,b.id,loc));
  nb.forEach((n,i)=>{ const e=blk(g,b=>b.side===1&&b.kind==='inf'&&b.loc==='bag').slice(0,2); e.forEach(b=>put(g,b.id,n)); });
  const st=g.newBattleState(1,loc); st.total=[3,3]; st.holderBefore=null; st.attOrig=[nb[0]]; at.forEach(b=>{b.from=nb[0]; st.deployed[b.id]=true;}); df.forEach(b=>st.deployed[b.id]=true);
  let opts=null, ret=null; const gen=g.battleLosses(st,1,0,loc,1); ret=drive(g,gen,r=>{ if(r.kind==='retreat'){ if(!opts) opts=r.options.map(o=>o.to); return r.options[0]; } return null; });
  t('R8.8.3 sin lugar libre, el defensor puede retirarse a un lugar con enemigos ('+loc+')', opts&&opts.length===2, JSON.stringify(opts));
  const rt=g.events.find(e=>e.t==='retreat'); const cd=g.events.find(e=>e.t==='combatDeclared'&&e.follow); t('R8.8.5 tras retirarse a un lugar con enemigos se declara combate inmediato con el que se retira como atacante', !!rt&&!!cd&&cd.loc===rt.to&&cd.att===0&&cd.follow===true, JSON.stringify([rt,cd])); }
console.log(ok+' OK, '+bad+' fallos'); process.exit(bad?1:0);
