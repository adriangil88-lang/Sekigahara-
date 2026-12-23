// Oráculo 5a: coherencia de niveles de IA (fácil < medio < difícil) y equilibrio de bandos. Partidas IA vs IA, ambos lados rotados.
const G=require('./engine.js'),AI=require('./ai.js'),fs=require('fs');const LV=JSON.parse(fs.readFileSync('levels.json'));
function rng(seed){let a=seed|0;return function(){a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const N=+process.argv[2]||100,S0=+process.env.SEED0||0,lv=['facil','medio','dificil'];
const res={};let lens=[],ends={};
for(const a of lv)for(const b of lv){if(a>=b&&a!==b)continue;}
const pairs=[['dificil','facil'],['dificil','medio'],['medio','facil'],['medio','medio'],['facil','facil'],['dificil','dificil']];
pairs.forEach(([A,B])=>{let w=[0,0,0];let wins={A:0,B:0,d:0};
 for(let i=0;i<N;i++){const seed=S0+i*31+7,r=rng(seed);const sideA=i%2;const lvl=[null,null];lvl[sideA]=A;lvl[1-sideA]=B;
  const g=new G(seed);const ag=[0,1].map(s=>new AI.Agent(new AI.Policy({W:LV[lvl[s]].W,T:LV[lvl[s]].T,rnd:r,learn:false})));
  try{const it=g.run();let x=it.next();while(!x.done){x=it.next(ag[x.value.side].decide(g,x.value));}}catch(e){continue;}
  const win=g.winner;if(win===null||win===undefined){wins.d++;}else if(win===sideA)wins.A++;else wins.B++;ends[g.reason&&g.reason.split(' ')[0]]=(ends[g.reason&&g.reason.split(' ')[0]]||0)+1;lens.push(g.week);}
 console.log(A.padEnd(8),'vs',B.padEnd(8),'→ gana',A,wins.A,' gana',B,wins.B,' sin ganador',wins.d);});
