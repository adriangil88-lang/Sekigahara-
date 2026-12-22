/* Movimiento (7.3/7.4): ~300 mil planes aleatorios sobre tableros montados; el motor (validateMove) contra un validador independiente escrito desde el texto. */
const G=require('./engine.js'); const D=require('./data.js');
const src=require('fs').readFileSync('scenarios.js','utf8'); eval(src.match(/function put[\s\S]*?\n/)[0]); eval(src.match(/function clear[\s\S]*?\n/)[0]);
function mul(a){return function(){a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}}
const E={}; D.edges.forEach(e=>{ E[[e[0],e[1]].sort().join('|')]=e[2]; }); const ek=(a,b)=>[a,b].sort().join('|');
const ADJ={}; D.locs.forEach(l=>ADJ[l.id]=[]); D.edges.forEach(e=>{ADJ[e[0]].push(e[1]);ADJ[e[1]].push(e[0]);});
const LOC={}; D.locs.forEach(l=>LOC[l.id]=l);
const pen=n=>n<=4?0:n<=8?1:n<=12?2:n<=16?3:99;   // 7.3.5: 5-8 −1, 9-12 −2, 13-16 −3 (nota: «9–12: −2; 13–16: −3; 17+ no se mueve»)
// Independiente: ¿es legal el plan? world={blocksAt(loc,side), diskAt(loc,side), holder, side}
function legal(w,plan){
  const {src,blocks,path,force,drops}=plan, forks=plan.forks||[], n=blocks.length;
  if(!path.length||!n) return false;
  let prev=src, seen=new Set();
  for(const to of path){ if(!ADJ[prev].includes(to)) return false; const k=ek(prev,to); if(seen.has(k)||w.used.has(k)) return false; seen.add(k); prev=to; }
  // bifurcaciones: tramos propios de cada rama, sin repetir ninguno
  const forkOf={}; const cards=force?[force]:[]; 
  for(const f of forks){ if(!Number.isInteger(f.at)||f.at<0||f.at>=path.length||!f.ids||!f.ids.length||!f.path||!f.path.length) return false;
    let p=path[f.at]; for(const to of f.path){ if(!ADJ[p].includes(to)) return false; const k=ek(p,to); if(seen.has(k)||w.used.has(k)) return false; seen.add(k); p=to; }
    for(const b of f.ids){ if(!blocks.includes(b)||forkOf[b]||drops.some(d=>d.ids.includes(b))) return false; forkOf[b]=f; }
    if(f.force){ if(cards.includes(f.force)) return false; cards.push(f.force); } }
  if(n>16) return false;                                        // 7.3.5: 17 o más no se mueven
  const stepsOf={}; blocks.forEach(b=>stepsOf[b]=path.length);
  for(const d of drops){ if(!(Number.isInteger(d.at)&&d.at>=0&&d.at<path.length)) return false; for(const b of d.ids){ if(!blocks.includes(b)) return false; stepsOf[b]=d.at+1; } }
  if(force && drops.length) return false;                       // 7.3.3: la marcha forzada es de un grupo que empieza, termina y se mueve junto
  for(const b of blocks){ const f=forkOf[b]; if(f) stepsOf[b]=f.at+1+f.path.length; }
  const lead = w.leaderAtSrc || w.castleLead || w.capLead;     // 7.3.4: líder, castillo propio controlado o capital propia en el origen (máx. +1)
  for(const b of blocks){ const f=forkOf[b]; const route=f?path.slice(0,f.at+1).concat(f.path):path; const st=stepsOf[b]; let hw=true,p=src; for(let i=0;i<st;i++){ if(!E[ek(p,route[i])]) hw=false; p=route[i]; }
    const cap=1+(hw?1:0)+(lead?1:0)+((f?f.force:force)?1:0)-pen(n); if(st>cap) return false; }
  // 7.3.2 enemigos: hay que detenerse donde haya unidades enemigas salvo que se las arrolle (4 a 1; el castillo enemigo no se arrolla; un disco solo no se arrolla)
  let rem=blocks.slice();
  for(let k=0;k<path.length;k++){
    const to=path[k]; if(!rem.length) return false;
    const eb=w.enemyBlocks[to]||0, ed=w.enemyDisk[to]||0;
    if(eb+ed>0){ const mine=(w.myBlocks[to]||0)+rem.length; const castleEnemy=LOC[to].castle!==undefined && w.holder[to]===1-w.side; const over = eb>0 && !castleEnemy && mine>=4*eb;
      if(!over && (k!==path.length-1||forks.some(f=>f.at===k))) return false; }
    const dr=drops.filter(d=>d.at===k).flatMap(d=>d.ids).concat(forks.filter(f=>f.at===k).flatMap(f=>f.ids)); rem=rem.filter(b=>!dr.includes(b));
  }
  for(const f of forks){ const mn=f.ids.length;
    f.path.forEach((to,k)=>{ const eb=w.enemyBlocks[to]||0, ed=w.enemyDisk[to]||0; if(eb+ed>0){ const mine=(w.myBlocks[to]||0)+mn; const castleEnemy=LOC[to].castle!==undefined && w.holder[to]===1-w.side; const over=eb>0&&!castleEnemy&&mine>=4*eb; if(!over&&k!==f.path.length-1) legal.bad=true; } }); if(legal.bad){ legal.bad=false; return false; } }
  return true;
}
let total=0,bad=0,exs=[],byErr={}; const R=mul(+process.env.SEED||7); const N=+process.env.N||300000;
const boards=[]; 
function mk(seed){ const g=new G(seed); const r=mul(seed); const hwLocs=[...new Set(D.edges.filter(e=>e[2]).flatMap(e=>[e[0],e[1]]))]; const srcs=hwLocs.concat(['edo','kyoto','gifu','osaka','okazaki','ueda','sendai','kanazawa','aizu','himeji','hakone','tsuruga']);
  const side=r()<0.5?0:1; const s=srcs[Math.floor(r()*srcs.length)]; D.locs.forEach(l=>clear(g,l.id)); const used=new Set();
  const myIds=g.blocks.filter(b=>b.side===side&&b.kind!=='leader'&&b.loc==='bag').slice(0,20); const ldr=g.blocks.filter(b=>b.side===side&&b.kind==='leader'&&b.loc==='bag')[0];
  const k=1+Math.floor(r()*19); const mine=myIds.slice(0,k); mine.forEach(b=>put(g,b.id,s)); let leaderAtSrc=false; if(r()<0.35){ put(g,ldr.id,s); leaderAtSrc=true; }
  // enemigos y propios en lugares cercanos
  const enemyBlocks={},myBlocks={},enemyDisk={}; const opp=g.blocks.filter(b=>b.side===1-side&&b.kind!=='leader'&&b.loc==='bag'); let oi=0; const near=new Set([s]); ADJ[s].forEach(a=>{near.add(a); ADJ[a].forEach(b=>near.add(b));});
  [...near].forEach(l=>{ if(l===s) return; const x=r(); if(x<0.18){ const e=1+Math.floor(r()*3); for(let i=0;i<e&&oi<opp.length;i++){ put(g,opp[oi++].id,l); } enemyBlocks[l]=Math.min(e,opp.length); } else if(x<0.26){ const m=g.blocks.filter(b=>b.side===side&&b.kind!=='leader'&&b.loc==='bag')[0]; if(m){ put(g,m.id,l); myBlocks[l]=1; } } });
  Object.keys(g.holder).forEach(c=>{ g.holder[c]=r()<0.5?0:1; }); g.updateHolder&&Object.keys(g.holder).forEach(c=>g.updateHolder(c));
  // recalcula conteos reales desde el motor-neutro: contar pila
  const cnt=(l,sd)=>g.stack[l].filter(i=>g.blocks[i].side===sd&&g.blocks[i].kind!==undefined).length;
  Object.keys(enemyBlocks).concat(Object.keys(myBlocks)).forEach(l=>{ enemyBlocks[l]=g.stack[l].filter(i=>g.blocks[i].side===1-side).length; myBlocks[l]=g.stack[l].filter(i=>g.blocks[i].side===side).length; });
  const dsk={}; Object.keys(g.disks).forEach(d=>{ if(g.disks[d].alive){ dsk[g.disks[d].loc]=g.disks[d].side!==undefined?g.disks[d].side:0; } });
  // los discos son del bando 0 (Ishida): enemigos si side===1
  if(side===1) Object.keys(dsk).forEach(l=>{ enemyDisk[l]=1; });
  const castleLead = LOC[s].castle===side && g.holder[s]===side; const capLead = LOC[s].cap===side;
  return {g,side,src:s,mine:g.stack[s].filter(i=>g.blocks[i].side===side&&g.blocks[i].kind!=='leader'),leaderAtSrc,castleLead,capLead,enemyBlocks,myBlocks,enemyDisk,holder:g.holder,used};
}
function walks(s,len,R){ const p=[]; let cur=s; const hwBias=R()<0.6; for(let i=0;i<len;i++){ let o=ADJ[cur]; if(hwBias){ const h=o.filter(x=>E[ek(cur,x)]); if(h.length&&R()<0.85) o=h; } const nx=o[Math.floor(R()*o.length)]; p.push(nx); cur=nx; } return p; }
for(let bi=0;bi<N/300;bi++){
  const B=mk(1000+bi); const g=B.g; const movable=g.movableBlocks(B.side,B.src).map(b=>b.id);
  g.hand[B.side]=g.cards.filter(c=>c.side===B.side&&c.type!=='lc').slice(0,2);
  for(let j=0;j<300;j++){
    const len=1+Math.floor(R()*3); const path=R()<0.15?walks(B.src,len,R).concat([]):walks(B.src,len,R); const sizes=[1,2,3,4,5,6,8,9,12,13,16,17]; let sz=sizes[Math.floor(R()*sizes.length)]; sz=Math.min(sz,movable.length); if(!sz) continue;
    const ids=movable.slice().sort(()=>R()-0.5).slice(0,sz); const force=R()<0.3?g.hand[B.side][0].uid:null; const drops=[];
    if(!force&&R()<0.4){ const at=Math.floor(R()*len); const kk=1+Math.floor(R()*ids.length); drops.push({at,ids:ids.slice(0,kk)}); if(R()<0.3&&len>2){ drops.push({at:len-2===at?0:len-2,ids:ids.slice(kk,kk+1)}); } }
    const plan={src:B.src,blocks:ids,path,force,drops,forks:[]}; if(drops.some(d=>!d.ids.length)) continue;
    if(R()<0.45&&ids.length>=2&&!drops.length){ const at=Math.floor(R()*len); const kk=1+Math.floor(R()*(ids.length-1)); const fl=1+Math.floor(R()*2); const cont=walks(path[at],fl,R); const ff=(R()<0.3&&g.hand[B.side][1]&&g.hand[B.side][1].uid!==force)?g.hand[B.side][1].uid:null; plan.forks.push({at,ids:ids.slice(0,kk),path:cont,force:ff}); if(R()<0.15&&kk<ids.length-1){ plan.forks.push({at:Math.floor(R()*len),ids:ids.slice(kk,kk+1),path:walks(path[0],1,R)}); plan.forks[1].path=walks(path[plan.forks[1].at],1,R); } }
    const w={used:B.used,leaderAtSrc:B.leaderAtSrc,castleLead:B.castleLead,capLead:B.capLead,enemyBlocks:B.enemyBlocks,myBlocks:B.myBlocks,enemyDisk:B.enemyDisk,holder:B.holder,side:B.side};
    // el modelo cuenta bloques propios ya presentes (no los del grupo) y enemigos; los bloques del origen no cuentan
    const exp=legal(w,plan); const got=g.validateMove(B.side,plan)===null;
    if(plan.forks.length){globalThis.FT=(globalThis.FT||0)+1; if(exp) globalThis.FL=(globalThis.FL||0)+1;} total++; (exp?(globalThis.NL=(globalThis.NL||0)+1):(globalThis.NI=(globalThis.NI||0)+1)); if(exp!==got){ bad++; const k=(exp?'motor rechaza: ':'motor acepta: ')+(g.validateMove(B.side,plan)||''); byErr[k]=(byErr[k]||0)+1; if(exs.length<6) exs.push({plan:JSON.stringify(plan),side:B.side,exp,got,why:g.validateMove(B.side,plan),n:ids.length,lead:B.leaderAtSrc||B.castleLead||B.capLead}); }
  }
}
console.log('con bifurcación',globalThis.FT,'de ellos legales',globalThis.FL); console.log('planes',total,'(legales',globalThis.NL,'ilegales',globalThis.NI+')','discrepancias',bad); console.log(byErr); exs.forEach(e=>console.log(JSON.stringify(e)));
process.exit(bad?1:0);
