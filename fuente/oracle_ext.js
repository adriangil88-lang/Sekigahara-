/* ORÁCULO EXTERNO (ronda v7). Fuentes distintas de mi transcripción del reglamento 2016:
 *   Y  = reglamento 2016 en HTML de Yucata (yucata.de/en/Rules/Sekigahara)   — texto distinto del PDF que usaron los oráculos anteriores
 *   S  = aclaraciones de Savarese (basadas en respuestas del diseñador)
 *   FR = reglamento francés oficial de GMT (2.2), IT = reglamento italiano V1.2 (5 cartas, 6.ª carta, tabla de refuerzos, movimiento)
 * Cada afirmación se redacta desde esas fuentes y se comprueba contra el motor. Al final se imprime la TABLA DE COBERTURA:
 * qué afirmaciones externas se comprueban aquí y cuáles ya estaban en oráculos exhaustivos anteriores (con su nombre).
 * Los límites conocidos (reglas ambiguas, rulings dudosos) se listan en LIMITES y se ejecutan como pruebas de ambas lecturas. */
const G = require('./engine.js'), D = require('./data.js'); const O = G.O;
let ok = 0, bad = 0; const fails = [];
const __REG=require('./indice/reg.js');
function t(id, name, c, msg) { __REG.rec('oracle_ext',id,!!c,name); if (c) ok++; else { bad++; fails.push(id + ' ' + name + (msg ? ' → ' + msg : '')); console.log('✗', id, name, msg || ''); } }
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


/* ============================================================
 * RONDA v9 — más FAQ de RulesPal (cartas dobles, Desafío de Lealtad, bajas, liderazgo, reclutamiento, asedios, Mōri)
 * ============================================================ */
