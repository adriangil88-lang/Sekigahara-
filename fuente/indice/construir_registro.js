const fs=require('fs'),cr=require('crypto'),path=require('path');
const dir=process.argv[2];const H=f=>cr.createHash('sha1').update(fs.readFileSync(path.join(__dirname,'..',f))).digest('hex').slice(0,12);
const L={};for(const f of fs.readdirSync(dir)){const d=JSON.parse(fs.readFileSync(dir+'/'+f));for(const [k,v] of Object.entries(d.labels)){const e=L[k]=L[k]||{p:0,f:0,d:''};e.p+=v.p;e.f+=v.f;if(!e.d)e.d=v.d;}}
const files=[...new Set(Object.keys(L).map(k=>k.split('#')[0]))];
// archivo real de cada prueba (ejecutable) para comprobar su existencia
const real=k=>({audit:'audit.js',oracle:'oracle.js'}[k]||k.replace(/\.js$/,'')+'.js');
const hashes={'engine.js':H('engine.js'),'data.js':H('data.js')};for(const f of files){try{hashes[real(f)]=H(real(f))}catch(e){}}
fs.writeFileSync(path.join(__dirname,'registro.json'),JSON.stringify({generado:new Date().toISOString().slice(0,10),hashes,etiquetas:L},null,0));
console.log('registro:',Object.keys(L).length,'etiquetas;',Object.values(L).filter(v=>v.f).length,'con fallos');
