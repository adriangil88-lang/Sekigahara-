// Escenarios montados a mano para reglas raras que el juego aleatorio casi nunca alcanza
const G=require('./engine.js'); const O=G.O; let ok=0,bad=0;
const __REG=require('./indice/reg.js');
function t(name,c,msg){ __REG.rec('scenarios',name,!!c,name); if(c){ok++;console.log('✓',name)} else {bad++;console.log('✗',name,msg||'')} }
function drive(g,gen,fn){ const log=[]; try{ let x=gen.next(); while(!x.done){ log.push(x.value); x=gen.next(fn(x.value)); } }catch(e){ if(!(e instanceof G.GameOver)) throw e; log.over=e; } return log; }
function put(g,id,loc){ const b=g.blocks[id]; g.removeFromStack(b); if(b.loc==='mori'){g.moriBox.splice(g.moriBox.indexOf(id),1)} if(b.loc==='rec'){g.rec[b.side].splice(g.rec[b.side].indexOf(id),1)} if(b.loc==='bag'){g.bag[b.side].splice(g.bag[b.side].indexOf(id),1)} b.loc=loc; g.stack[loc].push(id); }
function clear(g,loc){ g.stack[loc].slice().forEach(id=>{const b=g.blocks[id]; g.removeFromStack(b); b.loc='bag'; g.bag[b.side].push(id);}); }
// A. Hideyori debe ser el último de una fortaleza sitiada
{ const g=new G(11); clear(g,'osaka'); const ish=g.blocks.filter(b=>b.side===0&&b.clan==='Kobayakawa').slice(0,2); ish.forEach(b=>put(g,b.id,'osaka'));
  const tok=g.blocks.filter(b=>b.side===1&&b.clan==='Tokugawa'&&b.kind!=='leader').slice(0,5); tok.forEach(b=>put(g,b.id,'osaka'));
  g.holder.osaka=0; g.hand[1]=[]; g.cards.filter(c=>c.side===1&&c.clan==='Tokugawa'&&c.type==='single').slice(0,5).forEach(c=>{g.hand[1].push(c)});
  const opts=[]; let deploys=0;
  drive(g,g.siege(1,'osaka'),r=>{ if(r.kind==='deploy'){ const c=r.options.cards[0]; if(c&&deploys<5){deploys++; return {act:'card',card:c.card,blocks:[c.blocks[0]]};} return {act:'finish'}; }
    if(r.kind==='siegeLoss'){ opts.push(r.options.map(o=>o.t+':'+o.id)); return r.options[0]; } return null; });
  const first=opts[0]||[]; t('R9.1 Hideyori no es elegible mientras queden bloques', first.length>0 && !first.some(x=>x==='disk:hideyori'), JSON.stringify(opts));
}
// B. Victoria instantánea
{ const mk=()=>{const g=new G(3); return g;}; const kill=(g,pred)=>g.blocks.filter(pred).forEach(b=>g.killBlock(b,'test'));
  let r=null; let g=mk(); kill(g,b=>b.clan==='Tokugawa'&&b.kind==='leader'); try{g.checkInstant()}catch(e){r=e}
  t('R2.1 Ieyasu muerto → gana Ishida', r&&r.winner===0);
  r=null; g=mk(); kill(g,b=>b.clan==='Ishida'&&b.kind==='leader'); try{g.checkInstant()}catch(e){r=e}
  t('R2.1 Mitsunari muerto → gana Tokugawa', r&&r.winner===1);
  r=null; g=mk(); g.killDisk('hideyori','test'); try{g.checkInstant()}catch(e){r=e}
  t('R2.1 Hideyori capturado → gana Tokugawa', r&&r.winner===1);
  r=null; g=mk(); kill(g,b=>b.kind==='leader'&&(b.clan==='Ishida'||b.clan==='Tokugawa')); try{g.checkInstant()}catch(e){r=e}
  t('R2.1 ambos en el mismo combate → gana Ishida', r&&r.winner===0);
  r=null; g=mk(); g.killDisk('hideyori','t'); kill(g,b=>b.clan==='Tokugawa'&&b.kind==='leader'); try{g.checkInstant()}catch(e){r=e}
  t('R2.1 Hideyori e Ieyasu a la vez → gana Ishida', r&&r.winner===0);
}
// C. Mōri: el líder llega el último; una carta = un bloque
{ const g=new G(5); g.hand[0]=g.cards.filter(c=>c.side===0).slice(0,5); const order=[];
  const gen=g.doMori(); let x=gen.next();
  while(!x.done){ const r=x.value; let resp=null; if(r.kind==='moriSac') resp=r.hand.slice(0,5); else if(r.kind==='moriPick'){ resp=r.options[0]; } x=gen.next(resp); }
  const arr=g.events.filter(e=>e.t==='moriArrive').map(e=>g.blocks[e.id]);
  t('R9.3 llegan 5 bloques con 5 cartas', arr.length===5, arr.length);
  t('R9.3 el líder Mōri es el último', arr.length===5 && arr[4].kind==='leader' && arr.slice(0,4).every(b=>b.kind!=='leader'));
  t('R9.3 llegan boca arriba y sin poder moverse', arr.every(b=>b.known&&b.fresh&&b.loc==='osaka'));
}
// D. Asedio: coexistencia, el sitiado no sale, el castillo no cambia de dueño sin caer
{ const g=new G(9); clear(g,'gifu'); const a=g.blocks.filter(b=>b.side===0&&b.clan==='Ukita').slice(0,2); a.forEach(b=>put(g,b.id,'gifu')); const e=g.blocks.filter(b=>b.side===1&&b.kind==='inf').slice(0,3); e.forEach(b=>put(g,b.id,'gifu')); g.holder.gifu=0;
  g.updateHolder('gifu'); t('R4.3 coexistencia: el castillo sigue siendo del dueño', g.holder.gifu===0);
  t('R8.9.6 los sitiados no pueden moverse', g.movableBlocks(0,'gifu').length===0 && g.movableBlocks(1,'gifu').length===3);
}
// D. 9.3: Mōri que aparecen al atacar Tokugawa Osaka no pueden moverse en ese mismo turno (fase siguiente de Ishida)
{ const g=new G(21); g.week=3; g.turn='A'; g.first=1;
  const mi=g.moriBox.slice(); g.hand[1]=[]; 
  clear(g,'osaka'); const tk=g.blocks.filter(b=>b.side===1&&b.clan==='Tokugawa'&&b.kind!=='leader').slice(0,3); tk.forEach(b=>put(g,b.id,'osaka'));
  drive(g,g.resolveCombat(1,'osaka'),r=>{ if(r.kind==='deploy') return {act:'finish'}; return null; });
  const mv=g.movableBlocks(0,'osaka').filter(b=>mi.indexOf(b.id)>=0).length;
  t('R9.3b Mōri llegados en combate no se mueven en el mismo turno', mv===0, 'movibles='+mv);
  g.turn='B'; const mv2=g.movableBlocks(0,'osaka').filter(b=>mi.indexOf(b.id)>=0).length; t('R9.3b ...pero sí el turno siguiente', mv2>0||g.blocksAt('osaka',0).filter(b=>mi.indexOf(b.id)>=0).length===0);
}

