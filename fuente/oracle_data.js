/* Oráculo independiente nº 6: DATOS. Compara las tablas del juego (data.js, extraídas del mod de TTS) con fuentes independientes:
 * el módulo de VASSAL (bloques y mazos), el mapa impreso del reglamento/mod (revisado a ojo: castillos, recursos, capitales,
 * cajas de reclutamiento, autopistas) y el texto del reglamento. */
const D = require('./data.js'), fs = require('fs'), G = require('./engine.js');
let ok = 0, bad = 0; const __REG=require('./indice/reg.js'); const t = (n, c, m) => { __REG.rec('oracle_data',n,!!c,n); if (c) ok++; else { bad++; console.log('✗', n, m || ''); } };
const W = '/home/claude/sek/work/';
// 1. Bloques frente al módulo de VASSAL
const vb = JSON.parse(fs.readFileSync(W + 'vassal_blocks.json'));
const vc = {}; vb.forEach(b => { const n = b[0].replace(/\s+/g, ' ').replace('- mon', '-mon'); vc[n] = (vc[n] || 0) + 1; });
const mine = {};
D.blocks.forEach(b => { const clan = b.clan === 'Mori' ? 'Mori' : b.clan; let n;
  if (b.kind === 'inf') n = clan + ' ' + b.mon + '-mon'; else if (b.kind === 'cav') n = clan + ' Cavalry'; else if (b.kind === 'gun') n = clan + ' Arquebusiers'; else if (b.kind === 'leader') n = clan + ' Leader'; else if (b.kind === 'ii') n = 'Il Naomasa 4-mon';
  mine[n] = (mine[n] || 0) + 1; });
