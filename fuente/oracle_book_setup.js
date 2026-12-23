/* Montaje inicial según el DIAGRAMA del reglamento 2016 (p. 4, «The diagram above shows the starting setup»): número de bloques por lugar leído de la imagen del PDF.
 * Fuente independiente del motor, del .vmod y del mod de Steam. Ishida (amarillo): Osaka 8, Kioto 2, Gifu 2, Ueda 3, Aizu 6, caja Mōri 5 (pilas de 3 y 2), caja de refuerzos 4.
 * Tokugawa (negro): Miyazu 1, Kanazawa 5, Kiyosu 4, Anotsu 1, Edo 6, Hakone 1, Sendai 4, caja de refuerzos 4. */
const G=require('./engine.js'); let ok=0,bad=0; const __REG=require('./indice/reg.js'); const t=(n,c,x)=>{ __REG.rec('oracle_book_setup',n,!!c,n); if(c) ok++; else { bad++; console.log('✗',n,x||''); } };
const BOOK=[ {osaka:8,kyoto:2,gifu:2,ueda:3,aizu:6,mori:5}, {miyazu:1,kanazawa:5,kiyosu:4,anotsu:1,edo:6,hakone:1,sendai:4} ]; const BOX=[4,4];
for(let seed=1;seed<=30;seed++){ const g=new G(seed);
  [0,1].forEach(s=>{ const m={}; g.blocks.filter(b=>b.side===s&&b.loc&&b.loc!=='rec'&&b.loc!=='bag'&&b.loc!=='dead').forEach(b=>m[b.loc]=(m[b.loc]||0)+1);
    t('lado'+s+' lugares y cantidades igual que el diagrama',JSON.stringify(Object.keys(m).sort().map(k=>[k,m[k]]))===JSON.stringify(Object.keys(BOOK[s]).sort().map(k=>[k,BOOK[s][k]])),JSON.stringify(m));
    t('lado'+s+' caja de refuerzos de 4',g.rec[s].length===BOX[s],g.rec[s].length); });
  t('Mōri: 5 bloques en la caja y boca arriba',g.moriBox.length===5&&g.moriBox.every(i=>g.blocks[i].known)); }
// bloques ALEATORIOS («?» en el diagrama): Ishida Osaka 2, Kioto 2, Gifu 2, Ueda 3, Aizu 1; Tokugawa Miyazu 1, Anotsu 1, Kiyosu 1, Kanazawa 1, Sendai 1, Hakone 1, Edo 2
{ const D=require('./data.js'); const RND=[{osaka:2,kyoto:2,gifu:2,ueda:3,aizu:1},{miyazu:1,anotsu:1,kiyosu:1,kanazawa:1,sendai:1,hakone:1,edo:2}];
  [0,1].forEach(s=>{ const m={}; D.locs.filter(l=>l.rnd&&l.rndSide===s).forEach(l=>m[l.id]=l.rnd); t('aleatorios lado'+s+' como los «?» del diagrama',JSON.stringify(Object.keys(m).sort().map(k=>[k,m[k]]))===JSON.stringify(Object.keys(RND[s]).sort().map(k=>[k,RND[s][k]])),JSON.stringify(m)); }); }
console.log('Montaje del diagrama del libro: '+ok+' OK, '+bad+' fallos');
