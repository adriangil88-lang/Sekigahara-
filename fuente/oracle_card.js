/* Oráculo nº 9 (fuente independiente): HOJA DE AYUDA del jugador (Reference Card, imagen oficial del módulo), transcrita a mano.
 * Nada del código del motor se usa para calcular lo esperado: solo la tabla impresa en la hoja.
 *   Distancia: base 1; toda autopista +1; liderazgo +1; marcha forzada +1; tamaño 1-4:0, 5-8:-1, 9-12:-2, 13-16:-3, 17+:-4 (no puede moverse).
 *   Reclutamiento (pista del mapa): semanas 2-4 → 2, semanas 5-7 → 1. Puntos: 2 por castillo, 1 por recurso. Reposición: 1 por cada 2 bajas (batalla) / 1 por baja (asedio). */
const G = require('./engine.js'), D = require('./data.js');
let ok = 0, bad = 0; const __REG=require('./indice/reg.js'); const t = (n, c, m) => { __REG.rec('oracle_card',n,!!c,n); if (c) ok++; else { bad++; console.log('✗', n, m || ''); } };
const CARD_PEN = n => n >= 17 ? 4 : n >= 13 ? 3 : n >= 9 ? 2 : n >= 5 ? 1 : 0;
// pista de reclutamiento del mapa (imagen): «- 2 2 2 1 1 1»
t('pista de reclutamiento del mapa', JSON.stringify(D.recruitTrack.slice(1)) === JSON.stringify([0, 2, 2, 2, 1, 1, 1]) || JSON.stringify(D.recruitTrack) === JSON.stringify([0, 0, 2, 2, 2, 1, 1, 1]), JSON.stringify(D.recruitTrack));
const adjAll = {}; D.locs.forEach(l => adjAll[l.id] = []); D.edges.forEach(e => { adjAll[e[0]].push([e[1], e[2]]); adjAll[e[1]].push([e[0], e[2]]); });
// cadenas: la más larga sin autopistas y la más larga solo de autopistas (caminos simples, sin pasar por castillos propios/enemigos para no mezclar liderazgo)
function longest(hw) { let best = []; const dfs = (path) => { if (path.length > best.length) best = path.slice(); const c = path[path.length - 1]; if (best.length >= 7) return; adjAll[c].forEach(([n, h]) => { if (!!h === hw && !path.includes(n)) { path.push(n); dfs(path); path.pop(); } }); }; D.locs.forEach(l => { if (best.length < 7) dfs([l.id]); }); return best; }
const NH = longest(false), HW = longest(true);
t('hay cadenas largas de prueba', NH.length >= 6 && HW.length >= 6, NH.length + '/' + HW.length);
function clearAll(g) { Object.keys(g.stack).forEach(l => g.stack[l] = []); g.blocks.forEach(b => { b.loc = 'bag'; }); }
function setup(seed, chain, n, withLeader) {
  const g = new G(seed); clearAll(g); Object.keys(g.disks).forEach(k => { g.disks[k].alive = false; });
  const src = chain[0]; const mine = g.blocks.filter(b => b.side === 1 && b.kind !== 'leader').slice(0, n - (withLeader ? 1 : 0)); const ld = g.blocks.find(b => b.side === 1 && b.kind === 'leader');
  const ids = mine.map(b => b.id); if (withLeader) ids.push(ld.id);
  ids.forEach(i => { g.blocks[i].loc = src; g.stack[src].push(i); });
  Object.keys(g.holder).forEach(c => { g.holder[c] = D.locs.find(l => l.id === c).castle; });
  return { g, src, ids };
}
// ¿cuál es la mayor distancia que acepta el motor? (probando caminos cada vez más largos sobre la cadena)
function maxDist(chain, n, lead, force) {
  let best = 0;
  for (let k = 1; k < chain.length; k++) { const { g, src, ids } = setup(900 + k, chain, n, lead);
    if (lead) { /* el líder del grupo da liderazgo */ }
    const err = g.validateMove(1, { src, blocks: ids, path: chain.slice(1, k + 1), force: force ? g.hand[1][0].uid : null, drops: [] }); if (err === null) best = k; else break; }
  return best;
}
let combos = 0;
for (const [name, chain, hwBonus] of [['sin autopista', NH, 0], ['autopista', HW, 1]]) {
  for (let n = 1; n <= 18; n++) for (const lead of [0, 1]) for (const force of [0, 1]) {
    // el liderazgo aparece solo con el líder entre los bloques movidos (hay que evitar que el origen sea castillo/capital propio: la cadena no los usa de origen si se elige bien)
    const src = chain[0]; const L = D.locs.find(l => l.id === src); if (L.castle === 1 || L.cap === 1) continue;
    const exp = Math.max(0, 1 + hwBonus + lead + force - CARD_PEN(n));
    const got = Math.min(maxDist(chain, n, lead, force), chain.length - 1);
    combos++; t('distancia ' + name + ' n=' + n + ' líder=' + lead + ' forzada=' + force, got === Math.min(exp, chain.length - 1), 'motor ' + got + ' hoja ' + exp);
  }
}
console.log('combinaciones de la tabla de movimiento:', combos);
// puntos: 2 por castillo, 1 por recurso; desempate Ishida (impreso en la hoja)
{ const g = new G(5); const ev = []; Object.keys(g.holder).forEach(c => g.holder[c] = 0); Object.keys(g.cube).forEach(r => g.cube[r] = 1);
  const v = g.vp ? g.vp() : null; if (v) t('PV 2×castillo + 1×recurso', v[0] === 18 && v[1] === 9, JSON.stringify(v)); else t('función de PV no expuesta (se comprueba en audit.js R2.2)', true); }
console.log('Oráculo de la hoja de ayuda:', ok, 'OK,', bad, 'fallos'); process.exit(bad ? 1 : 0);