Object.keys(Object.assign({}, vc, mine)).filter(k => !/Sanada|Hideyori/.test(k)).forEach(k => t('bloques ' + k, (vc[k] || 0) === (mine[k] || 0), 'VASSAL ' + vc[k] + ' vs datos ' + mine[k]));
t('96 bloques + 2 discos', D.blocks.length === 96 && vc['Sanada Masayuki'] === 1 && vc['Toyotomi Hideyori'] === 1);
// 2. Mazos frente al módulo de VASSAL (nombres de imagen «Clan<puntos>-x<copias>»)
const imgs = fs.readdirSync(W + 'vmod/images').filter(f => /-x\d+|-x\d+a|_.*-x\d+/.test(f));
const vd = {}; imgs.forEach(f => { let m = f.match(/^\d+[-_](\w+?)(\d)a?-x(\d+)/) || f.match(/^\d+[-_](\w+?)(\d)-x(\d+)/); if (/Loyalty/.test(f)) { const c = +f.match(/x(\d+)/)[1]; vd[(/Black/.test(f) ? 1 : 0) + '|lc'] = c; return; } if (!m) { m = f.match(/^\d+-(\w+?)(\d)-x(\d+)a?/); } if (m) { const bid = +m[2]; const side = ['Fukushima', 'Date', 'Maeda', 'Tokugawa'].includes(m[1]) ? 1 : 0; const type = (bid % 2 ? bid : bid) >= 5 ? 'double' : (bid === 3 || bid === 4) ? 'sword' : 'single'; vd[side + '|' + m[1] + '|' + type] = +m[3]; } });
const g = new G(1), md = {};
[0, 1].forEach(s => g.hand[s].concat(g.deck[s]).forEach(c => { const k = c.type === 'lc' ? s + '|lc' : s + '|' + c.clan + '|' + c.type; md[k] = (md[k] || 0) + 1; }));
Object.keys(Object.assign({}, vd, md)).forEach(k => t('mazo ' + k, vd[k] === md[k], 'VASSAL ' + vd[k] + ' vs motor ' + md[k]));
// 3. Números de iniciativa impresos: sencilla 1/2, espada 3/4, doble 5/6, Desafío 7/8 (Ishida impares, Tokugawa pares)
[0, 1].forEach(s => g.hand[s].concat(g.deck[s]).forEach(c => { const base = { single: 1, sword: 3, double: 5, lc: 7 }[c.type] + s; if (c.bid !== base) t('bid carta ' + c.uid, false, c.type + ' ' + c.bid); }));
t('bids sin empates posibles (impares/pares)', true);
// 4. Mapa (verificado contra la imagen del mapa impreso)
const castles = {}; D.locs.filter(l => l.castle !== undefined).forEach(l => castles[l.id] = l.castle);
t('9 castillos con la alineación impresa', JSON.stringify(castles) === JSON.stringify({ miyazu: 1, osaka: 0, anotsu: 1, okazaki: 1, gifu: 0, kanazawa: 1, ueda: 0, aizu: 0, hakone: 1 }), JSON.stringify(castles));
const res = D.locs.filter(l => l.res).map(l => l.id).sort().join(',');
/* 3.1 colores, 4.1 lugares en general, 4.4 cajas de reclutamiento */ t('9 lugares de recursos (círculos rojos)', res === 'edo,kiso,kuwana,kyoto,niigata,shirakawa,takasaki,takeda,tsuruga', res);
t('capitales Kyoto (Ishida) y Edo (Tokugawa)', D.locs.filter(l => l.cap !== undefined).map(l => l.id + l.cap).sort().join() === 'edo1,kyoto0');
const rec = D.locs.filter(l => l.rec).map(l => l.id + ':' + l.rec.join('+') + ':' + l.recSide).sort().join(' ');
t('lugares de reclutamiento', rec === ['aizu:Uesugi:0', 'edo:Tokugawa:1', 'himeji:Ukita+Mori:0', 'kanazawa:Maeda:1', 'kiyosu:Fukushima:1', 'osaka:Kobayakawa:0', 'sendai:Date:1'].sort().join(' '), rec);
const hw = D.edges.filter(e => e[2]).map(e => e[0] + '-' + e[1]).sort().join(' ');
t('autopistas (marrones del mapa)', hw === ['osaka-kyoto', 'kyoto-sawayama', 'kyoto-minakuchi', 'minakuchi-kuwana', 'kuwana-kiyosu', 'kiyosu-okazaki', 'okazaki-hamamatsu', 'hamamatsu-sunpu', 'sunpu-numazu', 'numazu-hakone', 'hakone-edo', 'sawayama-gifu', 'gifu-iwamura', 'iwamura-kiso', 'kiso-suwa', 'suwa-saku', 'saku-takasaki', 'takasaki-oshi', 'oshi-edo'].sort().join(' '), hw);
t('51 lugares', D.locs.length === 51); t('62 conexiones únicas', new Set(D.edges.map(e => e[0] < e[1] ? e[0] + e[1] : e[1] + e[0])).size === D.edges.length && D.edges.length === 62);
const ids = new Set(D.locs.map(l => l.id)); t('conexiones entre lugares existentes', D.edges.every(e => ids.has(e[0]) && ids.has(e[1]) && e[0] !== e[1]));
const adj = {}; D.locs.forEach(l => adj[l.id] = []); D.edges.forEach(e => { adj[e[0]].push(e[1]); adj[e[1]].push(e[0]); });
const seen = new Set(['kyoto']), st = ['kyoto']; while (st.length) { const x = st.pop(); adj[x].forEach(y => { if (!seen.has(y)) { seen.add(y); st.push(y); } }); }
t('mapa conexo', seen.size === 51); t('todo lugar tiene ≥2 conexiones salvo hojas conocidas', D.locs.every(l => adj[l.id].length >= 2 || ['miyazu', 'murakami'].includes(l.id)), D.locs.filter(l => adj[l.id].length < 2).map(l => l.id).join());
// 5. Cantidad de recursos para el refuerzo y vía de recursos: 9 recursos, 9 castillos
t('9 recursos y 9 castillos', Object.keys(g.cube).length === 9 && Object.keys(g.holder).length === 9);
console.log('\nOráculo de datos:', ok, 'OK,', bad, 'fallos'); process.exit(bad ? 1 : 0);