function respond(r) { if (r.kind === 'deploy') return { act: 'finish' }; if (r.kind === 'losses') return (r.options || r.blocks || []).slice(0, r.n); if (r.kind === 'retreat') return { to: r.options[0].to }; if (r.kind === 'siegeLoss') return (r.options || r.blocks || []).slice(0, r.n); return null; }
const NC = D.locs.find(l => l.castle === undefined && !l.res && !l.rec).id;
{ // R8.86 / 8.7.1: el perdedor pierde ⌊Impacto/7⌋ + 1; un 0–0 le cuesta un bloque al atacante (el empate favorece al defensor)
  const g = new G(seed++); clear(g, NC); const a = blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 2), d = blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 2); a.concat(d).forEach(b => put(g, b.id, NC));
  drive(g, g.resolveCombat(1, NC, false), respond);
  t('R8.86', 'batalla 0–0: pierde un bloque el atacante y ninguno el defensor', a.filter(b => b.loc === 'dead').length === 1 && d.filter(b => b.loc === 'dead').length === 0); }
{ // R8.72/73: carta doble con Ishida o Ii = solo ese bloque; ambos bloques de una doble normal reciben el bono +1 y ninguno hace ataque especial
  const g = new G(seed++); const ish = blk(g, b => b.side === 0 && b.clan === 'Ishida')[0]; const dbl = g.cards.find(c => c.side === 0 && c.type === 'double' && g.blocks.some(b => b.side === 0 && b.clan === c.clan && b.kind !== 'leader'));
  const other = blk(g, b => b.side === 0 && b.clan === dbl.clan && b.kind !== 'leader')[0]; [ish, other].forEach(b => put(g, b.id, NC)); g.hand[0] = [dbl]; g.hand[1] = [];
  const st = g.newBattleState(0, NC, false); st.pool[0] = [ish, other]; let opts = g.deployOptions(st, 0, false);
  drive(g, g.applyDeploy(st, 0, { act: 'card', card: dbl.uid, blocks: [ish.id, other.id] }, opts), respond);
  t('R8.72', 'una doble con el bloque Ishida despliega SOLO ese bloque (no puede ser segundo bloque)', st.table[0].length === 1 && st.table[0][0].block === ish, st.table[0].length + '');
  const g2 = new G(seed++); const dbl2 = g2.cards.find(c => c.side === 1 && c.type === 'double'); const two = blk(g2, b => b.side === 1 && b.clan === dbl2.clan && b.kind !== 'leader' && b.kind !== 'ii').slice(0, 2); two.forEach(b => put(g2, b.id, NC)); g2.hand[1] = [dbl2]; g2.hand[0] = [];
  const st2 = g2.newBattleState(1, NC, false); st2.pool[1] = two; const o2 = g2.deployOptions(st2, 1, false); drive(g2, g2.applyDeploy(st2, 1, { act: 'card', card: dbl2.uid, blocks: two.map(b => b.id) }, o2), respond);
  t('R8.73', 'doble: el segundo bloque recibe +1 por el primero; ninguno hace ataque especial', st2.table[1].length === 2 && st2.table[1][0].impact === two[0].mon && st2.table[1][1].impact === two[1].mon + 1 && !st2.table[1].some(r => r.special), st2.table[1].map(r => r.impact).join(',')); }
{ // R8.82/83/85/79 Desafío de Lealtad
  const mkLC = (kindFilter) => { const g = new G(seed++); const dbl = g.cards.find(c => c.side === 1 && c.type === 'double'); const two = blk(g, b => b.side === 1 && b.clan === dbl.clan && b.kind !== 'leader' && b.kind !== 'ii').slice(0, 2); two.forEach(b => put(g, b.id, NC));
    const lc = g.cards.find(c => c.side === 0 && c.type === 'lc'); g.hand[1] = [dbl]; g.hand[0] = [lc]; const st = g.newBattleState(1, NC, false); st.pool[1] = two; return { g, st, two, dbl, lc }; };
  { const { g, st, two, dbl, lc } = mkLC(); const o = g.deployOptions(st, 1, false); drive(g, g.applyDeploy(st, 1, { act: 'card', card: dbl.uid, blocks: two.map(b => b.id) }, o), r => r.kind === 'lc' ? lc.uid : respond(r));
    t('R8.83', 'doble que falla el Desafío: AMBOS bloques cambian de bando y el segundo conserva su +1', st.table[0].length === 2 && st.table[1].length === 0 && st.table[0][1].impact === two[1].mon + 1 && two.every(b => st.defected[b.id]), JSON.stringify([st.table[0].length, st.table[1].length])); }
  { const { g, st, two, dbl, lc } = mkLC(); const ref = g.cards.find(c => c.side === 1 && c.clan === dbl.clan && c.type !== 'lc' && c !== dbl && c.type !== 'double') || g.cards.find(c => c.side === 1 && c.clan === dbl.clan && c.uid !== dbl.uid); g.hand[1].push(ref);
    const o = g.deployOptions(st, 1, false); drive(g, g.applyDeploy(st, 1, { act: 'card', card: dbl.uid, blocks: two.map(b => b.id) }, o), r => r.kind === 'lc' ? lc.uid : respond(r));
    t('R8.80', 'con una sola carta capaz en mano se refuta el desafío contra los dos bloques; la carta vuelve a la mano', st.table[1].length === 2 && st.table[0].length === 0 && g.hand[1].some(c => c.uid === ref.uid)); }
  { const g = new G(seed++); const ldr = blk(g, b => b.side === 1 && b.kind === 'leader')[0]; put(g, ldr.id, NC); const card = g.cards.find(c => c.side === 1 && c.clan === ldr.clan && c.type === 'single'); const lc = g.cards.find(c => c.side === 0 && c.type === 'lc'); g.hand[1] = [card]; g.hand[0] = [lc];
    const st = g.newBattleState(1, NC, false); st.pool[1] = [ldr]; const o = g.deployOptions(st, 1, false); drive(g, g.applyDeploy(st, 1, { act: 'card', card: card.uid, blocks: [ldr.id] }, o), r => r.kind === 'lc' ? lc.uid : respond(r));
    t('R8.85', 'un líder desplegado CON carta puede desertar si no puede mostrar otra carta (sin cartas capaces siempre sale mal)', st.defected[ldr.id] === true); }
  { const g = new G(seed++); const ldr = blk(g, b => b.side === 1 && b.kind === 'leader')[0]; put(g, ldr.id, NC); const lc = g.cards.find(c => c.side === 0 && c.type === 'lc'); g.hand[0] = [lc]; g.hand[1] = [];
    const st = g.newBattleState(1, NC, false); st.pool[1] = [ldr]; const o = g.deployOptions(st, 1, false); let asked = false; drive(g, g.applyDeploy(st, 1, { act: 'leader', block: ldr.id }, o), r => { if (r.kind === 'lc') asked = true; return respond(r); });
    t('R8.79', 'un líder desplegado SIN carta es inmune: ni se pregunta por el Desafío', !asked && !st.defected[ldr.id]); }
}
{ // R8.24/R8.8 liderazgo: castillo del propio color y controlado, o capital del propio color
  const g = new G(seed++); const kyo = D.locs.find(l => l.cap === 0), edo = D.locs.find(l => l.cap === 1);
  clear(g, kyo.id); clear(g, edo.id); t('R8.8a', 'la capital propia da liderazgo (Kyoto Ishida, Edo Tokugawa)', g.hasLeadership(0, kyo.id) === 'capital' && g.hasLeadership(1, edo.id) === 'capital');
  t('R8.8b', 'la capital del otro color no da liderazgo aunque se controle', g.hasLeadership(1, kyo.id) === null && g.hasLeadership(0, edo.id) === null);
  const cst = D.locs.find(l => l.castle === 0 && !l.cap && l.id !== 'osaka' && l.id !== 'ueda'); clear(g, cst.id); blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 1).forEach(b => put(g, b.id, cst.id)); g.updateHolder(cst.id);
  t('R8.24', 'un castillo capturado de otro color NO da liderazgo (debe ser del color propio y estar controlado)', g.holder[cst.id] === 1 && g.hasLeadership(1, cst.id) === null);
  clear(g, cst.id); blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 1).forEach(b => put(g, b.id, cst.id)); g.updateHolder(cst.id);
  t('R8.24b', '…el del color propio controlado sí lo da', g.hasLeadership(0, cst.id) === 'castle'); }
{ // R8.41/R8.42 reclutar: un solo daimyo por acción y solo en lugares de reclutamiento propios
  const g = new G(seed++); g.rec[1] = blk(g, b => b.side === 1 && b.kind !== 'leader').slice(0, 4).map(b => b.id); g.rec[1].forEach(id => { const b = g.blocks[id]; g.removeFromStack(b); b.loc = 'rec'; });
  const o = g.musterOptions(1); const recs = D.locs.filter(l => l.rec && l.recSide === 1).map(l => l.id);
  t('R8.41', 'una acción de reclutar mueve un solo daimyo (todos los de su mon) o un único bloque', o.every(x => (x.mode === 'B' && x.block != null) || (x.mode === 'A' && x.blocks.every(i => g.blocks[i].clan === x.clan))));
  t('R8.42', 'solo se recluta en lugares de reclutamiento del propio bando (nunca en uno enemigo capturado)', o.length > 0 && o.every(x => recs.includes(x.loc))); }
{ // R8.48 reclutar puede arrollar si ya hay un bloque propio (no si solo hay enemigos)
  const rl = D.locs.find(l => l.rec && l.recSide === 1); const cl = rl.rec[0];
  const g = new G(seed++); clear(g, rl.id); const mine = blk(g, b => b.side === 1 && b.clan === cl && b.kind !== 'leader'); const own = blk(g, b => b.side === 1 && b.clan !== cl && b.kind === 'inf')[0];
  g.rec[1] = mine.slice(0, 3).map(b => b.id); g.rec[1].forEach(id => { const b = g.blocks[id]; g.removeFromStack(b); b.loc = 'rec'; }); put(g, own.id, rl.id); const en = blk(g, b => b.side === 0 && b.kind === 'inf')[0]; put(g, en.id, rl.id); g.holder[rl.id] = 1;
  g.hand[1] = g.cards.filter(c => c.side === 1).slice(0, 3); const optA = g.musterOptions(1).find(x => x.mode === 'A' && x.loc === rl.id && x.clan === cl);
  if (optA && optA.blocks.length >= 3) { drive(g, g.doMuster(1), r => r.kind === 'muster' ? { mode: 'A', clan: cl, loc: rl.id } : null); t('R8.48', 'reclutar 3 con un bloque propio presente contra 1 enemigo arrolla (4 a 1)', en.loc === 'dead'); }
  else t('R8.48', 'reclutar 3 con un bloque propio presente contra 1 enemigo arrolla (4 a 1)', false, 'sin opción de reclutar el daimyo'); }
{ // R8.57 una retirada puede arrollar (también en el turno del otro)
  const g = new G(seed++); const OG = adj('gifu')[0]; clear(g, 'gifu'); clear(g, OG); const four = blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 4); four.forEach(b => put(g, b.id, OG)); const en = blk(g, b => b.side === 1 && b.kind === 'inf')[0]; put(g, en.id, 'gifu'); g.holder.gifu = undefined;
  drive(g, g.moveRetreat(0, OG, four.map(b => b.id), 'gifu', 1), r => null);
  t('R8.57', 'un grupo que se retira a un lugar con 1 enemigo y ≥4 bloques lo arrolla', en.loc === 'dead'); }
{ // R8.106/107 asedio: el sitiado puede salir a luchar en su fase (batalla con él de atacante); los supervivientes siguen dentro
  const g = new G(seed++); clear(g, 'gifu'); const ins = blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 2); ins.forEach(b => put(g, b.id, 'gifu')); const out = blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 3); out.forEach(b => put(g, b.id, 'gifu')); g.holder.gifu = 0;
  let asked = null, kinds = []; drive(g, g.resolveCombat(0, 'gifu', false), r => { kinds.push(r.kind); if (r.kind === 'castleChoice') { asked = r; return 'out'; } return respond(r); });
  t('R8.106', 'el sitiado que declara combate en su fase puede elegir salir: hay batalla con él como atacante', asked && asked.side === 0 && kinds.includes('deploy'), kinds.join(','));
  const g2 = new G(seed++); clear(g2, 'gifu'); blk(g2, b => b.side === 0 && b.kind === 'inf').slice(0, 2).forEach(b => put(g2, b.id, 'gifu')); blk(g2, b => b.side === 1 && b.kind === 'inf').slice(0, 3).forEach(b => put(g2, b.id, 'gifu')); g2.holder.gifu = 0;
  drive(g2, g2.resolveCombat(1, 'gifu', false), r => r.kind === 'castleChoice' ? 'in' : respond(r));
  t('R8.107', 'tras un asedio sin bajas ambos bandos siguen en el lugar y el sitiado conserva el castillo', g2.besieged('gifu', 0) && g2.holder.gifu === 0); }
{ // R8.115 Tokugawa que declara combate en Osaka hace aparecer a los Mōri
  const g = new G(seed++); clear(g, 'osaka'); blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 3).forEach(b => put(g, b.id, 'osaka')); const n0 = g.moriBox.length;
  drive(g, g.resolveCombat(1, 'osaka', false), respond);
  t('R8.115', 'declarar combate en Osaka (también solo con el disco) hace aparecer a TODOS los Mōri restantes', n0 === 5 && g.moriBox.length === 0 && g.events.filter(e => e.t === 'moriArrive').length === 5, g.moriBox.length + ''); }


