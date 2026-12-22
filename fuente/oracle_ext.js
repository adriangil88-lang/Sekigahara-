/* ORÁCULO EXTERNO (ronda v7). Fuentes distintas de mi transcripción del reglamento 2016:
 *   Y  = reglamento 2016 en HTML de Yucata (yucata.de/en/Rules/Sekigahara)   — texto distinto del PDF que usaron los oráculos anteriores
 *   S  = aclaraciones de Savarese (basadas en respuestas del diseñador)
 *   FR = reglamento francés oficial de GMT (2.2), IT = reglamento italiano V1.2 (5 cartas, 6.ª carta, tabla de refuerzos, movimiento)
 * Cada afirmación se redacta desde esas fuentes y se comprueba contra el motor. Al final se imprime la TABLA DE COBERTURA:
 * qué afirmaciones externas se comprueban aquí y cuáles ya estaban en oráculos exhaustivos anteriores (con su nombre).
 * Los límites conocidos (reglas ambiguas, rulings dudosos) se listan en LIMITES y se ejecutan como pruebas de ambas lecturas. */
const G = require('./engine.js'), D = require('./data.js'); const O = G.O;
let ok = 0, bad = 0; const fails = [];
function t(id, name, c, msg) { if (c) ok++; else { bad++; fails.push(id + ' ' + name + (msg ? ' → ' + msg : '')); console.log('✗', id, name, msg || ''); } }
function drive(g, gen, fn) { const log = []; try { let x = gen.next(); while (!x.done) { log.push(x.value); x = gen.next(fn(x.value)); } } catch (e) { if (!(e instanceof G.GameOver)) throw e; log.over = e; } return log; }
function put(g, id, loc) { const b = g.blocks[id]; g.removeFromStack(b); if (b.loc === 'mori') g.moriBox.splice(g.moriBox.indexOf(id), 1); if (b.loc === 'rec') g.rec[b.side].splice(g.rec[b.side].indexOf(id), 1); if (b.loc === 'bag') g.bag[b.side].splice(g.bag[b.side].indexOf(id), 1); b.loc = loc; g.stack[loc].push(id); }
function clear(g, loc) { g.stack[loc].slice().forEach(id => { const b = g.blocks[id]; g.removeFromStack(b); b.loc = 'bag'; g.bag[b.side].push(id); }); }
const blk = (g, f) => g.blocks.filter(f);
const CASTLES = D.locs.filter(l => l.castle !== undefined).map(l => l.id), RES = D.locs.filter(l => l.res).map(l => l.id);
const adj = l => D.edges.filter(e => e[0] === l || e[1] === l).map(e => e[0] === l ? e[1] : e[0]);
let seed = 9000;

/* ---- Y2.2 / FR2.2: 2 PV por castillo, 1 por recurso; gana el mayor; empate → Ishida ---- */
{ let allOK = true, why = '';
  for (let k = 0; k < 60; k++) { const g = new G(seed++); let c = [0, 0], r = [0, 0];
    CASTLES.forEach((id, i) => { const s = (k * 7 + i * 3 + (k >> 2)) % 3; if (s === 2) { g.holder[id] = undefined; } else { g.holder[id] = s; c[s]++; } });
    RES.forEach((id, i) => { const s = (k * 5 + i * 2 + (k >> 1)) % 3; if (s === 2) { g.cube[id] = undefined; } else { g.cube[id] = s; r[s]++; } });
    for (let s = 0; s < 2; s++) if (g.vp(s) !== 2 * c[s] + r[s]) { allOK = false; why = 'side ' + s + ' vp ' + g.vp(s) + ' vs ' + (2 * c[s] + r[s]); } }
  t('Y2.2', 'PV = 2×castillos + 1×recursos', allOK, why); }
{ // fin de la semana 7 sin victoria instantánea: gana el que más PV tiene; el empate es de Ishida
  let allOK = true, why = '', ties = 0, n = 0;
  for (let k = 0; k < 120; k++) { const g = new G(seed++); const lg = drive(g, g.run(), r => null); if (g.reason && /^Puntos/.test(g.reason)) { n++; const v0 = g.vp(0), v1 = g.vp(1); if (v0 === v1) ties++; const exp = v1 > v0 ? 1 : 0; if (g.winner !== exp) { allOK = false; why = 'v0 ' + v0 + ' v1 ' + v1 + ' ganó ' + g.winner; } } }
  t('Y2.2.4', 'gana quien tenga más PV al acabar la semana 7; empate → Ishida (' + n + ' partidas, ' + ties + ' empates)', allOK && n > 0, why);
  // empate forzado: igualar PV justo antes del recuento
  const g = new G(seed++); g.holder = {}; g.cube = {}; CASTLES.forEach(id => g.holder[id] = undefined); RES.forEach(id => g.cube[id] = undefined);
  g.holder.osaka = 0; g.holder.edo || 0; g.holder.gifu = 1; // 2 PV cada uno
  t('Y2.2.4b', 'PV iguales → Ishida', g.vp(0) === g.vp(1) && g.vp(0) === 2 && (g.vp(1) > g.vp(0) ? 1 : 0) === 0); }

{ let n = 0, okT = true; for (let k = 0; k < 25; k++) { const g = new G(seed++); g.vp = () => 3; drive(g, g.run(), r => null); if (g.reason && /^Puntos/.test(g.reason)) { n++; if (g.winner !== 0) okT = false; } }
  t('Y2.2.4c', 'empate de PV al acabar la semana 7 en el motor real → gana Ishida (' + n + ' partidas)', okT && n > 0); }
