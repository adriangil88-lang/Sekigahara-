/* Oráculo independiente nº 2: ORÁCULO DE OPCIONES.
 * Los oráculos anteriores comprueban lo que el motor HACE (eventos). Este comprueba lo que el motor OFRECE:
 * ante cada petición de decisión recalcula desde el reglamento (y las tablas de datos) el conjunto de opciones legales
 * y lo compara con el que se ofrece al jugador. Detecta opciones ilegales ofrecidas (sobran) y legales negadas (faltan),
 * es decir, que se respete la libertad de elección del jugador. También comprueba que cada petición se hace cuando
 * y solo cuando las reglas dan una decisión (castillo dentro/fuera, elegir combate, desafío de lealtad, elegir bajas...). */
const D = require('./data.js');
const L = {}, ADJ = {};
D.locs.forEach(l => { L[l.id] = l; ADJ[l.id] = []; });
D.edges.forEach(e => { ADJ[e[0]].push(e[1]); ADJ[e[1]].push(e[0]); });
const ek = (a, b) => a < b ? a + '|' + b : b + '|' + a;
const pen = n => n <= 4 ? 0 : n <= 8 ? 1 : n <= 12 ? 2 : n <= 16 ? 3 : 4;
const eqSet = (a, b) => { const x = [...new Set(a)].map(String).sort().join(','), y = [...new Set(b)].map(String).sort().join(','); return x === y; };
const ANY = b => b.clan === 'Ishida' || b.kind === 'ii';