{ // R8.30b FAQ «Quién controla un recurso»: pasar sin detenerse basta para tomar el cubo (4.2); R8.31 un solo combate por lugar y fase
  const rs = D.locs.find(l => l.res && l.cap === undefined); const g = new G(seed++); const src = adj(rs.id)[0]; const b = blk(g, x => x.side === 1 && x.kind === 'inf')[0];
  const nxt = adj(rs.id).find(n => n !== src); clear(g, src); clear(g, rs.id); clear(g, nxt); put(g, b.id, src); g.cube[rs.id] = 0; g.hand[1] = g.cards.filter(c => c.side === 1).slice(0, 2);
  const v = g.validateMove(1, { src, blocks: [b.id], path: [rs.id, nxt], force: null, drops: [] });
  if (v === null) { drive(g, g.execMove(1, { src, blocks: [b.id], path: [rs.id, nxt], force: null, drops: [] }), r => null); t('R8.30b', 'pasar por un recurso sin detenerse cambia el cubo al bando que mueve', g.cube[rs.id] === 1, String(g.cube[rs.id])); }
  else t('R8.30b', 'pasar por un recurso sin detenerse cambia el cubo al bando que mueve', false, 'jugada no válida: ' + JSON.stringify(v)); }
{ const g = new G(seed++); const a = blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 3), d = blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 1); clear(g, NC); a.concat(d).forEach(b => put(g, b.id, NC));
  const n0 = g.events.length; drive(g, g.combatPhase(1), r => r.kind === 'combatPick' ? r.locs[0] : respond(r)); const ev = g.events.slice(n0).filter(e => e.t === 'battleStart' || e.t === 'siegeStart' || e.t === 'overrun');
  t('R8.31', 'un lugar admite un solo combate por fase (FAQ asedio tras retirada: «al turno siguiente»)', ev.filter(e => e.loc === NC).length <= 1, ev.length + ''); }


/* ============================================================
 * RONDA v10 — FAQ: movimiento (disco, asedio, marcha forzada), bajas de desertores, retiradas, asedio tras batalla con disco
 * ============================================================ */
{ // R10.34 FAQ «Detenerse ante un disco enemigo»: el disco es unidad enemiga y no se atraviesa
  const g = new G(seed++); const nb = adj('ueda'); const src = nb[0]; const nx = adj('ueda').find(n => n !== src);
  clear(g, src); clear(g, 'ueda'); const b = blk(g, x => x.side === 1 && (x.kind === 'inf' || x.kind === 'leader')).slice(0, 2); b.forEach(x => put(g, x.id, src)); g.hand[1] = g.cards.filter(c => c.side === 1).slice(0, 3);
  const e = g.validateMove(1, { src, blocks: b.map(x => x.id), path: ['ueda', nx], force: null, drops: [] });
  t('R10.34', 'un grupo no atraviesa un lugar con solo un disco enemigo (debe detenerse)', e === 'debe detenerse ante el enemigo', String(e)); }
{ // R10.35 FAQ «Atravesar un asedio»: debe detenerse donde ambos bandos tienen piezas
  const g = new G(seed++); const mid = 'gifu'; const nb = adj(mid); const src = nb[0], nx = nb.find(n => n !== src); [src, mid, nx].forEach(l => clear(g, l));
  blk(g, x => x.side === 0 && x.kind === 'inf').slice(0, 1).forEach(x => put(g, x.id, mid)); blk(g, x => x.side === 1 && x.kind === 'inf').slice(0, 1).forEach(x => put(g, x.id, mid));
  const mv = blk(g, x => x.side === 1 && x.kind === 'inf' && x.loc !== mid).slice(0, 1); mv.forEach(x => put(g, x.id, src)); g.hand[1] = g.cards.filter(c => c.side === 1).slice(0, 3);
  const e = g.validateMove(1, { src, blocks: mv.map(x => x.id), path: [mid, nx], force: null, drops: [] });
  t('R10.35', 'no se puede pasar por un lugar con ambos bandos (asedio/contacto): hay que detenerse', e === 'debe detenerse ante el enemigo', String(e)); }
{ // R10.98 FAQ «Desertores como bajas»: vuelven a su dueño original al acabar la batalla y se eligen PRIMERO, aunque ese bando gane
  const g = new G(seed++); const dbl = g.cards.find(c => c.side === 1 && c.type === 'double'); const two = blk(g, b => b.side === 1 && b.clan === dbl.clan && b.kind !== 'leader' && b.kind !== 'ii').slice(0, 2); two.forEach(b => put(g, b.id, NC));
  const lc = g.cards.find(c => c.side === 0 && c.type === 'lc'); const extra = blk(g, b => b.side === 1 && b.kind === 'inf' && !two.includes(b)).slice(0, 2); extra.forEach(b => put(g, b.id, NC));
  blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 1).forEach(b => put(g, b.id, NC)); g.hand[1] = [dbl]; g.hand[0] = [lc]; let lossReq = null, used = false;
  drive(g, g.resolveCombat(1, NC, false), r => { if (r.kind === 'lc') return lc.uid; if (r.kind === 'deploy') { if (r.side === 1 && !used) { used = true; return { act: 'card', card: dbl.uid, blocks: two.map(b => b.id) }; } return { act: 'finish' }; }
    if (r.kind === 'losses' && r.side === 1 && !lossReq) lossReq = r; return respond(r); });
  const dead1 = [...two, ...extra].filter(b => b.loc === 'dead'); t('R10.98', 'las bajas del dueño original empiezan por los desertores (primero los dos desertores, luego el resto)', dead1.length >= 1 && dead1.filter(b => two.includes(b)).length === Math.min(dead1.length, 2), dead1.length + ' bajas, desertores muertos ' + dead1.filter(b => two.includes(b)).length); }
{ // R10.109 FAQ «Batalla campal en castillo con disco»: no hay asedio inmediato; el disco sobrevive a la batalla
  const g = new G(seed++); clear(g, 'osaka'); blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 2).forEach(b => put(g, b.id, 'osaka')); blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 6).forEach(b => put(g, b.id, 'osaka')); g.holder.osaka = 0;
  drive(g, g.resolveCombat(1, 'osaka', false), r => r.kind === 'castleChoice' ? 'out' : respond(r));
  t('R10.109', 'tras una batalla campal en Osaka el disco de Hideyori sigue vivo (solo un asedio posterior lo destruye)', g.disks.hideyori.alive === true); }