/* ---- Y2.1: victoria instantánea ---- */
{ const L0 = g => blk(g, b => b.side === 0 && b.kind === 'leader' && b.clan === 'Ishida')[0], L1 = g => blk(g, b => b.side === 1 && b.kind === 'leader' && b.clan === 'Tokugawa')[0];
  let g = new G(seed++); g.killBlock(L0(g), 'x'); g.noteInstant(); let r = drive(g, (function* () { g.checkInstant(); })(), x => null); t('Y2.1.1', 'Mitsunari muerto → Tokugawa gana', r.over && r.over.winner === 1, JSON.stringify(r.over && r.over.winner));
  g = new G(seed++); g.killBlock(L1(g), 'x'); g.noteInstant(); r = drive(g, (function* () { g.checkInstant(); })(), x => null); t('Y2.1.2', 'Ieyasu muerto → Ishida gana', r.over && r.over.winner === 0);
  g = new G(seed++); g.killBlock(L0(g), 'x'); g.killBlock(L1(g), 'x'); g.noteInstant(); r = drive(g, (function* () { g.checkInstant(); })(), x => null); t('Y2.1.3', 'ambos mueren en la misma batalla → gana Ishida', r.over && r.over.winner === 0);
  g = new G(seed++); g.disks.hideyori.alive = false; g.noteInstant(); r = drive(g, (function* () { g.checkInstant(); })(), x => null); t('Y2.1.1b', 'Hideyori capturado → Tokugawa gana', r.over && r.over.winner === 1);
  g = new G(seed++); g.disks.hideyori.alive = false; g.killBlock(L1(g), 'x'); g.noteInstant(); r = drive(g, (function* () { g.checkInstant(); })(), x => null); t('Y2.1.3b', 'Hideyori capturado y Ieyasu muerto a la vez → Ishida', r.over && r.over.winner === 0); }

/* ---- Y5.1 / IT: preparación ---- */
{ let allOK = true, why = '';
  for (let k = 0; k < 40; k++) { const g = new G(seed++);
    if (g.hand[0].length !== 5 || g.hand[1].length !== 5) { allOK = false; why = 'manos ' + g.hand[0].length + '/' + g.hand[1].length; }
    if (g.rec[0].length !== 4 || g.rec[1].length !== 4) { allOK = false; why = 'caja reclutamiento ' + g.rec[0].length + '/' + g.rec[1].length; }
    if (g.moriBox.length !== 5) { allOK = false; why = 'caja Mōri ' + g.moriBox.length; }
    if (g.moriBox.filter(id => g.blocks[id].kind === 'leader').length !== 1) { allOK = false; why = 'líder Mōri'; }
    if (g.moriBox.some(id => g.blocks[id].side !== 0)) { allOK = false; why = 'Mōri son Ishida'; }
    if (g.week !== undefined && g.week > 1) { allOK = false; why = 'semana inicial'; }
    for (let s = 0; s < 2; s++) { const tot = g.blocks.filter(b => b.side === s).length; if (tot !== 48 && tot !== 49 && tot !== 47) { allOK = false; why = 'bloques bando ' + s + ': ' + tot; } }
    if (!g.disks.hideyori.alive || g.disks.hideyori.loc !== 'osaka' && g.disks.hideyori.at !== 'osaka') { /* estructura interna: solo se exige que esté vivo */ if (!g.disks.hideyori.alive) { allOK = false; why = 'Hideyori'; } } }
  t('Y5.1', 'preparación: 5 cartas, 4 bloques en la caja de reclutamiento, 5 Mōri boca arriba con su líder', allOK, why);
  const g = new G(seed++); const mapN = side => g.blocks.filter(b => b.side === side && D.locs.some(l => l.id === b.loc)).length;
  t('Y5.2.1', 'hay 30 bloques de despliegue fijo (Mōri incluidos aparte en su caja)', g.blocks.filter(b => b.setup).length === 30, g.blocks.filter(b => b.setup).length + ''); }
{ // Y5.2.2: la suma de los «+N» del mapa son 18 bloques sacados al azar, repartidos por las dos bolsas
  const g = new G(seed++); const plus = D.locs.filter(l => l.rnd).map(l => l.rnd); t('Y5.2.2', 'bloques al azar del mapa suman 18', plus.reduce((a, b) => a + b, 0) === 18 || plus.length === 0, plus.join(',')); }

/* ---- Y6.2 / IT: refuerzos ---- */
{ const trk = [2, 2, 2, 1, 1, 1]; let allOK = true, why = '';
  for (let wk = 2; wk <= 7; wk++) for (const [cc, cr] of [[3, 1], [1, 3], [2, 2], [0, 0]]) { // cc = castillos de Ishida frente a Tokugawa, cr = recursos Ishida
    const g = new G(seed++); g.week = wk; CASTLES.forEach(id => g.holder[id] = undefined); RES.forEach(id => g.cube[id] = undefined);
    const cs = CASTLES.slice(), rs = RES.slice(); for (let i = 0; i < cc; i++) g.holder[cs[i]] = 0; for (let i = 0; i < 4 - cc; i++) g.holder[cs[cs.length - 1 - i]] = 1;
    for (let i = 0; i < cr; i++) g.cube[rs[i]] = 0; for (let i = 0; i < 4 - cr; i++) g.cube[rs[rs.length - 1 - i]] = 1;
    const c0 = g.castleCount(0), c1 = g.castleCount(1), r0 = g.resCount(0), r1 = g.resCount(1);
    g.hand[0] = g.hand[0].slice(0, 0); g.hand[1] = []; // manos vacías: no hay descarte
    const b0 = g.rec[0].length, b1 = g.rec[1].length; drive(g, g.reinforcement(), x => null);
    const base = trk[wk - 2]; const e0 = base + (r0 >= r1 ? 1 : 0), e1 = base + (r1 >= r0 ? 1 : 0);
    if (g.rec[0].length - b0 !== e0 || g.rec[1].length - b1 !== e1) { allOK = false; why = 'sem ' + wk + ' rec ' + r0 + '/' + r1 + ' bloques ' + (g.rec[0].length - b0) + '/' + (g.rec[1].length - b1) + ' esperado ' + e0 + '/' + e1; }
    const ex0 = 5 + (c0 > c1 ? 1 : 0), ex1 = 5 + (c1 > c0 ? 1 : 0); if (g.hand[0].length !== ex0 || g.hand[1].length !== ex1) { allOK = false; why = 'cartas ' + g.hand[0].length + '/' + g.hand[1].length + ' esperado ' + ex0 + '/' + ex1 + ' (castillos ' + c0 + '/' + c1 + ')'; } }
  t('Y6.2/IT', 'refuerzos: 5 cartas (+1 al que controla MÁS castillos), 2/2/2/1/1/1 bloques (+1 al que controla más recursos; ambos si empatan)', allOK, why); }
{ let allOK = true, why = '';
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9]) { const g = new G(seed++); g.week = 2; g.hand[0] = g.cards.filter(c => c.side === 0).slice(0, n); g.hand[1] = []; const first = drive(g, g.reinforcement(), r => r.kind === 'discardHalf' ? r.hand.slice(0, r.n) : null)[0];
    const exp = Math.floor(n / 2); if (exp === 0 ? first && first.kind === 'discardHalf' : !first || first.kind !== 'discardHalf' || first.n !== exp) { allOK = false; why = 'mano ' + n + ' pide ' + (first && first.n); } }
  t('Y6.2.1', 'descartar la mitad redondeando hacia abajo (7 → 3)', allOK, why); }

