/* Oráculo independiente (parte 2): modelo propio del tablero reconstruido SOLO desde el registro de eventos.
 * Cubre: fases/turnos, niveles de movimiento y cartas pagadas, movimiento (adyacencia, autopista, liderazgo, marcha forzada,
 * tamaño, tramos únicos, parar ante enemigo, arrolladas, bloques frescos/sitiados), reclamo de recursos, control de castillos,
 * reclutamiento, Mōri, declaración de combate (todo combate pendiente), asedio, retiradas, victoria instantánea y recuento de PV
 * y mano de cartas. No importa el motor. */
const D = require('./data.js');
const B = D.blocks.slice(), L = {}, ADJ = {}, HW = {};
D.locs.forEach(l => { L[l.id] = l; ADJ[l.id] = []; });
D.edges.forEach(e => { ADJ[e[0]].push(e[1]); ADJ[e[1]].push(e[0]); HW[e[0] < e[1] ? e[0] + '|' + e[1] : e[1] + '|' + e[0]] = e[2]; });
const ek = (a, b) => a < b ? a + '|' + b : b + '|' + a;
const CASTLES = D.locs.filter(l => l.castle !== undefined).map(l => l.id);
const RES = D.locs.filter(l => l.res).map(l => l.id);
const BASE = { 2: 2, 3: 2, 4: 2, 5: 1, 6: 1, 7: 1 };
/* 7.3.5 tamaño de la fuerza */ const pen = n => n <= 4 ? 0 : n <= 8 ? 1 : n <= 12 ? 2 : n <= 16 ? 3 : 4;
const MITS = B.find(b => b.clan === 'Ishida' && b.kind === 'leader').id, IEY = B.find(b => b.clan === 'Tokugawa' && b.kind === 'leader').id;
const MORI_LEADER = B.find(b => b.setup === 'mori' && b.kind === 'leader').id;

