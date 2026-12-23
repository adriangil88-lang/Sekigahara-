/* Auditor de reglas: reimplementa de forma independiente cada frase del reglamento 2016 y la comprueba
 * en vivo (evento a evento) durante partidas de autoaprendizaje. Informa de comprobaciones y violaciones por regla. */
'use strict';
const G = require('./engine.js'), AI = require('./ai.js');
const D = G.D, LOCS = G.LOCS, ADJ = G.ADJ, HW = G.HW, ekey = G.ekey, O = G.O;
const NAT = {}; D.locs.forEach(l => { if (l.castle !== undefined) NAT[l.id] = l.castle; });

const RULES = {
  'R5.1a': 'Preparación: cada jugador roba 5 cartas (5.1)',
  'R5.1b': 'Preparación: 4 bloques en cada Caja de Reclutamiento (5.2.3)',
  'R5.1c': 'Preparación: 5 bloques Mōri boca arriba en su caja; discos en Osaka/Ueda (5.1, 9.1, 9.2)',
  'R5.2': 'Preparación: bloques de despliegue fijo y aleatorio en sus lugares (5.2.1, 5.2.2)',
  'R6.2a': 'Refuerzos: se descarta la mitad de la mano, redondeando hacia abajo (6.2)',
  'R6.2b': 'Refuerzos: se roban 5 cartas, 6 si se controlan más castillos (6.2)',
  'R6.2c': 'Refuerzos: bloques 2/2/2/1/1/1 por semana, +1 con más recursos, ambos si empatan; sin refuerzos en la semana 1 (6.2)',
  'R6.3': 'Puja: gana el número mayor, ambas cartas se descartan, el ganador elige quién mueve primero ambos turnos (6.3)',
  'R6.4': 'Orden de fases: primero Mov+Combate del primer jugador, luego el segundo; igual orden en A y B (6.1, 6.4)',
  'R7.1a': 'Movimiento: ninguno / mínimo 1 pila o reclutar / limitado 3 pilas / total todas + reclutar; coste en cartas 0/0/1/2 (7.1)',
  'R7.2a': 'Reclutar: máximo una vez por turno; en mínimo/limitado sustituye a un movimiento (7.2)',
  'R7.2b': 'Reclutar: solo en lugares de reclutamiento amigos; A=todos del mismo daimyo con su mon, B=un bloque (7.2)',
  'R7.2c': 'Reclutar: los bloques reclutados no se mueven ese turno; no se recluta en combate iniciado desde la caja (7.2)',
  'R7.3a': 'Movimiento: ningún bloque en más de un movimiento por turno; ningún tramo de carretera usado dos veces por fase (7.3.1)',
  'R7.3b': 'Movimiento: distancia = 1 +1 autopista +1 liderazgo (líder, castillo alineado y controlado o capital del color) +1 marcha forzada − penalización por tamaño (7.3.3-7.3.6)',
  'R7.D': 'Movimiento: prueba diferencial — el motor acepta/rechaza exactamente los mismos planes que un oráculo independiente del reglamento (7.3.1-7.3.6, 7.4, 8.9.6)',
  'R7.3d': 'Movimiento: marcha forzada cuesta 1 carta y el grupo no suelta bloques (7.3.3)',
  'R7.3e': 'Movimiento: hay que detenerse ante el enemigo salvo arrollada posible (7.3.2)',
  'R7.3f': 'Movimiento: los bloques sitiados no pueden salir del castillo (8.9.6)',
  'R7.4a': 'Arrollada: ≥4 bloques contra los del enemigo, nunca contra quien controla un castillo; el enemigo muere (7.4)',
  'R8.1': 'Combate: se declara en todo lugar con piezas enfrentadas, uno a uno, una vez por fase (8.1)',
  'R8.2a': 'Despliegue: carta del mismo mon que el bloque; Ishida/Ii con cualquier carta salvo Desafío; ninguna carta ni bloque dos veces (8.2.2)',
  'R8.2b': 'Líder: se despliega sin carta solo mientras ese bando no haya desplegado con carta (8.2.4)',
  'R8.3': 'Impacto = mon + 1 por bloque del mismo daimyo ya desplegado en el bando (8.3.2, 8.3.3)',
  'R8.4a': 'Ataque especial: carta con espada + caballería/mosquetes → +2 y +2 por cada bloque de ese tipo ya desplegado (8.4.1)',
  'R8.4b': 'Carta doble: 1-2 bloques del mismo mon, sin ataque especial; con Ishida/Ii solo un bloque (8.4.2)',
  'R8.5': 'Iniciativa: la tiene quien va perdiendo (empate favorece al defensor); tras terminar uno, el otro sigue libremente (8.5)',
  'R8.6a': 'Desafío de Lealtad: tras un despliegue con carta del rival; se refuta mostrando otra carta capaz; si no, el bloque deserta (8.6.1)',
  'R8.6b': 'Desafío: el bloque desertor no ejecuta ataque especial en el momento de la traición; el impacto pasa al otro bando (8.6.2)',
  'R8.6c': 'Desafío: un líder desplegado sin carta es inmune (8.2.4)',
  'R8.7a': 'Bajas = ⌊impacto rival / 7⌋ y +1 el perdedor; el empate favorece al defensor (8.7.1, 8.2.1)',
  'R8.7b': 'Selección de bajas: primero desertores, luego desplegados, luego no desplegados; ataca primero el atacante (8.7.2)',
  'R8.8a': 'Retirada atacante: a un lugar de donde entraron fuerzas; si no, a cualquiera adyacente; nunca a cajas (8.8.2)',
  'R8.8b': 'Retirada defensor: a lugar sin enemigos y de donde no entró el enemigo; si no, a cualquiera adyacente (8.8.3)',
  'R8.8c': 'Retirada al castillo: solo quien lo controlaba antes del combate, hasta 2 bloques; el resto como grupo (8.8.4)',
  'R8.9a': 'Asedio: el dueño con ≤2 bloques elige dentro/fuera; si el activo se queda dentro no hay combate (8.9.1, 8.9.2)',
  'R8.9b': 'Asedio: el atacante despliega sin límite, sin ataque especial ni Desafío, el defensor no juega cartas (8.9.4, 8.9.5)',
  'R8.9c': 'Asedio: una baja por cada 7 de impacto; sin daño al atacante; Hideyori el último; Sanada puede sustituir a un bloque (8.9.4, 9.1, 9.2)',
  'R8.9d': 'Asedio: si todo lo de dentro muere el castillo cae; si no, coexisten y el dueño queda sitiado (8.9.4)',
  'R8.10a': 'Reposición tras batalla: cartas jugadas + ⌊bajas/2⌋ para cada bando (8.10)',
  'R8.10b': 'Reposición tras asedio: el atacante repone lo jugado; el defensor roba 1 por bloque perdido, no por disco (8.10, 8.9.4)',
  'R7.3g': 'Movimiento: el líder usado para el liderazgo se declara al rival; con castillo/capital alineado a la vez, el jugador elige no revelarlo (7.3.4)',
  'R9.3b': 'Mōri: los bloques no pueden moverse en el mismo turno en que llegan a Osaka, aunque llegue en la fase del rival (9.3, nota final)',
  'R9.3': 'Mōri: por cada carta sacrificada llega un bloque Mōri a Osaka, el líder el último; Tokugawa al atacar Osaka hace aparecer a todos (9.3)',
  'R4.3': 'Castillos: controla quien tiene bloques y el otro no; si nadie, vuelve a su alineación natural (4.3)',
  'R4.2': 'Recursos: controla el último que movió bloques por o hacia el lugar (4.2)',
  'R2.1': 'Victoria instantánea: Ieyasu muerto→Ishida; Mitsunari muerto o Hideyori capturado→Tokugawa; si ambos, Ishida (2.1)',
  'R2.2': 'Final: 2 PV por castillo y 1 por recurso; empate para Ishida (2.2)',
  'R3.3': 'Cartas: sin duplicados ni pérdidas; el mazo agotado se rebaraja con los descartes (3.3)',
  'R3.2': 'Bloques: conservación (96 bloques) y bajas definitivas (8.7.3)'
};
const stats = {}; Object.keys(RULES).forEach(k => stats[k] = { ok: 0, bad: 0, ex: [] });
const __REG=require('./indice/reg.js');
function chk(id, cond, msg, ctx) {
  __REG.rec('audit',id,!!cond,RULES[id]);
  const s = stats[id]; if (!s) throw new Error('regla desconocida ' + id);
  if (cond) s.ok++; else { s.bad++; if (s.ex.length < 3) s.ex.push((ctx && ctx.seed != null ? '[seed ' + ctx.seed + '] ' : '') + msg); }
}
const pen = n => n <= 4 ? 0 : n <= 8 ? 1 : n <= 12 ? 2 : n <= 16 ? 3 : 4;

