/* Oráculo independiente: solo lee el registro de eventos + tablas de datos (bloques/cartas). NO usa el código del motor.
 * Reglas transcritas del reglamento GMT 2016 (cap. 6, 7, 8, 9). */
const D = require('./data.js');
const B = D.blocks, CARDS_BY_KEY = {};
const BASE = { 2: 2, 3: 2, 4: 2, 5: 1, 6: 1, 7: 1 };              // 6.2 bloques por semana (no en la 1)
function check(g) {
  const bad = [], n = {}, ev = g.events, uidCard = u => g.cards[u];
  const ok = (id, c, m, e) => { require('./indice/reg.js').rec('oracle',id,!!c); n[id] = (n[id] || 0) + 1; if (!c) bad.push(id + ': ' + m + ' @seq ' + (e && e.seq)); };
  let btl = null, week = 0, dead = new Set(), played = [0, 0], killedLast = null, lastEndWinner = null;
  const lcUsed = [0, 0];
  for (let i = 0; i < ev.length; i++) {
    const e = ev[i];
    switch (e.t) {
      case 'week': week = e.week; break;
      case 'bid': {                                        // 6.3 gana la carta con el número mayor; sin carta = 0
        const b = e.cards.map(u => u == null ? 0 : uidCard(u).bid);
        ok('O6.3', e.winner === (b[1] > b[0] ? 1 : 0) && b[0] !== b[1], 'puja ' + b + ' ganador ' + e.winner, e); break; }
      case 'reinforce': {
        ok('O6.2a', e.cards >= 5, 'mano tras refuerzo ' + e.cards, e);
        ok('O6.2b', week >= 2 && e.blocks >= BASE[week] && e.blocks <= BASE[week] + 1, 'bloques ' + e.blocks + ' semana ' + week, e); break; }
      case 'battleStart': btl = { att: e.att, loc: e.loc, tab: [[], []], tot: [0, 0], siege: false, n: [e.nAtt, e.nDef], cards: [0, 0], done: false, dn: [false, false], dep: new Set(), cu: new Set() }; btl.n = e.att === 0 ? [e.nAtt, e.nDef] : [e.nDef, e.nAtt]; break;
      case 'siegeStart': btl = { att: e.att, loc: e.loc, tab: [[], []], tot: [0, 0], siege: true, cards: [0, 0], dn: [false, false], dep: new Set(), cu: new Set() }; break;
      /* 8.2.3 procedimiento de despliegue; 8.3.1 Impacto en general */ case 'deploy': {
        if (!btl) break;
        const s = e.side; let sum = 0;
        { // 8.5 iniciativa: empieza el atacante; luego el que va perdiendo (empate: el atacante va por detrás); tras «no más», solo el otro
          const a = btl.att, d = 1 - a; let exp;
          if (btl.siege) exp = a; else if (!btl.dn[0] && !btl.dn[1]) exp = btl.tot[a] > btl.tot[d] ? d : a; else exp = btl.dn[0] ? 1 : 0;
          ok('O8.5c', s === exp && !btl.dn[s], 'despliega ' + s + ' pero la iniciativa era de ' + exp + ' (totales ' + btl.tot + ')', e); }
        e.ids.forEach(id => { ok('O8.2d', !btl.dep.has(id), 'bloque desplegado dos veces ' + id, e); btl.dep.add(id); });
        if (e.card != null) { ok('O8.2e', !btl.cu.has(e.card), 'carta jugada dos veces', e); btl.cu.add(e.card); }
        ok('O8.2f', e.card != null || !(btl.wc && btl.wc[s]), 'líder gratis tras haber desplegado con carta', e);
        const card = e.card != null ? uidCard(e.card) : null;
        e.ids.forEach((id, k) => {
          const b = B[id]; ok('O8.0', b.side === s, 'bloque de otro bando', e);
          let imp = b.mon + btl.tab[s].filter(x => x.clan === b.clan).length;            // 8.4 +1 por cada bloque del mismo daimyo ya desplegado
          let sp = 0;
          if (!btl.siege && card && card.type === 'sword' && (b.kind === 'cav' || b.kind === 'gun')) { sp = 2 + 2 * btl.tab[s].filter(x => x.kind === b.kind).length; imp += sp; }
          ok('O8.4', e.impacts[k] === imp, 'impacto ' + b.clan + ' ' + b.kind + ' esperado ' + imp + ' motor ' + e.impacts[k], e);
          btl.tab[s].push({ clan: b.clan, kind: b.kind, id: id, imp: imp, sp: sp }); sum += imp;
        });
        btl.tot[s] += sum;
        ok('O8.4b', e.total[0] === btl.tot[0] && e.total[1] === btl.tot[1], 'total ' + e.total + ' esperado ' + btl.tot, e);
        if (card) { btl.cards[s]++; btl.wc = btl.wc || [0, 0]; btl.wc[s]++; ok('O8.3', card.type !== 'lc' && e.ids.every(id => B[id].clan === 'Ishida' || B[id].kind === 'ii' || B[id].clan === card.clan), 'carta ' + card.clan + ' despliega otro daimyo', e); ok('O8.3b', card.type === 'double' || e.ids.length === 1, 'carta simple despliega 2', e); ok('O8.3c', card.type !== 'double' || e.ids.length <= 2, 'doble >2', e); }
        else ok('O8.3d', e.ids.length === 1 && B[e.ids[0]].kind === 'leader' && e.free, 'despliegue sin carta no líder', e);
        break; }
      case 'defect': {                                     // 8.6.1 el bloque pasa a la tabla del retador con su Impacto; 8.6.3 el bono se mantiene
        if (!btl) break; const to = e.to, from = 1 - to;
        e.ids.forEach(id => { const k = btl.tab[from].findIndex(x => x.id === id); ok('O8.6b', k >= 0, 'defecta bloque que no estaba desplegado ' + id, e); if (k >= 0) { const en = btl.tab[from].splice(k, 1)[0]; btl.tot[from] -= en.imp; en.imp -= en.sp; en.sp = 0; /* 8.6.2 sin Ataque Especial al traicionar */ btl.tab[to].push(en); btl.tot[to] += en.imp; } });
        ok('O8.6c', e.total[0] === btl.tot[0] && e.total[1] === btl.tot[1], 'total tras deserción ' + e.total + ' esperado ' + btl.tot, e); break; }
      case 'lcPlayed': if (btl) btl.cards[e.side]++; ok('O8.6', g.cards[e.card].type === 'lc', 'desafío con carta no LC', e); break;
      case 'declareDone': if (btl && !btl.done) { const a = btl.att; let exp; if (!btl.dn[0] && !btl.dn[1]) exp = btl.tot[a] > btl.tot[1 - a] ? 1 - a : a; else exp = btl.dn[0] ? 1 : 0; if (btl.siege) exp = a; ok('O8.5d', e.side === exp || !!e.auto, 'declara «no más» quien no tiene la iniciativa (' + e.side + ' vs ' + exp + ')', e); btl.dn[e.side] = true; } break;
      case 'battleEnd': {
        if (!btl) break;
        if (!btl.siege) ok('O8.5e', btl.dn[0] && btl.dn[1], 'la batalla acaba antes de que ambos bandos declaren «no más» (8.5)', e);
        const [a, d] = [btl.att, 1 - btl.att];
        ok('O8.5a', e.total[0] === btl.tot[0] && e.total[1] === btl.tot[1], 'total final', e);
        ok('O8.5b', e.winner === (btl.tot[a] > btl.tot[d] ? a : d), 'ganador (empate = defensor) ' + btl.tot, e);
        btl.winner = e.winner; btl.done = true; break; }
      case 'losses': {
        if (!btl || !btl.done) break;
        const a = btl.att, d = 1 - a;
        const want = [0, 0]; want[a] = Math.floor(btl.tot[d] / 7) + (btl.winner === d ? 1 : 0); want[d] = Math.floor(btl.tot[a] / 7) + (btl.winner === a ? 1 : 0);
        const pool = [0, 0]; pool[a] = btl.n[a]; pool[d] = btl.n[d];
        [0, 1].forEach(s => { const k = e.killed[s]; ok('O8.7', k.length === Math.min(want[s], pool[s]), 'bajas bando ' + s + ' = ' + k.length + ' esperado ' + Math.min(want[s], pool[s]) + ' (impacto ' + btl.tot + ')', e); k.forEach(id => ok('O8.7b', B[id].side === s, 'baja de otro bando', e)); });
        btl.killed = [e.killed[0].length, e.killed[1].length]; break; }
      case 'replenish': {
        if (btl && btl.killed) { ok('O8.10', e.n === btl.cards[e.side] + Math.floor(btl.killed[e.side] / 2), 'reposición ' + e.n + ' esperado ' + (btl.cards[e.side] + Math.floor(btl.killed[e.side] / 2)), e); }
        break; }
      case 'siegeImpact': {
        ok('O8.9', e.losses === Math.floor(e.total / 7), 'asedio ' + e.total + ' → ' + e.losses, e); break; }
      case 'siegeEnd': case 'noCombat': btl = null; break;
      case 'die': ok('O1.1', !dead.has(e.id), 'muere dos veces el bloque ' + e.id, e); dead.add(e.id); break;
      case 'muster': e.ids.forEach(id => dead.delete(id)); break;
      case 'moveStart': e.ids.forEach(id => ok('O7.0', !dead.has(id), 'mueve bloque muerto ' + id, e)); break;
      case 'end': {
        const ish = B.find(b => b.clan === 'Ishida' && b.kind === 'leader').id, ieyasu = B.find(b => b.clan === 'Tokugawa' && b.kind === 'leader').id;
        ok('O2.1', e.winner === 0 || e.winner === 1, 'ganador', e);
        if (/Puntos/.test(e.reason)) { const v = e.vp; ok('O2.2', e.winner === (v[1] > v[0] ? 1 : 0), 'PV ' + v + ' ganador ' + e.winner + ' (empate Ishida)', e); ok('O2.2b', week === 7, 'fin por PV en semana ' + week, e); }
        break; }
    }
    if (e.t === 'battleEnd') played = [0, 0];
  }
  // 2.2 PV finales recomputados por el oráculo desde el estado final (castillos×2 + recursos×1)
  const last = ev[ev.length - 1];
  if (last && last.t === 'end' && /Puntos/.test(last.reason)) {
    const vp = [0, 0];
    D.locs.forEach(l => { if (l.castle !== undefined) vp[g.holder[l.id]] += 2; });
    Object.keys(g.cube || {}).forEach(k => { const o = g.cube[k]; if (o === 0 || o === 1) vp[o] += 1; });
    ok('O2.2c', vp[0] === last.vp[0] && vp[1] === last.vp[1], 'PV final oráculo ' + vp + ' motor ' + last.vp, last);
  }
  return { bad, n };
}
module.exports = { check };