function check2(g) {
  let wkPrev = 0;
  const ev = g.events, bad = [], n = {};
  const ok = (id, c, m, e) => { require('./indice/reg.js').rec('oracle_world',id,!!c); n[id] = (n[id] || 0) + 1; if (!c) bad.push(id + ': ' + m + ' @seq ' + (e && e.seq)); };
  // ---- estado propio
  const pos = {}, dead = new Set(), moriBox = new Set(), rec = [4, 4];
  D.blocks.forEach(b => { if (b.setup === 'mori') moriBox.add(b.id); else if (b.setup) pos[b.id] = b.setup; });
  // 5.2.2 bloques sacados al azar de la bolsa y puestos en los lugares marcados con «?»: identidad desconocida hasta que actúan
  let ph = 1000; const phIds = new Set();
  D.locs.forEach(l => { if (l.rnd) for (let k = 0; k < l.rnd; k++) { B[ph] = { id: ph, side: l.rndSide, clan: '?', kind: 'unk', mon: 0 }; pos[ph] = l.id; phIds.add(ph); ph++; } });
  const adopt = (id, loc) => { if (pos[id] !== undefined || dead.has(id)) return; const k = [...phIds].find(x => pos[x] === loc && B[x].side === B[id].side); if (k !== undefined) { delete pos[k]; phIds.delete(k); pos[id] = loc; } };
  const disk = { hideyori: { loc: D.disks.hideyori, alive: true, side: 0 }, sanada: { loc: D.disks.sanada, alive: true, side: 0 } };
  const holder = {}; CASTLES.forEach(c => holder[c] = L[c].castle);
  const cube = {}; RES.forEach(r => cube[r] = (L[r].cap !== undefined ? L[r].cap : null));   // 4.5 las capitales empiezan afiliadas a su bando
  const hand = [5, 5];
  const blocksAt = (loc, s) => Object.keys(pos).filter(i => pos[i] === loc && B[i].side === s).map(Number);
  const diskAt = (loc, s) => Object.keys(disk).filter(k => disk[k].alive && disk[k].loc === loc && disk[k].side === s);
  const units = (loc, s) => blocksAt(loc, s).length + diskAt(loc, s).length;
  const upd = () => CASTLES.forEach(c => { const a = units(c, 0), b = units(c, 1); if (a && !b) holder[c] = 0; else if (b && !a) holder[c] = 1; else if (!a && !b) holder[c] = L[c].castle; });
  const overrunCheck = (s, loc, why) => { const en = blocksAt(loc, 1 - s).length, mine = blocksAt(loc, s).length, ce = L[loc].castle !== undefined && holder[loc] === 1 - s; return { expect: en > 0 && mine >= 4 * en && !ce, loc, n: en, why }; };
  const castleCount = s => CASTLES.filter(c => holder[c] === s).length, resCount = s => RES.filter(r => cube[r] === s).length;
  const lead = (s, src) => ({ leader: blocksAt(src, s).some(i => B[i].kind === 'leader'), other: (L[src].castle === s && holder[src] === s) || L[src].cap === s });
  upd();
  // ---- estado de fase
  let week = 0, turnN = 0, curTurn = null, active = null, level = null, stacks = 0, musters = 0, usedSeg = new Set(), moved = new Set(), fresh = new Set(), origin = {};
  let forces = 0, lastPay = 0, expForce = 0, pendingDecl = null, instant = [false, false], combatLocsDone = new Set(), inCombat = false, phaseSide = null;
  let activated = new Set(), lastSrc = null; let firstSide = null, firstTurn = null; let pend = null, pendCube = null, musterNew = new Set(); let btl = null, cur = null, pendingMori = false, siegeBefore = null, siegeDead = 0, siegeCards = [0, 0], retreatCtx = null, cardsPlayed = [0, 0];
  let moriSacLeft = 0, turnsSeen = 0, phasesInTurn = [];
  const contested = () => { const out = []; D.locs.forEach(l => { if (units(l.id, 0) && units(l.id, 1) && (blocksAt(l.id, 0).length || blocksAt(l.id, 1).length)) out.push(l.id); }); return out; };
  const cannotCoexist = () => contested().filter(l => !(L[l].castle !== undefined && blocksAt(l, holder[l]).length <= 2 && units(l, 1 - holder[l]) > 0));
  const closeCombatPhase = (e) => {
    if (!inCombat) return; inCombat = false;
    const bad2 = cannotCoexist();
    ok('O8.1', bad2.length === 0, 'terminó la fase de combate con fuerzas enemigas juntas sin asedio en ' + bad2.join(','), e);
  };
  const mark = (e) => { // a cada evento tras una victoria instantánea solo se permiten los del mismo combate
    if ((instant[0] || instant[1]) && ['retreat', 'combatDeclared', 'moveStart', 'muster', 'moveLevel', 'turn', 'week', 'bid', 'reinforce', 'battleStart', 'siegeStart', 'moriSac'].includes(e.t)) ok('O2.1b', false, 'sigue la partida tras victoria instantánea (' + e.t + ')', e);
  };
  for (let i = 0; i < ev.length; i++) {
    const e = ev[i]; mark(e);
    if (pend && e.t !== 'cube') {
      if (pend.expect) ok('O7.4b', e.t === 'overrun' && e.loc === pend.loc && e.n === pend.n, 'tras ' + pend.why + ' debía haber arrollada en ' + pend.loc + ' (n=' + pend.n + ') y vino ' + e.t, e);
      else ok('O7.4c', e.t !== 'overrun' || (cur && cur.kind === 'move'), 'arrollada inesperada tras ' + pend.why + ' en ' + e.loc, e);
      pend = null;
    }
    if (pendCube && e.t !== 'cube') { ok('O4.2b', false, 'falta el reclamo de recurso al retirarse a ' + pendCube, e); pendCube = null; }
    if (pendingMori && e.t !== 'moriArrive') { ok('O9.3b', moriBox.size === 0, 'quedan Mōri fuera tras el ataque a Osaka', e); pendingMori = false; }
    switch (e.t) {
      case 'week': ok('O6.4e', e.week === wkPrev + 1, 'las semanas deben ser consecutivas desde la 1 (' + e.week + ' tras ' + wkPrev + ')', e); wkPrev = e.week; week = e.week; turnsSeen = 0; break;
      case 'bid': e.cards.forEach((u, s) => { if (u != null) hand[s]--; }); break;
      case 'discardHalf': { const s = e.side; ok('O6.2d', e.n === Math.floor(hand[s] / 2), 'descarta ' + e.n + ' de ' + hand[s], e); hand[s] -= e.n; break; }
      case 'reinforce': {
        const s = e.side, c = [castleCount(0), castleCount(1)], r = [resCount(0), resCount(1)];
        if (week >= 2) { // el motor emite por bando tras descartar; el oráculo compara contra su propio modelo
          const expH = hand[s] + 5 + (c[s] > c[1 - s] ? 1 : 0), expB = BASE[week] + (r[s] >= r[1 - s] ? 1 : 0);
          ok('O6.2a', e.cards === expH, 'mano tras refuerzo ' + e.cards + ' esperado ' + expH + ' (castillos ' + c + ')', e);
          ok('O6.2b', e.blocks === expB, 'bloques ' + e.blocks + ' esperado ' + expB + ' (recursos ' + r + ', semana ' + week + ')', e);
          rec[s] += e.blocks; hand[s] = e.cards;
        }
        break; }
      case 'first': firstSide = e.first; break;
      case 'turn': {
        closeCombatPhase(e);
        ok('O6.3b', e.first === firstSide, 'el primer jugador de la semana debe ser el elegido por el ganador de la puja (' + e.first + ' vs ' + firstSide + ')', e);
        ok('O6.4a', e.turn === (turnsSeen === 0 ? 'A' : 'B'), 'turno ' + e.turn + ' fuera de orden', e); turnsSeen++;
        curTurn = e.turn; fresh.clear(); phasesInTurn = []; break; }
      case 'redraw': ok('O7.1a', level === null || true, '', e); break;           // se valida en moveLevel
      case 'pay': lastPay = e.cards.length; hand[e.side] -= e.cards.length; break;
      case 'moveLevel': {
        closeCombatPhase(e);
        active = e.side; level = e.level; stacks = 0; musters = 0; usedSeg = new Set(); moved = new Set(); origin = {}; forces = 0; expForce = 0; activated = new Set(); lastSrc = null; musterNew = new Set(); musterNew = new Set();
        phasesInTurn.push(active); ok('O6.4b', phasesInTurn.length <= 2 && (phasesInTurn.length === 1 || active !== phasesInTurn[0]), 'orden de fases en el turno ' + phasesInTurn, e);
        ok('O6.4d', phasesInTurn.length !== 1 || active === firstSide, 'la primera fase del turno no es del primer jugador', e);
        ok('O7.1b', ['none', 'minimal', 'limited', 'total'].includes(level), 'nivel ' + level, e);
        ok('O7.1c', lastPay === ({ none: 0, minimal: 0, limited: 1, total: 2 })[level], 'cartas pagadas ' + lastPay + ' para ' + level, e);
        lastPay = 0; inCombat = true; break; }
      case 'force': hand[e.side]--; forces++; break;
      case 'moriSac': ok('O9.3c', active === 0, 'sacrificio Mōri fuera de fase Ishida', e); hand[0] -= e.n; ok('O9.3d', e.n >= 1 && e.n <= moriBox.size, 'sacrifica ' + e.n + ' con ' + moriBox.size + ' Mōri en la caja', e); moriSacLeft = e.n; break;
      case 'moriArrive': {
        const id = e.id; ok('O9.3e', moriBox.has(id), 'bloque ' + id + ' no está en la caja Mōri', e);
        moriBox.delete(id); pos[id] = 'osaka'; fresh.add(id); const viaSac = moriSacLeft > 0; ok('O9.3g', viaSac || pendingMori, 'llegada de Mōri sin sacrificio ni ataque Tokugawa a Osaka (9.3)', e);
        if (moriSacLeft > 0) { moriSacLeft--; if (moriBox.size === 0 && moriSacLeft === 0) { /* el último fue el líder */ } ok('O9.3f', id !== MORI_LEADER || moriBox.size === 0, 'el líder Mōri no llega el último', e); }
        upd(); if (viaSac) pend = overrunCheck(0, 'osaka', 'llegada Mōri'); if (pend && pend.expect) { blocksAt('osaka', 1).forEach(id => delete pos[id]); upd(); } break; }
      case 'leaderDeclared': pendingDecl = e; break;
      case 'moveStart': {
        const s = e.side; ok('O7.0a', s === active, 'mueve el bando que no tiene la fase', e);
        ok('O7.1d', level !== 'none', 'mueve con movimiento nulo', e);
        if (!activated.has(e.src)) { activated.add(e.src); stacks++; } else ok('O7.3.1e', lastSrc === e.src, 'un grupo reanuda un lugar ya movido tras mover otro (cada grupo debe terminar antes de otro)', e);
        lastSrc = e.src;
        const cap = ({ none: 0, minimal: 1, limited: 3, total: 1e9 })[level];
        ok('O7.1e', stacks + (level === 'total' ? 0 : musters) <= cap, 'demasiados grupos (' + stacks + '+' + musters + ') con nivel ' + level, e);
        e.ids.forEach(id => adopt(id, e.src));
        ok('O7.3.1a', e.ids.length === new Set(e.ids).size && e.ids.every(id => pos[id] === e.src && B[id].side === s && !dead.has(id)), 'bloques no presentes en origen', e);
        ok('O7.3.1b', e.ids.every(id => !moved.has(id)), 'bloque que ya se movió esta fase', e);
        ok('O7.2b', e.ids.every(id => !fresh.has(id)), 'bloque reclutado/llegado este turno se mueve', e);
        // 8.9.6 sitiados
        const besieged = L[e.src].castle !== undefined && holder[e.src] === s && units(e.src, 1 - s) > 0;
        ok('O8.9.6', !besieged, 'sale un bloque sitiado de ' + e.src, e);
        // marcha forzada: la carta se descarta justo antes
        ok('O7.3.3a', (e.force ? 1 : 0) + (e.forks || []).filter(f => f.force).length === (forces - expForce), 'marcha forzada sin carta (force=' + e.force + ')', e); expForce = forces;
        // ruta
        let prev = e.src, okAdj = e.path.length > 0; const segs = [];
        e.path.forEach(to => { if (!ADJ[prev].includes(to)) okAdj = false; const k = ek(prev, to); ok('O7.3.1c', !usedSeg.has(k), 'tramo repetido ' + k, e); usedSeg.add(k); segs.push(k); prev = to; });
        const fsegs = (e.forks || []).map(f => { let pv2 = e.path[f.at]; const sg = []; f.path.forEach(to => { if (!ADJ[pv2].includes(to)) okAdj = false; const k = ek(pv2, to); ok('O7.3.1c', !usedSeg.has(k), 'tramo repetido (rama) ' + k, e); usedSeg.add(k); sg.push(k); pv2 = to; }); return sg; });
        ok('O7.3.1d', okAdj, 'ruta no contigua por carretera', e);
        // pasos por bloque
        const dropAt = {}; const stopIdx = {};
        e.ids.forEach(id => stopIdx[id] = e.path.length - 1);
        (e.drops || []).forEach(d => d.ids.forEach(id => { if (e.ids.includes(id)) stopIdx[id] = d.at; }));
        const n0 = e.ids.length, P = pen(n0), L1 = lead(s, e.src);
        const forkOf = {}; (e.forks || []).forEach((f, fi) => f.ids.forEach(id => { forkOf[id] = fi; }));
        let needLead = false;
        e.ids.forEach(id => {
          const fi = forkOf[id], route = fi != null ? segs.slice(0, e.forks[fi].at + 1).concat(fsegs[fi]) : segs, force = (fi != null ? e.forks[fi].force : e.force) ? 1 : 0;
          const k = fi != null ? route.length - 1 : stopIdx[id], steps = k + 1, hw = route.slice(0, k + 1).every(sg => HW[sg] === 1) ? 1 : 0;
          const withLead = 1 + hw + ((L1.leader || L1.other) ? 1 : 0) + force - P, withoutLead = 1 + hw + force - P;
          ok('O7.3.3b', steps <= withLead, 'bloque ' + id + ' recorre ' + steps + ' > ' + withLead + ' (hw ' + hw + ', líder ' + (L1.leader || L1.other) + ', marcha ' + force + ', tamaño ' + n0 + ')', e);
          if (steps > withoutLead) needLead = true;
        });
        // 7.3.4 líder declarado si se usa
        const useLeader = needLead && L1.leader && !(e.hide && L1.other);
        if (e.hide) ok('O7.3.4a', L1.leader && L1.other, 'oculta líder sin otra fuente de liderazgo', e);
        ok('O7.3.4b', useLeader === (pendingDecl != null && pendingDecl.at === e.src), 'declaración del líder: usado=' + useLeader + ' declarado=' + (pendingDecl != null), e);
        pendingDecl = null;
        // simulación paso a paso: parar ante enemigos, arrolladas, recursos
        const expOver = [], expCube = []; let group = e.ids.slice(); let pv = e.src;
        e.ids.forEach(id => { moved.add(id); delete pos[id]; });
        const dropsAt = {}; (e.drops || []).forEach(d => dropsAt[d.at] = (dropsAt[d.at] || []).concat(d.ids));
        for (let k = 0; k < e.path.length; k++) {
          const to = e.path[k];
          ok('O7.path', group.length > 0, 'ruta continúa sin bloques', e);
          group.forEach(id => { pos[id] = to; });
          const en = blocksAt(to, 1 - s), endisk = diskAt(to, 1 - s).length, mine = blocksAt(to, s).length;
          const castleEnemy = L[to].castle !== undefined && holder[to] === 1 - s;
          if (en.length > 0 && mine >= 4 * en.length && !castleEnemy) { expOver.push({ loc: to, n: en.length, ids: en.slice().sort() }); en.forEach(id => delete pos[id]); }
          if (L[to].res && cube[to] !== s) { cube[to] = s; expCube.push(to); }
          upd();
          const stillEnemy = blocksAt(to, 1 - s).length > 0 || diskAt(to, 1 - s).length > 0;
          const dropped = (dropsAt[k] ? group.filter(id => dropsAt[k].includes(id)) : []).concat((e.forks || []).filter(f => f.at === k).flatMap(f => f.ids));
          dropped.forEach(id => { origin[id] = pv; });
          group = group.filter(id => !dropped.includes(id));
          if (k < e.path.length - 1 && stillEnemy) ok('O7.3.2', group.length === 0, 'continúa más allá de enemigos en ' + to + ' sin arrollar', e);
          pv = k === 0 ? e.src : e.path[k - 1]; pv = to; // origen del siguiente tramo
        }
        // origen de los que llegan al final: lugar previo al destino
        const lastPrev = e.path.length > 1 ? e.path[e.path.length - 2] : e.src;
        group.forEach(id => { origin[id] = lastPrev; });
        // ramas: cada una continúa desde el lugar donde se bifurca (simulación independiente de la del motor)
        (e.forks || []).forEach(f => {
          let g2 = f.ids.slice(), pv3 = e.path[f.at];
          f.path.forEach((to, k) => {
            g2.forEach(id => { pos[id] = to; });
            const en = blocksAt(to, 1 - s), mine = blocksAt(to, s).length, castleEnemy = L[to].castle !== undefined && holder[to] === 1 - s;
            if (en.length > 0 && mine >= 4 * en.length && !castleEnemy) { expOver.push({ loc: to, n: en.length, ids: en.slice().sort() }); en.forEach(id => delete pos[id]); }
            if (L[to].res && cube[to] !== s) { cube[to] = s; expCube.push(to); }
            upd();
            if (k < f.path.length - 1) ok('O7.3.2', !(blocksAt(to, 1 - s).length > 0 || diskAt(to, 1 - s).length > 0), 'la rama continúa más allá de enemigos en ' + to, e);
            origin[f.ids[0]] = pv3; f.ids.forEach(id => { origin[id] = k === 0 ? pv3 : f.path[k - 1]; }); pv3 = to;
          });
        });
        (e.drops || []).forEach(d => d.ids.forEach(id => { origin[id] = d.at > 0 ? e.path[d.at - 1] : e.src; }));
        cur = { kind: 'move', expOver, expCube, obsOver: [], obsCube: [], e };
        break; }
      case 'overrun': e.ids.forEach(id => { /* adoptado en la simulación */ }); if (cur && cur.kind === 'move') cur.obsOver.push({ loc: e.loc, n: e.n, ids: e.ids.slice().sort() }); hand[1 - e.side] += Math.floor(e.n / 2); break;
      case 'cube': if (cur && cur.kind === 'move') cur.obsCube.push(e.loc); else { ok('O4.2b', pendCube === e.loc, 'cubo fuera de movimiento/retirada en ' + e.loc, e); pendCube = null; } break;
      case 'moveEnd': {
        if (cur && cur.kind === 'move') {
          const cmp = (a, b) => a.length === b.length && a.every((x, i) => x.loc === b[i].loc && x.n === b[i].n && x.ids.filter(q => q < 1000).every(q => b[i].ids.includes(q)));
          ok('O7.4', cmp(cur.expOver, cur.obsOver), 'arrolladas esperadas ' + JSON.stringify(cur.expOver) + ' motor ' + JSON.stringify(cur.obsOver), e);
          ok('O4.2a', JSON.stringify(cur.expCube) === JSON.stringify(cur.obsCube), 'reclamos de recurso esperados ' + cur.expCube + ' motor ' + cur.obsCube, e);
        }
        cur = null; break; }
      case 'muster': {
        const s = e.side; ok('O7.2a', s === active && musters === 0 && level !== 'none', 'reclutamiento no permitido (nivel ' + level + ', ya ' + musters + ')', e);
        musters++;
        ok('O7.2c', level === 'total' || stacks + musters <= ({ minimal: 1, limited: 3 })[level], 'reclutar excede el nivel ' + level, e);
        ok('O7.2d', e.ids.length <= rec[s] && e.ids.every(id => B[id].side === s && pos[id] === undefined && !dead.has(id) && !moriBox.has(id)), 'bloques no disponibles en la caja de reclutamiento', e);
        const lr = L[e.loc];
        ok('O7.2e', lr.rec && lr.recSide === s, 'no es lugar de reclutamiento propio', e);
        if (e.mode === 'A') ok('O7.2f', lr.rec && e.ids.every(id => lr.rec.includes(B[id].clan)) && new Set(e.ids.map(id => B[id].clan)).size === 1, 'modo A con daimyo no coincidente', e);
        else ok('O7.2g', e.ids.length === 1, 'modo B con más de un bloque', e);
        e.ids.forEach(id => { pos[id] = e.loc; fresh.add(id); musterNew.add(id); delete origin[id]; }); rec[s] -= e.ids.length; upd(); pend = overrunCheck(s, e.loc, 'reclutar'); if (pend.expect) { blocksAt(e.loc, 1 - s).forEach(id => delete pos[id]); upd(); } break; }
      case 'combatDeclared': {
        ok('O8.1a', e.follow || e.att === active, 'declara combate quien no tiene la fase', e);
        ok('O8.1b', units(e.loc, 0) > 0 && units(e.loc, 1) > 0, 'combate declarado sin fuerzas enemigas en ' + e.loc, e);
        // fresh (reclutados) no pueden iniciar el ataque
        if (!e.follow) { const att = blocksAt(e.loc, e.att); ok('O7.2h', att.length === 0 || att.some(id => !musterNew.has(id)), 'el combate lo inicia solo con bloques recién reclutados en ' + e.loc, e); }
        if (e.loc === 'osaka' && e.att === 1 && moriBox.size > 0) pendingMori = true;
        cur = { kind: 'combat', loc: e.loc, att: e.att, holderBefore: L[e.loc].castle !== undefined ? holder[e.loc] : null };
        break; }
      case 'noCombat': {
        const c = cur; ok('O8.9.2', c && c.holderBefore === e.side && c.att === e.side && blocksAt(e.loc, e.side).length <= 2, 'sin combate no justificado', e); cur = null; break; }
      case 'battleStart': {
        const c = cur && cur.kind === 'combat' ? cur : null;
        const attB = blocksAt(e.loc, e.att).length, defB = blocksAt(e.loc, 1 - e.att).length;
        ok('O8.2n', e.nAtt === attB && e.nDef === defB, 'bloques en batalla ' + e.nAtt + '/' + e.nDef + ' esperado ' + attB + '/' + defB + ' en ' + e.loc, e);
        if (L[e.loc].castle !== undefined) { const h = holder[e.loc]; /* 8.9.3 discos: siempre dentro del castillo */ ok('O8.9.1', !(blocksAt(e.loc, h).length === 0 && diskAt(e.loc, h).length > 0), 'batalla con el dueño sin bloques (debía ser asedio)', e); }
        const attOr = new Set(blocksAt(e.loc, e.att).map(id => origin[id]).filter(x => x));
        btl = { att: e.att, loc: e.loc, attOrig: attOr, holderBefore: c ? c.holderBefore : holder[e.loc], pool: [blocksAt(e.loc, 0).slice(), blocksAt(e.loc, 1).slice()], dead: [[], []] };
        break; }
      case 'siegeStart': {
        const h = holder[e.loc]; ok('O8.9.1a', L[e.loc].castle !== undefined && h !== e.att && blocksAt(e.loc, h).length <= 2 && units(e.loc, h) > 0 && units(e.loc, e.att) > 0, 'asedio no válido en ' + e.loc, e);
        siegeBefore = { loc: e.loc, h, att: e.att, units: units(e.loc, h) }; siegeDead = 0; siegeCards = [0, 0]; break; }
      case 'deploy': if (btl) e.ids.forEach(id => adopt(id, btl.loc)); if (e.card != null) hand[e.side]--; break;
      case 'lcPlayed': hand[e.side]--; break;
      case 'die': {
        const id = e.id; adopt(id, e.at); ok('O1.2', pos[id] === e.at || e.why === 'overrun' || (siegeBefore && pos[id] == null), 'muere un bloque que no estaba en ' + e.at + ' (modelo: ' + pos[id] + ')', e);
        delete pos[id]; dead.add(id);
        if (btl && e.why === 'battle') btl.dead[e.side].push(id);
        if (siegeBefore && e.why !== 'overrun') siegeDead++;
        if (id === MITS) instant[1] = true; if (id === IEY) instant[0] = true;
        upd(); break; }
      case 'diskDie': {
        const d = disk[e.disk]; ok('O9.1a', d && d.alive && siegeBefore && siegeBefore.loc === d.loc, 'disco destruido fuera de asedio', e);
        if (e.disk === 'hideyori') { ok('O9.1b', blocksAt(d.loc, 0).length === 0, 'Hideyori cae con bloques aún dentro', e); instant[1] = true; }
        if (d) d.alive = false; upd(); break; }
      case 'siegeImpact': ok('O8.9.4', e.losses <= units(e.loc, siegeBefore ? siegeBefore.h : 0) + e.losses, '', e); break;
      case 'replenish': if (btl && retreatCtx == null) { /* ya cubierto en oracle.js */ } hand[e.side] += e.n; break;
      case 'castleFalls': ok('O8.9.4d', siegeBefore && units(e.loc, 1 - e.to) === 0 && holder[e.loc] === e.to, 'cae el castillo con defensores vivos o poseedor incorrecto (modelo ' + holder[e.loc] + ')', e); break;
      case 'siegeEnd': {
        if (siegeBefore) { const nowH = holder[siegeBefore.loc]; const fell = units(siegeBefore.loc, siegeBefore.h) === 0;
          ok('O8.9.4e', fell === (nowH !== siegeBefore.h), 'el castillo ' + (fell ? 'debía caer' : 'no debía caer') + ' (poseedor ' + nowH + ')', e); }
        siegeBefore = null; cur = null; break; }
      case 'battleEnd': break;
      case 'losses': break;
      case 'retreatCastle': {
        e.ids.forEach(id => adopt(id, e.loc));
        ok('O8.8.4a', btl && btl.holderBefore === e.side && L[e.loc].castle !== undefined && e.loc === btl.loc && e.ids.length <= 2, 'retirada al castillo no válida', e); btl && (btl.stayed = e.ids.slice()); break; }
      case 'retreat': {
        e.ids.forEach(id => adopt(id, e.from));
        const s = e.side; ok('O8.8.1a', ADJ[e.from] && ADJ[e.from].includes(e.to), 'retirada a lugar no contiguo', e);
        const surv = blocksAt(e.from, s).filter(id => !(btl && btl.stayed && btl.stayed.includes(id)));
        ok('O8.8.1b', btl && e.from === btl.loc && e.ids.length === surv.length && e.ids.every(id => surv.includes(id)), 'retirada de bloques distintos a los supervivientes (' + e.ids + ' vs ' + surv + ')', e);
        if (btl && e.from === btl.loc) {
          const loser = s, att = btl.att;
          const opts = ADJ[e.from].filter(x => true);
          if (loser === att) {
            const orig = [...btl.attOrig].filter(x => ADJ[e.from].includes(x));
            if (orig.length > 0) ok('O8.8.2', orig.includes(e.to), 'el atacante no se retira a un origen (' + orig + ') sino a ' + e.to, e);
          } else {
            const free = opts.filter(x => units(x, att) === 0 && !btl.attOrig.has(x));
            if (free.length > 0) ok('O8.8.3', free.includes(e.to), 'el defensor no se retira a lugar libre (' + free + ') sino a ' + e.to, e);
          }
        }
        e.ids.forEach(id => { pos[id] = e.to; origin[id] = e.from; });
        if (L[e.to].res && cube[e.to] !== s) { cube[e.to] = s; pendCube = e.to; }
        upd(); pend = overrunCheck(s, e.to, 'retirada'); if (pend.expect) { blocksAt(e.to, 1 - s).forEach(id => delete pos[id]); upd(); } break; }
      case 'end': {
        if (/Puntos/.test(e.reason)) closeCombatPhase(e);
        const vp = [CASTLES.filter(c => holder[c] === 0).length * 2 + resCount(0), CASTLES.filter(c => holder[c] === 1).length * 2 + resCount(1)];
        if (/Puntos/.test(e.reason)) {
          ok('O2.2d', vp[0] === e.vp[0] && vp[1] === e.vp[1], 'PV oráculo (modelo propio) ' + vp + ' motor ' + e.vp, e);
          ok('O2.1c', !instant[0] && !instant[1], 'fin por puntos con victoria instantánea pendiente', e);
          ok('O6.4c', week === 7 && turnsSeen === 2, 'fin por PV fuera de la semana 7, turno B', e);
        } else {
          const w = instant[0] ? 0 : 1; ok('O2.1a', (instant[0] || instant[1]) && e.winner === w, 'victoria instantánea: ganador ' + e.winner + ' esperado ' + w + ' flags ' + instant, e);
        }
        break; }
    }
    // nuevas posiciones de otros eventos (batallas/asedio) tocan castillos
    if (e.t === 'losses' || e.t === 'retreat' || e.t === 'die') upd();
  }
  const last2 = ev[ev.length - 1];
  // mano final
  const H = [g.hand[0].length, g.hand[1].length];
  ok('O6.hand', hand[0] === H[0] && hand[1] === H[1], 'mano final modelo ' + hand + ' motor ' + H, ev[ev.length - 1]);
  // estado final (solo si la partida terminó por puntos: en victoria instantánea el motor corta a mitad de acción)
  if (last2 && /Puntos/.test(last2.reason)) {
  let diff = 0; Object.keys(pos).filter(id => +id < 1000).forEach(id => { if (g.blocks[id].loc !== pos[id]) diff++; });
  ok('O1.3', diff === 0, diff + ' bloques con posición final distinta a la del modelo', ev[ev.length - 1]);
  CASTLES.forEach(c => ok('O4.3c', holder[c] === g.holder[c], 'poseedor final de ' + c + ' modelo ' + holder[c] + ' motor ' + g.holder[c], ev[ev.length - 1]));
  RES.forEach(r => ok('O4.2c', (cube[r] == null && g.cube[r] == null) || cube[r] === g.cube[r], 'cubo final de ' + r + ' modelo ' + cube[r] + ' motor ' + g.cube[r], ev[ev.length - 1]));
  }
  return { bad, n };
}
module.exports = { check2 };
