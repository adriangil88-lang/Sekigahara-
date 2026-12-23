const G=require('./engine.js'),AI=require('./ai.js'),fs=require('fs'),{check}=require('./oracle.js'),{check2}=require('./oracle_world.js');
const PN=Object.keys(require('./ai.js').PERSONAS);const BF=(ep,s)=>{const p=process.env.PERS;if(!p)return null;const k=p==='ALL'?PN[(ep+s)%PN.length]:p;return require('./ai.js').PERSONAS[k].bias;};
const LV=JSON.parse(fs.readFileSync('levels.json'));
function rng(seed){let a=seed|0;return function(){a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const PT0=require('./perturb.js')(+process.env.PERT||0,(()=>{let a=9;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}})());
function rng2(seed){let a=seed|0;return function(){a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const GP=+process.env.GP||0.25;const grng=rng2(4242);let gcur=null;
function garbage(q,g){const o=g.hand[1-q.side]||[];const pool=[null,undefined,0,-1,'zzz',{},[],[999999],[1,1,1],{a:'stack',loc:'nowhere'},{a:'muster'},{a:'mori'},{act:'card',card:99999,blocks:[1,2,3]},{act:'card',card:o.length?o[0].uid:1,blocks:[0]},{act:'leader',block:-5},{act:'finish',extra:1},{to:'nowhere'},{to:null},'in','out','minimal','total',o.map(c=>c.uid),(g.hand[q.side]||[]).slice(0,3).map(c=>c.uid).concat((g.hand[q.side]||[]).slice(0,3).map(c=>c.uid)),(g.hand[q.side]||[]).length?[g.hand[q.side][0].uid,g.hand[q.side][0].uid,g.hand[q.side][0].uid]:[],{src:'x',blocks:[],path:[],drops:[],forks:[{at:9,ids:[1],path:['q']}]},{src:null},NaN,Infinity,true,'end'];return pool[Math.floor(grng()*pool.length)];}
const PT=(q,a)=>grng()<GP?garbage(q,gcur):a;
const N=+process.argv[2]||500,S0=+process.env.SEED0||0,MUT=process.env.MUT||'';
if(MUT==='imp'){const o=G.prototype.calcImpact;G.prototype.calcImpact=function(){const r=o.apply(this,arguments);if(r.bonus>1)r.impact-=1;return r;};}
if(MUT==='loss'){const o=G.prototype.battleLosses;}
const LCs={},LC=require('./live_lc.js').mk(LCs);let byRule={},tot={},bad=0,crash=0,ex=[],seeds=0;
for(let ep=1;ep<=N;ep++){const seed=ep*17+3+S0,r=rng(seed);const g=new G(seed,{audit:LC});gcur=g;
 const lv=['facil','medio','dificil'];const ag=[0,1].map(s=>process.env.RAND?new AI.Agent(new AI.Policy({bias:BF(typeof ep!=="undefined"?ep:0,typeof s!=="undefined"?s:0),W:[{},{}],T:1e6,rnd:r,learn:false})):new AI.Agent(new AI.Policy({bias:BF(typeof ep!=="undefined"?ep:0,typeof s!=="undefined"?s:0),W:LV[lv[(ep+s)%3]].W,T:LV[lv[(ep+s)%3]].T,rnd:r,learn:false})));
 try{const it=g.run();let x=it.next(),k=0;while(!x.done){if(++k>100000)throw new Error('bucle');x=it.next(PT(x.value,ag[x.value.side].decide(g,x.value)));}
  const res=check(g);const r2=check2(g);res.bad.push(...r2.bad);for(const[k3,v3]of Object.entries(r2.n))res.n[k3]=(res.n[k3]||0)+v3;for(const[k2,v]of Object.entries(res.n))tot[k2]=(tot[k2]||0)+v;if(res.bad.length){bad+=res.bad.length;res.bad.forEach(b=>{const id=b.split(':')[0];byRule[id]=byRule[id]||{n:0,ex:'seed '+seed+' '+b};byRule[id].n++;});}seeds++;}
 catch(e){crash++;if(crash<3)console.log('CRASH',seed,e.message);}}
for(const[k,v]of Object.entries(LCs)){tot[k]=(tot[k]||0)+v.ok+v.bad;if(v.bad){bad+=v.bad;byRule[k]={n:v.bad,ex:v.ex[0]};}}
console.log('partidas',seeds,'caídas',crash,'violaciones',bad);console.log(Object.keys(tot).sort().map(k=>k+':'+tot[k]).join('  '));Object.entries(byRule).forEach(([k,v])=>console.log(' ',k,v.n,'|',v.ex));
