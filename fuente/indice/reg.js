// Registro de aserciones superadas/falladas (solo si REG_DIR está definido). Clave: archivo#etiqueta.
const fs=require('fs');const DIR=process.env.REG_DIR;const R={};
module.exports.rec=function(file,label,pass,desc){ if(!DIR)return; const k=file+'#'+String(label).slice(0,150); const e=R[k]=R[k]||{p:0,f:0,d:''}; if(pass)e.p++;else e.f++; if(desc&&!e.d)e.d=String(desc).slice(0,200); };
if(DIR)process.on('exit',()=>{try{fs.mkdirSync(DIR,{recursive:true});fs.writeFileSync(DIR+'/'+require('path').basename(process.argv[1]||'x')+'.'+process.pid+'.json',JSON.stringify({file:require('path').basename(process.argv[1]||'x'),labels:R}))}catch(e){}});