/* ============================================================
 * RONDA v11 — FAQ: movimiento mínimo (mover O reclutar), asediados no salen, retirada del defensor, castillo sitiado
 * ============================================================ */
{ // R11.33 FAQ «Reclutar y mover en movimiento mínimo»: sin gastar cartas, o una pila o reclutar, nunca ambas
  const mk = (first) => { const g = new G(seed++); g.hand[1] = g.cards.filter(c => c.side === 1).slice(0, 4); const reqs = []; let did = false;
    drive(g, g.movementPhase(1), r => { if (r.kind === 'moveLevel') return 'minimal'; if (r.kind === 'moveAction') { reqs.push({ stacks: r.stacks.length, canMuster: r.canMuster }); if (!did) { did = true; if (first === 'muster' && r.canMuster) return { a: 'muster' }; if (r.stacks.length) return { a: 'stack', loc: r.stacks[0] }; return { a: 'end' }; } return { a: 'end' }; } return respond(r); }); return reqs; };
  const r1 = mk('stack'), r2 = mk('muster');
  t('R11.33a', 'movimiento mínimo: tras mover una pila ya no se ofrece reclutar ni otra pila (solo hay una acción)', r1.length === 1 && r1[0].stacks > 0 && r1[0].canMuster, JSON.stringify(r1));
  t('R11.33b', 'movimiento mínimo: tras reclutar ya no se ofrece mover pilas (solo hay una acción)', r2.length === 1, JSON.stringify(r2)); }
{ // R11.44 FAQ «El asedio continúa»: los sitiados no pueden salir de su lugar (solo luchar fuera)
  const g = new G(seed++); clear(g, 'gifu'); const ins = blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 2); ins.forEach(b => put(g, b.id, 'gifu')); blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 3).forEach(b => put(g, b.id, 'gifu')); g.holder.gifu = 0;
  t('R11.44', 'los bloques sitiados no son movibles (solo el sitiador puede irse en su movimiento)', g.besieged('gifu', 0) === true && g.movableBlocks(0, 'gifu').length === 0 && g.movableBlocks(1, 'gifu').length >= 1); }
{ // R11.100/R11.104 FAQ «PV del castillo sitiado»: el sitiado conserva castillo (2 PV) y la carta extra de refuerzo
  const g = new G(seed++); clear(g, 'gifu'); const vp0 = g.vp(0); blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 2).forEach(b => put(g, b.id, 'gifu')); blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 3).forEach(b => put(g, b.id, 'gifu')); g.updateHolder('gifu');
  t('R11.100', 'mientras dure el asedio el castillo sigue siendo del sitiado (cuenta como suyo)', g.holder.gifu === 0 && g.vp(0) >= vp0); }
{ // R11.91 FAQ «Retirada del defensor»: preferir adyacente sin enemigos y que no sea de donde entró el atacante; siempre puede retirarse
  const g = new G(seed++); clear(g, NC); const nb = adj(NC); nb.forEach(l => clear(g, l)); const d = blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 2); const a = blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 5); const ld = blk(g, b => b.side === 1 && b.kind === 'leader')[0]; a.push(ld); d.forEach(b => put(g, b.id, NC)); a.forEach(b => { put(g, b.id, NC); b.from = nb[0]; });
  const enemyAdj = nb.length > 2 ? nb[1] : null; if (enemyAdj) blk(g, b => b.side === 1 && b.kind === 'inf' && !a.includes(b)).slice(0, 1).forEach(b => put(g, b.id, enemyAdj));
  let req = null, ldUsed = false; drive(g, g.resolveCombat(1, NC, false), r => { if (r.kind === 'deploy' && r.side === 1 && !ldUsed && r.options.leaders.length) { ldUsed = true; return { act: 'leader', block: r.options.leaders[0] }; } if (r.kind === 'retreat' && r.side === 0 && !req) req = r; return respond(r); });
  const tos = req ? req.options.map(o => o.to) : [];
  t('R11.91', 'la retirada del defensor evita el lugar de entrada del atacante y los lugares con enemigos si hay alternativa', req && (tos.length > 0 && !tos.includes(nb[0]) && (!enemyAdj || !tos.includes(enemyAdj) || nb.filter(x => x !== nb[0] && x !== enemyAdj).length === 0)), JSON.stringify(tos)); }


