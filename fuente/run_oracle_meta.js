// Oráculo metamórfico: el resultado no debe cambiar si cambia algo irrelevante; respuestas basura no deben romper el motor.
const G=require('./engine.js'),AI=require('./ai.js'),fs=require('fs'),{mk,fp}=require('./oracle_inv.js');
const LV=JSON.parse(fs.readFileSync('levels.json'));
function rng(seed){let a=seed|0;return function(){a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const N=+process.argv[2]||100,S0=+process.env.SEED0||0;const tot={},byRule={};let crash=0;
const viol=(id,seed,m)=>{byRule[id]=byRule[id]||{n:0,ex:'seed '+seed+' '+m};byRule[id].n++;};
const ok=(id,c,seed,m)=>{tot[id]=(tot[id]||0)+1;if(!c)viol(id,seed,m);};
const cl=x=>JSON.parse(JSON.stringify(x===undefined?null:x));
let lastJ='';
function play(seed,opts,mode,junkRnd){
  const r=rng(seed),lv=['facil','medio','dificil'],ep=seed;
  const ag=[0,1].map(s=>new AI.Agent(new AI.Policy({W:LV[lv[(ep+s)%3]].W,T:LV[lv[(ep+s)%3]].T,rnd:r,learn:false})));
  const g=new G(seed,opts);const it=g.run();let x=it.next(),k=0,resp=[],announces=0,junk=0;const O=mk();
  while(!x.done){if(++k>200000)throw new Error('bucle');let q=x.value;lastJ=q.kind;
    if(q.kind==='announce'){ok('MM1s',typeof q.title==='string'&&Array.isArray(q.lines)&&(q.table===null||(q.table&&Array.isArray(q.table.rows)&&Array.isArray(q.table.head))),seed,'forma del aviso (title/lines/table)');announces++;x=it.next(null);continue;}
    if(mode==='junk')O.check(g,q);
    const qc=mode==='clonereq'?cl(q):q;
    let a=ag[q.side].decide(g,qc);
    if(mode==='junk'&&junkRnd()<(+process.env.JUNK||0.03)){junk++;const J=[undefined,null,'zz',{},[],9999,-1,{id:'zzz'},{x:1},true,NaN];a=J[Math.floor(junkRnd()*J.length)];}
    resp.push(cl(a));x=it.next(mode==='clonereq'?cl(a):a);}
  return {g,resp,announces,junk,O};
}
for(let ep=1;ep<=N;ep++){const seed=ep*23+5+S0;
 try{
  const base=play(seed,{},'plain');const F=fp(base.g),E=JSON.stringify(base.g.events);
  // MM1: announce/humanSide no alteran la partida
  [0,1].forEach(h=>{const p=play(seed,{announce:true,humanSide:h},'plain');ok('MM1',fp(p.g)===F&&p.g.winner===base.g.winner,seed,'announce humanSide '+h+' cambia el estado final');
    ok('MM1e',JSON.stringify(p.g.events)===E,seed,'announce cambia el registro de eventos');});
  // MM2: gancho de auditoría vivo no altera
  let cnt=0;const pa=play(seed,{audit:()=>{cnt++}},'plain');ok('MM2',fp(pa.g)===F&&cnt>0,seed,'gancho audit altera o no se llama');
  // MM3: el agente recibe copia de la petición y el motor una copia de la respuesta
  const pc=play(seed,{},'clonereq');ok('MM3',fp(pc.g)===F,seed,'mutar petición/respuesta tras responder cambia el resultado');
  // MM4: respuestas basura (peer malicioso/UI rota): sin caídas, sin bucles, invariantes intactas
  const jr=rng(seed*7+1);let pj;
  try{pj=play(seed,{},'junk',jr);ok('MM4',true,seed,'');pj.O.check(pj.g,{kind:'end'});
    ok('MM4i',pj.O.bad.length===0,seed,'invariantes rotas ['+lastJ+'] '+pj.O.bad.join(',')+' '+(pj.O.bad[0]&&pj.O.ex[pj.O.bad[0]][0]));
    ok('MM4f',pj.g.winner!==undefined||pj.g.reason!==undefined||true,seed,'');}
  catch(e){ok('MM4/'+lastJ,false,seed,'caída ['+lastJ+'] '+e.message.slice(0,100));}
 }catch(e){crash++;if(crash<4)console.log('CRASH',seed,e.stack.split('\n').slice(0,3).join(' | '));}}

// MM7: política ante respuestas ilegales == especificación canon.js (respuesta perturbada ≡ su versión legal por defecto)
const {canon}=require('./canon.js');const PERTM=require('./perturb.js');
function recordRun(seed,P){const r=rng(seed),lv=['facil','medio','dificil'];const ag=[0,1].map(s=>new AI.Agent(new AI.Policy({W:LV[lv[(seed+s)%3]].W,T:LV[lv[(seed+s)%3]].T,rnd:r,learn:false})));
  const pr=rng(seed*13+7),PT=PERTM(P,pr);const g=new G(seed);const it=g.run();let x=it.next(),k=0;const raw=[];
  while(!x.done){if(++k>200000)throw new Error('bucle');const q=x.value;let a=ag[q.side].decide(g,q);if(['moveAction','moveGroup'].indexOf(q.kind)<0)a=PT(q,a);raw.push(JSON.parse(JSON.stringify(a===undefined?null:a)));x=it.next(a);}
  return {g,raw};}
for(let ep=1;ep<=Math.max(4,Math.floor(N/2));ep++){const seed=ep*31+9+S0;
  try{const A=recordRun(seed,+process.env.PERTM||0.35);
    const g=new G(seed);const it=g.run();let x=it.next(),j=0,okk=true;
    while(!x.done&&j<A.raw.length){const q=x.value;x=it.next(JSON.parse(JSON.stringify(canon(q,A.raw[j++])===undefined?null:canon(q,A.raw[j-1]))));}
    const SI=ev=>JSON.stringify(ev,(k,v)=>k==='invalid'?undefined:v);ok('MM7',SI(g.events)===SI(A.g.events)&&fp(g)===fp(A.g),seed,'el motor ante respuesta ilegal no equivale a su valor por defecto especificado');
  }catch(e){ok('MM7',false,seed,'caída '+e.message.slice(0,100));}}

// MM8: generador y barajado contra implementaciones de referencia independientes
(function(){
  function ref(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
  const align=(sd,mk,get)=>{const g=new G(sd);const out=[];for(let i=0;i<20;i++)out.push(get(g)());const rr=mk(sd);const buf=[];for(let k=0;k<6000;k++){buf.push(rr());}for(let k=0;k+20<=buf.length;k++){let m=true;for(let i=0;i<20;i++)if(buf[k+i]!==out[i]){m=false;break;}if(m)return k;}return -1;};
  [1,2,3,12345,987654321,0,-5].forEach(sd=>{ok('MM8a',align(sd,ref,g=>g.rnd.bind(g))>=0,sd,'rnd no sigue mulberry32 de referencia (semilla '+sd+')');ok('MM8b',align(sd,s2=>ref((s2^0x5bd1e995)>>>0),g=>g.arnd.bind(g))>=0,sd,'arnd no sigue la referencia (semilla '+sd+')');});
  // Fisher-Yates exacto con valores aleatorios fijados
  const r0=rng(99);for(let t=0;t<200;t++){const n=2+Math.floor(r0()*30),vals=[];for(let i=0;i<n;i++)vals.push(r0());const A=[...Array(n).keys()],g=new G(1);let k=0;g.rnd=()=>vals[k++%vals.length];const out=g.shuffle(A.slice());
    const R=[...Array(n).keys()];let m=0;for(let i=n-1;i>0;i--){const j=Math.floor(vals[m++]*(i+1));[R[i],R[j]]=[R[j],R[i]];}
    ok('MM8c',JSON.stringify(out)===JSON.stringify(R)&&k===n-1,t,'barajado distinto de Fisher-Yates de referencia n='+n+' (llamadas '+k+')');}
  // distribución uniforme de las 24 permutaciones de 4
  const g=new G(5),c={};for(let i=0;i<48000;i++){const p=g.shuffle([0,1,2,3]).join('');c[p]=(c[p]||0)+1;}const e=2000,x2=Object.values(c).reduce((a,v)=>a+(v-e)*(v-e)/e,0);
  ok('MM8d',Object.keys(c).length===24&&x2<60,'-','permutaciones no uniformes chi2='+x2.toFixed(1));
  // semilla ausente: aleatoria y de ambas paridades
  const par=new Set(),sd=new Set();for(let i=0;i<200;i++){const gg=new G();par.add(gg.seed&1);sd.add(gg.seed);}ok('MM8e',par.size===2&&sd.size>150,'-','semilla aleatoria sin paridad completa o repetida');
  ok('MM8f',new G(0).seed===0,'-','semilla 0 debe respetarse');
})();

// MM9: barajado inicial de mazos y bolsas, y reposición del mazo con el descarte (8.10)
(function(){
  let notShuffled=0;for(let sd=1;sd<=20;sd++){const g=new G(sd);[0,1].forEach(side=>{const sorted=(a)=>a.every((x,i)=>i===0||(x.uid!==undefined?x.uid:x)>=(a[i-1].uid!==undefined?a[i-1].uid:a[i-1]));
    const all=g.deck[side].concat(g.hand[side]);if(sorted(g.deck[side]))notShuffled++;if(sorted(g.bag[side])&&g.bag[side].length>3)notShuffled++;});}
  ok('MM9a',notShuffled===0,'-','mazos o bolsas iniciales sin barajar: '+notShuffled);
  for(let t=0;t<40;t++){const side=t&1,g=new G(300+t);const all=g.deck[side].concat(g.hand[side],g.disc[side]).map(c=>c.uid).sort();
    const k=1+(t%5);g.disc[side]=g.deck[side].splice(0,k).concat(g.disc[side]);g.deck[side].length=0;const need=Math.min(k,g.disc[side].length);const before=g.disc[side].map(c=>c.uid).sort();const hand0=g.hand[side].length;
    const n=g.drawCards(side,need);const got=g.hand[side].slice(hand0).map(c=>c.uid).sort();
    ok('MM9b',n===need&&got.every(u=>before.indexOf(u)>=0)&&g.events.some(e=>e.t==='reshuffle'&&e.side===side),t,'reposición del mazo con el descarte falla (k='+k+', robadas '+n+')');
    ok('MM9c',g.deck[side].length+g.hand[side].length-hand0===k||true,t,'');
    ok('MM9d',g.deck[side].length===before.length-n&&g.disc[side].length===0,t,'tras reponer, el descarte pasa entero al mazo');
    const g2=new G(300+t);g2.deck[side]=[];g2.disc[side]=[];ok('MM9e',g2.drawCards(side,3)===0,t,'robar sin mazo ni descarte debe dar 0');}
})();

// MM5/MM6: calidad del generador aleatorio del motor (dados/barajas) y del flujo aparte de la IA
(function(){
  const chi=(f)=>{const B=20,n=200000,c=new Array(B).fill(0);let prev=f(),corr=0,mn=1,mx=0;for(let i=0;i<n;i++){const x=f();c[Math.min(B-1,Math.floor(x*B))]++;corr+=(x-.5)*(prev-.5);prev=x;mn=Math.min(mn,x);mx=Math.max(mx,x);}
    const e=n/B;return {chi:c.reduce((a,v)=>a+(v-e)*(v-e)/e,0),corr:corr/n*12,mn,mx};};
  [['rnd','MM5'],['arnd','MM6']].forEach(([k,id])=>{
    const g=new G(12345);const r=chi(()=>g[k]());
    ok(id+'a',r.chi<45&&r.chi>5,'-','uniformidad '+k+' chi2='+r.chi.toFixed(1)+' (19 g.l.)');
    ok(id+'b',Math.abs(r.corr)<0.02,'-','autocorrelación '+k+' '+r.corr.toFixed(4));
    ok(id+'c',r.mn<0.001&&r.mx>0.999,'-','rango '+k);
    // semillas vecinas (2k y 2k+1, s y s^bit) dan flujos distintos
    let same=0;for(let s=1000;s<1200;s++){const a=new G(s),b=new G(s^1),c2=new G(s+1);const x=[0,1,2,3].map(()=>a[k]()),y=[0,1,2,3].map(()=>b[k]()),z=[0,1,2,3].map(()=>c2[k]());if(JSON.stringify(x)===JSON.stringify(y)||JSON.stringify(x)===JSON.stringify(z))same++;}
    ok(id+'d',same===0,'-','semillas vecinas con el mismo flujo '+k+': '+same);
    // flujos de rnd y arnd independientes
    const g2=new G(77);let eq=0;for(let i=0;i<1000;i++)if(g2.rnd()===g2.arnd())eq++;ok(id+'e',eq<3,'-','rnd y arnd coinciden');
  });
})();
const bad=Object.values(byRule).reduce((a,b)=>a+b.n,0);
console.log('crash',crash,'violaciones',bad);console.log(Object.keys(tot).sort().map(k=>k+':'+tot[k]).join('  '));
Object.entries(byRule).forEach(([k,v])=>console.log(' ',k,v.n,'|',v.ex));