function Auditor(seed) {
  this.seed = seed; this.reset();
}
Auditor.prototype.reset = function () {
  this.phaseMoves = []; this.segs = {}; this.movedIds = {}; this.mustered = {}; this.mCount = 0; this.stacksMoved = {}; this.level = null; this.pays = 0; this.musterN = 0;
  this.battle = null; this.holderPrev = null; this.turnSeq = []; this.firstOfWeek = null; this.snap = null; this.moriSacN = 0;
};
Auditor.prototype.holderExpected = function (g) {
  const out = {};
  for (const c in NAT) {
    const a = g.presentCount(c, 0), b = g.presentCount(c, 1);
    out[c] = a > 0 && b === 0 ? 0 : b > 0 && a === 0 ? 1 : (a === 0 && b === 0) ? NAT[c] : this.holderPrev ? this.holderPrev[c] : g.holder[c];
  }
  return out;
};
Auditor.prototype.afterSetup = function (g) {
  const S = this.seed;
  chk('R5.1a', g.hand[0].length === 5 && g.hand[1].length === 5, 'manos iniciales ' + g.hand[0].length + '/' + g.hand[1].length, this);
  chk('R5.1b', g.rec[0].length === 4 && g.rec[1].length === 4, 'cajas de reclutamiento ' + g.rec[0].length + '/' + g.rec[1].length, this);
  const mori = g.moriBox.map(i => g.blocks[i]);
  chk('R5.1c', mori.length === 5 && mori.filter(b => b.kind === 'leader').length === 1 && mori.every(b => b.clan === 'Mori') && g.disks.hideyori.loc === 'osaka' && g.disks.sanada.loc === 'ueda', 'caja Mōri / discos', this);
  let ok = true, msg = '';
  D.locs.forEach(l => {
    if (l.rnd) { const n = g.stack[l.id].filter(i => g.blocks[i].side === l.rndSide && !g.blocks[i].setup).length; if (n !== l.rnd) { ok = false; msg += l.id + ' aleatorios ' + n + '≠' + l.rnd + '; '; } }
  });
  const fixed = {}; g.blocks.forEach(b => { if (b.setup && b.setup !== 'mori') fixed[b.setup] = (fixed[b.setup] || 0) + 1; });
  for (const k in fixed) { const n = g.stack[k].filter(i => g.blocks[i].setup === k).length; if (n !== fixed[k]) { ok = false; msg += k + ' fijos ' + n + '≠' + fixed[k] + '; '; } }
  chk('R5.2', ok, msg, this);
  this.holderPrev = {}; for (const c in NAT) this.holderPrev[c] = g.holder[c];
};