function mk() {
  const n = {}, bad = [], ex = {};
  const ok = (id, c, m) => { require('./indice/reg.js').rec('oracle_options',id,!!c); n[id] = (n[id] || 0) + 1; if (!c) { bad.push(id); (ex[id] = ex[id] || []).push(m); } };
  let T = { k: -1 };                       // estado del turno propio
  let mvSide = 0, mv = false, pend = null, bt = null, lastReq = null, expLC = null;
  const newTurn = () => { T = { k: T.k + 1, arr: {}, lvl: null }; newPhase(); };
  const newPhase = () => { origin = {}; T.moved = new Set(); T.fresh = new Set(); T.seg = new Set(); T.act = new Set(); T.used = 0; T.must = false; T.done = new Set(); T.lvl = null; };
  let origin = {};
  newTurn();
  const units = (g, loc, s) => g.stack[loc].filter(i => g.blocks[i].side === s).length + Object.keys(g.disks).filter(k => g.disks[k].alive && g.disks[k].loc === loc && g.disks[k].side === s).length;
  const own = (g, loc, s) => g.stack[loc].filter(i => g.blocks[i].side === s);
  const besieged = (g, loc, s) => L[loc].castle !== undefined && g.holder[loc] === s && units(g, loc, 1 - s) > 0;
  const movable = (g, loc, s) => own(g, loc, s).filter(i => !T.moved.has(i) && !T.fresh.has(i) && T.arr[i] !== T.k && !besieged(g, loc, s));
  const stacksLeft = () => T.lvl === 'none' ? 0 : T.lvl === 'minimal' ? 1 - T.used : T.lvl === 'limited' ? 3 - T.used : 999;
  const stackOrMuster = () => T.lvl === 'minimal' || T.lvl === 'limited';
  const okMuster = (g, s, loc, k) => {
    const en = own(g, loc, 1 - s).length, enD = units(g, loc, 1 - s) - en;
    if (en + enD === 0) return true;
    if (own(g, loc, s).length > 0) return true;
    return false;   // FAQ muster-overrun / muster-into-enemy-held-recruitment: un reclutamiento no inicia combate ni arrollamiento
  };
  const musterSet = (g, s) => {
    const box = g.rec[s].map(i => g.blocks[i]), out = [];
    if (!box.length) return out;
    D.locs.filter(l => l.rec && l.recSide === s).forEach(l => {
      box.forEach(b => { if (okMuster(g, s, l.id, 1)) out.push('B|' + b.id + '|' + l.id); });
      l.rec.forEach(c => { const same = box.filter(b => b.clan === c); if (same.length && okMuster(g, s, l.id, same.length)) out.push('A|' + c + '|' + l.id + '|' + same.map(b => b.id).sort((a, b) => a - b).join('.')); });
    });
    return out;
  };
  const leadOf = (g, s, loc) => own(g, loc, s).some(i => g.blocks[i].kind === 'leader') ? 'leader' : (L[loc].castle === s && g.holder[loc] === s ? 'castle' : (L[loc].cap === s ? 'capital' : null));
  const contested = g => D.locs.map(l => l.id).filter(id => units(g, id, 0) > 0 && units(g, id, 1) > 0);
  const eligible = (g, side) => contested(g).filter(id => !T.done.has(id) && (g.stack[id].some(i => g.blocks[i].side === side && !T.fresh.has(i)) || Object.keys(g.disks).some(k => g.disks[k].alive && g.disks[k].loc === id && g.disks[k].side === side)));
  const lossPlan = (g, e) => {   // al terminar la batalla: bajas por bando y reparto por categorías (8.7.2)
    const att = e.att, def = 1 - att, loc = e.loc, lossN = [0, 0];
    lossN[att] = Math.floor(e.total[def] / 7) + (e.winner === def ? 1 : 0);
    lossN[def] = Math.floor(e.total[att] / 7) + (e.winner === att ? 1 : 0);
    const plan = {};
    [att, def].forEach(s => {
      const here = own(g, loc, s), k = Math.min(lossN[s], here.length);
      const t1 = here.filter(i => bt.defected.has(i)), t2 = here.filter(i => !bt.defected.has(i) && bt.deployed.has(i)), t3 = here.filter(i => !bt.deployed.has(i));
      let rem = k, forced = [], partial = null;
      [t1, t2, t3].forEach(t => { if (rem <= 0 || partial || !t.length) return; if (t.length <= rem) { forced = forced.concat(t); rem -= t.length; } else partial = { from: t, k: rem }; });
      plan[s] = { n: k, forced, partial, seen: false };
    });
    return plan;
  };

  // ---------- hook en el momento de emitir (estado del motor ya actualizado a ese punto)
  function hook(g, e) {
    switch (e.t) {
      case 'turn': newTurn(); break;
      case 'moveLevel': ok('P7.1f', expLevel === null || e.level === expLevel, 'el motor aplicó el nivel ' + e.level + ' y el jugador eligió ' + expLevel); T.lvl = e.level; break;
      case 'moveStart': {
        e.ids.forEach(i => T.moved.add(i)); T.act.add(e.src);
        let prev = e.src; e.path.forEach(p => { T.seg.add(ek(prev, p)); prev = p; });
        const dropAt = {}; (e.drops || []).forEach(d => d.ids.forEach(i => dropAt[i] = d.at));
        e.ids.forEach(i => { const s = dropAt[i] !== undefined ? dropAt[i] : e.path.length - 1; origin[i] = s > 0 ? e.path[s - 1] : e.src; });
        (e.forks || []).forEach(f => { let q = e.path[f.at]; f.path.forEach(p => { T.seg.add(ek(q, p)); q = p; }); f.ids.forEach(i => { origin[i] = f.path.length > 1 ? f.path[f.path.length - 2] : e.path[f.at]; }); });
        break; }
      case 'muster': e.ids.forEach(i => { T.fresh.add(i); T.arr[i] = T.k; delete origin[i]; }); break;
      case 'moriSac': (e.ids || []).forEach(i => T.arr[i] = T.k); break;
      case 'moriArrive': T.arr[e.id] = T.k; break;
      case 'retreat': e.ids.forEach(i => origin[i] = e.from); break;
      case 'retreatCastle': if (pend) pend.stayed = e.ids.slice(); break;
      case 'combatDeclared': {
        if (expCombat !== null) { ok('P8.1c', e.loc === expCombat, 'el jugador eligió combatir en ' + expCombat + ' y el motor declaró ' + e.loc); expCombat = null; }
        T.done.add(e.loc);
        const so = {}; own(g, e.loc, e.att).forEach(i => { if (origin[i]) so[origin[i]] = 1; });
        pend = { loc: e.loc, att: e.att, got: false, attOrig: Object.keys(so), holderBefore: g.holder[e.loc], follow: e.follow };
        break; }
      case 'battleStart': case 'siegeStart': case 'noCombat': {
        if (pend) {
          const l = L[pend.loc], owner = g.holder[pend.loc];
          let expChoice = false;
          if (l.castle !== undefined && units(g, pend.loc, owner) > 0 && units(g, pend.loc, 1 - owner) > 0) {
            const nb = own(g, pend.loc, owner).length;
            expChoice = nb >= 1 && nb <= 2;
            if (nb > 2) ok('P8.9.2a', e.t === 'battleStart', 'más de 2 bloques deben salir a batalla (' + pend.loc + ')');
            if (nb === 0) ok('P8.9.2b', e.t === (pend.att === owner ? 'noCombat' : 'siegeStart'), 'solo discos dentro: ' + e.t + ' (' + pend.loc + ')');
          } else ok('P8.9.1', e.t === 'battleStart', 'sin castillo/sin enemigo no hay asedio (' + pend.loc + ')');
          ok('P8.9.2c', pend.got === expChoice, 'petición dentro/fuera ' + (expChoice ? 'omitida' : 'indebida') + ' en ' + pend.loc);
          pend.fin = true;
        }
        if (e.t === 'battleStart') bt = { att: e.att, loc: e.loc, deployed: new Set(), defected: new Set(), plan: null, att0: pend ? pend.attOrig : [], hb: pend ? pend.holderBefore : null };
        if (e.t === 'siegeStart') bt = { att: e.att, loc: e.loc, siege: true, deployed: new Set(), defected: new Set() };
        break; }
      case 'deploy': if (bt) e.ids.forEach(i => bt.deployed.add(i));
        expLC = (!e.free && bt && !bt.siege) ? { opp: 1 - e.side, has: g.hand[1 - e.side].some(c => c.type === 'lc') } : null; break;
      case 'defect': if (bt) e.ids.forEach(i => bt.defected.add(i)); break;
      case 'battleEnd': if (bt) bt.plan = lossPlan(g, e); break;
      case 'losses': if (bt && bt.plan) { [0, 1].forEach(s => { const p = bt.plan[s]; ok('P8.7.2c', !p.partial || p.seen, 'elección de bajas omitida (' + s + ')'); }); } break;
      case 'declareDone': if (e.auto && bt) {
        const s = e.side; ok('P8.2.2b', lastOptEmpty(g, s), 'declaración automática pero había despliegues posibles (lado ' + s + ')'); }
        break;
    }
  }
  const lastOptEmpty = (g, s) => { const o = depOptions(g, g.cur, s); return o.leaders.length === 0 && o.cards.length === 0; };

  function depOptions(g, st, s) {
    const avail = st.pool[s].filter(b => !st.deployed[b.id]);
    const leaders = st.cardUsed[s] ? [] : avail.filter(b => b.kind === 'leader').map(b => b.id);
    const cards = [];
    g.hand[s].forEach(c => {
      if (c.type === 'lc') return;
      const bl = avail.filter(b => ANY(b) || c.clan === b.clan).map(b => b.id);
      if (bl.length) cards.push({ card: c.uid, blocks: bl, double: c.type === 'double' });
    });
    return { leaders, cards };
  }

  function moveExp(g, s) {
    const sl = stacksLeft();
    let st = [];
    if (sl > 0) st = D.locs.map(l => l.id).filter(id => !T.act.has(id) && movable(g, id, s).length > 0 && ADJ[id].some(a => !T.seg.has(ek(id, a))));
    const mu = T.lvl !== 'none' && !T.must && g.rec[s].length > 0 && (!stackOrMuster() || sl > 0) && musterSet(g, s).length > 0;
    const mo = s === 0 && g.moriBox.length > 0 && g.hand[0].length > 0;
    return { sl, stacks: st, mu, mo };
  }
  // ---------- comprobación de cada petición (antes de contestar)
  let expGroup = null, expLevel = null, expRedraw = null, expCombat = null;
  function req(g, q) {
    const s = q.side;
    if (expLC) { ok('P8.6b', (q.kind === 'lc') === expLC.has, 'Desafío de Lealtad ' + (expLC.has ? 'omitido' : 'ofrecido sin carta')); expLC = null; }
    if (expRedraw !== null) { ok('P7.1g', (q.kind === 'redraw') === expRedraw, 'movimiento nulo: ' + (expRedraw ? 'debe ofrecerse' : 'no debe ofrecerse') + ' volver a robar (7.1) y llegó ' + q.kind); expRedraw = null; }
    if (expGroup) { const mvb = movable(g, expGroup.loc, expGroup.side).length > 0; ok('P7.3e', !mvb || (q.kind === 'moveGroup' && q.loc === expGroup.loc), 'tras elegir mover la pila de ' + expGroup.loc + ' el motor no ofrece moverla (' + q.kind + ')'); expGroup = null; }
    if (q.kind === 'moveLevel') { mv = true; mvSide = s; }
    switch (q.kind) {
      case 'bid': ok('P6.3a', eqSet(q.hand.map(c => c.uid), g.hand[s].map(c => c.uid)), 'mano de puja'); break;
      case 'discardHalf':
        ok('P6.2a', q.n === Math.floor(g.hand[s].length / 2) && q.n > 0, 'descartar la mitad (n=' + q.n + ', mano ' + g.hand[s].length + ')');
        ok('P6.2b', eqSet(q.hand.map(c => c.uid), g.hand[s].map(c => c.uid)), 'cartas descartables'); break;
      case 'moveLevel': {
        newPhase();
        const h = g.hand[s].length, exp = ['none', 'minimal'].concat(h >= 1 ? ['limited'] : [], h >= 2 ? ['total'] : []);
        ok('P7.1a', eqSet(q.options, exp), 'niveles ofrecidos ' + q.options + ' vs ' + exp + ' (mano ' + h + ')'); break; }
      case 'payCards': {
        const exp = T.lvl === null ? null : null; // el nivel aún no se ha emitido: se deduce del propósito
        const want = /limitado/i.test(q.purpose) ? 1 : 2;
        ok('P7.1b', q.n === want && eqSet(q.hand.map(c => c.uid), g.hand[s].map(c => c.uid)), 'carta(s) a pagar'); break; }
      case 'redraw': ok('P7.1c', eqSet(q.hand.map(c => c.uid), g.hand[s].map(c => c.uid)) && g.hand[s].length > 0, 'robar con Sin movimiento'); break;
      case 'moveAction': {
        const X = moveExp(g, s);
        ok('P7.2a', eqSet(q.stacks, X.stacks), 'pilas movibles ' + q.stacks + ' vs ' + X.stacks);
        if (T.lvl !== 'total') ok('P7.1d', q.stacksLeft === X.sl, 'movimientos restantes ' + q.stacksLeft + ' vs ' + X.sl);
        ok('P7.2b', q.canMuster === X.mu, 'reclutar ' + q.canMuster + ' vs ' + X.mu);
        ok('P9.3a', q.canMori === X.mo, 'sacrificio Mōri ' + q.canMori + ' vs ' + X.mo);
        ok('P7.1e', q.level === T.lvl, 'nivel declarado');
        break; }
      case 'moveGroup': {
        const av = movable(g, q.loc, s);
        ok('P7.3a', eqSet(q.available, av), 'bloques movibles en ' + q.loc + ': ' + q.available + ' vs ' + av);
        ok('P7.3b', q.canForce === (g.hand[s].length > 0), 'marcha forzada disponible');
        ok('P7.3c', (q.lead || null) === leadOf(g, s, q.loc), 'liderazgo ' + q.lead + ' vs ' + leadOf(g, s, q.loc));
        const ld = own(g, q.loc, s).some(i => g.blocks[i].kind === 'leader'), ot = (L[q.loc].castle === s && g.holder[q.loc] === s) || L[q.loc].cap === s;
        ok('P7.3d', !!q.hideOK === (ld && ot), 'ocultar líder con otra fuente');
        break; }
      case 'muster': {
        const exp = musterSet(g, s), got = q.options.map(o => o.mode === 'B' ? 'B|' + o.block + '|' + o.loc : 'A|' + o.clan + '|' + o.loc + '|' + o.blocks.slice().sort((a, b) => a - b).join('.'));
        ok('P7.2c', eqSet(got, exp), 'opciones de reclutamiento: sobran ' + got.filter(x => !exp.includes(x)).slice(0, 3) + ' faltan ' + exp.filter(x => !got.includes(x)).slice(0, 3)); break; }
      case 'moriSac': ok('P9.3b', q.max === Math.min(g.hand[0].length, g.moriBox.length) && q.max > 0, 'máx. Mōri'); break;
      case 'moriPick': ok('P9.3c', eqSet(q.options, g.moriBox.filter(i => g.blocks[i].kind !== 'leader')) && q.options.length >= 2, 'bloques Mōri elegibles (el líder el último)'); break;
      case 'combatPick': {
        const exp = eligible(g, q.side);
        ok('P8.1a', eqSet(q.locs, exp) && exp.length > 1, 'combates pendientes ' + q.locs + ' vs ' + exp); lastReq = 'combatPick'; break; }
      case 'castleChoice': {
        const owner = g.holder[q.loc], nb = own(g, q.loc, owner).length;
        ok('P8.9.2d', pend && pend.loc === q.loc && s === owner && nb >= 1 && nb <= 2 && q.blocks === nb && units(g, q.loc, 1 - owner) > 0 && q.attacker === pend.att, 'petición dentro/fuera mal emitida en ' + q.loc);
        if (pend) pend.got = true; break; }
      case 'deploy': {
        const st = q.st, exp = depOptions(g, st, s);
        ok('P8.2.4a', eqSet(q.options.leaders, exp.leaders), 'líderes sin carta ' + q.options.leaders + ' vs ' + exp.leaders);
        ok('P8.2.2a', eqSet(q.options.cards.map(c => c.card), exp.cards.map(c => c.card)), 'cartas jugables');
        exp.cards.forEach(c => { const o = q.options.cards.find(x => x.card === c.card); if (o) { ok('P8.2.2c', eqSet(o.blocks, c.blocks) && o.double === c.double, 'bloques desplegables con la carta ' + c.card + ': ' + o.blocks + ' vs ' + c.blocks); } });
        ok('P8.2.2d', exp.leaders.length + exp.cards.length > 0, 'petición de despliegue sin opciones');
        if (q.siege) ok('P8.9.4a', s === st.att && q.st.pool[1 - s].length === 0, 'asedio: solo despliega el atacante');
        break; }
      case 'lc': {
        const st = q.st, opp = 1 - s, lcs = g.hand[s].filter(c => c.type === 'lc').map(c => c.uid);
        ok('P8.6a', !st.siege && q.deployer === opp && eqSet(q.lcCards, lcs) && lcs.length > 0, 'ofrecer Desafío de Lealtad');
        break; }
      case 'losses': {
        const p = bt && bt.plan && bt.plan[s];
        ok('P8.7.2a', !!(p && p.partial), 'petición de bajas sin reparto parcial');
        if (p && p.partial) {
          p.seen = true;
          ok('P8.7.2b', eqSet(q.forced, p.forced) && eqSet(q.pick.from, p.partial.from) && q.pick.k === p.partial.k && q.n === p.n, 'selección de bajas: forzadas ' + q.forced + ' vs ' + p.forced + '; elegibles ' + q.pick.from + ' vs ' + p.partial.from + ' k ' + q.pick.k + '/' + p.partial.k);
        }
        break; }
      case 'siegeLoss': {
        const inside = own(g, q.loc, s).map(i => 'block:' + i), dk = Object.keys(g.disks).filter(k => g.disks[k].alive && g.disks[k].loc === q.loc && g.disks[k].side === s).filter(k => !(k === 'hideyori' && inside.length > 0)).map(k => 'disk:' + k);
        const exp = inside.concat(dk);
        ok('P8.9.4c', eqSet(q.options.map(o => o.t + ':' + o.id), exp) && exp.length > 1, 'bajas del asedio ofrecidas'); break; }
      case 'retreat': {
        const loc = q.loc, adj = ADJ[loc], loser = s;
        const att = pend ? pend.att : null;
        ok('P8.8.0', pend && pend.loc === loc, 'retirada fuera de un combate declarado');
        if (!pend) break;
        const enemy = 1 - loser, ao = pend.attOrig;
        let cand;
        if (loser === att) { const o = ao.filter(x => adj.includes(x)); cand = o.length ? o : adj.slice(); }
        else { cand = adj.filter(a => units(g, a, enemy) === 0 && !ao.includes(a)); if (!cand.length) cand = adj.slice(); }
        const got = q.options.map(o => o.to), expo = cand.slice();
        const castleOK = !q.second && L[loc].castle !== undefined && pend.holderBefore === loser;
        if (castleOK) expo.push('castle');
        ok('P8.8.2/3', eqSet(got, expo), 'destinos de retirada (' + (loser === att ? 'atacante' : 'defensor') + ' en ' + loc + '): ofrece ' + got + ' vs ' + expo);
        ok('P8.8.4', !!q.castleOK === castleOK, 'retirada al castillo ' + q.castleOK + ' vs ' + castleOK);
        ok('P8.8.1', eqSet(q.blocks, own(g, loc, loser).filter(i => !(q.second && pend.stayed && pend.stayed.includes(i)))) && q.blocks.length > 0, 'bloques que se retiran');
        break; }
    }
  }
  function resp(g, q, r) {
    if (q.kind === 'combatPick') expCombat = q.locs.indexOf(r) >= 0 ? r : q.locs[0];
    else if (q.kind === 'combatDeclared') expCombat = null;
    if (q.kind === 'moveLevel') expLevel = q.options.indexOf(r) >= 0 ? r : 'minimal';
    if (q.kind === 'moveLevel') expRedraw = (expLevel === 'none') ? g.hand[q.side].length > 0 : null;
    if (q.kind === 'moveAction' && (!r || r.a === 'end')) mv = false;
    if (q.kind === 'moveAction' && r) {
      if (r.a === 'stack' && q.stacks.indexOf(r.loc) >= 0) expGroup = { loc: r.loc, side: q.side };
      if (r.a === 'stack' && q.stacks.indexOf(r.loc) >= 0) { T.used++; T.act.add(r.loc); }
      else if (r.a === 'muster' && q.canMuster) { T.must = true; if (stackOrMuster()) T.used++; }
    }
  }
  // al terminar la partida o en cada nuevo combate: petición de elegir combate omitida
  function beforeDeclare(g, e) { }
  function hookWrap(g, e) {
    if (e.t === 'end') mv = false;
    if (mv && ['combatDeclared', 'turn', 'week', 'first'].includes(e.t)) {
      mv = false; const X = moveExp(g, mvSide);
      ok('P7.2z', T.lvl === 'none' ? !X.mu : (X.stacks.length === 0 && !X.mu && !X.mo), 'el movimiento terminó con acciones aún posibles (pilas ' + X.stacks + ' reclutar ' + X.mu + ' Mōri ' + X.mo + ')');
    }
    if (e.t === 'combatDeclared' && !e.follow) {
      const exp = eligible(g, e.att);
      if (exp.length > 1) ok('P8.1b', lastReq === 'combatPick', 'varios combates pendientes (' + exp + ') y no se dejó elegir');
      lastReq = null;
    }
    hook(g, e);
  }
  return { hook: hookWrap, req, resp, n, bad, ex, ok, reqPre: q => { if (q.kind !== 'combatPick') { if (q.kind !== 'castleChoice') lastReq = q.kind === 'deploy' ? lastReq : lastReq; } } };
}
module.exports = { mk };
