/* Modelo independiente de UNA batalla (reglas 8.1–8.7 y 8.10, transcritas del reglamento; NO usa el motor).
 * Es un generador que pide decisiones (como el motor) y devuelve el resultado, para compararlo paso a paso. */
function sorted(a){ return a.slice().sort((x,y)=>x-y); }
function* modelBattle(cfg){
  // cfg: {att, pool:[[{id,clan,kind,mon}],[...]], hand:[[{uid,clan,type}],[...]]}
  const att=cfg.att, def=1-att, pool=cfg.pool.map(a=>a.map(b=>({id:b.id,clan:b.clan,kind:b.kind,mon:b.mon}))), hand=cfg.hand.map(a=>a.slice());
  const total=[0,0], table=[[],[]], done=[false,false], cardUsed=[false,false], deployed=new Set(), defected=new Set(), trace=[];
  const any = b => b.clan==='Ishida' || b.kind==='ii';               // 8.2.2: bloques Ishida e Ii aceptan cualquier carta
  const matches=(c,b)=> c.type!=='lc' && (any(b) || c.clan===b.clan);
  const byId=id=>{ for(const s of [0,1]) for(const b of pool[s]) if(b.id===id) return b; };
  for(let guard=0; guard<500; guard++){
    let actor;
    if(!done[0]&&!done[1]) actor = total[att]>total[def] ? def : att;   // 8.5 la iniciativa es del que va perdiendo; empate: el atacante (el defensor gana empates)
    else if(done[0]&&done[1]) break; else actor = done[0]?1:0;
    const avail=pool[actor].filter(b=>!deployed.has(b.id));
    const leaders = cardUsed[actor] ? [] : avail.filter(b=>b.kind==='leader').map(b=>b.id);  // 8.2.4
    const cards=[]; hand[actor].forEach(c=>{ if(c.type==='lc') return; const bl=avail.filter(b=>matches(c,b)).map(b=>b.id); if(bl.length) cards.push({card:c.uid,blocks:bl,double:c.type==='double'}); });
    if(!leaders.length && !cards.length){ done[actor]=true; trace.push(['auto',actor]); continue; }
    const resp = yield {side:actor, kind:'deploy', leaders, cards};
    if(!resp || resp.act==='finish'){ done[actor]=true; trace.push(['fin',actor]); continue; }
    let blocks=[], card=null, free=false;
    if(resp.act==='leader'){ if(!leaders.includes(resp.block)){ done[actor]=true; continue; } blocks=[byId(resp.block)]; free=true; }
    else if(resp.act==='card'){ const co=cards.find(c=>c.card===resp.card); if(!co){ done[actor]=true; continue; }
      card=hand[actor].find(c=>c.uid===resp.card); let ch=(resp.blocks||[]).filter((id,i,a)=>co.blocks.includes(id)&&a.indexOf(id)===i); if(!ch.length) ch=[co.blocks[0]];
      ch=ch.slice(0,co.double?2:1); blocks=ch.map(byId);
      if(blocks.length===2 && (any(blocks[0])||any(blocks[1])||blocks[0].clan!==blocks[1].clan)) blocks=[blocks[0]];   // 8.4.2
      if(any(blocks[0])) blocks=[blocks[0]];
    } else { done[actor]=true; continue; }
    const recs=[];
    if(card){ hand[actor]=hand[actor].filter(c=>c!==card); cardUsed[actor]=true; }
    blocks.forEach(b=>{
      let imp=b.mon;
      imp += table[actor].filter(r=>r.b.clan===b.clan).length;               // 8.3.3
      let sp=0; const cg=(b.kind==='cav'||b.kind==='gun')?b.kind:null;
      if(cg && card && card.type==='sword'){ sp=2+2*table[actor].filter(r=>r.b.kind===cg).length; imp+=sp; }   // 8.4.1 (sin Ataque Especial en doble carta)
      const r={b,imp,sp,owner:actor}; table[actor].push(r); total[actor]+=imp; deployed.add(b.id); recs.push(r);
    });
    trace.push(['dep',actor,blocks.map(b=>b.id),recs.map(r=>r.imp)]);
    if(!free){                                                              // 8.6
      const opp=1-actor; const lcs=hand[opp].filter(c=>c.type==='lc');
      if(lcs.length){
        const lr = yield {side:opp, kind:'lc', deployer:actor, blocks:blocks.map(b=>b.id), card:card?card.uid:null, lcCards:lcs.map(c=>c.uid)};
        const lc = lr!=null && lcs.find(c=>c.uid===lr);
        if(lc){ hand[opp]=hand[opp].filter(c=>c!==lc);
          const refute = hand[actor].some(c=>c.type!=='lc' && blocks.every(b=>matches(c,b)));
          if(!refute){ recs.forEach(r=>{ table[actor]=table[actor].filter(x=>x!==r); total[actor]-=r.imp; r.imp-=r.sp; r.sp=0; total[opp]+=r.imp; r.owner=opp; table[opp].push(r); defected.add(r.b.id); });   // 8.6.1/8.6.2
            trace.push(['defect',actor,blocks.map(b=>b.id)]); } else trace.push(['loyal',actor]);
        }
      }
    }
  }
  const winner = total[att]>total[def] ? att : def;                         // 8.2.1: empate favorece al defensor
  const lossN=[0,0]; lossN[att]=Math.floor(total[def]/7)+(winner===def?1:0); lossN[def]=Math.floor(total[att]/7)+(winner===att?1:0);   // 8.7.1
  const killed=[[],[]];
  for(const s of [att,def]){                                                // 8.7.2: primero el atacante; desertores, luego desplegados, luego el resto
    const here=pool[s]; let n=Math.min(lossN[s],here.length); if(n<=0) continue;
    const tiers=[here.filter(b=>defected.has(b.id)), here.filter(b=>!defected.has(b.id)&&deployed.has(b.id)), here.filter(b=>!deployed.has(b.id))].map(t=>t.map(b=>b.id));
    let chosen=[], rem=n, partial=null;
    for(const t of tiers){ if(rem<=0) break; if(!t.length) continue; if(t.length<=rem){ chosen=chosen.concat(t); rem-=t.length; } else { partial={from:t,k:rem}; break; } }
    if(partial){ const got = yield {side:s, kind:'losses', n, forced:chosen.slice(), from:partial.from.slice(), k:partial.k}; chosen=chosen.concat((got||[]).filter((id,i,a)=>partial.from.includes(id)&&a.indexOf(id)===i).slice(0,partial.k)); 
      partial.from.forEach(id=>{ if(chosen.filter(x=>partial.from.includes(x)).length<partial.k && !chosen.includes(id)) chosen.push(id); }); }
    killed[s]=chosen;
  }
  return {total, winner, lossN, killed, trace};
}
module.exports={modelBattle,sorted};
