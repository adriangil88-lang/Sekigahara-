/* Oráculo independiente nº 4: INVARIANTES, DETERMINISMO y REPETICIÓN.
 * No mira reglas de combate concretas: comprueba que el estado del juego es siempre coherente (conservación de bloques y
 * cartas, castillos, cubos, discos), que una partida es reproducible exactamente desde semilla + respuestas (base de
 * Guardar/Continuar, Deshacer y Repetir turno del rival) y que ningún combate/estado imposible sobrevive al fin de un turno. */
const D = require('./data.js'), G = require('./engine.js');
const castles = D.locs.filter(l => l.castle !== undefined).map(l => l.id);
const LC = {}; D.locs.forEach(l => LC[l.id] = l);
function fp(g) {
  return JSON.stringify([g.blocks.map(b => b.loc + (b.moved ? 'm' : '') + (b.fresh ? 'f' : '') + (b.known ? 'k' : '')), g.hand.map(h => h.map(c => c.uid)), g.deck.map(h => h.map(c => c.uid)), g.disc.map(h => h.map(c => c.uid)),
    g.holder, g.cube, g.week, g.turn, g.first, g.rec, g.moriBox, g.events.length, g.disks]);
}
function mk() {
  const n = {}, bad = [], ex = {};
  const ok = (id, c, m) => { require('./indice/reg.js').rec('oracle_inv',id,!!c); n[id] = (n[id] || 0) + 1; if (!c) { bad.push(id); (ex[id] = ex[id] || []).push(m); } };
  const units = (g, loc, s) => g.stack[loc].filter(i => g.blocks[i].side === s).length + Object.keys(g.disks).filter(k => g.disks[k].alive && g.disks[k].loc === loc && g.disks[k].side === s).length;
  function check(g, q) {
    // I1 cada bloque en exactamente un sitio coherente con b.loc
    const where = {};
    const put = (i, w) => { where[i] = (where[i] || []).concat(w); };
    Object.keys(g.stack).forEach(l => g.stack[l].forEach(i => put(i, 'stack:' + l)));
    [0, 1].forEach(s => g.rec[s].forEach(i => put(i, 'rec')));
    g.moriBox.forEach(i => put(i, 'mori'));
    [0, 1].forEach(s => g.bag[s].forEach(i => put(i, 'bag')));
    [0, 1].forEach(s => g.dead[s].forEach(i => put(i, 'dead')));
    g.blocks.forEach(b => {
      const w = where[b.id] || [];
      const expect = D.locs.some(l => l.id === b.loc) ? 'stack:' + b.loc : b.loc;
      ok('I1', w.length === 1 && w[0] === expect, 'bloque ' + b.id + ' en ' + w + ' pero loc=' + b.loc);
    });
    ok('I1b', g.blocks.length === D.blocks.length, 'número de bloques');
    // I1c campos inmutables
    g.blocks.forEach(b => { const d = D.blocks[b.id]; ok('I1c', d.side === b.side && d.clan === b.clan && d.mon === b.mon && d.kind === b.kind, 'datos del bloque ' + b.id + ' alterados'); });
    // I1d bandos de cajas
    [0, 1].forEach(s => { g.rec[s].forEach(i => ok('I1d', g.blocks[i].side === s, 'caja de reclutamiento con bloque del otro bando')); g.bag[s].forEach(i => ok('I1d', g.blocks[i].side === s, 'bolsa con bloque ajeno')); g.dead[s].forEach(i => ok('I1d', g.blocks[i].side === s, 'muerto en cementerio ajeno')); });
    ok('I1e', g.moriBox.every(i => g.blocks[i].side === 0), 'caja Mōri con bloque no Ishida');
    // I2 cartas: 55 por bando, uids únicos
    if (g.phase !== 'battle') [0, 1].forEach(s => {
      const all = g.hand[s].concat(g.deck[s], g.disc[s]).map(c => c.uid);
      ok('I2', all.length === (g.cardTotal ? g.cardTotal[s] : 55) || all.length === 55, 'cartas del bando ' + s + ': ' + all.length);
      ok('I2b', new Set(all).size === all.length, 'carta duplicada en el bando ' + s);
      ok('I2c', g.hand[s].concat(g.deck[s], g.disc[s]).every(c => c.side === s), 'carta de otro bando en el mazo ' + s);
    });
    // I3 castillos: el titular es coherente con la presencia
    if (g.winner === null || g.winner === undefined || g.winner === false) castles.forEach(c => {
      const a = units(g, c, 0), b = units(g, c, 1), h = g.holder[c];
      ok('I3', h === 0 || h === 1 || h === null, 'titular inválido en ' + c);
      if (a > 0 && b === 0) ok('I3b', h === 0, 'castillo ' + c + ' ocupado solo por 0 pero titular ' + h);
      if (b > 0 && a === 0) ok('I3b', h === 1, 'castillo ' + c + ' ocupado solo por 1 pero titular ' + h);
      if (a === 0 && b === 0) ok('I3c', h === LC[c].castle, 'castillo vacío ' + c + ' no vuelve a su alineación natural (4.3): titular ' + h);
    });
    // I4 cubos
    Object.keys(g.cube).forEach(k => ok('I4', g.cube[k] === null || g.cube[k] === 0 || g.cube[k] === 1, 'cubo inválido ' + k));
    // I5 discos
    Object.keys(g.disks).forEach(k => { const d = g.disks[k]; ok('I5', !d.alive || LC[d.loc] !== undefined, 'disco ' + k + ' fuera del mapa'); });
    // I6 al empezar semana/turno no quedan combates imposibles: lugares con unidades de ambos bandos solo si castillo (asedio) o disco
    if (q.kind === 'bid' || q.kind === 'first' || q.kind === 'discardHalf') {
      D.locs.forEach(l => { if (units(g, l.id, 0) > 0 && units(g, l.id, 1) > 0) ok('I6', l.castle !== undefined, 'fuerzas enemigas conviviendo fuera de un castillo en ' + l.id); });
    }
    // I7 pila ≤ nº máximo razonable y bloques en el mismo lugar de un solo bando salvo castillos
    // I8 manos no negativas y robos coherentes
    [0, 1].forEach(s => ok('I8', g.hand[s].length >= 0 && g.hand[s].length <= 55, 'mano ' + s));
    ok('I9', g.week >= 0 && g.week <= 8, 'semana ' + g.week);
  }
  return { check, n, bad, ex, ok };
}
module.exports = { mk, fp };