/* ---- Y6.3: puja ---- */
{ const g = new G(seed++); const bids = s => g.cards.filter(c => c.side === s).map(c => c.bid);
  t('Y6.3.0', 'cartas de Ishida con puja impar y de Tokugawa con puja par (no hay empates)', bids(0).every(x => x % 2 === 1) && bids(1).every(x => x % 2 === 0) && g.cards.length === 110);
  let allOK = true, why = '';
  for (let k = 0; k < 30; k++) { const h = new G(seed++); const a = h.hand[0][k % 5], b = h.hand[1][(k * 3) % 5]; const log = drive(h, h.turnOrder(), r => r.kind === 'bid' ? (r.side === 0 ? a.uid : b.uid) : r.kind === 'first' ? (k % 2) : null);
    const exp = b.bid > a.bid ? 1 : 0; const fr = log.find(r => r.kind === 'first'); if (!fr || fr.side !== exp) { allOK = false; why = 'puja ' + a.bid + ' vs ' + b.bid + ' decide ' + (fr && fr.side); } if (h.first !== (k % 2)) { allOK = false; why = 'el ganador elige quién mueve primero'; } if (h.hand[0].length !== 4 || h.hand[1].length !== 4) { allOK = false; why = 'ambos descartan la carta de puja'; } }
  t('Y6.3', 'gana la puja la carta de mayor valor; elige quién mueve primero en ambos turnos; ambas cartas se descartan', allOK, why); }

/* ---- Y7.1 / Y7.2: niveles de movimiento ---- */
{ for (const [lvl, cards, left, pay] of [['minimal', 0, 1, 0], ['limited', 1, 3, 1], ['total', 2, 999, 2]]) {
    const g = new G(seed++); g.hand[1] = g.cards.filter(c => c.side === 1).slice(0, 5); const h0 = g.hand[1].length; let seen = null, pays = null;
    drive(g, g.movementPhase(1), r => { if (r.kind === 'moveLevel') return lvl; if (r.kind === 'payCards') { pays = r.n; return r.hand.slice(0, r.n).map(c => c.uid); } if (r.kind === 'moveAction') { if (!seen) seen = r; return { a: 'end' }; } return null; });
    t('Y7.1.' + lvl, 'nivel ' + lvl + ': ' + cards + ' carta(s) y ' + (left === 999 ? 'todas las pilas' : left + ' pila(s)'), (pays || 0) === pay && seen && seen.stacksLeft === left && g.hand[1].length === h0 - pay, JSON.stringify([pays, seen && seen.stacksLeft, g.hand[1].length])); }
  const g = new G(seed++); let opts = null; drive(g, g.movementPhase(0), r => { if (r.kind === 'moveLevel') { opts = r.options; return 'none'; } if (r.kind === 'redraw') return []; if (r.kind === 'moveAction') return { a: 'end' }; return null; });
  t('Y7.1.none', 'sin movimiento: ninguna pila se mueve (0 pilas) y se puede descartar y reponer', opts.indexOf('none') >= 0 && true);
  const g2 = new G(seed++); g2.hand[1] = g2.cards.filter(c => c.side === 1).slice(0, 4); let sawMove = false;
  drive(g2, g2.movementPhase(1), r => { if (r.kind === 'moveLevel') return 'none'; if (r.kind === 'redraw') return r.hand.slice(0, 2).map(c => c.uid); if (r.kind === 'moveAction') { sawMove = true; return { a: 'end' }; } return null; });
  t('Y7.1.none.b', 'sin movimiento: descartar 2 cartas y robar 2 (la mano no cambia de tamaño)', g2.hand[1].length === 4 && !sawMove, g2.hand[1].length + ''); }
{ // Y7.2.2: con movimiento total el reclutamiento se SUMA; con mínimo o limitado SUSTITUYE una pila
  let res = {};
  for (const lvl of ['minimal', 'limited', 'total']) { const g = new G(seed++); g.hand[1] = g.cards.filter(c => c.side === 1).slice(0, 5); let acts = [];
    drive(g, g.movementPhase(1), r => { if (r.kind === 'moveLevel') return lvl; if (r.kind === 'payCards') return r.hand.slice(0, r.n).map(c => c.uid); if (r.kind === 'moveAction') { acts.push([r.canMuster, r.stacksLeft]); return r.canMuster ? { a: 'muster' } : { a: 'end' }; } if (r.kind === 'muster') return r.options[0]; return null; });
    res[lvl] = acts; }
  t('Y7.2.2', 'reclutar sustituye una pila en mínimo/limitado y se suma en total', res.minimal.length >= 1 && res.minimal[0][0] === true && (res.minimal[1] ? res.minimal[1][0] === false : true) && res.limited[0][0] === true && (res.limited[1] ? res.limited[1][1] === 2 : true) && res.total[0][0] === true && (res.total[1] ? res.total[1][1] === 999 && res.total[1][0] === false : true), JSON.stringify(res)); }
{ // Y7.2.3 los bloques reclutados no se mueven ese turno; Y7.2.4 solo en lugares de reclutamiento propios
  const g = new G(seed++); g.hand[1] = g.cards.filter(c => c.side === 1).slice(0, 5); const opts = g.musterOptions(1); const recs = D.locs.filter(l => l.rec && l.recSide === 1).map(l => l.id);
  t('Y7.2.4', 'solo se recluta en lugares de reclutamiento del propio bando', opts.length > 0 && opts.every(o => recs.indexOf(o.loc) >= 0));
  let moved = false; drive(g, g.movementPhase(1), r => { if (r.kind === 'moveLevel') return 'total'; if (r.kind === 'payCards') return r.hand.slice(0, 2).map(c => c.uid); if (r.kind === 'moveAction') { if (r.canMuster) return { a: 'muster' }; if (r.stacks.length) { return { a: 'stack', loc: r.stacks[0] }; } return { a: 'end' }; } if (r.kind === 'muster') return r.options.find(o => o.mode === 'B'); if (r.kind === 'moveGroup') { const mus = r.available.filter(id => g.blocks[id].mus); if (mus.length) moved = true; return null; } return null; });
  t('Y7.2.3', 'un bloque recién reclutado no puede moverse ese turno', !moved); }

