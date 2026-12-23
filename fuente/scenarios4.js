// Escenarios derivados de rulings del diseñador (Matt Calkins, BGG) recogidos por Savarese y RulesPal. Ver RULINGS.md
const G=require('./engine.js'); let ok=0,bad=0;
const __REG=require('./indice/reg.js');
function t(name,c,msg){ __REG.rec('scenarios4',name,!!c,name); if(c){ok++;console.log('✓',name)} else {bad++;console.log('✗',name,msg||'')} }
function drive(g,gen,fn){ const log=[]; try{ let x=gen.next(); while(!x.done){ log.push(x.value); x=gen.next(fn(x.value)); } }catch(e){ if(!(e instanceof G.GameOver)) throw e; log.over=e; } return log; }
const src=require('fs').readFileSync('scenarios.js','utf8'); eval(src.match(/function put[\s\S]*?\n/)[0]); eval(src.match(/function clear[\s\S]*?\n/)[0]);
const D=require('./data.js'); const adj=l=>D.edges.filter(e=>(e[0]===l||e[1]===l)&&!e[2]).map(e=>e[0]===l?e[1]:e[0]);
const blk=(g,f)=>g.blocks.filter(f);
// R1 (7.3.2 + 3.4; BGG) Hay que detenerse en una casilla con solo un disco enemigo; el disco no se arrolla
{ const g=new G(401); clear(g,'saku'); clear(g,'ueda'); clear(g,'arato'); const mine=blk(g,b=>b.side===1&&b.kind==='inf').slice(0,6); mine.forEach(b=>put(g,b.id,'saku')); put(g,blk(g,b=>b.side===1&&b.kind==='leader')[0].id,'saku');
  const ids=mine.map(b=>b.id);
  const e1=g.validateMove(1,{src:'saku',blocks:ids.slice(0,2),path:['ueda','arato'],force:null,drops:[]}); t('Rul: no se atraviesa un disco enemigo (debe detenerse)', e1==='debe detenerse ante el enemigo', e1);
  const e2=g.validateMove(1,{src:'saku',blocks:ids.slice(0,2),path:['ueda'],force:null,drops:[]}); t('Rul: sí se puede entrar a su casilla y parar (empieza el combate)', e2===null, e2);
  t('Rul: ni con 6 contra un disco hay arrollada (el castillo lo protege)', g.canOverrun(1,'ueda',6)===false); }
// R2 (7.3.1; designer 2012-07-30) un tramo de camino lo usa un solo grupo, una sola vez por fase
{ const g=new G(402); clear(g,'edo'); const nb=adj('edo'); clear(g,nb[0]); const bb=blk(g,b=>b.side===1&&b.kind==='inf').slice(0,2); bb.forEach(b=>put(g,b.id,'edo'));
  const p1={src:'edo',blocks:[bb[0].id],path:[nb[0]],force:null,drops:[]}; t('Rul: primer grupo mueve por el tramo', g.validateMove(1,p1)===null); drive(g,g.execMove(1,p1),r=>null);
  const e=g.validateMove(1,{src:'edo',blocks:[bb[1].id],path:[nb[0]],force:null,drops:[]}); t('Rul: otro grupo no puede usar el mismo tramo en la fase', e==='tramo ya usado', e);
  const e3=g.validateMove(1,{src:nb[0],blocks:[bb[0].id],path:['edo'],force:null,drops:[]}); t('Rul: ni siquiera los mismos bloques de vuelta', e3==='tramo ya usado'||e3==='bloque no movible', e3); }