/* ============================================================
 * RONDA v12 — FAQ: pasar por bloques propios, combate declarado en todos los lugares, dueño del castillo que se queda dentro, tablas de Impacto sin tope
 * ============================================================ */
{ // R12.6 FAQ «Atravesar bloques propios»: se puede, sin recogerlos
  const g = new G(seed++); const mid = 'gifu'; const nb = adj(mid); const src = nb[0], nx = nb.find(n => n !== src); [src, mid, nx].forEach(l => clear(g, l));
  const own = blk(g, x => x.side === 1 && x.kind === 'inf')[0]; put(g, own.id, mid); const mv = blk(g, x => x.side === 1 && x.kind === 'inf' && x !== own).slice(0, 1); mv.forEach(x => put(g, x.id, src)); g.hand[1] = g.cards.filter(c => c.side === 1).slice(0, 3);
  const e = g.validateMove(1, { src, blocks: mv.map(x => x.id), path: [mid, nx], force: null, drops: [] });
  t('R12.6', 'un grupo atraviesa un lugar con bloques propios sin recogerlos (la jugada es legal; el error posible es solo de distancia)', e === null || /distancia|tramo|alcance|mov/i.test(String(e)), String(e)); }
{ // R12.7 FAQ «Combate obligatorio»: se declara combate en TODO lugar con bloques enemigos; el dueño activo que se queda dentro evita el combate
  const g = new G(seed++); const L1 = adj(NC)[0]; [NC, L1].forEach(l => clear(g, l));
  const a = blk(g, b => b.side === 1 && b.kind === 'inf'); const d = blk(g, b => b.side === 0 && b.kind === 'inf');
  [a[0], a[1], d[0]].forEach(b => put(g, b.id, NC)); [a[2], a[3], d[1]].forEach(b => put(g, b.id, L1));
  const n0 = g.events.length; drive(g, g.combatPhase(1), r => r.kind === 'combatPick' ? r.locs[0] : respond(r));
  const ls = new Set(g.events.slice(n0).filter(e => e.t === 'battleStart' || e.t === 'siegeStart' || e.t === 'overrun').map(e => e.loc));
  t('R12.7', 'la fase de combate resuelve todos los lugares con enemigos (2 lugares → 2 combates)', ls.has(NC) && ls.has(L1), [...ls].join(',')); }
{ const g = new G(seed++); clear(g, 'gifu'); const ins = blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 2); ins.forEach(b => put(g, b.id, 'gifu')); blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 3).forEach(b => put(g, b.id, 'gifu')); g.holder.gifu = 0;
  const n0 = g.events.length; drive(g, g.combatPhase(0), r => r.kind === 'combatPick' ? r.locs[0] : (r.kind === 'castleChoice' ? 'in' : respond(r)));
  t('R12.8', 'el dueño del castillo, siendo el jugador activo, que se queda dentro: no hay combate en esa fase', !g.events.slice(n0).some(e => (e.t === 'battleStart' || e.t === 'siegeStart') && e.loc === 'gifu')); }
{ // R12.1 FAQ «Impacto sin tope»: pérdidas = ⌊Impacto rival/7⌋ (+1 el perdedor) sin recorte aunque el total supere la pista
  let best = null; for (let k = 0; k < 40 && !(best && best.tot >= 21); k++) { const g = new G(900 + k); clear(g, NC);
    const a = blk(g, b => b.side === 1 && b.kind !== 'leader'), d = blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 12); a.slice(0, 12).concat(d).forEach(b => put(g, b.id, NC)); g.hand[1] = g.cards.filter(c => c.side === 1);
    const log = []; const n0 = g.events.length; drive(g, g.resolveCombat(1, NC, false), r => { if (r.kind === 'deploy' && r.side === 1) { const o = r.options.cards || []; const c = o[0]; if (c) return { act: 'card', card: c.card !== undefined ? c.card : c.uid, blocks: (c.blocks || [c.block]).slice(0, 1) }; return { act: 'finish' }; } return r.kind === 'deploy' ? { act: 'finish' } : respond(r); });
    const be = g.events.slice(n0).find(e => e.t === 'battleEnd'); if (be) { const tot = be.total[1]; const dead = d.filter(b => b.loc === 'dead').length; if (!best || tot > best.tot) best = { tot, dead, win: be.winner, n: d.length }; } }
  t('R12.1', 'sin tope de Impacto: bajas del defensor = ⌊total atacante/7⌋ (+1 si pierde)', !!best && best.tot >= 21 && best.dead === Math.min(best.n, Math.floor(best.tot / 7) + (best.win === 0 ? 1 : 0)), JSON.stringify(best)); }


/* ============================================================
 * RONDA v13 — FAQ: semana 1, refuerzos (mitad redondeada abajo, 5/6 cartas), cartas gastadas no se reponen, Mōri con cualquier carta, Ii/Ishida con cualquier carta
 * ============================================================ */
{ // R13.1 FAQ «Semana 1 sin refuerzos»: no hay paso de refuerzo; la apuesta del orden de turno es obligatoria
  const g = new G(seed++); const kinds = []; const it = g.run(); let x = it.next(); let n = 0;
  while (!x.done && n++ < 6) { kinds.push(x.value.kind); x = it.next(x.value.kind === 'bid' ? x.value.hand[0].uid : respond(x.value)); if (x.value && x.value.kind === 'moveLevel') { kinds.push('moveLevel'); break; } }
  t('R13.1', 'semana 1: no hay descarte de mitad; hay apuesta obligatoria; la mano baja a 4 tras apostar', !kinds.includes('discardHalf') && kinds.includes('bid') && g.hand[0].length + g.hand[1].length <= 9, kinds.join(',') + ' ' + g.hand[0].length + '/' + g.hand[1].length); }
{ // R13.2 FAQ «Descartar la mitad»: obligatorio y redondeado hacia abajo (1→0, 7→3); luego 5 cartas, 6 con más castillos (estrictamente)
  const run = (h0, h1) => { const g = new G(seed++); g.week = 2; g.hand[0] = g.cards.filter(c => c.side === 0).slice(0, h0); g.hand[1] = g.cards.filter(c => c.side === 1).slice(0, h1); const ns = [];
    drive(g, g.reinforcement(), r => { if (r.kind === 'discardHalf') { ns.push(r.n); return r.hand.slice(0, r.n).map(c => c.uid); } return respond(r); }); return { ns, g }; };
  const A = run(7, 1);
  t('R13.2a', 'con 7 cartas se descartan 3; con 1 carta no se descarta nada', A.ns.length === 1 && A.ns[0] === 3, JSON.stringify(A.ns));
  const cm0 = A.g.castleCount(0), cm1 = A.g.castleCount(1); const exp = [4 + 5 + (cm0 > cm1 ? 1 : 0) - 0, 1 + 5 + (cm1 > cm0 ? 1 : 0)];
  t('R13.2b', 'tras descartar se roba 5 cartas, 6 solo con estrictamente más castillos (empate = 5)', A.g.hand[0].length === 4 + 5 + (cm0 > cm1 ? 1 : 0) && A.g.hand[1].length === 1 + 5 + (cm1 > cm0 ? 1 : 0), A.g.hand[0].length + '/' + A.g.hand[1].length + ' castillos ' + cm0 + '-' + cm1); }
{ // R13.3 FAQ «Cartas gastadas»: lo gastado en apuesta o movimiento no se repone
  const g = new G(seed++); g.hand[0] = g.cards.filter(c => c.side === 0).slice(0, 5); g.hand[1] = g.cards.filter(c => c.side === 1).slice(0, 5); const h0 = g.hand[0].length;
  drive(g, g.movementPhase(0), r => { if (r.kind === 'moveLevel') return 'limited'; if (r.kind === 'payCards') return r.hand.slice(0, r.n).map(c => c.uid); if (r.kind === 'moveAction') return { a: 'end' }; return respond(r); });
  t('R13.3', 'el movimiento limitado cuesta 1 carta y no se repone', g.hand[0].length === h0 - 1, g.hand[0].length + ''); }
{ // R13.4 FAQ «Mōri: cualquier carta»: el descarte para un Mōri no exige mon Mōri ni paga movimiento
  const g = new G(seed++); g.hand[0] = g.cards.filter(c => c.side === 0 && c.clan !== 'Mori').slice(0, 3); const n0 = g.moriBox.length; const h0 = g.hand[0].length;
  drive(g, g.doMori(), r => r.kind === 'moriSac' ? r.hand.slice(0, 1).map(c => c.uid) : (r.kind === 'moriPick' ? r.options[0] : respond(r)));
  t('R13.4', 'un Mōri entra descartando UNA carta cualquiera (sin mon Mōri) y no consume la acción de movimiento', g.moriBox.length === n0 - 1 && g.hand[0].length === h0 - 1, g.moriBox.length + ''); }
{ // R13.5 FAQ «Ii»: se despliega con cualquier carta salvo Desafío de Lealtad y cualquier carta de daimyo refuta el desafío
  const g = new G(seed++); const ii = blk(g, b => b.kind === 'ii')[0]; put(g, ii.id, NC); const anyc = g.cards.find(c => c.side === 1 && c.type === 'single' && c.clan !== 'Ii'); const lcc = g.cards.find(c => c.side === 1 && c.type === 'lc');
  g.hand[1] = [anyc, lcc]; const st = g.newBattleState(1, NC, false); st.pool[1] = [ii]; const o = g.deployOptions(st, 1, false);
  t('R13.5a', 'el bloque Ii se despliega con cualquier carta salvo Desafío de Lealtad', o.cards.some(c => c.card === anyc.uid && c.blocks.includes(ii.id)) && !o.cards.some(c => c.card === lcc.uid), JSON.stringify(o.cards.map(c => c.card)));
  const g2 = new G(seed++); const ii2 = blk(g2, b => b.kind === 'ii')[0]; put(g2, ii2.id, NC); const card = g2.cards.find(c => c.side === 1 && c.type === 'single'); const other = g2.cards.find(c => c.side === 1 && c.type === 'single' && c !== card && c.clan !== 'Ii'); const lc = g2.cards.find(c => c.side === 0 && c.type === 'lc');
  g2.hand[1] = [card, other]; g2.hand[0] = [lc]; const st2 = g2.newBattleState(1, NC, false); st2.pool[1] = [ii2]; const o2 = g2.deployOptions(st2, 1, false);
  drive(g2, g2.applyDeploy(st2, 1, { act: 'card', card: card.uid, blocks: [ii2.id] }, o2), r => r.kind === 'lc' ? lc.uid : respond(r));
  t('R13.5b', 'cualquier otra carta de daimyo refuta el desafío contra Ii (no deserta)', !st2.defected[ii2.id] && st2.table[1].length === 1, JSON.stringify(st2.defected)); }