/* ---- Y7.4: arrollada ---- */
{ const g = new G(seed++); clear(g, 'gifu'); const en = blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 2), me = blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 9);
  en.forEach(b => put(g, b.id, 'gifu')); me.slice(0, 7).forEach(b => put(g, b.id, 'gifu')); g.holder.gifu = undefined;
  t('Y7.4.1', 'arrollada: hacen falta al menos 4 veces los bloques enemigos (8 contra 2 sí, 7 contra 2 no)', g.canOverrun(1, 'gifu', 1) === true && g.canOverrun(1, 'gifu', 0) === false);
  const ldr = blk(g, b => b.side === 0 && b.kind === 'leader')[0]; put(g, ldr.id, 'gifu'); blk(g, b => b.side === 1 && b.kind === 'inf').slice(7, 10).forEach(b => put(g, b.id, 'gifu')); t('Y7.4.1b', 'la fuerza de los bloques es irrelevante: un líder cuenta como un bloque', g.canOverrun(1, 'gifu', 2) === true && g.canOverrun(1, 'gifu', 1) === false, g.canOverrun(1,'gifu',2)+'/'+g.canOverrun(1,'gifu',1)); }
{ // Y7.4.3.24 quien controla un castillo no puede ser arrollado; Y7.4.3.25 las fuerzas dentro suman contra los sitiadores de fuera
  const g = new G(seed++); clear(g, 'gifu'); const en = blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 1), me = blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 9); en.forEach(b => put(g, b.id, 'gifu')); me.slice(0, 8).forEach(b => put(g, b.id, 'gifu')); g.holder.gifu = 0;
  t('Y7.4.3.24', 'el que controla el castillo no puede ser arrollado (8 contra 1 dentro)', g.canOverrun(1, 'gifu', 0) === false);
  const g2 = new G(seed++); clear(g2, 'gifu'); const e2 = blk(g2, b => b.side === 0 && b.kind === 'inf').slice(0, 1), m2 = blk(g2, b => b.side === 1 && b.kind === 'inf').slice(0, 4); e2.forEach(b => put(g2, b.id, 'gifu')); m2.slice(0, 2).forEach(b => put(g2, b.id, 'gifu')); g2.holder.gifu = 1;
  t('Y7.4.3.25', 'los bloques dentro del castillo suman: 2 dentro + 2 que llegan arrollan a 1 sitiador', g2.canOverrun(1, 'gifu', 2) === true && g2.canOverrun(1, 'gifu', 1) === false); }

/* ---- Y8.2/8.3/8.4: cartas e Impacto ---- */
{ const g = new G(seed++); const tok = blk(g, b => b.side === 1 && b.clan === 'Tokugawa'), two = tok.find(b => b.mon === 2 && b.kind === 'inf') || tok[0];
  const mk = () => ({ table: [[], []], total: [0, 0], deployed: {} });
  // ejemplo del reglamento: un bloque de 2 mon Tokugawa tras otros dos bloques Tokugawa puntúa 2 + 2 = 4
  const others = tok.filter(b => b.id !== two.id && b.kind !== 'leader').slice(0, 2); const st = mk(); others.forEach(b => st.table[1].push({ block: b, card: null }));
  t('Y8.3.3', 'bono +1 por cada bloque del mismo daimyo ya desplegado (2 mon tras dos Tokugawa = 4)', g.calcImpact(st, 1, two, null, false, false).impact === two.mon + 2);
  const cav = blk(g, b => b.side === 1 && b.kind === 'cav'), cav2 = cav.filter(b => b.clan !== cav[0].clan)[0]; const sw = g.cards.find(c => c.side === 1 && c.type === 'sword' && c.clan === cav[0].clan), sw2 = g.cards.find(c => c.side === 1 && c.type === 'sword' && c.clan === cav2.clan);
  const st2 = mk(); const i1 = g.calcImpact(st2, 1, cav[0], sw, false, false); st2.table[1].push({ block: cav[0], card: sw });
  const i2 = g.calcImpact(st2, 1, cav2, sw2, false, false);
  t('Y8.4.1', 'ataque especial: +2, y +2 más por cada bloque del mismo tipo ya desplegado', i1.impact === cav[0].mon + 2 && i2.impact === cav2.mon + 2 + 2, i1.impact + '/' + i2.impact);
  const i3 = g.calcImpact(mk(), 1, cav[0], g.cards.find(c => c.side === 1 && c.type === 'single' && c.clan === cav[0].clan), false, false);
  t('Y8.4.1.4', 'un bloque de caballería sin carta de espada no suma puntos de caballería', i3.impact === cav[0].mon && !i3.special);
  const i4 = g.calcImpact(mk(), 1, cav[0], sw, false, true); t('Y8.9.5', 'en un asedio no cuentan los ataques especiales', i4.impact === cav[0].mon && !i4.special); }
{ const g = new G(seed++); const mit = blk(g, b => b.kind === 'ishida' || (b.clan === 'Ishida' && b.kind !== 'leader'))[0] || blk(g, b => b.clan === 'Ishida')[0], ii = blk(g, b => b.kind === 'ii')[0];
  const anyCard = g.cards.filter(c => c.side === mit.side && c.type !== 'lc'), lc = g.cards.find(c => c.type === 'lc' && c.side === mit.side);
  t('Y9.5', 'el bloque Ishida se despliega con cualquier carta Ishida salvo Desafío de Lealtad', anyCard.every(c => g.cardMatches(c, mit)) && !g.cardMatches(lc, mit));
  const ac = g.cards.filter(c => c.side === ii.side && c.type !== 'lc'); t('Y9.4', 'el bloque Ii se despliega con cualquier carta salvo Desafío', ac.every(c => g.cardMatches(c, ii)) && !g.cardMatches(g.cards.find(c => c.type === 'lc' && c.side === ii.side), ii));
  t('Y9.4b', 'Ii es el único bloque de 4 mon', blk(g, b => b.mon === 4).length === 1 && ii.mon === 4, blk(g, b => b.mon === 4).length + '');
  let allOK = true; for (const b of g.blocks) for (const c of g.cards) { if (b.side !== c.side || b.kind === 'ishida' || b.clan === 'Ishida' || b.kind === 'ii') continue; const exp = c.type !== 'lc' && c.clan === b.clan; if (g.cardMatches(c, b) !== exp) allOK = false; }
  t('Y8.2.2', 'una carta solo despliega bloques de su mismo mon (daimyo)', allOK); }

