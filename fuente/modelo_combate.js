/* MODELO INDEPENDIENTE DEL COMBATE (v36). Escrito solo desde el texto del reglamento 2016 (8.2–8.10), sin llamar a ninguna función del motor:
 * solo LEE el estado (bloques, manos, peticiones, eventos) y recalcula por su cuenta: quién tiene la iniciativa, qué opciones de despliegue hay,
 * el Impacto de cada despliegue, el Desafío de Lealtad, el ganador, las bajas obligatorias/elegibles, el asedio y la reposición de cartas.
 * Las decisiones del jugador (aleatorias, con semilla) son las MISMAS para el motor y para el modelo. Cada comprobación lleva la frase del reglamento que vigila:
 *   etiqueta «F<sección>|<primeras palabras de la frase>» para que el índice frase a frase la ancle a esa frase concreta.
 * Uso: node modelo_combate.js [partidas=300]   · MUT=… lo usan las pruebas de mutación del motor (copias de engine.js), no este archivo. */
const G = require('./engine.js'), AI = require('./ai.js'), fs = require('fs'), REG = require('./indice/reg.js');
const LV = JSON.parse(fs.readFileSync('levels.json'));
const N = +process.argv[2] || 300, S0 = +process.env.SEED0 || 0;
function rng(seed) { let a = seed | 0; return function () { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let m_attStart = 0; const tot = {}, bad = {}; let ncomb = 0, nbat = 0, nsie = 0, ndef = 0, nlc = 0, ndbl = 0, nsp = 0;
function T(lab, c, m) { tot[lab] = (tot[lab] || 0) + 1; REG.rec('modelo_combate', lab, !!c, lab); if (!c) { (bad[lab] = bad[lab] || { n: 0, ex: m }).n++; } }
const setEq = (a, b) => JSON.stringify([...a].sort((x, y) => x - y)) === JSON.stringify([...b].sort((x, y) => x - y));
const opp = s => 1 - s;
// --- reglas del texto, en funciones propias del modelo ---
const anyCard = b => b.clan === 'Ishida' || b.clan === 'Ii';                              // 8.2.2: el único bloque Ishida y el único Ii aceptan cualquier carta
const matches = (c, b) => c.type !== 'lc' && (anyCard(b) || c.clan === b.clan);           // 8.2.2: mismo mon; los Desafíos de Lealtad no despliegan
const isSpecial = (b) => b.kind === 'cav' || b.kind === 'gun';
function M_new(g, att, loc, siege) {
  const m = { att, def: opp(att), loc, siege, total: [0, 0], table: [[], []], deployed: new Set(), cardUsed: [false, false], done: [false, false], played: [[], []], handBefore: [g.hand[0].length, g.hand[1].length], defected: new Set(), lost: [0, 0], pool: [[], []], ev0: g.events.length };
  [att, opp(att)].forEach(s => { if (s === att || !siege) m.pool[s] = g.blocks.filter(b => b.loc === loc && b.side === s && b.loc !== 'dead').map(b => ({ id: b.id, clan: b.clan, kind: b.kind, mon: b.mon })); });
  return m;
}
const byId = (m, id) => m.pool[0].concat(m.pool[1]).filter(b => b.id === id)[0];
function M_actor(m) {
  if (m.siege) return m.done[m.att] ? -1 : m.att;                                          // 8.9.4: el atacante tiene la iniciativa durante todo el asedio                                                                     // 8.5: la iniciativa la tiene quien va perdiendo (empate: el defensor gana los empates → el atacante tiene la iniciativa)
  const behind = m.total[m.att] > m.total[m.def] ? m.def : m.att;
  if (!m.done[0] && !m.done[1]) return behind;
  if (m.done[0] && m.done[1]) return -1;
  return m.done[0] ? 1 : 0;
}
function M_options(m, hand, side) {                                                       // 8.2.2, 8.2.4, 8.4.2
  const avail = m.pool[side].filter(b => !m.deployed.has(b.id));
  const leaders = m.cardUsed[side] ? [] : avail.filter(b => b.kind === 'leader').map(b => b.id);
  const cards = [];
  hand.forEach(c => { if (c.type === 'lc') return; const bl = avail.filter(b => matches(c, b)); if (bl.length) cards.push({ card: c.uid, blocks: bl.map(b => b.id), double: c.type === 'double' }); });
  return { leaders, cards };
}
function M_impact(m, side, b, card) {                                                     // 8.3.2, 8.3.3, 8.4.1, 8.4.2
  let imp = b.mon;
  imp += m.table[side].filter(r => r.b.clan === b.clan).length;                           // +1 por cada bloque del mismo daimyo ya desplegado en el mismo bando
  let sp = 0;
  if (!m.siege && isSpecial(b) && card && card.type === 'sword') sp = 2 + 2 * m.table[side].filter(r => r.b.kind === b.kind).length; // +2 y +2 por cada bloque de ese tipo ya desplegado
  return { imp: imp + sp, sp };
}
function check(g, resp, ag, rnd) {
  const it = g.run(); g.opts.audit = (gg, e) => { if (e.t === 'battleEnd' && m) m.had = [gg.blocks.filter(b => b.loc === m.loc && b.side === 0).length, gg.blocks.filter(b => b.loc === m.loc && b.side === 1).length];
    if (e.t === 'battleStart' || e.t === 'siegeStart') { m = M_new(gg, e.att, e.loc, e.t === 'siegeStart'); ncomb++; e.t === 'siegeStart' ? nsie++ : nbat++; m.post = null; } e.mdl = m; }; let m = null, lastSt = null, post = null, pendingLC = null; let x = it.next(), k = 0;
  const flushPost = () => {};
  while (!x.done) {
    if (++k > 200000) throw new Error('bucle');
    const q = x.value; let a;
    if (q.kind === 'deploy') {
      T('F8.1|Combat will be a battle or a siege, the', m && m.loc === q.st.loc && m.att === q.st.att && m.siege === !!q.siege, 'combate del modelo ≠ combate del motor');
      // el modelo avanza: quien no tiene opciones no puede desplegar y queda «terminado» (el motor no le pregunta)
      let actor;
      for (;;) { actor = M_actor(m); if (actor < 0) break; const o = M_options(m, g.hand[actor], actor); if (!o.leaders.length && !o.cards.length) { m.done[actor] = true; if (m.siege) { actor = -1; break; } continue; } break; }
      T('F8.5|Initiative rests with whichever side', actor === q.side, 'actor modelo ' + actor + ' motor ' + q.side + ' done ' + m.done + ' tot ' + m.total + ' att ' + m.att + ' siege ' + m.siege + ' opts ' + JSON.stringify(q.options).slice(0, 80) + ' evs ' + JSON.stringify(g.events.slice(m.ev0).map(e => e.t)).slice(0, 200));
      if (actor < 0) { a = { act: 'finish' }; }
      else {
        const o = M_options(m, g.hand[actor], actor);
        T('F8.2.4|A leader block deploys without playing', setEq(o.leaders, q.options.leaders), 'líderes ' + o.leaders + ' vs ' + q.options.leaders);
        T('F8.2.2|The card used to deploy a block must', JSON.stringify(o.cards.map(c => [c.card, c.blocks.slice().sort((p, r) => p - r), c.double]).sort((p, r) => p[0] - r[0])) === JSON.stringify(q.options.cards.map(c => [c.card, c.blocks.slice().sort((p, r) => p - r), c.double]).sort((p, r) => p[0] - r[0])), 'cartas/bloques distintos');
        // decisión aleatoria común
        const r = rnd(); const choices = [];
        o.leaders.forEach(id => choices.push({ act: 'leader', block: id })); o.cards.forEach(c => c.blocks.forEach(b => choices.push({ act: 'card', card: c.card, blocks: [b] })));
        o.cards.filter(c => c.double).forEach(c => { c.blocks.filter(id => anyCard(byId(m, id))).forEach(aid => c.blocks.filter(id => id !== aid).forEach(oid => { choices.push({ act: 'card', card: c.card, blocks: [aid, oid] }); choices.push({ act: 'card', card: c.card, blocks: [oid, aid] }); })); const nb = c.blocks.filter(id => !anyCard(byId(m, id))); for (let i = 0; i < nb.length; i++)for (let j = i + 1; j < nb.length; j++) if (byId(m, nb[i]).clan === byId(m, nb[j]).clan) choices.push({ act: 'card', card: c.card, blocks: [nb[i], nb[j]] }); });
        a = (r < 0.12 || !choices.length) ? { act: 'finish' } : choices[Math.floor(rnd() * choices.length)];
        // --- el modelo aplica la decisión ---
        if (a.act === 'finish') m.done[actor] = true;
        else {
          let blocks, card = null, free = false;
          if (a.act === 'leader') { blocks = [byId(m, a.block)]; free = true; }
          else { card = g.hand[actor].filter(c => c.uid === a.card)[0]; blocks = a.blocks.map(id => byId(m, id)); if (blocks.some(anyCard)) blocks = [blocks[0]]; m.played[actor].push(card); m.cardUsed[actor] = true; if (card.type === 'double' && blocks.length === 2) ndbl++; }
          const recs = []; const imps = [];
          blocks.forEach((b, i) => { const im = M_impact(m, actor, b, (i === 0 && blocks.length === 1) ? card : (card && card.type === 'double' ? { type: 'double' } : card)); const rec = { b, card, imp: im.imp - 0, sp: im.sp, owner: actor }; m.table[actor].push(rec); m.total[actor] += im.imp; m.deployed.add(b.id); recs.push(rec); imps.push(im.imp); if (im.sp) nsp++; });
          m.lastDeploy = { actor, blocks, card, free, recs, imps };
          // el motor evalúa mano/estado después; comparamos al recibir el evento
          m.expectEv = { actor, ids: blocks.map(b => b.id), imps: imps.slice(), totals: m.total.slice(), free };
        }
      }
      a.__m = m;
    } else if (q.kind === 'lc') {
      const ld = m.lastDeploy; nlc++;
      const lcs = g.hand[q.side].filter(c => c.type === 'lc').map(c => c.uid);
      T('F8.6.1|They are played out of turn, immediately', q.side === opp(ld.actor) && !m.siege && !ld.free && setEq(lcs, q.lcCards), 'LC fuera de sitio');
      a = (rnd() < 0.6) ? lcs[Math.floor(rnd() * lcs.length)] : null;
      if (a !== null) {
        const lcCard = g.hand[q.side].filter(c => c.uid === a)[0]; m.played[q.side].push(lcCard);
        const refs = g.hand[ld.actor].filter(c => c.type !== 'lc' && ld.blocks.every(b => matches(c, b)));    // 8.6.1/8.6.3: basta UNA carta capaz de desplegar el/los bloque(s)
        ndef += refs.length ? 0 : 1;
        if (!refs.length) {                                                                                  // 8.6.1, 8.6.2: pasan al bando del retador; el ataque especial no se ejecuta en ese momento
          ld.recs.forEach(rc => { const tb = m.table[ld.actor]; tb.splice(tb.indexOf(rc), 1); m.total[ld.actor] -= rc.imp; rc.imp -= rc.sp; rc.sp = 0; m.total[q.side] += rc.imp; rc.owner = q.side; m.table[q.side].push(rc); m.defected.add(rc.b.id); });
          m.expectDefect = ld.blocks.map(b => b.id);
        } else m.expectDefect = null;
        m.expectTotals = m.total.slice();
      } else { m.expectDefect = null; m.expectTotals = m.total.slice(); }
    } else if (q.kind === 'losses') {
      a = null; // se decide abajo con la lista que el modelo calcula
    } else if (q.kind === 'siegeLoss') {
      a = null;
    }
    // ---- respuestas de otras peticiones: IA del juego ----
    if (q.kind === 'losses') {
      // el modelo calcula las bajas obligatorias y elegibles de ese bando (8.7.1, 8.7.2)
      const s = q.side, tl = m.total, lossN = []; lossN[m.att] = Math.floor(tl[m.def] / 7) + (tl[m.att] > tl[m.def] ? 0 : 1); lossN[m.def] = Math.floor(tl[m.att] / 7) + (tl[m.att] > tl[m.def] ? 1 : 0);
      const here = g.blocks.filter(b => b.loc === m.loc && b.side === s).map(b => b.id);
      const n = Math.min(lossN[s], here.length);
      const t1 = here.filter(id => m.defected.has(id)), t2 = here.filter(id => !m.defected.has(id) && m.deployed.has(id)), t3 = here.filter(id => !m.deployed.has(id));
      let forced = [], rem = n, pick = null;
      for (const t of [t1, t2, t3]) { if (rem <= 0) break; if (!t.length) continue; if (t.length <= rem) { forced = forced.concat(t); rem -= t.length; } else { pick = { from: t, k: rem }; break; } }
      T('F8.7.2|First must be selected any blocks which', n === q.n && setEq(forced, q.forced) && pick && setEq(pick.from, q.pick.from) && pick.k === q.pick.k, 'n ' + n + '/' + q.n + ' forzadas ' + forced + '/' + q.forced + ' elegibles ' + (pick && pick.from) + '/' + q.pick.from);
      m.lossAsked = (m.lossAsked || []).concat(s); T('F8.7.2|The attacker suffers damage first, then', !(m.lossAsked[0] === m.def && m.lossAsked.includes(m.att)), 'el defensor elige bajas antes que el atacante');
      a = q.pick.from.slice().sort(() => rnd() - 0.5).slice(0, q.pick.k);
    } else if (q.kind === 'siegeLoss') {
      a = q.options[Math.floor(rnd() * q.options.length)];
    } else if (q.kind !== 'deploy' && q.kind !== 'lc') {
      a = ag[q.side].decide(g, q);
    }
    resp.push(a && a.__m ? Object.assign({}, a, { __m: undefined }) : a);
    const evBefore = g.events.length; const mq = m;
    const send = (a && a.__m) ? (function (o) { const c = Object.assign({}, o); delete c.__m; return c; })(a) : a;
    x = it.next(send);
    // ---- comparaciones tras la respuesta ----
    const evs = g.events.slice(evBefore);
    if (q.kind === 'deploy' && mq) {
      const ed = evs.filter(e => e.t === 'deploy')[0];
      if (mq.expectEv && ed) {
        const ex = mq.expectEv; mq.expectEv = null;
        T('F8.3.2|The base Impact of a deployment is', JSON.stringify(ed.impacts) === JSON.stringify(ex.imps), 'impactos ' + ed.impacts + ' vs ' + ex.imps);
        T('F8.2.3|The player counts the Impact of the deployment', ed.total[0] === ex.totals[0] && ed.total[1] === ex.totals[1], 'total ' + ed.total + ' vs ' + ex.totals);
        const sps = ex.imps.length;
      }
      if (evs.some(e => e.t === 'declareDone')) { /* el modelo ya marcó done */ }
    }
    if (q.kind === 'lc' && mq) { const m = mq;
      const df = evs.filter(e => e.t === 'defect')[0], lo = evs.filter(e => e.t === 'loyal')[0];
      T('F8.6.1|If the deploying player cannot produce such', (m.expectDefect ? !!df && setEq(df.ids, m.expectDefect) : !df) && (a === null ? !df && !lo : true), 'defección motor ' + !!df + ' modelo ' + !!m.expectDefect);
      if (df) T('F8.6.1|Count Impact for the block on the challenger', df.total[0] === m.expectTotals[0] && df.total[1] === m.expectTotals[1], 'totales ' + df.total + ' vs ' + m.expectTotals);
      m.total = m.expectTotals.slice();
    }
    // fin de combate: evento battleEnd / siegeImpact
    evs.filter(e => e.t === 'battleEnd').forEach(be => { if (!be.mdl) return; const m = be.mdl;
      const w = m.total[m.att] > m.total[m.def] ? m.att : m.def;                           // 8.2.1: gana el de más Impacto; el empate favorece al defensor
      T('F8.2.1|A tie in Impact favors the defender', be.winner === w && be.total[0] === m.total[0] && be.total[1] === m.total[1], 'ganador ' + be.winner + '/' + w + ' totales ' + be.total + ' vs ' + m.total);
      m.post = { lostCount: [0, 0] }; m.winner = w;
    });
    evs.filter(e => e.t === 'losses').forEach(lo => { if (!lo.mdl || lo.mdl.siege) return; const m = lo.mdl; const post = m.post;
      // bajas esperadas por bando = ⌊Impacto del rival/7⌋ (+1 el perdedor), nunca más que los bloques presentes (8.7.1)
      [m.att, m.def].forEach(s => { const exp = Math.floor(m.total[opp(s)] / 7) + (m.winner === s ? 0 : 1); const had = m.had[s]; T('F8.7.1|Both sides lose one block for every 7 Impact', lo.killed[s].length === Math.min(exp, had), 'bajas ' + lo.killed[s].length + ' vs ' + Math.min(exp, had)); post.lostCount[s] = lo.killed[s].length; });
      T('F8.7.3|Blocks lost in combat are removed from the map', lo.killed[0].concat(lo.killed[1]).every(id => g.blocks[id].loc === 'dead'), 'bloque muerto sigue en mapa');
    });
    // reposición (8.10): tras el combate cada bando roba las jugadas + ⌊bajas/2⌋
    const rep = evs.filter(e => e.t === 'replenish');
    if (rep.length) {
      rep.forEach(e => { const m = e.mdl; if (!m || m.siege || !m.post) return; const post = m.post; const want = m.played[e.side].length + Math.floor(post.lostCount[e.side] / 2); T('F8.10|After each battle or siege both sides discard', e.n === want, 'roba ' + e.n + ' esperado ' + want + ' (jugadas ' + m.played[e.side].length + ', bajas ' + post.lostCount[e.side] + ')'); });
    }
    evs.filter(e => e.t === 'siegeImpact').forEach(si => { if (!si.mdl || !si.mdl.siege) return; const m = si.mdl;
      T('F8.9.4|One defending block or disk is lost for every', si.total === m.total[m.att] && si.losses === Math.floor(m.total[m.att] / 7), 'asedio total ' + si.total + '/' + m.total[m.att] + ' bajas ' + si.losses);
      T('F8.9.5|No gun or cavalry Special Attacks may be counted', m.table[m.att].every(r => r.sp === 0), 'especial en asedio');
      m.siegeLosses = Math.floor(m.total[m.att] / 7);
    });
    evs.filter(e => e.t === 'siegeEnd').forEach(se => { if (!se.mdl || !se.mdl.siege) return; const m = se.mdl;
      const reps = evs.filter(e => e.t === 'replenish' && e.mdl === m);
      const dr = reps.filter(e => e.side === m.def)[0], ar = reps.filter(e => e.side === m.att)[0];
      T('F8.10|After a siege, the defending player draws', dr && dr.n === se.lost, 'defensor roba ' + (dr && dr.n) + ' bajas ' + se.lost);
      T('F8.10|After each battle or siege both sides discard', ar && ar.n === m.played[m.att].length, 'atacante roba ' + (ar && ar.n) + ' jugadas ' + m.played[m.att].length);
    });
  }
  return g;
}
for (let ep = 1; ep <= N; ep++) {
  const seed = ep * 29 + 7 + S0, rnd = rng(seed ^ 0x9e37), r2 = rng(seed), lv = ['facil', 'medio', 'dificil'];
  const ag = [0, 1].map(s => new AI.Agent(new AI.Policy({ W: LV[lv[(ep + s) % 3]].W, T: LV[lv[(ep + s) % 3]].T, rnd: r2, learn: false })));
  const g = new G(seed, {}); try { check(g, [], ag, rnd); } catch (e) { if (!(e instanceof G.GameOver) && !/GameOver/.test(String(e && e.constructor && e.constructor.name))) { console.log('CAÍDA seed', seed, e.stack.split('\n').slice(0, 3).join(' | ')); bad['CAÍDA'] = { n: (bad['CAÍDA'] ? bad['CAÍDA'].n : 0) + 1, ex: String(e) }; } }
}
const nb = Object.values(bad).reduce((a, v) => a + v.n, 0), nt = Object.values(tot).reduce((a, v) => a + v, 0);
console.log('Modelo independiente de combate: ' + N + ' partidas, ' + nbat + ' batallas, ' + nsie + ' asedios, ' + ndbl + ' dobles, ' + nlc + ' desafíos (' + ndef + ' defecciones), ' + nsp + ' ataques especiales');
console.log(nt + ' comprobaciones, ' + nb + ' discrepancias'); Object.entries(bad).forEach(([k, v]) => console.log('  ✗', k, v.n, v.ex));
console.log('LÍMITE-DENTRO-DEL-MODELO: no modela retiradas (exh_retreat), bajas por arrollada, ni la elección de castillo (8.9.2); las decisiones inválidas del jugador no se modelan.');
process.exit(nb ? 1 : 0);