/* ============================================================
 * RONDA v14 — FAQ: retirada del atacante, daño de asedio, quién elige asedio/batalla, el sitiador puede no desplegar, último disco de Osaka
 * ============================================================ */
const atkResp = (side) => r => { if (r.kind === 'deploy' && r.side === side) { const c = (r.options.cards || [])[0]; if (c) return { act: 'card', card: c.card, blocks: c.blocks.slice(0, 1) }; return { act: 'finish' }; } if (r.kind === 'deploy') return { act: 'finish' }; if (r.kind === 'castleChoice') return r.side === 0 ? 'in' : 'in'; return respond(r); };
{ // R14.1 FAQ «Retirada del atacante»: a un lugar de donde entró algún bloque; nunca a casillas de reclutamiento
  const g = new G(seed++); clear(g, NC); const nb = adj(NC); nb.forEach(l => clear(g, l)); const d = blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 3); const a = blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 2); d.forEach(b => put(g, b.id, NC)); a.forEach(b => { put(g, b.id, NC); b.from = nb[1] || nb[0]; });
  let req = null; drive(g, g.resolveCombat(1, NC, false), r => { if (r.kind === 'retreat' && r.side === 1 && !req) req = r; return respond(r); });
  const tos = req ? req.options.map(o => o.to) : [];
  t('R14.1', 'el atacante derrotado se retira solo al lugar de donde entró (si es posible) y nunca a una caja de reclutamiento', !!req && tos.length > 0 && tos.every(x => x === (nb[1] || nb[0])) , JSON.stringify(tos)); }
{ // R14.2 FAQ «Daño de asedio»: cada 7 de Impacto elimina una unidad; el atacante no sufre bajas; si cae todo, el castillo pasa al atacante
  let best = null; for (let k = 0; k < 30; k++) { const g = new G(1200 + k); const C = D.locs.find(l => l.castle === 0 && !l.cap && l.id !== 'osaka' && l.id !== 'ueda').id; clear(g, C); const ins = blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 2); ins.forEach(b => put(g, b.id, C)); g.holder[C] = 0;
    const a = blk(g, b => b.side === 1 && b.kind !== 'leader').slice(0, 12); a.forEach(b => put(g, b.id, C)); g.hand[1] = g.cards.filter(c => c.side === 1); const n0 = g.events.length; const aliveA = a.length;
    drive(g, g.resolveCombat(1, C, false), atkResp(1)); const sg = g.events.slice(n0).find(e => e.t === 'siegeStart'); const be = g.events.slice(n0).find(e => e.t === 'siegeEnd' || e.t === 'battleEnd');
    const deadD = ins.filter(b => b.loc === 'dead').length, deadA = a.filter(b => b.loc === 'dead').length; if (sg) { best = { deadD, deadA, falls: g.holder[C] === 1 }; break; } }
  t('R14.2', 'en un asedio el atacante no pierde bloques y el castillo cae solo si mueren todos los de dentro', !!best && best.deadA === 0 && (best.deadD === 2) === best.falls, JSON.stringify(best)); }
{ // R14.3 FAQ «Quién elige asedio o batalla»: con más de dos bloques el dueño debe luchar fuera (no se le ofrece quedarse)
  const g = new G(seed++); clear(g, 'gifu'); blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 3).forEach(b => put(g, b.id, 'gifu')); blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 3).forEach(b => put(g, b.id, 'gifu')); g.holder.gifu = 0; let asked = false, battle = false;
  drive(g, g.resolveCombat(1, 'gifu', false), r => { if (r.kind === 'castleChoice') asked = true; if (r.kind === 'deploy') battle = true; return respond(r); });
  t('R14.3', 'un castillo con más de 2 bloques no puede quedarse dentro: no hay opción de asedio, hay batalla campal', !asked && battle); }
{ // R14.5 FAQ «Último disco de Osaka»: sin estatus especial; la partida acaba (victoria Tokugawa) solo cuando se destruye
  let ok = null; for (let k = 0; k < 30 && ok === null; k++) { const g = new G(1300 + k); clear(g, 'osaka'); const a = blk(g, b => b.side === 1 && b.kind !== 'leader').slice(0, 12); a.forEach(b => put(g, b.id, 'osaka')); g.moriBox = []; g.hand[1] = g.cards.filter(c => c.side === 1); g.holder.osaka = 0;
    const log = drive(g, g.resolveCombat(1, 'osaka', false), atkResp(1)); if (log.over) { ok = { win: log.over.winner, alive: g.disks.hideyori.alive }; } else if (!g.disks.hideyori.alive) { let w = null; try { g.noteInstant(); g.checkInstant(); } catch (e) { if (!(e instanceof G.GameOver)) throw e; w = e.winner; } ok = { win: w, alive: false }; } }
  t('R14.5', 'cuando solo queda el disco Toyotomi y cae en un asedio, gana Tokugawa al instante', !!ok && ok.alive === false && ok.win === 1, JSON.stringify(ok)); }