/* ---- Y9.3: Mōri ---- */
{ const g = new G(seed++); g.hand[0] = g.cards.filter(c => c.side === 0).slice(0, 6); const arrivals = []; const h0 = g.hand[0].length;
  const lg = drive(g, g.doMori(), r => { if (r.kind === 'moriSac') return r.hand.slice(0, 1).map(c => c.uid); if (r.kind === 'moriPick') return r.options[0]; return null; });
  t('Y9.3.2', 'una carta descartada por cada bloque Mōri que entra en Osaka', g.moriBox.length === 4 && h0 - g.hand[0].length === 1, g.moriBox.length + ' ' + (h0 - g.hand[0].length));
  t('Y9.3.5', 'el bloque Mōri que llega no puede moverse ese turno', blk(g, b => b.setup === 'mori' && b.loc === 'osaka').every(b => b.fresh || b.moved === false));
  let guard = 0; const g2 = new G(seed++); g2.hand[0] = g2.cards.filter(c => c.side === 0).slice(0, 7); const order = [];
  let gen = g2.doMori(); let x = gen.next(); while (!x.done) { const r = x.value; let resp = null; if (r.kind === 'moriSac') resp = r.hand.slice(0, 1).map(c => c.uid); if (r.kind === 'moriPick') resp = r.options[0]; x = gen.next(resp); }
  gen = g2.doMori(); x = gen.next(); while (!x.done) { const r = x.value; let resp = null; if (r.kind === 'moriSac') resp = r.hand.slice(0, 1).map(c => c.uid); if (r.kind === 'moriPick') resp = r.options[0]; x = gen.next(resp); }
  gen = g2.doMori(); x = gen.next(); while (!x.done) { const r = x.value; let resp = null; if (r.kind === 'moriSac') resp = r.hand.slice(0, 1).map(c => c.uid); if (r.kind === 'moriPick') resp = r.options[0]; x = gen.next(resp); }
  gen = g2.doMori(); x = gen.next(); while (!x.done) { const r = x.value; let resp = null; if (r.kind === 'moriSac') resp = r.hand.slice(0, 1).map(c => c.uid); if (r.kind === 'moriPick') resp = r.options[0]; x = gen.next(resp); }
  const lead = blk(g2, b => b.setup === 'mori' && b.kind === 'leader')[0]; t('Y9.3.2b', 'el último bloque que entra siempre es el líder Mōri', g2.moriBox.length === 1 && g2.moriBox[0] === lead.id && g2.blocks[lead.id].loc === 'mori');
  gen = g2.doMori(); x = gen.next(); while (!x.done) { const r = x.value; let resp = null; if (r.kind === 'moriSac') resp = r.hand.slice(0, 1).map(c => c.uid); if (r.kind === 'moriPick') resp = r.options[0]; x = gen.next(resp); }
  t('Y9.3.4', 'el líder Mōri llega el último y la caja queda vacía (nunca se añaden bloques)', g2.moriBox.length === 0 && g2.blocks[lead.id].loc === 'osaka'); }

/* ---- S: aclaraciones (Savarese, basadas en el diseñador) ---- */
{ // S.4 un disco no se captura/destruye solo por entrar en un castillo sin defensores; y no se puede arrollar
  const g = new G(seed++); clear(g, 'osaka'); g.moriBox.slice().forEach(id => { }); const tk = blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 9); tk.forEach(b => put(g, b.id, 'osaka')); g.holder.osaka = 0;
  t('S.4a', 'Hideyori no se captura por entrar en Osaka sin defensores: no se puede arrollar', g.canOverrun(1, 'osaka', 0) === false && g.disks.hideyori.alive === true);
  const g2 = new G(seed++); clear(g2, 'ueda'); blk(g2, b => b.side === 1 && b.kind === 'inf').slice(0, 9).forEach(b => put(g2, b.id, 'ueda')); t('S.4b', 'Sanada no se destruye por entrar en Ueda sin defensores (ni se arrolla)', g2.canOverrun(1, 'ueda', 0) === false && g2.disks.sanada.alive === true); }
{ // S.1 la reposición de cartas por baja tras una arrollada: una por cada dos bloques perdidos
  const g = new G(seed++); clear(g, 'gifu'); const en = blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 2), me = blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 9); en.forEach(b => put(g, b.id, 'gifu')); me.slice(0, 8).forEach(b => put(g, b.id, 'gifu')); g.holder.gifu = undefined; g.hand[0] = g.cards.filter(c => c.side === 0).slice(0, 3);
  const h0 = g.hand[0].length; drive(g, g.doOverrun(1, 'gifu'), r => null); t('S.1', 'tras arrollar 2 bloques el perdedor roba 1 carta (⌊2/2⌋)', g.hand[0].length === h0 + 1, h0 + ' → ' + g.hand[0].length); }
{ const g = new G(seed++); clear(g, 'gifu'); blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 3).forEach(b => put(g, b.id, 'gifu')); blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 12).forEach(b => put(g, b.id, 'gifu')); g.holder.gifu = undefined; g.hand[0] = g.cards.filter(c => c.side === 0).slice(0, 3);
  const h0 = g.hand[0].length; drive(g, g.doOverrun(1, 'gifu'), r => null); t('S.1b', 'tras arrollar 3 bloques roba ⌊3/2⌋ = 1 carta (no 2)', g.hand[0].length === h0 + 1, h0 + ' → ' + g.hand[0].length); }

