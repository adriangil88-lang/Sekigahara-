const G=require('./engine.js'),AI=require('./ai.js'),fs=require('fs'),{mk,fp}=require('./oracle_inv.js');
const PN=Object.keys(require('./ai.js').PERSONAS);const BF=(ep,s)=>{const p=process.env.PERS;if(!p)return null;const k=p==='ALL'?PN[(ep+s)%PN.length]:p;return require('./ai.js').PERSONAS[k].bias;};
const LV=JSON.parse(fs.readFileSync('levels.json'));
function rng(seed){let a=seed|0;return function(){a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const PT0=require('./perturb.js')(+process.env.PERT||0,(()=>{let a=5;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}})());
const GP=+process.env.GP||0.25;const grng=rng(777);
function garbage(q,g){const o=g.hand[1-q.side]||[];const pool=[null,undefined,0,-1,'zzz',{},[],[999999],[1,1,1],{a:'stack',loc:'nowhere'},{a:'muster'},{a:'mori'},{act:'card',card:99999,blocks:[1,2,3]},{act:'card',card:o.length?o[0].uid:1,blocks:[0]},{act:'leader',block:-5},{act:'finish',extra:1},{to:'nowhere'},{to:null},'in','out','minimal','total',o.map(c=>c.uid),(g.hand[q.side]||[]).slice(0,3).map(c=>c.uid).concat((g.hand[q.side]||[]).slice(0,3).map(c=>c.uid)),(g.hand[q.side]||[]).length?[g.hand[q.side][0].uid,g.hand[q.side][0].uid,g.hand[q.side][0].uid]:[],{src:'x',blocks:[],path:[],drops:[],forks:[{at:9,ids:[1],path:['q']}]},{src:null},NaN,Infinity,true,'end'];return pool[Math.floor(grng()*pool.length)];}
const PT=(q,a)=>grng()<GP?garbage(q,gcur):a;let gcur=null;
const N=+process.argv[2]||200,S0=+process.env.SEED0||0;const tot={},byRule={};let crash=0,games=0;
const viol=(id,seed,m)=>{byRule[id]=byRule[id]||{n:0,ex:'seed '+seed+' '+m};byRule[id].n++;tot[id]=(tot[id]||0)+1;};
for(let ep=1;ep<=N;ep++){const seed=ep*17+3+S0,r=rng(seed);const O=mk();const g=new G(seed);gcur=g;
 const lv=['facil','medio','dificil'];const ag=[0,1].map(s=>process.env.RAND?new AI.Agent(new AI.Policy({bias:BF(typeof ep!=="undefined"?ep:0,typeof s!=="undefined"?s:0),W:[{},{}],T:1e6,rnd:r,learn:false})):new AI.Agent(new AI.Policy({bias:BF(typeof ep!=="undefined"?ep:0,typeof s!=="undefined"?s:0),W:LV[lv[(ep+s)%3]].W,T:LV[lv[(ep+s)%3]].T,rnd:r,learn:false})));
 const resp=[],snaps=[];
 try{const it=g.run();let x=it.next(),k=0;while(!x.done){if(++k>100000)throw new Error('bucle');const q=x.value;O.check(g,q);if(k%37===0)snaps.push([resp.length,fp(g)]);const a=PT(q,ag[q.side].decide(g,q));resp.push(JSON.parse(JSON.stringify(a===undefined?null:a)));x=it.next(a);}
  O.check(g,{kind:'end'});games++;
  for(const[k2,v]of Object.entries(O.n))tot[k2]=(tot[k2]||0)+v;O.bad.forEach(id=>{byRule[id]=byRule[id]||{n:0,ex:'seed '+seed+' '+O.ex[id][0]};byRule[id].n++;});}
 catch(e){crash++;if(crash<3)console.log('CRASH',seed,e.stack.split('\n').slice(0,3).join(' | '));}}
const bad=Object.values(byRule).reduce((a,b)=>a+b.n,0);
console.log('partidas',games,'caídas',crash,'violaciones',bad);console.log(Object.keys(tot).sort().map(k=>k+':'+tot[k]).join('  '));
Object.entries(byRule).forEach(([k,v])=>console.log(' ',k,v.n,'|',v.ex));
