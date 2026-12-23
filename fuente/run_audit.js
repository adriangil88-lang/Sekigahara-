const PT=require('./perturb.js')(+process.env.PERT||0,(()=>{let a=3;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}})());
const G=require('./engine.js'),AI=require('./ai.js'),fs=require('fs');
const {Auditor,RULES,stats}=require('./audit.js');
function rng(seed){let a=seed|0;return function(){a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const N=+process.argv[2]||200, outW=process.argv[3]||null, learn=process.argv[4]!=='nolearn';
const FRESH=process.env.FRESH==='1'; let W=[{},{}]; if(!FRESH&&fs.existsSync('weights.json')) W=JSON.parse(fs.readFileSync('weights.json')).W; const snaps={};
const LV=JSON.parse(fs.readFileSync('levels.json'));
let wins=[0,0],crash=0,reasons={},t0=Date.now(),decisions=0;
for(let ep=1;ep<=N;ep++){
  const seed=ep*31+7+(+process.env.SEED0||0), r=rng(seed*3+1), aud=new Auditor(seed);
  const g=new G(seed,{audit:(gg,e)=>aud.onEvent(gg,e)});
  aud.afterSetup(g);
  // autoaprendizaje: política común (aprende), a veces mezcla de niveles para cubrir más situaciones
  const mode=ep%4;
  const pols=[0,1].map(s=>{ if(mode===3){const L=LV[['facil','medio','dificil'][(ep+s)%3]];return new AI.Policy({W:L.W,T:L.T,rnd:r,learn:false});} return new AI.Policy({W:W,T:mode===2?1.6:1,lr:0.03,learn,rnd:r}); });
  const ag=pols.map(p=>new AI.Agent(p));
  try{
    const it=g.run(); let x=it.next(),n=0;
    while(!x.done){ if(++n>100000)throw new Error('bucle'); const q=x.value; if(q.kind==='moveGroup') aud.diffMove(g,q,r); x=it.next(PT(q,ag[q.side].decide(g,q))); aud.afterStep(g); const tb=Object.values(stats).reduce((a,b)=>a+b.bad,0); if(tb>(global.__tb||0)){ global.__tb=tb; if((global.__dumps=(global.__dumps||0)+1)<=3) console.log('VIOLACIÓN seed',seed,'tras',q.kind,'\n'+g.events.slice(-10).map(e=>JSON.stringify(e)).join('\n')); } }
    decisions+=n; wins[g.winner]++; const k=g.reason.split(':')[0]; reasons[k]=(reasons[k]||0)+1;
    if(mode!==3&&learn){ const reward=(s)=>(g.winner===s?1:-1)+0.03*(g.vp(s)-g.vp(1-s)); pols[0].update(0,reward(0)); pols[1].update(1,reward(1)); }
  }catch(e){ crash++; if(crash<4) console.log('CRASH seed',seed,e.stack.split('\n').slice(0,4).join(' | ')); }
  if(FRESH&&[90,900,N].includes(ep)) snaps[ep]=JSON.parse(JSON.stringify(W));
  if(ep%100===0) console.log('ep',ep,'wins',wins,((Date.now()-t0)/1000|0)+'s','crash',crash);
}
const rep=[]; let bad=0,unc=0;
for(const k of Object.keys(RULES)){ const s=stats[k]; bad+=s.bad; if(s.ok+s.bad===0)unc++; rep.push({id:k,rule:RULES[k],ok:s.ok,bad:s.bad,ex:s.ex}); }
fs.writeFileSync('audit_report.json',JSON.stringify({episodes:N,decisions,wins,reasons,crash,rules:rep},null,1));
console.log('\nPARTIDAS',N,'decisiones',decisions,'victorias',wins,reasons,'caídas',crash);
rep.forEach(r=>console.log((r.bad?'✗':r.ok?'✓':'·'),r.id.padEnd(6),String(r.ok).padStart(8),'ok',String(r.bad).padStart(5),'mal',r.bad?'  → '+r.ex[0]:''));
console.log('reglas sin comprobaciones:',unc,'violaciones totales:',bad);
if(outW&&learn) fs.writeFileSync(outW,JSON.stringify({W,snaps}));