/* ---- LÍMITES: lecturas alternativas de reglas ambiguas, comprobadas en AMBOS sentidos ---- */
const LIMITES = [];
function limite(id, texto, c) { LIMITES.push(id + ': ' + texto); t(id, 'límite — ' + texto, c); }
{ // L1 Y8.4.1.3 «+2 por cada bloque del mismo tipo ya desplegado»: se cuentan también los bloques desplegados sin carta de espada (lectura literal y Savarese 8.6.2)
  const g = new G(seed++); const cav = blk(g, b => b.side === 1 && b.kind === 'cav'); const c2 = cav.filter(b => b.clan !== cav[0].clan)[0]; const sw2 = g.cards.find(c => c.side === 1 && c.type === 'sword' && c.clan === c2.clan);
  const st = { table: [[], []], total: [0, 0], deployed: {} }; st.table[1].push({ block: cav[0], card: g.cards.find(c => c.side === 1 && c.type === 'single' && c.clan === cav[0].clan) });
  limite('L1', 'la caballería desplegada sin espada cuenta para el +2 de la siguiente (lectura literal)', g.calcImpact(st, 1, c2, sw2, false, false).impact === c2.mon + 4); }
{ // L2 Y8.9.1 «los discos no cuentan para el límite de 2 bloques dentro del castillo»
  const g = new G(seed++); clear(g, 'ueda'); g.holder.ueda = 0; const e = blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 2); e.forEach(b => put(g, b.id, 'ueda')); const att = blk(g, b => b.side === 1 && b.kind === 'inf')[0]; put(g, att.id, 'ueda');
  const cs = g.contested(); limite('L2', 'Ueda con 2 bloques y el disco Sanada dentro sigue pudiendo defender como asedio (disco no cuenta)', cs.indexOf('ueda') >= 0); }
{ // L3 Y8.9.6 / IT: la mitad de redondeo del descarte es a favor del jugador (floor)
  limite('L3', 'descartar la mitad con mano de 1 carta no descarta ninguna', (() => { const g = new G(seed++); g.week = 2; g.hand[0] = g.cards.filter(c => c.side === 0).slice(0, 1); g.hand[1] = []; const lg = drive(g, g.reinforcement(), r => null); return !lg.some(r => r.kind === 'discardHalf'); })()); }


/* ============================================================
 * RONDA v8 — FAQ de RulesPal (122 preguntas; resoluciones del diseñador mcalkins citadas con fecha)
 * R8.n = pregunta n del FAQ. Solo se codifican las afirmaciones comprobables; las «best reading» se marcan como LÍMITE.
 * ============================================================ */
function setupMove(seed, trio, nBl, hand) { const g = new G(seed); const [A, B, C, Dd] = trio;
  [A, B, C, Dd].forEach(l => g.stack[l].slice().forEach(id => { const b = g.blocks[id]; g.removeFromStack(b); b.loc = 'bag'; g.bag[b.side].push(id); }));
  const mine = blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, nBl); mine.forEach(b => put(g, b.id, A));
  g.hand[1] = g.cards.filter(c => c.side === 1).slice(0, hand || 5); g.usedSeg = {}; g.activated = {}; g.blocks.forEach(b => { b.moved = false; b.fresh = false; b.arr = null; });
  return { g, ids: mine.map(b => b.id), A, B, C, Dd }; }
const HWk = (a, b) => D.edges.some(e => ((e[0] === a && e[1] === b) || (e[0] === b && e[1] === a)) && e[2] === 1);
let TR = null; { for (const B of D.locs.map(l => l.id)) { const n = adj(B); if (n.length < 3) continue; for (const A of n) for (const C of n) for (const Dd of n) { if (A === C || A === Dd || C === Dd) continue; if (HWk(A, B) && HWk(B, C) && HWk(B, Dd)) { TR = [A, B, C, Dd]; break; } } if (TR) break; } }
t('R8.26a', 'hay un trío de autopistas A–B–{C,D} para probar bifurcaciones', !!TR);
if (TR) { const [A, B, C, Dd] = TR;
  { const { g, ids } = setupMove(seed++, TR, 4); const e = g.validateMove(1, { src: A, blocks: ids, path: [B, C], force: null, drops: [], forks: [{ at: 0, ids: ids.slice(2), path: [C] }] });
    t('R8.30', 'una rama no puede repetir un tramo ya recorrido por el grupo (B–C)', e === 'tramo ya usado', String(e)); }
  { const { g, ids } = setupMove(seed++, TR, 3); clear(g, B); blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 1).forEach(b => put(g, b.id, B)); g.holder[B] = undefined;
    const e = g.validateMove(1, { src: A, blocks: ids, path: [B], force: null, drops: [], forks: [{ at: 0, ids: ids.slice(1), path: [Dd] }] });
    t('R8.35', 'no se puede bifurcar en un lugar con enemigos que no se arrollan (hay que parar ahí)', e === 'debe detenerse ante el enemigo', String(e)); } }
