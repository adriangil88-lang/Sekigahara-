const G=require('./engine.js'),AI=require('./ai.js'),fs=require('fs'),{mk,fp}=require('./oracle_inv.js');
const PN=Object.keys(require('./ai.js').PERSONAS);const BF=(ep,s)=>{const p=process.env.PERS;if(!p)return null;const k=p==='ALL'?PN[(ep+s)%PN.length]:p;return require('./ai.js').PERSONAS[k].bias;};
const LV=JSON.parse(fs.readFileSync('levels.json'));
function rng(seed){let a=seed|0;return function(){a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const PT=require('./perturb.js')(+process.env.PERT||0,(()=>{let a=5;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}})());
const N=+process.argv[2]||200,S0=+process.env.SEED0||0;const tot={},byRule={};let crash=0,games=0;
const viol=(id,seed,m)=>{byRule[id]=byRule[id]||{n:0,ex:'seed '+seed+' '+m};byRule[id].n++;tot[id]=(tot[id]||0)+1;};
for(let ep=1;ep<=N;ep++){const seed=ep*17+3+S0,r=rng(seed);const O=mk();const g=new G(seed);
 const lv=['facil','medio','dificil'];const ag=[0,1].map(s=>process.env.RAND?new AI.Agent(new AI.Policy({bias:BF(typeof ep!=="undefined"?ep:0,typeof s!=="undefined"?s:0),W:[{},{}],T:1e6,rnd:r,learn:false})):new AI.Agent(new AI.Policy({bias:BF(typeof ep!=="undefined"?ep:0,typeof s!=="undefined"?s:0),W:LV[lv[(ep+s)%3]].W,T:LV[lv[(ep+s)%3]].T,rnd:r,learn:false})));
 const resp=[],snaps=[];
 try{const it=g.run();let x=it.next(),k=0;while(!x.done){if(++k>100000)throw new Error('bucle');const q=x.value;O.check(g,q);if(k%37===0)snaps.push([resp.length,fp(g)]);const a=PT(q,ag[q.side].decide(g,q));resp.push(JSON.parse(JSON.stringify(a===undefined?null:a)));x=it.next(a);}
  O.check(g,{kind:'end'});games++;
  // R: reproducibilidad total desde semilla + respuestas
  const g2=new G(seed);const it2=g2.run();let y=it2.next(),j=0;
  while(!y.done){if(j>=resp.length)break;y=it2.next(JSON.parse(JSON.stringify(resp[j++])));}
  const E1=JSON.stringify(g.events),E2=JSON.stringify(g2.events);
  O.ok('D1',E1===E2,'repetición con las mismas respuestas difiere (eventos)');
  O.ok('D2',fp(g)===fp(g2)&&g.winner===g2.winner&&g.reason===g2.reason,'estado final difiere');
  // U: Deshacer/continuar: reconstruir el estado de cualquier punto intermedio desde semilla+prefijo de respuestas
  snaps.slice(0,6).forEach(([m,f])=>{const g3=new G(seed);const it3=g3.run();let z=it3.next();for(let i=0;i<m;i++)z=it3.next(JSON.parse(JSON.stringify(resp[i])));O.ok('D3',!z.done&&fp(g3)===f,'estado reconstruido en la petición '+m+' difiere');});
  for(const[k2,v]of Object.entries(O.n))tot[k2]=(tot[k2]||0)+v;O.bad.forEach(id=>{byRule[id]=byRule[id]||{n:0,ex:'seed '+seed+' '+O.ex[id][0]};byRule[id].n++;});}
 catch(e){crash++;if(crash<3)console.log('CRASH',seed,e.stack.split('\n').slice(0,3).join(' | '));}}
const bad=Object.values(byRule).reduce((a,b)=>a+b.n,0);
console.log('partidas',games,'caídas',crash,'violaciones',bad);console.log(Object.keys(tot).sort().map(k=>k+':'+tot[k]).join('  '));
Object.entries(byRule).forEach(([k,v])=>console.log(' ',k,v.n,'|',v.ex));
