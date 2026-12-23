/* Oráculo de FUENTE EXTERNA nº 2: el propio mod de Steam (save.json + global.lua), independiente del reglamento y de mis datos del .vmod.
 * Hechos extraídos del mod: tokens `randomIshida`=14 y `randomTokugawa`=12 casillas aleatorias (10/8 del mapa + 4/4 de la caja de refuerzos, 5.2.2-5.2.3);
 * bolsas «Ishida Units»=32 y «Tokugawa Units»=34 bloques; mazos Ishida/Tokugawa = 55/55 cartas; global.lua reparte 5 cartas a cada jugador al montar (5.1). */
const G=require('./engine.js'); const D=require('./data.js'); const fs=require('fs');
let ok=0,bad=0; const __REG=require('./indice/reg.js'); const t=(n,c,x)=>{ __REG.rec('oracle_mod',n,!!c,n); if(c) ok++; else { bad++; console.log('✗',n,x||''); } };
let MOD={rand:[14,12],bag:[32,34],deck:[55,55]};
try{ const j=JSON.parse(fs.readFileSync('../work/save.json','utf8')); const o=j.ObjectStates; const tags={};
  o.forEach(x=>(x.Tags||[]).forEach(g=>tags[g]=(tags[g]||0)+1));
  const bag=n=>o.find(x=>x.Nickname===n).ContainedObjects.length, deck=n=>o.find(x=>x.Name==='Deck'&&x.Nickname===n).ContainedObjects.length;
  MOD={rand:[tags.randomIshida,tags.randomTokugawa],bag:[bag('Ishida Units'),bag('Tokugawa Units')],deck:[deck('Ishida Deck'),deck('Tokugawa Deck')]}; console.log('leído de save.json:',JSON.stringify(MOD)); }catch(e){ console.log('save.json no disponible; se usan las constantes extraídas'); }
for(let seed=1;seed<=20;seed++){ const g=new G(seed);
  [0,1].forEach(s=>{
    const rnd=D.locs.reduce((a,l)=>a+(l.rnd&&l.rndSide===s?l.rnd:0),0);
    t('aleatorios lado'+s, rnd+g.rec[s].length===MOD.rand[s], rnd+'+'+g.rec[s].length+' vs '+MOD.rand[s]);
    t('bolsa lado'+s, g.bag[s].length+g.rec[s].length+rnd===MOD.bag[s], g.bag[s].length+'+'+g.rec[s].length+'+'+rnd+' vs '+MOD.bag[s]);
    t('mazo lado'+s, g.cards.filter(c=>c.side===s).length===MOD.deck[s]);
    t('mano inicial lado'+s, g.hand[s].length===5);
    t('mazo restante lado'+s, g.deck[s].length===MOD.deck[s]-5);
  }); }

/* --- posiciones de los bloques FIJOS del mod (Custom_Model con nombre Ishida/Tokugawa): grupos por proximidad; cada grupo debe coincidir con un lugar de montaje
 * del motor (mismo número de bloques) y el orden oeste-este (x del mod ↔ x del mapa) y norte-sur (z del mod ↔ y del mapa, invertido) debe ser el mismo. */
try{ const j=JSON.parse(fs.readFileSync('../work/save.json','utf8')); const o=j.ObjectStates;
  const g=new G(1);
  [0,1].forEach(s=>{
    const name=s===0?'Ishida':'Tokugawa';
    const pts=o.filter(x=>x.Name==='Custom_Model'&&x.Nickname===name).map(x=>[x.Transform.posX,x.Transform.posZ]);
    const cl=[]; pts.forEach(p=>{ const c=cl.find(c=>Math.hypot(c.x-p[0],c.z-p[1])<4); if(c){c.n++;} else cl.push({x:p[0],z:p[1],n:1}); });
    const fixed={}; g.blocks.filter(b=>b.side===s&&b.loc&&b.loc!=='rec'&&b.loc!=='bag').forEach(b=>fixed[b.loc]=(fixed[b.loc]||0)+1);
    D.locs.forEach(l=>{ if(l.rnd&&l.rndSide===s) fixed[l.id]-=l.rnd; }); Object.keys(fixed).forEach(k=>{ if(!fixed[k]) delete fixed[k]; });
    const mori=cl.filter(c=>c.n===5&&c.z>15), board=cl.filter(c=>c!==mori[0]); const eng=Object.keys(fixed).filter(k=>k!=='mori').map(k=>({id:k,n:fixed[k],x:D.locs.find(l=>l.id===k).x,y:D.locs.find(l=>l.id===k).y}));
    t('mod '+name+': total fijos', pts.length===Object.keys(fixed).reduce((a,k)=>a+fixed[k],0), pts.length);
    t('mod '+name+': caja Mōri (5 juntos)', s===1||(fixed.mori===5&&mori.length===1));
    t('mod '+name+': nº de lugares de montaje', board.length===eng.length, board.length+' vs '+eng.length);
    const bx=board.slice().sort((a,b)=>a.x-b.x), ex=eng.slice().sort((a,b)=>a.x-b.x);
    t('mod '+name+': oeste→este = mismos tamaños', bx.map(c=>c.n).join()===ex.map(c=>c.n).join(), bx.map(c=>c.n)+' vs '+ex.map(c=>c.n)+' ('+ex.map(c=>c.id)+')');
    const bz=board.slice().sort((a,b)=>b.z-a.z), ey=eng.slice().sort((a,b)=>a.y-b.y);
    t('mod '+name+': norte→sur = mismos tamaños', bz.map(c=>c.n).join()===ey.map(c=>c.n).join(), bz.map(c=>c.n)+' vs '+ey.map(c=>c.n)+' ('+ey.map(c=>c.id)+')');
  }); }catch(e){ console.log('posiciones: save.json no disponible'); }
console.log('Oráculo mod de Steam: '+ok+' comprobaciones OK, '+bad+' fallos');
