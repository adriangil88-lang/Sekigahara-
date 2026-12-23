const G=require('./engine.js'),AI=require('./ai.js'),fs=require('fs');const LV=JSON.parse(fs.readFileSync('levels.json'));
function rng(seed){let a=seed|0;return function(){a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const N=+process.argv[2]||60,names=Object.keys(AI.PERSONAS);const out={};
function play(seed,pA,pB){const r=rng(seed),g=new G(seed);const ag=[pA,pB].map((p,s)=>new AI.Agent(new AI.Policy({W:LV.dificil.W,T:LV.dificil.T,rnd:r,learn:false,bias:AI.PERSONAS[p].bias})));
 const it=g.run();let x=it.next(),k=0;while(!x.done){if(++k>100000)break;x=it.next(ag[x.value.side].decide(g,x.value));}
 const ev=g.events;return{w:g.winner,bat:ev.filter(e=>e.t==='battleStart').length,sg:ev.filter(e=>e.t==='siegeStart').length,mv:ev.filter(e=>e.t==='moveStart').length,cube:ev.filter(e=>e.t==='cube').length,mu:ev.filter(e=>e.t==='muster').length,instant:/muerto|capturado/.test(g.reason||'')};}
for(const p of names){const o={asI:[0,0],asT:[0,0],bat:0,mv:0,cube:0,mu:0,inst:0,n:0};
 for(let i=0;i<N;i++){let r=play(5000+i*7,p,'equilibrado');o.n++;o.asI[0]++;if(r.w===0)o.asI[1]++;o.bat+=r.bat;o.mv+=r.mv;o.cube+=r.cube;o.mu+=r.mu;o.inst+=r.instant?1:0;
  r=play(7000+i*7,'equilibrado',p);o.asT[0]++;if(r.w===1)o.asT[1]++;o.bat+=r.bat;o.mv+=r.mv;o.cube+=r.cube;o.mu+=r.mu;o.inst+=r.instant?1:0;o.n++;}
 out[p]=o;console.log(p.padEnd(11),'gana como Ishida',o.asI[1]+'/'+o.asI[0],' como Tokugawa',o.asT[1]+'/'+o.asT[0],' batallas/partida',(o.bat/o.n).toFixed(1),' movimientos',(o.mv/o.n).toFixed(0),' recursos tomados',(o.cube/o.n).toFixed(1),' reclutas',(o.mu/o.n).toFixed(1),' victoria inmediata',Math.round(100*o.inst/o.n)+'%');}
fs.writeFileSync('persona_results.json',JSON.stringify(out));console.log('FIN');