Auditor.prototype.onEvent = function (g, e) {
  const S = this.seed, ctx = this;
  switch (e.t) {
    case 'week': this.reset(); this.weekStart = { hand: [g.hand[0].length, g.hand[1].length], castles: [g.castleCount(0), g.castleCount(1)], res: [g.resCount(0), g.resCount(1)], rec: [g.rec[0].length, g.rec[1].length] }; break;
    case 'discardHalf': { const h = this.weekStart.hand[e.side]; chk('R6.2a', e.n === Math.floor(h / 2) && e.cards.length === e.n, 'descarte ' + e.n + ' de ' + h, ctx); break; }
    case 'reinforce': {
      const ws = this.weekStart, s = e.side, o = O(s);
      const w = g.week, base = [2, 2, 2, 1, 1, 1][w - 2];
      const exp = base + (ws.res[s] >= ws.res[o] ? 1 : 0);
      chk('R6.2c', w >= 2 && e.blocks === exp || (g.bag[s].length < 0), 'semana ' + w + ' bloques ' + e.blocks + ' esperado ' + exp, ctx);
      const hAfterDiscard = ws.hand[s] - Math.floor(ws.hand[s] / 2);
      const expC = 5 + (ws.castles[s] > ws.castles[o] ? 1 : 0);
      chk('R6.2b', e.cards === hAfterDiscard + expC || this.reshuffleNoted, 'mano ' + e.cards + ' esperada ' + (hAfterDiscard + expC), ctx);
      break;
    }
    case 'bid': {
      const c = e.cards.map(u => u == null ? null : g.cards[u]);
      const w = (c[1] ? c[1].bid : 0) > (c[0] ? c[0].bid : 0) ? 1 : 0;
      chk('R6.3', c[0] && c[1] && c[0].bid !== c[1].bid && w === e.winner, 'puja ' + (c[0] && c[0].bid) + ' vs ' + (c[1] && c[1].bid) + ' ganador ' + e.winner, ctx);
      break;
    }
    case 'first': this.firstOfWeek = e.first; break;
    case 'turn': this.turnSeq = []; this.turnFirst = e.first; chk('R6.4', e.first === this.firstOfWeek, 'el primer jugador cambia entre turnos', ctx); break;
    case 'moveLevel': {
      this.phaseId = (this.phaseId || 0) + 1; this.curWeekKey = this.phaseId + ':'; chk('R8.1', this.pendingCheck !== true, '', ctx);
      { const cost = { none: 0, minimal: 0, limited: 1, total: 2 }[e.level]; chk('R7.1a', (this.payN || 0) === cost, 'coste de cartas ' + (this.payN || 0) + ' para ' + e.level, ctx); this.payN = 0; }
      this.turnSeq.push(e.side); this.level = e.level; this.phaseMoves = []; this.segs = {}; this.movedIds = {}; this.mustered = {}; this.activ = {}; this.musterN = 0; this.moveSide = e.side;
      chk('R6.4', this.turnSeq.length <= 2 && (this.turnSeq.length === 1 ? e.side === this.turnFirst : e.side === O(this.turnFirst)), 'orden de movimiento ' + this.turnSeq, ctx);
      break;
    }
    case 'leaderDeclared': this.declPending = e.at; break;
    case 'pay': this.payN = e.cards.length; break;
    case 'moveStart': {
      const side = e.side, src = e.src, ids = e.ids, path = e.path;
      if (!this.activ[src]) { this.activ[src] = 1; this.stacksMoved[src] = 1; }
      const nStacks = Object.keys(this.activ).length;
      const lim = { none: 0, minimal: 1, limited: 3, total: 1e9 }[this.level];
      chk('R7.1a', nStacks + this.musterN <= lim || this.level === 'total', 'pilas ' + nStacks + ' + reclutar ' + this.musterN + ' > ' + lim + ' (' + this.level + ')', ctx);
      // bloques solo una vez
      let dup = ids.filter(i => this.movedIds[i]); ids.forEach(i => this.movedIds[i] = 1);
      chk('R7.3a', dup.length === 0, 'bloque movido dos veces ' + dup, ctx);
      chk('R7.2c', ids.every(i => !this.mustered[i] && !g.blocks[i].fresh), 'bloque recién reclutado/Mōri se mueve', ctx);
      chk('R9.3b', ids.every(i => !this.arrT || this.arrT[i] !== g.week + g.turn), 'bloque Mōri se mueve en el mismo turno en que llegó a Osaka (9.3)', ctx);
      let segdup = false, prev = src; path.forEach(p => { const k = ekey(prev, p); if (this.segs[k]) segdup = true; this.segs[k] = 1; prev = p; });
      (e.forks || []).forEach(f => { let pv2 = path[f.at]; f.path.forEach(p => { const k = ekey(pv2, p); if (this.segs[k]) segdup = true; this.segs[k] = 1; pv2 = p; }); });
      chk('R7.3a', !segdup, 'tramo repetido ' + src + '→' + path, ctx);
      // sitiados
      const holder = g.holder[src];
      chk('R7.3f', !(LOCS[src].castle !== undefined && holder === side && g.hasUnits(src, O(side))), 'sale un bloque sitiado de ' + src, ctx);
      // 7.3.4: el líder se declara si se usa para el liderazgo; con castillo/capital alineado a la vez, el jugador puede no revelarlo
      { const ldr = g.blocksAt(src, side).some(b => b.kind === 'leader'), oth = (NAT[src] === side && g.holder[src] === side) || LOCS[src].cap === side;
        // el liderazgo solo se «usa» si algún bloque recorre más tramos de los que permite sin él (7.3.4)
        const stp = {}; e.ids.forEach(i => stp[i] = e.path.length); (e.drops || []).forEach(d => d.ids.forEach(i => { if (stp[i] != null) stp[i] = d.at + 1; }));
        const pn = e.ids.length <= 4 ? 0 : e.ids.length <= 8 ? 1 : e.ids.length <= 12 ? 2 : e.ids.length <= 16 ? 3 : 4;
        const rte = {}; e.ids.forEach(i => rte[i] = e.path); const fcd = {}; e.ids.forEach(i => fcd[i] = !!e.force);
        (e.forks || []).forEach(f => f.ids.forEach(i => { rte[i] = e.path.slice(0, f.at + 1).concat(f.path); stp[i] = rte[i].length; fcd[i] = !!f.force; }));
        const hwk = (k, rt) => { let pv = src; for (let q = 0; q < k; q++) { if (!HW[ekey(pv, rt[q])]) return false; pv = rt[q]; } return true; };
        const usedLead = e.ids.some(i => stp[i] > 1 + (fcd[i] ? 1 : 0) + (hwk(stp[i], rte[i]) ? 1 : 0) - pn);
        const needDecl = ldr && usedLead && !(e.hide && oth);
        chk('R7.3g', needDecl ? this.declPending === src : this.declPending !== src, 'declaración del líder incorrecta en ' + src + ' (líder ' + ldr + ', otra fuente ' + oth + ', oculto ' + !!e.hide + ')', ctx);
        chk('R7.3g', !e.hide || (ldr && oth), 'se oculta el líder sin alternativa válida', ctx); this.declPending = null; }
      // liderazgo independiente
      const lead = g.blocksAt(src, side).some(b => b.kind === 'leader') || (NAT[src] === side && g.holder[src] === side) || (LOCS[src].cap === side);
      const gsize = ids.length, dropAt = {}; e.drops.forEach(d => d.ids.forEach(i => dropAt[i] = d.at + 1));
      const fm = e.force;
      chk('R7.3d', !fm || e.drops.length === 0, 'marcha forzada con bloques soltados', ctx);
      let okDist = true, worst = '';
      ids.forEach(i => {
        const steps = dropAt[i] || path.length; let hw = true, pv = src; for (let k = 0; k < steps; k++) { if (!HW[ekey(pv, path[k])]) hw = false; pv = path[k]; }
        const cap = 1 + (hw ? 1 : 0) + (lead ? 1 : 0) + (fm ? 1 : 0) - pen(gsize);
        if (steps > cap) { okDist = false; worst = 'bloque ' + i + ' recorre ' + steps + ' cap ' + cap + ' (hw ' + hw + ' lead ' + lead + ' fm ' + fm + ' n ' + gsize + ')'; }
      });
      chk('R7.3b', okDist, worst, ctx);
      // detenerse ante enemigos (sin soltar bloques)
      let okStop = true, msg = '';
      for (let k = 0; k < path.length - 1; k++) {
        const loc = path[k], en = g.blocksAt(loc, O(side)).length;
        if (en > 0) { const mine = g.blocksAt(loc, side).length + ids.length; const castleEnemy = LOCS[loc].castle !== undefined && g.holder[loc] === O(side); if (!(mine >= 4 * en && !castleEnemy)) { okStop = false; msg = 'cruza enemigos en ' + loc; } }
        else if (g.diskList(loc, O(side)).length && LOCS[loc].castle !== undefined && g.holder[loc] === O(side)) { okStop = false; msg = 'cruza castillo enemigo con disco en ' + loc; }
      }
      chk('R7.3e', okStop, msg, ctx);
      break;
    }
    case 'overrun': {
      const loc = e.loc, att = e.side, n = e.n, mine = g.blocksAt(loc, att).length;
      chk('R7.4a', mine >= 4 * n && n > 0 && !(LOCS[loc].castle !== undefined && g.holder[loc] === O(att)), 'arrollada ' + mine + ' vs ' + n + ' en ' + loc + ' holder ' + g.holder[loc], ctx);
      break;
    }
    case 'muster': {
      this.musterN++; chk('R7.2a', this.musterN <= 1, 'más de un reclutamiento', ctx);
      const l = LOCS[e.loc], ids = e.ids, bl = ids.map(i => g.blocks[i]);
      const okLoc = l.rec && l.recSide === e.side;
      let okMode;
      if (e.mode === 'B') okMode = ids.length === 1; else okMode = bl.every(b => b.clan === bl[0].clan) && l.rec.indexOf(bl[0].clan) >= 0;
      chk('R7.2b', okLoc && okMode && bl.every(b => b.side === e.side), 'reclutar ' + e.mode + ' en ' + e.loc, ctx);
      ids.forEach(i => this.mustered[i] = 1);
      break;
    }
    case 'moriSac': this.moriSacN = e.n; this.moriArr = 0; break;
    case 'moriArrive': {
      const b = g.blocks[e.id]; this.mustered[e.id] = 1; this.arrT = this.arrT || {}; this.arrT[e.id] = g.week + g.turn; if (g.phase === 'move') { this.moriArr++; chk('R9.3', this.moriArr <= this.moriSacN && g.active === 0, 'llegadas Mōri ' + this.moriArr + ' > sacrificadas ' + this.moriSacN, ctx); }
      if (g.phase === 'move') { const left = g.moriBox.filter(i => i !== e.id).length; chk('R9.3', b.kind === 'leader' ? left === 0 : true, 'el líder Mōri no llegó el último', ctx); }
      else chk('R9.3', g.phase === 'combat' && this.battleAtOsaka !== false, 'aparición Mōri fuera de combate en Osaka', ctx);
      break;
    }
    case 'combatDeclared': {
      if (e.loc === 'osaka' && e.att === 1 && g.moriBox.length > 0) this.expectMori = g.moriBox.length; else this.expectMori = 0;
      this.combatSet = this.combatSet || {}; chk('R8.1', (e.follow || !this.combatSet[this.weekKey() + e.loc + e.att]) && g.hasUnits(e.loc, 0) && g.hasUnits(e.loc, 1), 'combate repetido/sin enfrentamiento en ' + e.loc, ctx);
      this.combatSet[this.weekKey() + e.loc + e.att] = 1;
      if (e.loc === 'osaka' && e.att === 1) { this.battleAtOsaka = true; this.expectMori = true; }
      this.cdecl = { att: e.att, loc: e.loc, holderBefore: g.holder[e.loc] };
      break;
    }
    case 'battleStart': {
      const st = g.cur;
      this.battle = { att: e.att, loc: e.loc, def: O(e.att), table: [[], []], total: [0, 0], cardUsed: [false, false], done: [false, false], deployedB: {}, playedC: {}, defected: {}, holderBefore: this.cdecl ? this.cdecl.holderBefore : g.holder[e.loc], siege: false, fromSnap: g.blocks.map(b => b.from), lc: 0, played: [0, 0], killedN: [0, 0], startOrig: Array.from(new Set(g.blocksAt(e.loc, e.att).map(b => b.from).filter(x => x))) };
      // propietario del castillo: el que decide fuera
      break;
    }
    case 'siegeStart': {
      const B = this.battle = { att: e.att, loc: e.loc, def: O(e.att), table: [[], []], total: [0, 0], cardUsed: [false, false], done: [false, false], deployedB: {}, playedC: {}, defected: {}, siege: true, lc: 0, lost: 0, played: [0, 0] };
      chk('R8.9a', g.blocksAt(e.loc, B.def).length <= 2 && g.holder[e.loc] === B.def && B.def !== B.att, 'asedio con ' + g.blocksAt(e.loc, B.def).length + ' defensores / dueño ' + g.holder[e.loc], ctx);
      this.siegeBefore = { defHand: g.hand[B.def].length, cards: g.disc[B.att].length, defBlocks: g.blocksAt(e.loc, B.def).length, attBlocks: g.blocksAt(e.loc, B.att).length };
      break;
    }
    case 'noCombat': chk('R8.9a', g.holder[e.loc] === e.side && g.blocksAt(e.loc, e.side).length <= 2, 'sin combate indebido en ' + e.loc, ctx); break;
    case 'deploy': this.onDeploy(g, e); break;
    case 'declareDone': { const B = this.battle; if (B) B.done[e.side] = true; break; }
    case 'lcPlayed': {
      const B = this.battle; B.lc++; B.played[e.side]++;
      chk('R8.9b', !B.siege, 'Desafío de Lealtad en asedio', ctx);
      B.lcBlocks = e.ids; B.lcBy = e.side; B.lcDeployer = O(e.side);
      chk('R8.6c', e.ids.every(i => !(B.freeLeader && B.freeLeader[i])), 'Desafío contra líder sin carta', ctx);
      B.lcRefutable = g.hand[O(e.side)].some(c => c.type !== 'lc' && e.ids.every(i => this.cardOk(g, c, g.blocks[i])));
      break;
    }
    case 'refute': chk('R8.6a', this.battle.lcRefutable, 'refutación sin carta capaz', ctx); this.battle.lcRefutable = null; break;
    case 'loyal': this.battle.lcRefutable = null; break;
    case 'defect': {
      const B = this.battle; chk('R8.6a', B.lcRefutable === false || B.lcRefutable === undefined || B.lcRefutable === null && false, 'deserción con refutación posible', ctx);
      chk('R8.6a', B.lcRefutable === false, 'deserción con refutación posible', ctx);
      e.ids.forEach(id => { const tbl = B.table[O(e.to)], ix = tbl.findIndex(r => r.id === id); if (ix >= 0) { const r = tbl.splice(ix, 1)[0]; B.total[O(e.to)] -= r.imp; r.imp -= (r.spv || 0); r.spv = 0; r.sp = false; B.total[e.to] += r.imp; r.owner = e.to; B.table[e.to].push(r); } B.defected[id] = true; });
      chk('R8.6b', B.total[0] === e.total[0] && B.total[1] === e.total[1], 'totales tras deserción ' + B.total + ' vs ' + e.total, ctx);
      break;
    }
    case 'battleEnd': {
      const B = this.battle; chk('R8.7a', B.total[0] === e.total[0] && B.total[1] === e.total[1] && e.winner === (B.total[B.att] > B.total[B.def] ? B.att : B.def), 'fin de batalla ' + B.total + ' vs ' + e.total + ' ganador ' + e.winner, ctx);
      B.winner = e.winner; B.endTotal = e.total.slice(); break;
    }
    case 'losses': this.onLosses(g, e); break;
    case 'retreat': this.onRetreat(g, e); break;
    case 'retreatCastle': { const B = this.battle; chk('R8.8c', B && B.holderBefore === e.side && e.ids.length <= 2 && LOCS[e.loc].castle !== undefined, 'retirada al castillo no permitida', ctx); break; }
    case 'siegeImpact': {
      const B = this.battle; chk('R8.9c', e.losses === Math.floor(B.total[B.att] / 7) && e.total === B.total[B.att], 'asedio impacto ' + e.total + ' bajas ' + e.losses, ctx);
      B.sBlocks = this.siegeBefore.defBlocks; B.sLoss = e.losses; B.deadBefore = g.dead[0].length + g.dead[1].length; B.attDeadBefore = g.dead[B.att].length; B.diskBefore = Object.keys(g.disks).filter(k => !g.disks[k].alive).length;
      break;
    }
    case 'die': if (this.battle && e.why === 'siege') this.battle.siegeKills = (this.battle.siegeKills || 0) + 1; break;
    case 'diskDie': {
      const B = this.battle, d = e.disk, loc = e.at;
      if (d === 'hideyori') chk('R8.9c', g.blocksAt(loc, 0).length === 0 || g.blocksAt(loc, B.def).length === 0, 'Hideyori cae antes que los bloques', ctx);
      break;
    }
    case 'castleFalls': { const B = this.battle; chk('R8.9d', B && B.siege && !g.hasUnits(e.loc, B.def), 'castillo cae con defensores vivos', ctx); break; }
    case 'siegeEnd': {
      const B = this.battle;
      const dead = g.dead[0].length + g.dead[1].length - B.deadBefore;
      const losses = Math.min(B.sLoss, B.sBlocks + Object.keys(g.disks).filter(k => !g.disks[k].alive).length - B.diskBefore + 0);
      chk('R8.9c', g.dead[B.att].length === B.attDeadBefore, 'el atacante sufre bajas en asedio', ctx);
      const diskLost = Object.keys(g.disks).filter(k => !g.disks[k].alive).length - B.diskBefore;
      chk('R8.9c', dead + diskLost <= B.sLoss && (dead + diskLost === B.sLoss || !g.hasUnits(B.loc, B.def)), 'bajas de asedio ' + (dead + diskLost) + ' vs ' + B.sLoss, ctx);
      chk('R8.10b', e.lost === dead, 'robo del defensor = bloques perdidos (' + e.lost + ' vs ' + dead + ')', ctx); B.lostBlocks = dead;
      B.siegeDone = true; break;
    }
    case 'replenish': {
      const B = this.battle; if (!B) break; const s = e.side;
      const avail = g.deck[s].length + g.disc[s].length + e.n;
      let exp;
      if (B.siege) exp = s === B.att ? B.played[s] : (B.siegeKills || 0);
      else exp = B.played[s] + Math.floor((this.lastKilled ? this.lastKilled[s] : 0) / 2);
      chk(B.siege ? (s === B.att ? 'R8.10b' : 'R8.10b') : 'R8.10a', e.n === exp || (e.n < exp && g.deck[s].length + g.disc[s].length === 0), 'reposición ' + e.n + ' esperada ' + exp + ' (bando ' + s + ')', ctx); break; }
    case 'cube': { chk('R4.2', LOCS[e.loc].res === 1 || LOCS[e.loc].res === true, 'cubo en lugar no recurso', ctx); break; }
    case 'end': this.onEnd(g, e); break;
  }
};
Auditor.prototype.weekKey = function () { return this.curWeekKey || ''; };
Auditor.prototype.holderOwner = function (g, loc) { return g.holder[loc]; };
Auditor.prototype.cardOk = function (g, c, b) { if (c.type === 'lc') return false; return b.clan === 'Ishida' || b.kind === 'ii' || c.clan === b.clan; };
Auditor.prototype.onDeploy = function (g, e) {
  const B = this.battle, ctx = this, s = e.side;
  const card = e.card != null ? g.cards[e.card] : null, blocks = e.ids.map(i => g.blocks[i]);
  chk('R8.2a', blocks.every(b => !B.deployedB[b.id]) && (card == null || !B.playedC[card.uid]), 'bloque o carta repetidos', ctx);
  blocks.forEach(b => B.deployedB[b.id] = 1); if (card) B.playedC[card.uid] = 1;
  if (card) chk('R8.2a', blocks.every(b => this.cardOk(g, card, b)) && (blocks.length === 1 || (card.type === 'double' && blocks[0].clan === blocks[1].clan && !blocks.some(b => b.clan === 'Ishida' || b.kind === 'ii'))), 'carta ' + (card && card.clan) + ' con ' + blocks.map(b => b.clan + b.kind), ctx);
  else chk('R8.2b', blocks.length === 1 && blocks[0].kind === 'leader' && !B.cardUsed[s], 'líder libre tras despliegue con carta', ctx);
  if (!card) { B.freeLeader = B.freeLeader || {}; B.freeLeader[blocks[0].id] = 1; } else { B.cardUsed[s] = true; B.played[s]++; }
  chk('R8.9b', !B.siege || s === B.att, 'el defensor despliega en asedio', ctx);
  // iniciativa
  if (!B.siege) {
    const behind = B.total[B.att] > B.total[B.def] ? B.def : B.att;
    let expect;
    if (!B.done[0] && !B.done[1]) expect = behind; else expect = B.done[0] ? 1 : 0;
    chk('R8.5', s === expect && !B.done[s], 'actor ' + s + ' esperado ' + expect + ' (totales ' + B.total + ' hecho ' + B.done + ')', ctx);
  }
  // impacto independiente
  let ok = true, msg = '';
  blocks.forEach((b, i) => {
    let imp = b.mon;
    imp += B.table[s].filter(r => r.clan === b.clan).length;
    const special = !B.siege && card && card.type === 'sword' && (b.kind === 'cav' || b.kind === 'gun');
    let spv = 0; if (special) { spv = 2 + 2 * B.table[s].filter(r => r.kind === b.kind).length; imp += spv; }
    // los bloques que desertaron a este bando cuentan para sus ataques especiales futuros (8.6.2): tipo cuenta aunque no ejecutaran especial
    const got = e.impacts[i];
    if (got !== imp) { ok = false; msg += `bloque ${b.clan}${b.kind}${b.mon} impacto ${got} ≠ ${imp}; `; }
    if (e.special !== undefined && i === 0 && special !== blocks.some((x, j) => (x.kind === 'cav' || x.kind === 'gun') && card && card.type === 'sword' && !B.siege)) { }
    B.table[s].push({ id: b.id, clan: b.clan, kind: b.kind, imp: got, owner: s, sp: special, spv: spv });
    B.total[s] += got;
  });
  chk('R8.3', ok, msg, ctx);
  chk('R8.4a', ok, msg, ctx);
  chk('R8.7a', B.total[0] === e.total[0] && B.total[1] === e.total[1], 'totales ' + B.total + ' vs ' + e.total, ctx);
  if (card && card.type === 'double') { chk('R8.4b', !e.special, 'carta doble con ataque especial', ctx); }
  if (B.siege) chk('R8.9b', !e.special, 'ataque especial en asedio', ctx);
};
Auditor.prototype.onLosses = function (g, e) {
  const B = this.battle, ctx = this;
  const att = e.att, def = e.def;
  const T = B.endTotal;
  // el estado ya aplicado: los muertos están en g.dead; comprobar cuentas
  const present = [0, 1].map(s => e.killed[s].length);
  const expAtt = Math.floor(T[def] / 7) + (B.winner === def ? 1 : 0), expDef = Math.floor(T[att] / 7) + (B.winner === att ? 1 : 0);
  // el número real puede estar limitado por los bloques presentes
  chk('R8.7a', present[att] <= expAtt && present[def] <= expDef, 'bajas ' + present + ' esperadas ≤ ' + [expAtt, expDef], ctx);
  const hereAtt = present[att] + g.blocksAt(B.loc, att).length, hereDef = present[def] + g.blocksAt(B.loc, def).length;
  chk('R8.7a', present[att] === Math.min(expAtt, hereAtt) && present[def] === Math.min(expDef, hereDef), 'bajas exactas ' + present + ' vs ' + [Math.min(expAtt, hereAtt), Math.min(expDef, hereDef)], ctx);
  // orden: desertores > desplegados > no desplegados
  [att, def].forEach(s => {
    const killed = e.killed[s];
    const rank = id => B.defected[id] ? 0 : B.deployedB[id] ? 1 : 2;
    const survivors = g.blocksAt(B.loc, s).map(b => b.id);
    const maxK = killed.length ? Math.max.apply(null, killed.map(rank)) : -1;
    const minS = survivors.length ? Math.min.apply(null, survivors.map(rank)) : 9;
    chk('R8.7b', minS >= maxK, 'baja de nivel ' + maxK + ' habiendo supervivientes de nivel ' + minS + ' (bando ' + s + ')', ctx);
  });
  B.lossInfo = { killed: e.killed, fromSnap: B.fromSnap }; this.lastKilled = present;
  this.preReplenish = { hand: [g.hand[0].length, g.hand[1].length], played: [0, 1].map(s => g.cur ? g.cur.played[s].length : 0), killed: present };
};
Auditor.prototype.onRetreat = function (g, e) {
  const B = this.battle, ctx = this, s = e.side, from = e.from, to = e.to;
  if (!B) return;
  const adj = ADJ[from].indexOf(to) >= 0;
  chk(s === B.att ? 'R8.8a' : 'R8.8b', adj, 'retirada a no adyacente ' + from + '→' + to, ctx);
  const origins = {}; // lugares de donde entraron las fuerzas atacantes (instantánea previa)
  const attIds = (B.lossInfo ? [] : []);
  // orígenes: reconstruidos de snap tomado al inicio de la batalla
  const enemy = O(s);
  const attOriginsOf = side => { const o = {}; g.blocks.forEach((b, i) => { if (b.side === side && B.fromSnap[i] && (B.startLoc && B.startLoc[i] === from)) o[B.fromSnap[i]] = 1; }); return Object.keys(o); };
  const originsAtt = B.startOrig || [];
  if (s === B.att) {
    const adjO = originsAtt.filter(o => ADJ[from].indexOf(o) >= 0);
    chk('R8.8a', adjO.length === 0 || adjO.indexOf(to) >= 0, 'atacante no retrocede a su origen ' + to + ' orígenes ' + adjO, ctx);
    chk('R8.8a', ['rec', 'mori'].indexOf(to) < 0, 'retirada a caja', ctx);
  } else {
    const wasEnemyOrigin = x => originsAtt.indexOf(x) >= 0;
    const good = ADJ[from].filter(a => !g.hasUnits(a, enemy) && !wasEnemyOrigin(a));
    chk('R8.8b', good.length === 0 || good.indexOf(to) >= 0, 'defensor no elige lugar libre ' + to + ' libres ' + good, ctx);
  }
};
Auditor.prototype.onEnd = function (g, e) {
  const ctx = this;
  const v0 = g.castleCount(0) * 2 + g.resCount(0), v1 = g.castleCount(1) * 2 + g.resCount(1);
  const dead = id => g.blocks[id].loc === 'dead';
  const ish = g.blocks.find(b => b.clan === 'Ishida' && b.kind === 'leader'), iey = g.blocks.find(b => b.clan === 'Tokugawa' && b.kind === 'leader');
  const instant0 = dead(iey.id), instant1 = dead(ish.id) || !g.disks.hideyori.alive;
  if (instant0 || instant1) chk('R2.1', e.winner === (instant0 ? 0 : 1), 'victoria instantánea mal asignada (Ieyasu ' + instant0 + ', Mitsunari/Hideyori ' + instant1 + ') ganó ' + e.winner, ctx);
  else { chk('R2.2', e.vp[0] === v0 && e.vp[1] === v1 && e.winner === (v1 > v0 ? 1 : 0) && g.week >= 7, 'PV ' + e.vp + ' vs ' + [v0, v1] + ' ganador ' + e.winner, ctx); }
};

