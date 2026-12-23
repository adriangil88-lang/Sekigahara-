/* Asedios (8.9) exhaustivos con modelo independiente: todas las secuencias de despliegue del atacante y todas las elecciones de bajas del defensor. */
const G=require('./engine.js');
const src=require('fs').readFileSync('scenarios.js','utf8'); eval(src.match(/function put[\s\S]*?\n/)[0]); eval(src.match(/function clear[\s\S]*?\n/)[0]);
function* combos(arr,k){ if(k===0){ yield []; return; } for(let i=0;i<=arr.length-k;i++) for(const r of combos(arr.slice(i+1),k-1)) yield [arr[i]].concat(r); }
const sorted=a=>a.slice().sort((x,y)=>x-y);
function* modelSiege(cfg){
  const att=cfg.att, def=1-att, pool=cfg.atk.map(b=>({...b})), hand=cfg.hand.slice(); let total=0, cardUsed=false; const dep=new Set(), table=[];
  const any=b=>b.clan==='Ishida'||b.kind==='ii'; const matches=(c,b)=>c.type!=='lc'&&(any(b)||c.clan===b.clan);
  for(let g=0;g<200;g++){
    const avail=pool.filter(b=>!dep.has(b.id)); const leaders=cardUsed?[]:avail.filter(b=>b.kind==='leader').map(b=>b.id);
    const cards=[]; hand.forEach(c=>{ if(c.type==='lc') return; const bl=avail.filter(b=>matches(c,b)).map(b=>b.id); if(bl.length) cards.push({card:c.uid,blocks:bl,double:c.type==='double'}); });
    if(!leaders.length&&!cards.length) break;
    const r=yield {kind:'deploy',leaders,cards}; if(!r||r.act==='finish') break;
    let blocks=[],card=null;
    if(r.act==='leader'){ if(!leaders.includes(r.block)) break; blocks=[avail.find(b=>b.id===r.block)]; }
    else if(r.act==='card'){ const co=cards.find(c=>c.card===r.card); if(!co) break; card=hand.find(c=>c.uid===r.card); let ch=(r.blocks||[]).filter((id,i,a)=>co.blocks.includes(id)&&a.indexOf(id)===i); if(!ch.length) ch=[co.blocks[0]]; ch=ch.slice(0,co.double?2:1); blocks=ch.map(id=>pool.find(b=>b.id===id));
      if(blocks.length===2&&(any(blocks[0])||any(blocks[1])||blocks[0].clan!==blocks[1].clan)) blocks=[blocks[0]]; if(any(blocks[0])) blocks=[blocks[0]]; hand.splice(hand.indexOf(card),1); cardUsed=true; }
    else break;
    blocks.forEach(b=>{ total+=b.mon+table.filter(x=>x.clan===b.clan).length; table.push(b); dep.add(b.id); });   // 8.9.5: sin Ataque Especial
  }
  const n=Math.floor(total/7); const blocksIn=cfg.def.blocks.slice(), disks=cfg.def.disks.slice(); const killed=[]; let lostBlocks=0;
  for(let i=0;i<n;i++){ if(!blocksIn.length&&!disks.length) break;
    const opts=blocksIn.map(id=>'block:'+id).concat(disks.filter(d=>!(d==='hideyori'&&blocksIn.length>0)).map(d=>'disk:'+d));   // 9.1: Hideyori el último
    let pick=opts[0]; if(opts.length>1){ const r=yield {kind:'siegeLoss',opts:opts.slice()}; pick=opts.includes(r)?r:opts[0]; }
    const [t,id]=pick.split(':'); if(t==='block'){ blocksIn.splice(blocksIn.indexOf(+id),1); lostBlocks++; } else disks.splice(disks.indexOf(id),1); killed.push(pick); }
  return {total,n,killed,lostBlocks,falls:!blocksIn.length&&!disks.length};
}
let leaves=0,nodes=0,bad=0,exs=[];
function setup(cfg){ const g=new G(cfg.seed); clear(g,cfg.loc); cfg.atkIds.forEach(i=>put(g,i,cfg.loc)); cfg.defIds.forEach(i=>put(g,i,cfg.loc)); g.holder[cfg.loc]=cfg.att===1?0:1; g.hand[cfg.att]=cfg.hand.map(u=>g.cards[u]); return g; }
function mcfg(g,cfg){ return {att:cfg.att, atk:cfg.atkIds.map(i=>({id:i,clan:g.blocks[i].clan,kind:g.blocks[i].kind,mon:g.blocks[i].mon})), hand:cfg.hand.map(u=>({uid:u,clan:g.cards[u].clan,type:g.cards[u].type})), def:{blocks:cfg.defIds.slice(), disks:Object.keys(g.disks).filter(k=>g.disks[k].alive&&g.disks[k].loc===cfg.loc)}}; }
function norm(req){ return req.kind==='deploy'? JSON.stringify({l:sorted(req.options?req.options.leaders:req.leaders),c:(req.options?req.options.cards:req.cards).map(c=>[c.card,sorted(c.blocks),!!c.double]).sort((a,b)=>a[0]-b[0])}) : JSON.stringify((req.options?req.options.map(o=>o.t+':'+o.id):req.opts).slice().sort()); }
function respsOf(rq,cfg){ if(rq.kind==='deploy'){ const out=[{act:'finish'}]; rq.leaders.forEach(b=>out.push({act:'leader',block:b})); rq.cards.forEach(c=>{ c.blocks.forEach(b=>out.push({act:'card',card:c.card,blocks:[b]})); if(c.double) for(const p of combos(c.blocks,2)) out.push({act:'card',card:c.card,blocks:p}); }); return out; } return rq.opts.slice(); }
function run(cfg,prefix){
  const g=setup(cfg), m=modelSiege(mcfg(g,cfg)); let over=null; const it=g.siege(cfg.att,cfg.loc); let xe, xm=m.next(), step=0;
  const nx=(r)=>{ try{ return it.next(r); }catch(e){ if(!(e instanceof G.GameOver)) throw e; over=e; return {done:true}; } };
  xe=nx();
  while(true){
    if(xm.done||xe.done){ if(!(xm.done&&xe.done)) return {err:'terminan distinto motor '+(xe.done?'fin':xe.value.kind)+' modelo '+(xm.done?'fin':xm.value.kind)}; break; }
    const re=xe.value, rm=xm.value; if(re.kind!==rm.kind) return {err:'petición distinta '+re.kind+' vs '+rm.kind};
    if(norm(re)!==norm(rm)) return {err:'opciones distintas '+norm(re)+' vs '+norm(rm)};
    if(step<prefix.length){ const r=prefix[step++]; let er=r; if(rm.kind==='siegeLoss'){ const [t,id]=r.split(':'); er={t,id:t==='block'?+id:id}; } xe=nx(er); xm=m.next(r); continue; }
    return {branch:respsOf(rm,cfg)};
  }
  const res=xm.value; const ev=g.events; const si=ev.find(e=>e.t==='siegeImpact');
  if(!si||si.total!==res.total||si.losses!==res.n) return {err:'impacto/bajas distintos '+JSON.stringify(si)+' vs '+res.total+'/'+res.n};
  const kb=ev.filter(e=>e.t==='died'||e.t==='blockDie'||e.t==='diskDie'||e.t==='killBlock');
  const engK=ev.filter(e=>(e.t==='die'&&e.why==='siege')||(e.t==='diskDie'&&e.why==='siege')).map(e=>e.t==='diskDie'?'disk:'+e.disk:'block:'+e.id);
  if(JSON.stringify(engK)!==JSON.stringify(res.killed)) return {err:'bajas distintas '+JSON.stringify(engK)+' vs '+JSON.stringify(res.killed)};
  const fall=ev.some(e=>e.t==='castleFalls'); if(fall!==res.falls&&!over) return {err:'caída del castillo '+fall+' vs '+res.falls};
  const rep=ev.filter(e=>e.t==='replenish'); if(!over&&rep.length){ const d=rep[rep.length-1]; /* defensor roba una por bloque perdido */ if(d.side===1-cfg.att&&d.n>res.lostBlocks) return {err:'repone de más'}; }
  return {leaf:true};
}
let CAP=Infinity;
function explore(cfg,prefix){ if(nodes>=CAP) return; nodes++; const r=run(cfg,prefix); if(r.err){ bad++; if(exs.length<5) exs.push({cfg:cfg.name,prefix:JSON.stringify(prefix),err:r.err}); return; } if(r.leaf){ leaves++; return; } for(const x of r.branch) explore(cfg,prefix.concat([x])); }
const g0=new G(1); const C=(side,clan,type,i)=>g0.cards.filter(c=>c.side===side&&c.clan===clan&&c.type===type)[i||0].uid;
const configs=[
 {name:'S1: Tokugawa asedia Osaka (Hideyori + 2 Ishida)',att:1,loc:'osaka',seed:21,atkIds:[48,49,50,52,53],defIds:[5,6],hand:[C(1,'Tokugawa','double'),C(1,'Tokugawa','single'),C(1,'Tokugawa','single',1),C(1,'Tokugawa','sword'),C(1,'Tokugawa','double',0)]},
 {name:'S2: Tokugawa asedia Ueda (Sanada + 2 Ishida)',att:1,loc:'ueda',seed:22,atkIds:[48,49,50,55,56],defIds:[1,2],hand:[C(1,'Tokugawa','double'),C(1,'Tokugawa','single'),C(1,'Tokugawa','single',1),C(1,'Tokugawa','single',2),C(1,'Tokugawa','sword')]},
 {name:'S3: Ishida asedia un castillo Tokugawa (Gifu→Okazaki, 2 bloques, Ishida e Ii)',att:0,loc:'okazaki',seed:23,atkIds:[47,5,6,7,34],defIds:[95,49],hand:[C(0,'Ukita','double'),C(0,'Ukita','single'),C(0,'Mori','single'),C(0,'Ukita','sword'),C(0,'Mori','double')]},
 {name:'S4: Tokugawa asedia Osaka con muchos bloques',att:1,loc:'osaka',seed:24,atkIds:[48,49,50,51,52,53,54],defIds:[5,6],hand:[C(1,'Tokugawa','double'),C(1,'Tokugawa','single'),C(1,'Tokugawa','single',1),C(1,'Tokugawa','single',2),C(1,'Tokugawa','single',3),C(1,'Tokugawa','single',4)]},
];
const CAPN=+process.env.CAP||Infinity; const T0=Date.now();
configs.forEach(c=>{ const n0=nodes,l0=leaves,b0=bad; CAP=nodes+CAPN; explore(c,[]); console.log(c.name,'→ nodos',nodes-n0,'hojas',leaves-l0,'discrepancias',bad-b0); });
console.log('TOTAL hojas',leaves,'discrepancias',bad,((Date.now()-T0)/1000).toFixed(0)+'s'); exs.forEach(e=>console.log(JSON.stringify(e))); require('./indice/reg.js').rec('exh_siege','exhaustivo',bad===0,'modelo exhaustivo');process.exit(bad?1:0);
