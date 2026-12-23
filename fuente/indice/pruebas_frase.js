/* PRUEBAS DIRECTAS POR FRASE (v36). Cada aserción lleva la etiqueta «F<sección>|<primeras palabras de la frase>» para que el índice
 * frase a frase la ancle a esa frase concreta. Se escribieron desde el texto del reglamento, para las frases que solo colgaban de pruebas amplias. */
process.chdir(require('path').dirname(__dirname));
const G = require('../engine.js'), D = require('../data.js'), AI = require('../ai.js'), fs = require('fs'), REG = require('./reg.js');
const LV = JSON.parse(fs.readFileSync('levels.json'));
let ok = 0, bad = 0;
function T(lab, c, m) { REG.rec('pruebas_frase', lab, !!c, lab); if (c) ok++; else { bad++; console.log('✗', lab, m || ''); } }
const LOC = {}; D.locs.forEach(l => LOC[l.id] = l);
const g0 = new G(5);
// 3.1 Tokugawa negras / Ishida: cada pieza pertenece al bando de su clan
T('F3.1|Tokugawa pieces are black; Ishida pieces are', D.blocks.every(b => D.clans[b.side].includes(b.clan)) && D.blocks.filter(b => b.side === 1).every(b => ['Tokugawa', 'Maeda', 'Fukushima', 'Date', 'Ii'].includes(b.clan)), 'clan en el bando equivocado');
// 3.4 Discos
T('F3.4|There are two disks in the game,', Object.keys(g0.disks).sort().join() === 'hideyori,sanada' && g0.disks.hideyori.side === 0 && g0.disks.sanada.side === 0 && g0.disks.hideyori.loc === 'osaka' && g0.disks.sanada.loc === 'ueda', JSON.stringify(g0.disks));
{ const g = new G(5); g.killDisk('sanada', 't'); T('F3.4|Disks are units that can be destroyed', !g.disks.sanada.alive && g.events.some(e => e.t === 'diskDie' && e.disk === 'sanada') && g.diskList('ueda', 0).length === 0, 'el disco no muere'); }
// 3.4 Cubos: cada recurso (y capital) tiene su cubo de control; empieza del bando que dice el mapa
{ const rs = D.locs.filter(l => l.res); T('F3.4|Cubes are also used to track Impact', rs.length > 0 && rs.every(l => (l.cap !== undefined ? g0.cube[l.id] === l.cap : g0.cube[l.id] === null)), 'cubos de recurso'); }
// 4.1 Localizaciones
T('F4.1|A location is a place on the', Object.keys(g0.stack).length === D.locs.length && D.locs.every(l => Array.isArray(g0.stack[l.id])), 'localizaciones');
T('F4.1|Any number of blocks may occupy a', (() => { const g = new G(5); g.blocks.forEach(b => { if (b.side === 0 && b.loc === 'bag') { g.bag[0].splice(g.bag[0].indexOf(b.id), 1); b.loc = 'gifu'; g.stack.gifu.push(b.id); } }); return g.stack.gifu.length >= 20 && g.blocksAt('gifu', 0).length === g.stack.gifu.length; })(), 'apilamiento limitado');
// 4.1 «los bloques del mapa empiezan y acaban en una localización»: invariante durante partidas completas
{ let viol = 0, n = 0;
  for (let ep = 1; ep <= 12; ep++) {
    const r2 = (() => { let a = ep * 77; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();
    const lv = ['facil', 'medio', 'dificil'];
    const ag = [0, 1].map(s => new AI.Agent(new AI.Policy({ W: LV[lv[(ep + s) % 3]].W, T: LV[lv[(ep + s) % 3]].T, rnd: r2, learn: false })));
    const g = new G(ep * 31, {});
    g.opts.audit = (gg, e) => { if (e.t === 'turn' || e.t === 'battleEnd' || e.t === 'week') { n++; gg.blocks.forEach(b => { const okLoc = b.loc === 'dead' || b.loc === 'bag' || b.loc === 'rec' || b.loc === 'mori' || (gg.stack[b.loc] && gg.stack[b.loc].includes(b.id)); if (!okLoc) viol++; }); } };
    try { const it = g.run(); let x = it.next(); let k = 0; while (!x.done && ++k < 100000) x = it.next(ag[x.value.side].decide(g, x.value)); } catch (e) { if (!(e instanceof G.GameOver)) throw e; }
  }
  T('F4.1|Blocks on the map begin and end', viol === 0 && n > 0, viol + ' bloques fuera de una localización'); }
// 4.4 Cajas de reclutamiento y de Mōri
T('F4.4|Each player has a Recruitment Box.', Array.isArray(g0.rec[0]) && Array.isArray(g0.rec[1]) && g0.rec[0].concat(g0.rec[1]).every(id => g0.blocks[id].loc === 'rec') && g0.rec[0].every(id => g0.blocks[id].side === 0) && g0.rec[1].every(id => g0.blocks[id].side === 1), 'cajas');
{ const g = new G(7); const before = [g.rec[0].length, g.rec[1].length]; const it = g.reinforcement(); let x = it.next(); while (!x.done) x = it.next(x.value.hand.slice(0, x.value.n));
  const ev = g.events.filter(e => e.t === 'reinforce'); T('F4.4|At the beginning of each week, new', ev.length === 2 && g.rec[0].length - before[0] === ev[0].blocks && g.rec[1].length - before[1] === ev[1].blocks && ev[0].blocks > 0, 'refuerzo semanal'); }
T('F4.4|The Ishida player also has a Mōri', g0.moriBox.length === 5 && g0.moriBox.every(id => g0.blocks[id].clan === 'Mori' && g0.blocks[id].side === 0), 'caja Mōri ' + g0.moriBox.length);
// 4.5 Capitales
T('F4.5|Two Locations, Kyoto and Edo, are capitals.', D.locs.filter(l => l.cap !== undefined).map(l => l.id).sort().join() === 'edo,kyoto', 'capitales');
T('F4.5|They begin the game affiliated with Ishida', LOC.kyoto.cap === 0 && LOC.edo.cap === 1 && g0.cube.kyoto === 0 && g0.cube.edo === 1, 'afiliación');
T('F4.5|Capitals are Resource Locations and provide a', !!LOC.kyoto.res && !!LOC.edo.res && g0.hasLeadership(0, 'kyoto') !== undefined && (() => { const g = new G(5); ['kyoto', 'edo'].forEach(l => g.stack[l].slice().forEach(id => g.removeFromStack(g.blocks[id]))); return g.hasLeadership(0, 'kyoto') === 'capital' && g.hasLeadership(1, 'edo') === 'capital' && g.hasLeadership(1, 'kyoto') === null; })(), 'liderazgo de capital');
console.log('pruebas_frase: ' + ok + ' bien, ' + bad + ' mal'); if (bad) process.exit(1);