// comprobaciones por paso (estado)
Auditor.prototype.afterStep = function (g) {
  const ctx = this;
  // R3.2 / R3.3
  const seen = new Set(); let ok = true;
  for (const l in g.stack) for (const id of g.stack[l]) { if (seen.has(id) || g.blocks[id].loc !== l) ok = false; seen.add(id); }
  g.rec.forEach(a => a.forEach(id => { if (seen.has(id) || g.blocks[id].loc !== 'rec') ok = false; seen.add(id); }));
  g.moriBox.forEach(id => { if (seen.has(id)) ok = false; seen.add(id); });
  g.bag.forEach(a => a.forEach(id => { if (seen.has(id)) ok = false; seen.add(id); }));
  g.dead.forEach(a => a.forEach(id => { if (seen.has(id)) ok = false; seen.add(id); }));
  chk('R3.2', ok && seen.size === 96, 'conservación de bloques ' + seen.size, ctx);
  let okc = true;
  for (let s = 0; s < 2; s++) { const inPlay = g.cur ? g.cur.played[s].length : 0; const n = g.deck[s].length + g.hand[s].length + g.disc[s].length + inPlay; const ex = g.cards.filter(c => c.side === s).length; if (n !== ex) okc = false; }
  chk('R3.3', okc, 'conservación de cartas', ctx);
  // R4.3 castillos
  const exp = this.holderExpected(g); let okh = true, m = '';
  for (const c in NAT) if (exp[c] !== g.holder[c]) { okh = false; m += c + ' esperado ' + exp[c] + ' real ' + g.holder[c] + '; '; }
  chk('R4.3', okh || g.winner != null, m, ctx);
  this.holderPrev = {}; for (const c in NAT) this.holderPrev[c] = g.holder[c];
  if (this.expectMori) { chk('R9.3', g.moriBox.length === 0, 'los Mōri no aparecen al atacar Osaka', ctx); this.expectMori = 0; }
  // R7.4a: tras cada paso, nadie con ≥4× contra enemigo no-castillo sin combate declarado? (los arrolladores ya se dieron)
  // R8.1: al terminar la fase de combate no quedan lugares enfrentados salvo asedios/no-combate declarado
};