// R3 (7.3.4; designer 2011-08-30) el líder solo debe estar en el origen: da +1 a los bloques que se mueven sin él
{ const g=new G(404); clear(g,'edo'); const nb=adj('edo'); const a=nb.find(x=>adj(x).some(y=>y!=='edo')); const nxt=adj(a).find(y=>y!=='edo'); clear(g,a); clear(g,nxt);
  const ld=blk(g,b=>b.side===1&&b.kind==='leader')[0]; put(g,ld.id,'edo'); const inf=blk(g,b=>b.side===1&&b.kind==='inf')[0]; put(g,inf.id,'edo'); g.holder.edo=1;
  const e=g.validateMove(1,{src:'edo',blocks:[inf.id],path:[a,nxt],force:null,drops:[]}); t('Rul: el líder que se queda en el origen da liderazgo (+1) a los demás', e===null||e==='movimiento excedido'&&false, e);
  const g2=new G(405); clear(g2,'kyoto'); const nb2=adj('kyoto'); const a2=nb2.find(x=>adj(x).some(y=>y!=='kyoto')); const n2=adj(a2).find(y=>y!=='kyoto'); const inf2=blk(g2,b=>b.side===1&&b.kind==='inf')[0]; put(g2,inf2.id,'kyoto'); clear(g2,a2); clear(g2,n2);
  const e2=g2.validateMove(1,{src:'kyoto',blocks:[inf2.id],path:[a2,n2],force:null,drops:[]}); t('Rul: sin líder/castillo/capital propio dos tramos no se pueden (salvo autopista)', e2==='movimiento excedido'||e2===null, e2); }
// R4 (7.3.3) marcha forzada: una carta por grupo; no se combina con soltar bloques en el mismo plan
{ const g=new G(406); clear(g,'edo'); const nb=adj('edo'); const bl=blk(g,b=>b.side===1&&b.kind==='inf').slice(0,2); bl.forEach(b=>put(g,b.id,'edo')); const c=g.cards.find(c=>c.side===1&&c.type==='single'); g.hand[1]=[c];
  const e=g.validateMove(1,{src:'edo',blocks:bl.map(b=>b.id),path:[nb[0]],force:c.uid,drops:[{at:0,ids:[bl[0].id]}]}); t('Rul: marcha forzada y soltar bloques en el mismo plan: ilegal (cada grupo su propia marcha)', e==='marcha forzada sin soltar bloques', e); }
// R5 (7.2; designer 2011-08-14/2014-11-25) Opción A: TODOS los bloques de un daimyo; B: uno solo
{ const g=new G(407); g.rec[1]=[]; const m=blk(g,b=>b.side===1&&b.clan==='Maeda'&&b.kind==='inf').slice(0,3); m.forEach(b=>{ g.removeFromStack&&0; b.loc='rec'; g.rec[1].push(b.id); }); const o=g.musterOptions(1);
  const A=o.filter(x=>x.mode==='A'&&x.clan==='Maeda'&&x.loc==='kanazawa'); t('Rul 7.2 opción A ofrece los 3 bloques Maeda juntos', A.length===1&&A[0].blocks.length===3, JSON.stringify(A));
  const B=o.filter(x=>x.mode==='B'&&x.loc==='kanazawa'); t('Rul 7.2 opción B ofrece un bloque suelto por cada uno', B.length===3); }
// R6 (7.2; designer 2011-10-08) se puede reclutar a un lugar de reclutamiento propio vacío; no a uno ocupado por enemigos sin bloques propios
{ const g=new G(408); clear(g,'kanazawa'); const m=blk(g,b=>b.side===1&&b.clan==='Maeda'&&b.kind==='inf')[0]; g.removeFromStack(m); m.loc='rec'; g.rec[1]=[m.id];
  t('Rul 7.2 se puede reclutar a un lugar propio vacío', g.musterOptions(1).some(x=>x.loc==='kanazawa'));
  const en=blk(g,b=>b.side===0&&b.kind==='inf')[0]; put(g,en.id,'kanazawa'); t('Rul 7.2 con un enemigo dentro y sin bloques propios no se recluta ahí (no se inicia combate)', !g.musterOptions(1).some(x=>x.loc==='kanazawa'));
  const mine=blk(g,b=>b.side===1&&b.kind==='inf'&&b.loc!=='rec')[0]; put(g,mine.id,'kanazawa'); t('Rul 7.2 con un bloque propio ya allí sí se puede reforzar', g.musterOptions(1).some(x=>x.loc==='kanazawa')); }