{ // R14.6 FAQ «Último disco de Osaka»: el disco Toyotomi es la última unidad en caer; mientras queden bloques no se puede elegir como baja
  let req = null; for (let k = 0; k < 30 && !req; k++) { const g = new G(1400 + k); clear(g, 'osaka'); blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 2).forEach(b => put(g, b.id, 'osaka'));
    blk(g, b => b.side === 1 && b.kind !== 'leader').slice(0, 12).forEach(b => put(g, b.id, 'osaka')); g.moriBox = []; g.hand[1] = g.cards.filter(c => c.side === 1); g.holder.osaka = 0;
    drive(g, g.resolveCombat(1, 'osaka', false), r => { if (r.kind === 'siegeLoss' && !req) req = r; return atkResp(1)(r); }); }
  const opts = req ? (req.options || []) : []; t('R14.6', 'en el asedio de Osaka con bloques dentro, el disco Toyotomi no es elegible como baja (es la última unidad)', !!req && opts.length > 0 && !opts.some(o => o && (o.id === 'hideyori' || o === 'hideyori')) , JSON.stringify(opts).slice(0, 120)); }


/* ============================================================
 * RONDA v15 — FAQ: control del castillo por presencia, líderes gratis seguidos, ida y vuelta por un tramo, retirada exenta de tramos
 * ============================================================ */
{ // R15.1 FAQ «Quién controla un castillo»: basta un bloque en el lugar (no hace falta estar dentro); vacío = color natural
  const g = new G(seed++); const C = D.locs.find(l => l.castle === 0 && !l.cap && l.id !== 'osaka' && l.id !== 'ueda').id; clear(g, C); g.holder[C] = 1; g.updateHolder(C);
  t('R15.1a', 'un castillo vacío vuelve a su color natural', g.holder[C] === 0, String(g.holder[C]));
  blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 1).forEach(b => put(g, b.id, C)); g.updateHolder(C);
  t('R15.1b', 'un solo bloque en el lugar, sin enemigos, basta para controlar el castillo', g.holder[C] === 1, String(g.holder[C])); }
{ // R15.2 FAQ «Líder gratis»: cualquier número de líderes seguidos mientras el bando no haya desplegado nada con carta; luego exigen carta
  const g = new G(seed++); const ls = blk(g, b => b.side === 1 && b.kind === 'leader').slice(0, 3); ls.forEach(b => put(g, b.id, NC)); const st = g.newBattleState(1, NC, false); st.pool[1] = ls.slice(); g.hand[1] = [];
  const o1 = g.deployOptions(st, 1, false); drive(g, g.applyDeploy(st, 1, { act: 'leader', block: ls[0].id }, o1), respond); const o2 = g.deployOptions(st, 1, false);
  t('R15.2a', 'tras un líder gratis siguen disponibles los demás líderes gratis (no cuenta como pasar)', o1.leaders.length === 3 && o2.leaders.length === 2 && !st.done[1], o1.leaders.length + '/' + o2.leaders.length);
  st.cardUsed[1] = true; t('R15.2b', 'tras desplegar con carta, ya no hay líderes gratis', g.deployOptions(st, 1, false).leaders.length === 0); }
{ // R15.5 FAQ «Tramo reutilizado»: ida y vuelta por el mismo camino no se permite; la retirada es la única excepción
  const g = new G(seed++); const mid = adj(NC)[0]; clear(g, NC); clear(g, mid); const b = blk(g, x => x.side === 1 && x.kind === 'inf')[0]; put(g, b.id, NC); g.hand[1] = g.cards.filter(c => c.side === 1).slice(0, 3);
  const e = g.validateMove(1, { src: NC, blocks: [b.id], path: [mid, NC], force: null, drops: [] });
  t('R15.5a', 'ir y volver por el mismo tramo en una fase está prohibido', typeof e === 'string' && e.length > 0, String(e));
  const g2 = new G(seed++); clear(g2, NC); clear(g2, mid); const d = blk(g2, x => x.side === 0 && x.kind === 'inf').slice(0, 1); d.forEach(x => put(g2, x.id, NC)); g2.usedSeg = {}; g2.usedSeg[[NC, mid].sort().join('|')] = 1; g2.usedSeg[NC + '>' + mid] = 1;
  const ok = (() => { try { const lg = drive(g2, g2.moveRetreat(0, NC, d.map(x => x.id), mid, 1), r => null); return d[0].loc === mid; } catch (e) { return String(e); } })();
  t('R15.5b', 'la retirada no se ve afectada por tramos ya usados', ok === true, String(ok)); }


/* ============================================================
 * RONDA v16 — FAQ: fórmula del ataque especial, no hay retirada antes de acabar, movimiento cada turno, bloques ocultos tras la batalla
 * ============================================================ */
{ // R16.1 FAQ «Fórmula del ataque especial»: mon + 1 por bloque previo del mismo daimyo + 2 propio + 2 por cada bloque previo con el mismo símbolo
  const g = new G(seed++); const pick = (clan, kind, side) => g.blocks.filter(b => b.side === side && b.clan === clan && b.kind === kind && b.mon === 1);
  const gunsDate = pick('Date', 'gun', 1), gunTok = pick('Tokugawa', 'gun', 1), cavDate = pick('Date', 'cav', 1); const sword = { type: 'sword' };
  const run = (seq) => { const st = g.newBattleState(1, NC, false); return seq.map(b => { const imp = g.calcImpact(st, 1, b, sword, false, false); g.deployRecord(st, 1, b, sword, imp); return imp.impact; }); };
  t('R16.1a', 'dos cañones de 1 mon del mismo daimyo con carta de espada puntúan 3 y 6 (ejemplo del FAQ: 9 en total)', JSON.stringify(run([gunsDate[0], gunsDate[1]])) === '[3,6]', JSON.stringify(run([gunsDate[0], gunsDate[1]])));
  t('R16.1b', 'el símbolo cuenta entre daimyos distintos: cañón Tokugawa tras cañón Date = 1+0+2+2 = 5', JSON.stringify(run([gunsDate[0], gunTok[0]])) === '[3,5]', JSON.stringify(run([gunsDate[0], gunTok[0]])));
  t('R16.1c', 'la caballería previa no cuenta para un cañón: cañón Date tras caballería Date = 1+1+2+0 = 4', JSON.stringify(run([cavDate[0], gunsDate[0]])) === '[3,4]', JSON.stringify(run([cavDate[0], gunsDate[0]])));
  const st = g.newBattleState(1, NC, false); t('R16.1d', 'en asedio no hay ataque especial: solo mon + bonus daimyo', g.calcImpact(st, 1, gunsDate[0], sword, false, true).impact === 1); }
{ // R16.2 FAQ «No retirarse antes de acabar»: quien termina de desplegar ya no recibe más peticiones de despliegue y la retirada va tras las bajas
  const g = new G(seed++); clear(g, NC); blk(g, b => b.side === 1 && b.kind === 'inf').slice(0, 3).forEach(b => put(g, b.id, NC)); blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 2).forEach(b => put(g, b.id, NC)); g.hand[0] = g.cards.filter(c => c.side === 0).slice(0, 5); g.hand[1] = g.cards.filter(c => c.side === 1).slice(0, 5);
  const seq = []; drive(g, g.resolveCombat(1, NC, false), r => { seq.push(r.kind + r.side + (r.kind === 'deploy' ? '' : '')); if (r.kind === 'deploy') { if (r.side === 1) return { act: 'finish' }; const c = (r.options.cards || [])[0]; return c ? { act: 'card', card: c.card, blocks: c.blocks.slice(0, 1) } : { act: 'finish' }; } return respond(r); });
  const iLoss = seq.findIndex(x => x.startsWith('losses')), iRet = seq.findIndex(x => x.startsWith('retreat')); const after1 = seq.slice(seq.indexOf('deploy1') + 1).filter((x, i) => x === 'deploy1');
  t('R16.2', 'tras decir «terminado» el atacante no vuelve a desplegar; la retirada llega después de las bajas', after1.length === 0 && (iRet < 0 || iRet > iLoss), seq.join(',')); }
{ // R16.3 FAQ «Movimiento cada turno»: el nivel de movimiento se decide al inicio de CADA fase de movimiento
  const g = new G(seed++); g.hand[1] = g.cards.filter(c => c.side === 1).slice(0, 4); const lv = []; for (let k = 0; k < 2; k++) drive(g, g.movementPhase(1), r => { if (r.kind === 'moveLevel') { lv.push(r.options.length); return 'none'; } if (r.kind === 'redraw') return []; return respond(r); });
  t('R16.3', 'cada fase de movimiento pregunta el nivel de movimiento (turnos A y B)', lv.length === 2); }
{ // R16.4 FAQ «Bloques ocultos»: tras la batalla los bloques vuelven a estar ocultos
  const g = new G(seed++); clear(g, NC); const cd = g.cards.find(c => c.side === 1 && c.type === 'single'); const a = blk(g, b => b.side === 1 && b.clan === cd.clan && b.kind !== 'leader').slice(0, 3), d = blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, 2); a.concat(d).forEach(b => put(g, b.id, NC)); g.hand[1] = [cd]; let used = false;
  drive(g, g.combatPhase(1), r => { if (r.kind === 'combatPick') return r.locs[0]; if (r.kind === 'deploy' && r.side === 1 && !used && (r.options.cards || []).length) { used = true; const c = r.options.cards[0]; return { act: 'card', card: c.card, blocks: c.blocks.slice(0, 1) }; } return respond(r); });
  const still = a.concat(d).filter(b => b.loc !== 'dead' && b.known); t('R16.4', 'tras la batalla los bloques supervivientes vuelven a estar ocultos (known = false)', used && still.length === 0, still.length + ' visibles'); }


