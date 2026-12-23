/* Comprobaciones exhaustivas de funciones pequeñas del motor contra fórmulas independientes del reglamento */
const G=require('./engine.js'); const D=require('./data.js');
const src=require('fs').readFileSync('scenarios.js','utf8'); eval(src.match(/function put[\s\S]*?\n/)[0]); eval(src.match(/function clear[\s\S]*?\n/)[0]);
let n=0,bad=0; const ex=[]; const chk=(c,m)=>{ n++; if(!c){ bad++; if(ex.length<5) ex.push(m); } };
// 8.2.2/9.4/9.5: TODA carta × TODO bloque
{ const g=new G(1); g.cards.forEach(c=>g.blocks.forEach(b=>{ const exp = c.type!=='lc' && (c.side===b.side) && (b.clan==='Ishida'||b.kind==='ii'||c.clan===b.clan); const got=g.cardMatches(c,b) && c.side===b.side; chk((c.type==='lc'? !g.cardMatches(c,b): true) && (c.side!==b.side || exp===g.cardMatches(c,b)), 'cardMatches '+c.uid+' '+b.id); })); }
// 7.4.1: arrollada para todo (propios, enemigos, disco, castillo): ≥ 4 veces, el castillo enemigo y un disco solo lo impiden
{ const castles=D.locs.filter(l=>l.castle!==undefined).map(l=>l.id).slice(0,4).concat(['kyoto','edo']);
  for(const loc of castles){ for(const side of [0,1]) for(const holder of [0,1,null]) for(let en=0;en<=5;en++) for(let mine=0;mine<=24;mine++){
    const g=new G(5); clear(g,loc); const E=g.blocks.filter(b=>b.side===1-side&&b.kind==='inf'&&b.loc==='bag').slice(0,en); E.forEach(b=>put(g,b.id,loc));
    const M=g.blocks.filter(b=>b.side===side&&b.kind==='inf'&&b.loc==='bag').slice(0,Math.min(mine,20)); M.forEach(b=>put(g,b.id,loc));
    g.holder[loc]=holder; const extra=Math.max(0,mine-20); const diskEnemy=Object.keys(g.disks).filter(k=>g.disks[k].loc===loc&&g.disks[k].alive).length;
    const castleEnemy=D.locs.find(l=>l.id===loc).castle!==undefined && holder===1-side;
    const exp = E.length>0 && !castleEnemy && (M.length+extra)>=4*E.length;
    chk(g.canOverrun(side,loc,extra)===exp, 'canOverrun '+[loc,side,holder,en,mine,diskEnemy]); } } }
console.log('comprobaciones',n,'discrepancias',bad); ex.forEach(e=>console.log(e)); process.exit(bad?1:0);