// E. 7.4.3: las fuerzas dentro del castillo suman a una arrollada contra el sitiador; quien controla un castillo no puede ser arrollado
{ const g=new G(33); clear(g,'gifu'); const isb=g.blocks.filter(b=>b.side===0&&b.kind==='inf').slice(0,4); isb.slice(0,3).forEach(b=>put(g,b.id,'gifu')); const tk=g.blocks.filter(b=>b.side===1&&b.kind==='inf')[0]; put(g,tk.id,'gifu'); g.holder.gifu=0;
  t('R7.4.3 con 3 dentro + 1 que llega (4 vs 1) el sitiador puede ser arrollado', g.canOverrun(0,'gifu',1)===true);
  t('R7.4.3 3 vs 1 no basta', g.canOverrun(0,'gifu',0)===false);
  t('R7.4.3 quien controla el castillo no puede ser arrollado', g.canOverrun(1,'gifu',9)===false);
}
// F. 9.3: al declarar Tokugawa combate en Osaka aparecen todos los Mōri restantes y se unen a la batalla
{ const g=new G(34); clear(g,'osaka'); const tk=g.blocks.filter(b=>b.side===1&&b.kind==='inf').slice(0,3); tk.forEach(b=>put(g,b.id,'osaka')); g.hand[1]=[]; const n0=g.moriBox.length;
  drive(g,g.resolveCombat(1,'osaka'),r=>{ if(r.kind==='deploy') return {act:'finish'}; return null; });
  t('R9.3 aparecen todos los Mōri al atacar Osaka ('+n0+')', n0===5 && g.moriBox.length===0 && g.blocks.filter(b=>b.clan==='Mori'&&b.setup==='mori').every(b=>b.loc==='osaka'||b.loc==='dead'||b.loc!=='mori'));
}
console.log('\nescenarios: ok',ok,'mal',bad); process.exit(bad?1:0);