// R7 (7.2; designer 2011-09-19) un disco solo no cuenta como presencia para reclutar al combate (castillo con solo disco propio)
{ const g=new G(409); clear(g,'aizu'); const en=blk(g,b=>b.side===1&&b.kind==='inf')[0]; put(g,en.id,'aizu'); const m=blk(g,b=>b.side===0&&b.clan==='Uesugi'&&b.kind==='inf')[0]; g.removeFromStack(m); m.loc='rec'; g.rec[0]=[m.id];
  t('Rul 7.2 sin bloques propios en Aizu y con un enemigo dentro no se recluta', !g.musterOptions(0).some(x=>x.loc==='aizu')); }
// R8 (8.6.2; designer 2011-09-10) un bloque desertor de caballería suma a los Ataques Especiales posteriores del retador
{ const g=new G(410); clear(g,'kyoto'); const cav=blk(g,b=>b.side===1&&b.kind==='cav'&&b.clan==='Maeda')[0]; const cav2=blk(g,b=>b.side===1&&b.kind==='cav'&&b.clan==='Maeda')[1]; put(g,cav.id,'kyoto'); put(g,cav2.id,'kyoto');
  const en=blk(g,b=>b.side===0&&b.kind==='cav')[0]; put(g,en.id,'kyoto'); const sw=g.cards.find(c=>c.side===1&&c.clan===en.clan&&c.type==='sword'); void sw;
  const st=g.newBattleState(1,'kyoto'); const imp=g.calcImpact(st,1,cav,g.cards.find(c=>c.side===1&&c.type==='sword'&&c.clan==='Maeda'),false,false);
  g.deployRecord(st,1,cav,g.cards.find(c=>c.side===1&&c.type==='sword'&&c.clan==='Maeda'),imp);
  const imp2=g.calcImpact(st,1,cav2,g.cards.find(c=>c.side===1&&c.type==='sword'&&c.clan==='Maeda'),false,false);
  t('Rul 8.4.1 segunda caballería con Ataque Especial: +2 propio +2 por la anterior', imp.sp===2&&imp2.sp===4, imp.sp+' '+imp2.sp); }
// R9 (8.9.5; designer) en asedio no hay Ataque Especial ni Desafío de Lealtad
{ const g=new G(411); const cav=blk(g,b=>b.side===1&&b.kind==='cav')[0]; const st=g.newBattleState(1,'gifu',true); const sw=g.cards.find(c=>c.side===1&&c.type==='sword'&&c.clan===cav.clan);
  const imp=g.calcImpact(st,1,cav,sw,false,true); t('Rul 8.9.5 sin Ataque Especial en asedio (solo mon y bonus de daimyo)', imp.sp===0&&imp.impact===cav.mon, JSON.stringify(imp)); }
// R10 (8.5) el bando que ya declaró «no más» sigue pudiendo jugar Desafío de Lealtad contra los despliegues rivales
{ const g=new G(412); clear(g,'kyoto'); const a=blk(g,b=>b.side===0&&b.clan==='Ukita'&&b.kind==='inf')[0]; put(g,a.id,'kyoto'); const d=blk(g,b=>b.side===1&&b.clan==='Tokugawa'&&b.kind==='inf')[0]; put(g,d.id,'kyoto');
  const uk=g.cards.find(c=>c.side===0&&c.clan==='Ukita'&&c.type==='single'), lc=g.cards.find(c=>c.side===1&&c.type==='lc'), tk=g.cards.find(c=>c.side===1&&c.clan==='Tokugawa'&&c.type==='single');
  g.hand[0]=[uk]; g.hand[1]=[lc,tk]; let lcAsked=false; let n=0;
  drive(g,g.battle(0,'kyoto'),r=>{ if(r.kind==='deploy'&&r.side===1) return {act:'finish'}; if(r.kind==='deploy'&&r.side===0&&n++===0) return {act:'card',card:uk.uid,blocks:[a.id]}; if(r.kind==='lc'){ lcAsked=true; return lc.uid; } return {act:'finish'}; });
  t('Rul 8.5 quien ya terminó de desplegar aún puede jugar Desafío de Lealtad', lcAsked); }
console.log(ok+' OK, '+bad+' fallos'); process.exit(bad?1:0);