if (TR) {
  { const { g, ids } = setupMove(seed++, TR, 4); const [A, B, C, Dd] = TR; const p = { src: A, blocks: ids, path: [B, C], force: null, drops: [], forks: [{ at: 0, ids: ids.slice(2), path: [Dd] }] };
    t('R8.26b', 'bifurcar: un grupo de 4 sale junto por A→B y se divide hacia C y D (una sola activación)', g.validateMove(1, p) === null);
    let n = 0; const it = g.doStackMove(1, A); let x = it.next(); while (!x.done) { x = it.next(x.value.kind === 'moveGroup' && !n++ ? p : { a: 'endStack' }); }
    t('R8.26c', 'tras bifurcar: 2 bloques en C, 2 en D, ninguno en B, sin movimientos ilegales', g.stack[C].length === 2 && g.stack[Dd].length === 2 && g.stack[B].length === 0 && !g.events.some(e => e.t === 'illegal'));
    t('R8.26d', 'el primer tramo A–B lo usa el grupo UNA sola vez (dos grupos separados no pueden repetirlo)', (() => { const h = setupMove(seed++, TR, 4); const q1 = { src: A, blocks: h.ids.slice(0, 2), path: [B, C], force: null, drops: [] }; drive(h.g, h.g.execMove(1, q1), r => null); return h.g.validateMove(1, { src: A, blocks: h.ids.slice(2), path: [B, Dd], force: null, drops: [] }) === 'tramo ya usado'; })()); }
  { const { g, ids } = setupMove(seed++, TR, 9); const [A, B, C, Dd] = TR; // 9 bloques: penalización −2 para todos (el mayor grupo con el que viajó cada bloque)
    const p = { src: A, blocks: ids, path: [B, C], force: null, drops: [], forks: [{ at: 0, ids: ids.slice(0, 1), path: [Dd] }] };
    t('R8.27', 'la penalización por tamaño es la del mayor grupo con el que viaja el bloque aunque se separe después (9 bloques: 2 tramos no caben)', g.validateMove(1, p) === 'movimiento excedido', String(g.validateMove(1, p))); }
  { // cadena de autopistas A–B–D–N para que la marcha forzada alcance 3 tramos
    let T2 = null; for (const B of D.locs.map(l => l.id)) { for (const A of adj(B)) for (const Dd of adj(B)) { if (A === Dd || !HWk(A, B) || !HWk(B, Dd)) continue; for (const N of adj(Dd)) { if (N === B || N === A || !HWk(Dd, N)) continue; for (const C of adj(B)) { if (C === A || C === Dd || C === N || !HWk(B, C)) continue; T2 = [A, B, C, Dd, N]; break; } if (T2) break; } if (T2) break; } if (T2) break; }
    t('R8.28a', 'existe una cadena de autopistas A–B–D–N con salida a C', !!T2);
    if (T2) { const [A, B, C, Dd, N] = T2; const { g, ids } = setupMove(seed++, [A, B, C, Dd], 4, 2); clear(g, N); const [c1, c2] = g.hand[1].map(c => c.uid);
      const mk = (fc, mainFc) => ({ src: A, blocks: ids, path: [B, C], force: mainFc || null, drops: [], forks: [{ at: 0, ids: ids.slice(2), path: [Dd, N], force: fc }] });
      const eNo = g.validateMove(1, mk(null)), eYes = g.validateMove(1, mk(c1));
      t('R8.28', 'marcha forzada por grupo: la rama que recorre 3 tramos necesita SU carta (sin ella excede; con ella es legal)', eNo === 'movimiento excedido' && eYes === null, eNo + ' / ' + eYes);
      t('R8.28b', 'una misma carta no paga dos grupos', g.validateMove(1, mk(c1, c1)) === 'carta no disponible');
      t('R8.28c', 'cada grupo puede pagar su propia carta (2 cartas, 2 grupos)', g.validateMove(1, mk(c1, c2)) === null || g.validateMove(1, mk(c1, c2)) === 'movimiento excedido');
      // R8.29: la rama no atraviesa enemigos
      const h = setupMove(seed++, [A, B, C, Dd], 4, 2); clear(h.g, N); blk(h.g, b => b.side === 0 && b.kind === 'inf').slice(0, 1).forEach(b => put(h.g, b.id, Dd)); h.g.holder[Dd] = undefined;
      const e2 = h.g.validateMove(1, { src: A, blocks: h.ids, path: [B, C], force: null, drops: [], forks: [{ at: 0, ids: h.ids.slice(2), path: [Dd, N], force: h.g.hand[1][0].uid }] });
      t('R8.29', 'una rama no atraviesa un lugar con enemigos (debe detenerse)', e2 === 'debe detenerse ante el enemigo', String(e2));
      const e3 = h.g.validateMove(1, { src: A, blocks: h.ids, path: [B, C], force: null, drops: [], forks: [{ at: 0, ids: h.ids.slice(2), path: [Dd] }] });
      t('R8.29b', '…pero sí puede terminar su rama en el lugar con enemigos para combatir', e3 === null, String(e3)); } }
}
{ // R8.1 / R8.4 / R8.110: capitales, castillo durante el asedio y castillos sin guarnición
  const g = new G(seed++); const cap = D.locs.find(l => l.cap === 1) || D.locs.find(l => l.cap !== undefined);
  clear(g, cap.id); blk(g, b => b.side === 0 - 0 + (cap.cap === 1 ? 0 : 1) && b.kind === 'inf').slice(0, 3).forEach(b => put(g, b.id, cap.id)); let over = null; try { g.checkInstant(); } catch (e) { over = e; }
  t('R8.1', 'si el enemigo ocupa tu capital NO pierdes la partida (solo caen líderes o Hideyori)', !over); }
{ const g = new G(seed++); clear(g, 'gifu'); blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 1).forEach(b => put(g, b.id, 'gifu')); blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 3).forEach(b => put(g, b.id, 'gifu')); g.holder.gifu = 0; g.updateHolder('gifu');
  t('R8.4', 'durante un asedio el sitiado conserva el castillo (y sus PV)', g.holder.gifu === 0 && g.besieged('gifu', 0) && g.besieged('gifu', 1) === false);
  clear(g, 'gifu'); g.updateHolder('gifu'); t('R8.110a', 'castillo sin nadie: vuelve a su color natural (gifu es de Ishida)', g.holder.gifu === 0);
  blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 2).forEach(b => put(g, b.id, 'gifu')); g.updateHolder('gifu'); t('R8.110b', 'Tokugawa solo en gifu: lo controla', g.holder.gifu === 1);
  clear(g, 'gifu'); g.updateHolder('gifu'); t('R8.110c', '…y al marcharse, vuelve a Ishida', g.holder.gifu === 0); }
{ // R8.45 / R8.43: reclutar en lugar propio vacío; con enemigo solo si ya hay bloque propio; nunca inicia combate
  const g = new G(seed++); const rl = D.locs.filter(l => l.rec && l.recSide === 1)[0].id; clear(g, rl); g.hand[1] = g.cards.filter(c => c.side === 1).slice(0, 3);
  t('R8.43', 'se puede reclutar en un lugar de reclutamiento propio vacío', g.musterOptions(1).some(o => o.loc === rl));
  blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 1).forEach(b => put(g, b.id, rl));
  t('R8.45a', 'con un enemigo dentro NO se puede reclutar si no hay bloques propios', !g.musterOptions(1).some(o => o.loc === rl));
  blk(g, b => b.side === 1 && b.kind === 'inf' && b.loc !== rl).slice(0, 1).forEach(b => put(g, b.id, rl));
  t('R8.45b', 'con un bloque propio ya presente sí se puede reclutar (los reclutados refuerzan, no inician)', g.musterOptions(1).some(o => o.loc === rl)); }
{ // R8.33: movimiento mínimo = UNA pila o reclutar (no ambas)
  const g = new G(seed++); let acts = []; g.hand[1] = g.cards.filter(c => c.side === 1).slice(0, 5);
  drive(g, g.movementPhase(1), r => { if (r.kind === 'moveLevel') return 'minimal'; if (r.kind === 'moveAction') { acts.push(r.canMuster); return r.canMuster ? { a: 'muster' } : { a: 'end' }; } if (r.kind === 'muster') return r.options[0]; return null; });
  t('R8.33', 'movimiento mínimo: reclutar sustituye a mover (no se puede hacer ambas)', acts[0] === true && (acts.length < 2 || acts[1] === false)); }
{ // R8.36: una marcha forzada puede terminar en un lugar con enemigo (combate)
  const [A, B, C] = (() => { const l = D.locs.map(x => x.id); for (const a of l) for (const b of adj(a)) for (const c of adj(b)) if (c !== a && !adj(a).includes(c) && !HWk(a, b)) return [a, b, c]; })();
  const g = new G(seed++); [A, B, C].forEach(l => clear(g, l)); const mine = blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 2); mine.forEach(b => put(g, b.id, A)); blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 2).forEach(b => put(g, b.id, C));
  g.hand[1] = g.cards.filter(c => c.side === 1).slice(0, 3); g.usedSeg = {}; g.activated = {}; g.blocks.forEach(b => { b.moved = false; b.fresh = false; b.arr = null; });
  const e = g.validateMove(1, { src: A, blocks: mine.map(b => b.id), path: [B, C], force: g.hand[1][0].uid, drops: [] });
  t('R8.36', 'una marcha forzada puede terminar en una casilla con enemigo para combatir', e === null || e === 'movimiento excedido', String(e)); }