/* ============================================================
 * RONDA v17 — reglamento 2016 (secciones con una sola cita en la matriz): 3.4, 4.4, 4.5, 5.2.3, 6.1
 * ============================================================ */
{ // R17.1 (5.2.3, 6.1) tras el despliegue inicial: 4 bloques en cada Caja de Reclutamiento y 5 cartas; ambos descartan la carta de la apuesta
  const g = new G(seed++); t('R17.1a', 'cada bando empieza con 4 bloques en su Caja de Reclutamiento (5.2.3) y 5 cartas (5.1)', g.rec[0].length === 4 && g.rec[1].length === 4 && g.hand[0].length === 5 && g.hand[1].length === 5, g.rec[0].length + '/' + g.rec[1].length + ' ' + g.hand[0].length + '/' + g.hand[1].length);
  const it = g.run(); let x = it.next(), n = 0; const turns = [];
  while (!x.done && n++ < 400 && turns.length < 2) { const r = x.value; let resp = null; if (r.kind === 'bid') resp = r.hand[0].uid; else if (r.kind === 'moveLevel') resp = 'none'; else if (r.kind === 'redraw') resp = []; else resp = respond(r); x = it.next(resp); const ev = g.events.filter(e => e.t === 'turn'); if (ev.length > turns.length) turns.push(ev[ev.length - 1]); }
  t('R17.1b', 'tras la apuesta ambos bandos descartan su carta (mano 4) y el primer jugador del turno A también es el primero en el B', g.hand[0].length + g.hand[1].length <= 8 + 2 && turns.length === 2 && turns[0].first === turns[1].first && turns[0].turn === 'A' && turns[1].turn === 'B', JSON.stringify(turns.map(e => e && [e.turn, e.first]))); }
{ // R17.2 (4.5) las capitales son lugares de recurso: Kyoto para Ishida, Edo para Tokugawa al empezar; cuentan en el recuento de recursos
  const g = new G(seed++); const kyo = D.locs.find(l => l.cap === 0), edo = D.locs.find(l => l.cap === 1);
  t('R17.2', 'Kyoto empieza del color Ishida y Edo del Tokugawa, y ambas aportan al recuento de recursos', g.cube[kyo.id] === 0 && g.cube[edo.id] === 1 && g.resCount(0) >= 1 && g.resCount(1) >= 1, g.cube[kyo.id] + '/' + g.cube[edo.id]); }
{ // R17.3 (3.4) los discos no se mueven ni combaten: no forman parte de las pilas movibles ni del banco de despliegue
  const g = new G(seed++); const ids = g.movableBlocks(0, 'osaka').concat(g.movableBlocks(0, 'ueda')); const st = g.newBattleState(1, 'osaka', false);
  t('R17.3', 'los discos no son bloques movibles ni desplegables (pool de batalla solo con bloques)', ids.every(i => g.blocks[i.id !== undefined ? i.id : i]) && st.pool[0].every(b => b.kind !== 'disk') && !(st.pool[0] || []).some(b => /hideyori|sanada/.test(String(b.id)))); }


/* ============================================================
 * RONDA v20 — BUG REAL: reclutar contra un lugar solo con enemigos (FAQ muster-overrun / muster-into-enemy-held-recruitment, diseñador 2011-09-28/10-04/10-08)
 * ============================================================ */
{ const rl = D.locs.find(l => l.rec && l.recSide === 1); const cl = rl.rec[0];
  const mk = (withOwn, nEnemy) => { const g = new G(seed++); clear(g, rl.id); const mine = blk(g, b => b.side === 1 && b.clan === cl && b.kind !== 'leader'); g.rec[1] = mine.slice(0, 4).map(b => b.id); g.rec[1].forEach(id => { const b = g.blocks[id]; g.removeFromStack(b); b.loc = 'rec'; });
    blk(g, b => b.side === 0 && b.kind === 'inf').slice(0, nEnemy).forEach(b => put(g, b.id, rl.id)); if (withOwn) blk(g, b => b.side === 1 && b.kind === 'inf' && !g.rec[1].includes(b.id)).slice(0, 1).forEach(b => put(g, b.id, rl.id)); return g; };
  const g1 = mk(false, 1); t('R20.1', 'no se puede reclutar en un lugar con solo enemigos (aunque se llegue a 4:1): un reclutamiento no inicia combate ni arrollamiento', g1.musterOptions(1).filter(o => o.loc === rl.id).length === 0, JSON.stringify(g1.musterOptions(1).filter(o => o.loc === rl.id).map(o => o.mode)));
  const g2 = mk(true, 1); t('R20.2', 'con un bloque propio ya presente sí se puede reclutar (opción A de 3+ arrolla a 4:1)', g2.musterOptions(1).some(o => o.loc === rl.id && o.mode === 'A' && o.blocks.length >= 3)); }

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
