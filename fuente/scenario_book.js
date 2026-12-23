// Ejemplo de combate del reglamento GMT (p.11): cada cifra de Impacto sale del texto del libro, no del motor
const G=require('./engine.js'); let ok=0,bad=0;
const __REG=require('./indice/reg.js');
function t(name,c,msg){ __REG.rec('scenario_book',name,!!c,name); if(c){ok++;console.log('✓',name)} else {bad++;console.log('✗',name,msg||'')} }
function drive(g,gen,fn){ const log=[]; try{ let x=gen.next(); while(!x.done){ log.push(x.value); x=gen.next(fn(x.value)); } }catch(e){ if(!(e instanceof G.GameOver)) throw e; log.over=e; } return log; }
const src=require('fs').readFileSync('scenarios.js','utf8'); eval(src.match(/function put[\s\S]*?\n/)[0]); eval(src.match(/function clear[\s\S]*?\n/)[0]);
const g=new G(2013); clear(g,'kyoto');
// Ishida (lado 0): líder Mori(26), 2 Ukita de 2 mon(5,6), Uesugi cañón(44), Mori cañón(39) + 2 sin carta (Kobayakawa 14,15)
[26,5,6,44,39,14,15].forEach(i=>put(g,i,'kyoto'));
// Tokugawa (lado 1): Maeda caballería(70), Tokugawa 3 mon (49,50), Tokugawa 1 mon (59) + 2 sin carta (51,52)
[70,49,59,50,51,52].forEach(i=>put(g,i,'kyoto'));
const C=(s,clan,type,n)=>g.cards.filter(c=>c.side===s&&c.clan===clan&&c.type===type).slice(0,n||1);
const ukD=C(0,'Ukita','double')[0], ueS=C(0,'Uesugi','single')[0], moW=C(0,'Mori','sword')[0], uk1=C(0,'Ukita','single',2);
const maW=C(1,'Maeda','sword')[0], to=C(1,'Tokugawa','single',3);
g.hand[0]=[ukD,ueS,moW].concat(uk1); g.hand[1]=[maW].concat(to);
const script0=[{act:'leader',block:26},{act:'card',card:ukD.uid,blocks:[5,6]},{act:'card',card:ueS.uid,blocks:[44]},{act:'card',card:moW.uid,blocks:[39]}];
const script1=[{act:'card',card:maW.uid,blocks:[70]},{act:'card',card:to[0].uid,blocks:[49]},{act:'card',card:to[1].uid,blocks:[59]},{act:'card',card:to[2].uid,blocks:[50]}];
let i0=0,i1=0; const asked=[];
const log=drive(g,g.battle(0,'kyoto'),r=>{
  if(r.kind==='deploy'){ const sc=r.side===0?script0:script1; const k=r.side===0?i0++:i1++; asked.push(r.side); if(k<sc.length){ let a=sc[k]; if(a.act==='free'&&!(r.options&&r.options.free)){ /* el motor decide cómo se ofrece el despliegue libre */ } return a; } return {act:'finish'}; }
  if(r.kind==='retreat') return r.options&&r.options[0]; if(r.kind==='losses'||r.kind==='siegeLoss') return null; return null; });
const dep=g.events.filter(e=>e.t==='deploy'); const imp=dep.map(e=>e.impacts.join('+')); const tot=dep.map(e=>e.total.join('-'));
console.log('deploys',JSON.stringify(imp),JSON.stringify(tot),'orden',asked.join(''));
// Cifras del libro: I1 | T3 | U2+3 | T3(=6) | U1 | T2 | M6 | T5 ; totales 1-0,1-3,6-3,6-6,7-6,7-8,13-8,13-13
t('8 despliegues en el orden del libro',dep.length===8,JSON.stringify(imp));
t('Impactos por bloque = 1|3|2,3|3|1|2|6|5', JSON.stringify(dep.map(e=>e.impacts))===JSON.stringify([[1],[3],[2,3],[3],[1],[2],[6],[5]]),JSON.stringify(dep.map(e=>e.impacts)));
t('Totales acumulados del libro', JSON.stringify(dep.map(e=>e.total))===JSON.stringify([[1,0],[1,3],[6,3],[6,6],[7,6],[7,8],[13,8],[13,13]]),JSON.stringify(dep.map(e=>e.total)));
const be=g.events.find(e=>e.t==='battleEnd'); t('Gana el defensor Tokugawa (empate a 13)',be&&be.winner===1&&be.total[0]===13&&be.total[1]===13,JSON.stringify(be));
const ls=g.events.find(e=>e.t==='losses'); const killed=ls?ls.killed:[[],[]];
t('Bajas: Tokugawa 1, Ishida 2 (1 por impacto + 1 por derrota)', ls && killed[1].length===1 && killed[0].length===2, JSON.stringify(ls));
console.log(ok+' OK, '+bad+' fallos'); process.exit(bad?1:0);