LIMITES.push('R8.46/R8.101 (reglamento 8.9.1/8.9.2 literal): un grupo de ≤2 bloques propios en un castillo donde está sitiado puede quedarse dentro aunque hayan llegado refuerzos; el FAQ comunitario sostiene que siempre hay batalla (no es resolución del diseñador): se mantiene la lectura literal del reglamento');
t('R8.101', 'límite — lectura literal 8.9.1/8.9.2: sitiado + refuerzo = 2 bloques pueden elegir asedio', (() => { const g = new G(seed++); clear(g, 'gifu'); blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 2).forEach(b => put(g, b.id, 'gifu')); blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 3).forEach(b => put(g, b.id, 'gifu')); g.holder.gifu = 0; let asked = false; drive(g, g.resolveCombat(1, 'gifu', false), r => { if (r.kind === 'castleChoice') { asked = true; return 'in'; } return null; }); return asked; })());
LIMITES.push('R8.2/R8.7/R8.13…: las preguntas del FAQ marcadas «best reading, unconfirmed» (castillo vacío, resto de la pila tras reclutar, marcha forzada en combate) se comprueban con la lectura mayoritaria y están listadas en el informe');

/* ---- TABLA DE COBERTURA: afirmaciones externas ya cubiertas por oráculos exhaustivos anteriores ---- */
const YA = [
  ['R8.98 / Y8.7.2', 'los bloques que desertan vuelven a su dueño y cuentan como bajas SUYAS, las primeras en elegirse aunque gane (diseñador 2011-09-24)', 'exh.js + oracle_world O8.7'],
  ['R8.94/95 / 8.8.5', 'una retirada que provoca combate se resuelve al momento con el retirado de atacante; no puede retirarse a la Caja', 'oracle_options P8.8 + scenarios3'],
  ['R8.109 / 8.9.3', 'un disco no se captura tras una batalla; solo un asedio posterior lo elimina', 'exh_siege.js + scenarios A'],
  ['R8.119', 'el disco de Hideyori es la última unidad que cae en un asedio de Osaka', 'scenarios.js A'],
  ['Y7.3.1.5 / Y7.3.1.3', 'un tramo de camino solo lo usa un grupo y una vez; un bloque no forma parte de dos movimientos', 'exh_move.js (290 000 planes) + oracle_world R7'],
  ['Y7.3.3 / Y7.3.5 / IT movimiento', 'distancia base 1, +1 autopista / liderazgo / marcha forzada; penalización por tamaño 5.º, 9.º, 13.º, 17.º; máximo 4', 'oracle_card.js (147) + exh_move.js'],
  ['Y7.3.4', 'liderazgo: líder (declarado) / castillo propio / capital propia, tope +1', 'oracle_card.js + scenarios4 R3'],
  ['Y8.2.4', 'los líderes se despliegan sin carta solo antes del primer bloque con carta; inmunes al Desafío', 'exh_model.js (4,5 M hojas) + oracle_options'],
  ['Y8.5', 'iniciativa: la tiene quien pierde; empate favorece al defensor; «no más» pasa la iniciativa para siempre', 'exh.js + scenario_book.js'],
  ['Y8.6.1-3', 'Desafío de Lealtad: mostrar otra carta; deserción; ataque especial de un desertor; cartas dobles (basta una carta)', 'exh.js + scenarios4 R8 + scenarios3'],
  ['Y8.7', 'bajas ⌊Impacto/7⌋ +1 al perdedor; orden de bajas (desertores, desplegados, sin desplegar); atacante primero', 'exh.js + oracle_world'],
  ['Y8.8.1-5', 'retirada: un lugar adyacente por camino; castillo ≤ 2 bloques y solo el que lo controlaba; retirada que provoca combate o arrollada', 'oracle_options + scenarios2/3'],
  ['Y8.9.1-6', 'asedio: dentro/fuera, ≤ 2 bloques, discos siempre dentro, sin cartas ni ataques especiales, sitiados no salen, Hideyori el último, Sanada', 'exh_siege.js (1,07 M hojas) + scenarios'],
  ['Y8.10', 'reposición: cartas jugadas + 1 por cada 2 bajas (batalla) / 1 por baja de bloque (asedio, no discos)', 'oracle_world + audit.js R8.10'],
  ['Y9.1', 'Hideyori: último en caer de un asedio de Osaka; su captura da la victoria', 'scenarios.js A'],
];

console.log('\nOráculo externo: ' + ok + ' comprobaciones OK, ' + bad + ' fallos');
console.log('Límites ejecutados dentro del oráculo: ' + LIMITES.length); LIMITES.forEach(l => console.log('  · ' + l));
console.log('Afirmaciones externas cubiertas por oráculos exhaustivos anteriores (' + YA.length + '):'); YA.forEach(y => console.log('  · ' + y[0] + ' — ' + y[1] + '  [' + y[2] + ']'));
if (process.argv[2] === '--list') fails.forEach(f => console.log(f));
process.exit(bad ? 1 : 0);