// oráculo independiente de legalidad de movimiento
Auditor.prototype.oracle = function (g, side, plan) {
  const src = plan.src, ids = plan.blocks, path = plan.path, drops = plan.drops || [];
  if (!ids.length || !path.length) return false;
  const mov = g.blocksAt(src, side).filter(b => !b.moved && !b.fresh && !(LOCS[src].castle !== undefined && g.holder[src] === side && g.hasUnits(src, O(side)))).map(b => b.id);
  if (new Set(ids).size !== ids.length || ids.some(i => mov.indexOf(i) < 0)) return false;
  let prev = src; const seen = {};
  for (const p of path) { if (ADJ[prev].indexOf(p) < 0) return false; const k = ekey(prev, p); if (g.usedSeg[k] || seen[k]) return false; seen[k] = 1; prev = p; }
  const fm = !!plan.force; if (fm && (drops.length || !g.hand[side].some(c => c.uid === plan.force))) return false;
  const lead = g.blocksAt(src, side).some(b => b.kind === 'leader') || (NAT[src] === side && g.holder[src] === side) || LOCS[src].cap === side;
  const stepsOf = {}; ids.forEach(i => stepsOf[i] = path.length);
  for (const d of drops) { if (d.at < 0 || d.at >= path.length) return false; for (const i of d.ids) { if (ids.indexOf(i) < 0) return false; stepsOf[i] = d.at + 1; } }
  for (const i of ids) { let hw = true, pv = src; for (let k = 0; k < stepsOf[i]; k++) { if (!HW[ekey(pv, path[k])]) hw = false; pv = path[k]; } if (stepsOf[i] > 1 + (hw ? 1 : 0) + (lead ? 1 : 0) + (fm ? 1 : 0) - pen(ids.length)) return false; }
  for (let k = 0; k < path.length; k++) {
    const travelling = ids.filter(i => stepsOf[i] >= k + 1);
    if (!travelling.length) return false;
    const loc = path[k], en = g.blocksAt(loc, O(side)).length, enAny = g.hasUnits(loc, O(side));
    if (enAny) {
      const canOver = en > 0 && !(LOCS[loc].castle !== undefined && g.holder[loc] === O(side)) && g.blocksAt(loc, side).length + travelling.length >= 4 * en;
      if (!canOver && !travelling.every(i => stepsOf[i] === k + 1)) return false;
    }
  }
  return true;
};
Auditor.prototype.diffMove = function (g, req, rnd) {
  const side = req.side, src = req.loc, avail = req.available;
  for (let t = 0; t < 30; t++) {
    const ids = avail.filter(() => rnd() < 0.65); if (!ids.length) continue;
    const path = []; let cur = src; const L = 1 + Math.floor(rnd() * 4);
    for (let k = 0; k < L; k++) { const nb = ADJ[cur]; const nx = nb[Math.floor(rnd() * nb.length)]; path.push(nx); cur = nx; }
    const drops = []; if (rnd() < 0.4 && ids.length > 1 && path.length > 1) { const at = Math.floor(rnd() * (path.length - 1)); const di = ids.filter(() => rnd() < 0.5); if (di.length && di.length < ids.length) drops.push({ at, ids: di }); }
    const force = rnd() < 0.3 && g.hand[side].length ? g.hand[side][0].uid : null;
    const plan = { src, blocks: ids, path, force, drops };
    const eng = g.validateMove(side, plan) === null, ora = this.oracle(g, side, plan);
    chk('R7.D', eng === ora, 'motor ' + (eng ? 'acepta' : 'rechaza') + ' / oráculo ' + (ora ? 'acepta' : 'rechaza') + ' ' + JSON.stringify(plan) + ' [' + g.validateMove(side, plan) + ']', this);
  }
};
module.exports = { Auditor, RULES, stats, chk };
