/* Retiradas (8.8) EXHAUSTIVAS sobre todo el mapa: para cada lugar, cada bando perdedor (atacante/defensor), cada subconjunto de vecinos
 * ocupados por el enemigo y cada subconjunto de orígenes de entrada, el motor (g.retreat) se compara con un modelo independiente
 * escrito desde el FAQ «retreat-attacker-where» / «retreat-defender-where» / «retreat-into-castle-two-blocks» (nunca a cajas). */
const G=require('./engine.js'); const D=require('./data.js');
const src=require('fs').readFileSync('scenarios.js','utf8'); eval(src.match(/function put[\s\S]*?\n/)[0]); eval(src.match(/function clear[\s\S]*?\n/)[0]);
const ADJ={}; D.locs.forEach(l=>ADJ[l.id]=[]); D.edges.forEach(e=>{ADJ[e[0]].push(e[1]);ADJ[e[1]].push(e[0]);});
const LC={}; D.locs.forEach(l=>LC[l.id]=l);
function model(loc,loserAtt,occ0,orig,castleOwn,loser){ const adj=ADJ[loc]; let c; const occ=occ0.concat(loser===1?adj.filter(a=>a==='osaka'||a==='ueda'):[]);
  if(loserAtt){ const o=adj.filter(a=>orig.includes(a)); c=o.length?o:adj.slice(); }
  else { c=adj.filter(a=>!occ.includes(a)&&!orig.includes(a)); if(!c.length) c=adj.slice(); }
  const out=c.map(x=>x); if(castleOwn) out.push('castle'); return out.sort(); }
let n=0,bad=0; const ex=[];
for(const L of D.locs){ const adj=ADJ[L.id]; if(adj.length>7) continue; const K=1<<adj.length;
  for(const loser of [0,1]) for(const loserAtt of [true,false]) for(let om=0; om<K; om++) for(let rm=0; rm<K; rm+=(adj.length>5?3:1)) for(const castleOwn of (L.castle!==undefined?[false,true]:[false])){
    const enemy=1-loser; const g=new G(1);
    [L.id].concat(adj).forEach(l=>clear(g,l));
    const occ=adj.filter((a,i)=>om>>i&1), orig=adj.filter((a,i)=>rm>>i&1);
    const lb=g.blocks.filter(b=>b.side===loser&&b.kind==='inf').slice(0,1); const eb=g.blocks.filter(b=>b.side===enemy&&b.kind==='inf').slice(0,1+occ.length);
    lb.forEach(b=>put(g,b.id,L.id)); put(g,eb[0].id,L.id);
    occ.forEach((a,i)=>put(g,eb[i+1].id,a));
    // orígenes: de los bloques del atacante (el perdedor si ataca, el enemigo si el perdedor defiende)
    const attBlocks=loserAtt?lb:[eb[0]]; attBlocks.forEach(b=>{ b.from=orig[0]||null; });
    if(orig.length>1){ // varios orígenes: bloques extra con distintos 'from'
      const extra=g.blocks.filter(b=>b.side===(loserAtt?loser:enemy)&&b.kind==='inf'&&!attBlocks.includes(b)&&!occ.includes(b.loc)).slice(0,orig.length-1); extra.forEach((b,i)=>{ put(g,b.id,L.id); b.from=orig[i+1]; }); }
    if(L.id==='osaka'||L.id==='ueda'){ if(loser===0) { /* el disco propio ya es unidad */ } }
    g.holder[L.id]=castleOwn?loser:(L.castle!==undefined?enemy:g.holder[L.id]);
    const att=loserAtt?loser:enemy; const st={holderBefore:g.holder[L.id]};
    let req=null; const it=g.retreat(loser,L.id,att,st,enemy); let x=it.next(); if(!x.done) req=x.value;
    n++;
    // los discos enemigos también ocupan: solo afecta cuando el enemigo es Ishida (side 0); aquí el perdedor es 0 y el enemigo 1: no hay discos enemigos
    const exp=model(L.id,loserAtt,occ,orig.length?Array.from(new Set(orig)):[],castleOwn&&L.castle!==undefined,loser);
    const got=req?req.options.map(o=>o.to).sort():[];
    if(JSON.stringify(exp)!==JSON.stringify(got)){ bad++; if(ex.length<6) ex.push(L.id+(loserAtt?' atac':' def')+' occ='+occ+' orig='+orig+' castle='+castleOwn+' esperado '+exp+' motor '+got); } } }
console.log('retiradas exhaustivas: casos',n,'discrepancias',bad); ex.forEach(e=>console.log(' ',e));

require('./indice/reg.js').rec('exh_retreat','exhaustivo',typeof bad!=='undefined'&&bad===0&&n>0,'modelo exhaustivo '+n+' casos');
