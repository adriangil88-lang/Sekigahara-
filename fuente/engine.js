/* Sekigahara - motor de reglas (reglamento GMT 2016). Sin dependencias.
 * Generador: game.run() cede peticiones {side, kind, ...}; el que lo maneja responde con game.run().next(resp)
 * Lados: 0 = Ishida (dorado), 1 = Tokugawa (negro).
 */
(function (root) {
  'use strict';
  var D = (typeof module !== 'undefined' && module.exports) ? require('./data.js') : root.SEKI_DATA;

  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function O(s) { return 1 - s; }
  function ekey(a, b) { return a < b ? a + '|' + b : b + '|' + a; }

  var LOCS = {}, ADJ = {}, HW = {};
  D.locs.forEach(function (l) { LOCS[l.id] = l; ADJ[l.id] = []; });
  D.edges.forEach(function (e) { ADJ[e[0]].push(e[1]); ADJ[e[1]].push(e[0]); HW[ekey(e[0], e[1])] = e[2]; });
  var CASTLES = D.locs.filter(function (l) { return l.castle !== undefined; }).map(function (l) { return l.id; });
  var RESOURCES = D.locs.filter(function (l) { return l.res; }).map(function (l) { return l.id; });
  var SIDENAME = ['Ishida', 'Tokugawa'];

  function GameOver(winner, reason) { this.winner = winner; this.reason = reason; }

  function Game(seed, opts) {
    this.opts = opts || {};
    this.seed = seed == null ? (Math.random() * 1e9) | 0 : seed;
    this.rnd = mulberry32(this.seed);
    this.arnd = mulberry32((this.seed ^ 0x5bd1e995) >>> 0); // flujo aparte para el muestreo de candidatos de la IA (no altera el azar de las reglas)
    this.events = [];
    this.winner = null; this.reason = null;
    this.setupState();
  }
  var P = Game.prototype;

  P.rand = function () { return this.rnd(); };
  P.arand = function () { return this.arnd(); };
  P.shuffle = function (a) { for (var i = a.length - 1; i > 0; i--) { var j = (this.rnd() * (i + 1)) | 0; var t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  P.emit = function (type, data) { data = data || {}; data.t = type; data.seq = this.events.length; this.events.push(data); if (this.opts.audit) this.opts.audit(this, data); return data; };

  // anuncio previo de acciones automáticas (solo si hay jugador humano)
  P.ann = function* (title, lines, table) { if (this.opts.announce) yield { side: this.opts.humanSide, kind: 'announce', title: title, lines: lines || [], table: table || null }; };

  /* ---------------- estado inicial ---------------- */
  P.setupState = function () {
    var self = this;
    this.blocks = D.blocks.map(function (b) { return { id: b.id, side: b.side, clan: b.clan, kind: b.kind, mon: b.mon, setup: b.setup, tex: b.tex, loc: 'bag', moved: false, fresh: false, from: null, known: false }; });
    this.stack = {}; D.locs.forEach(function (l) { self.stack[l.id] = []; });
    this.rec = [[], []]; this.moriBox = []; this.bag = [[], []];
    this.dead = [[], []];
    this.disks = { hideyori: { alive: true, loc: 'osaka', side: 0, name: 'Toyotomi Hideyori' }, sanada: { alive: true, loc: 'ueda', side: 0, name: 'Sanada Masayuki' } };
    this.holder = {}; CASTLES.forEach(function (c) { self.holder[c] = LOCS[c].castle; });
    this.cube = {}; RESOURCES.forEach(function (r) { self.cube[r] = LOCS[r].cap !== undefined ? LOCS[r].cap : null; });
    // cartas
    this.cards = []; this.deck = [[], []]; this.hand = [[], []]; this.disc = [[], []];
    var uid = 0;
    D.cards.forEach(function (c) { for (var i = 0; i < c.count; i++) { var card = { uid: uid++, side: c.side, clan: c.clan, type: c.type, bid: c.bid, sprite: c.sprite }; self.cards.push(card); self.deck[c.side].push(card); } });
    this.week = 1; this.turn = 'A'; this.first = 0; this.phase = 'setup'; this.active = null;
    this.usedSeg = {}; this.moveCtx = null; this.cur = null; this.combatDone = {};
    this.shuffle(this.deck[0]); this.shuffle(this.deck[1]);
    // bloques con símbolo de despliegue
    var setupGroups = {
      osaka: 'osaka', aizu: 'aizu', edo: 'edo', kanazawa: 'kanazawa', kiyosu: 'kiyosu', sendai: 'sendai'
    };
    this.blocks.forEach(function (b) {
      if (b.setup) {
        if (b.setup === 'mori') { b.loc = 'mori'; self.moriBox.push(b.id); b.known = true; }
        else { b.loc = b.setup; self.stack[b.setup].push(b.id); }
      } else { self.bag[b.side].push(b.id); }
    });
    this.shuffle(this.bag[0]); this.shuffle(this.bag[1]);
    // bloques aleatorios
    D.locs.forEach(function (l) {
      if (l.rnd) { for (var i = 0; i < l.rnd; i++) self.drawBlockTo(l.rndSide, l.id); }
    });
    // primera oleada de refuerzos: 4 bloques cada uno
    for (var s = 0; s < 2; s++) for (var i = 0; i < 4; i++) { var id = this.bag[s].pop(); if (id != null) { this.blocks[id].loc = 'rec'; this.rec[s].push(id); } }
    // robo inicial de cartas
    var cs = this.castleCount(0), ct = this.castleCount(1);
    this.drawCards(0, 5); this.drawCards(1, 5);
    CASTLES.forEach(function (c) { self.updateHolder(c); });
  };
  P.drawBlockTo = function (side, loc) {
    var id = this.bag[side].pop(); if (id == null) return null;
    var b = this.blocks[id]; b.loc = loc; this.stack[loc].push(id); return id;
  };

  /* ---------------- consultas ---------------- */
  P.blocksAt = function (loc, side) {
    var arr = this.stack[loc], out = [];
    for (var i = 0; i < arr.length; i++) { var b = this.blocks[arr[i]]; if (side == null || b.side === side) out.push(b); }
    return out;
  };
  P.diskList = function (loc, side) {
    var out = [];
    for (var k in this.disks) { var d = this.disks[k]; if (d.alive && d.loc === loc && (side == null || d.side === side)) out.push(k); }
    return out;
  };
  P.presentCount = function (loc, side) { return this.stack[loc].filter(function (id) { return this.blocks[id].side === side; }, this).length + this.diskList(loc, side).length; };
  P.hasUnits = function (loc, side) { return this.presentCount(loc, side) > 0; };
  P.updateHolder = function (loc) {
    var l = LOCS[loc]; if (l.castle === undefined) return;
    var a = this.presentCount(loc, 0), b = this.presentCount(loc, 1);
    if (a > 0 && b === 0) this.holder[loc] = 0;
    else if (b > 0 && a === 0) this.holder[loc] = 1;
    else if (a === 0 && b === 0) this.holder[loc] = l.castle;
  };
  P.castleCount = function (side) { var self = this; return CASTLES.filter(function (c) { return self.holder[c] === side; }).length; };
  P.resCount = function (side) { var self = this; return RESOURCES.filter(function (r) { return self.cube[r] === side; }).length; };
  P.vp = function (side) { return this.castleCount(side) * 2 + this.resCount(side); };
  P.besieged = function (loc, side) { // el bando 'side' está sitiado en loc
    var l = LOCS[loc]; if (l.castle === undefined) return false;
    return this.holder[loc] === side && this.hasUnits(loc, O(side));
  };
  P.enemyHoldsCastle = function (loc, side) { var l = LOCS[loc]; return l.castle !== undefined && this.holder[loc] === O(side); };
  // ¿puede 'side' arrollar en loc si aporta 'extra' bloques?
  P.canOverrun = function (side, loc, extra) {
    var en = this.blocksAt(loc, O(side)).length, enDisk = this.diskList(loc, O(side)).length;
    if (en === 0 && enDisk === 0) return false;
    if (this.enemyHoldsCastle(loc, side)) return false;
    if (en === 0) return false;
    var mine = this.blocksAt(loc, side).length + (extra || 0);
    return mine >= 4 * en;
  };

  /* ---------------- cartas ---------------- */
  P.drawCards = function (side, n) {
    var drawn = 0;
    for (var i = 0; i < n; i++) {
      if (this.deck[side].length === 0) {
        if (this.disc[side].length === 0) break;
        this.deck[side] = this.shuffle(this.disc[side].splice(0)); this.emit('reshuffle', { side: side });
      }
      this.hand[side].push(this.deck[side].pop()); drawn++;
    }
    return drawn;
  };
  P.takeCard = function (side, uid) {
    var h = this.hand[side];
    var i = h.findIndex(function (c) { return c.uid === uid; });
    return i >= 0 ? h.splice(i, 1)[0] : null;
  };
  P.discardCard = function (side, card) { this.disc[side].push(card); };
  P.cardById = function (uid) { return this.cards[uid]; };
  // ¿puede la carta desplegar al bloque?
  P.cardMatches = function (card, b) {
    if (card.type === 'lc') return false;
    if (b.kind === 'ishida' || b.clan === 'Ishida' || b.kind === 'ii') return true;
    return card.clan === b.clan;
  };
  P.anyCardBlock = function (b) { return b.clan === 'Ishida' || b.kind === 'ii'; };

  /* ---------------- destrucción ---------------- */
  P.removeFromStack = function (b) {
    if (b.loc && this.stack[b.loc]) { var i = this.stack[b.loc].indexOf(b.id); if (i >= 0) this.stack[b.loc].splice(i, 1); }
  };
  P.killBlock = function (b, why) {
    var loc = b.loc;
    this.removeFromStack(b); b.loc = 'dead'; this.dead[b.side].push(b.id); b.known = true;
    this.emit('die', { id: b.id, side: b.side, at: loc, why: why });
    this.noteInstant();
  };
  P.killDisk = function (k, why) {
    var d = this.disks[k]; if (!d.alive) return; d.alive = false;
    this.emit('diskDie', { disk: k, at: d.loc, why: why });
    this.noteInstant();
  };
  // victoria instantánea pendiente
  P.noteInstant = function () {
    var ish = this.blocks.filter(function (b) { return b.clan === 'Ishida' && b.kind === 'leader'; })[0];
    var iey = this.blocks.filter(function (b) { return b.clan === 'Tokugawa' && b.kind === 'leader'; })[0];
    this.instant = this.instant || {};
    if (ish.loc === 'dead' || !this.disks.hideyori.alive) this.instant[1] = ish.loc === 'dead' ? 'Ishida Mitsunari ha muerto' : 'Toyotomi Hideyori ha sido capturado';
    if (iey.loc === 'dead') this.instant[0] = 'Tokugawa Ieyasu ha muerto';
  };
  P.checkInstant = function () {
    if (this.instant && (this.instant[0] || this.instant[1])) {
      if (this.instant[0]) throw new GameOver(0, this.instant[0]); // si ambos: gana Ishida
      throw new GameOver(1, this.instant[1]);
    }
  };

  /* ---------------- partida ---------------- */
  P.run = function* () {
    try {
      for (this.week = 1; this.week <= 7; this.week++) {
        this.emit('week', { week: this.week });
        if (this.week > 1) yield* this.reinforcement();
        yield* this.turnOrder();
        for (var t = 0; t < 2; t++) {
          this.turn = t === 0 ? 'A' : 'B';
          this.emit('turn', { week: this.week, turn: this.turn, first: this.first });
          var order = [this.first, O(this.first)];
          for (var k = 0; k < 2; k++) {
            var s = order[k]; this.active = s;
            yield* this.movementPhase(s); this.checkInstant();
            yield* this.combatPhase(s); this.checkInstant();
          }
        }
      }
      var v0 = this.vp(0), v1 = this.vp(1);
      var w = v1 > v0 ? 1 : 0; // empate: Ishida
      this.winner = w; this.reason = 'Puntos de victoria: Ishida ' + v0 + ' - Tokugawa ' + v1;
      this.emit('end', { winner: w, reason: this.reason, vp: [v0, v1] });
    } catch (e) {
      if (e instanceof GameOver) { this.winner = e.winner; this.reason = e.reason; this.emit('end', { winner: e.winner, reason: e.reason, vp: [this.vp(0), this.vp(1)] }); }
      else throw e;
    }
    return { winner: this.winner, reason: this.reason };
  };

  /* --- 6.2 Refuerzos --- */
  P.reinforcement = function* () {
    this.phase = 'reinforce';
    var s;
    for (s = 0; s < 2; s++) {
      var n = Math.floor(this.hand[s].length / 2);
      if (n > 0) {
        var resp = yield { side: s, kind: 'discardHalf', n: n, hand: this.hand[s].slice() };
        var chosen = this.sanitizeCards(s, resp, n, n);
        chosen.forEach(function (c) { this.discardCard(s, this.takeCard(s, c.uid)); }, this);
        this.emit('discardHalf', { side: s, n: n, cards: chosen.map(function (c) { return c.uid; }) });
      }
    }
    var c0 = this.castleCount(0), c1 = this.castleCount(1), r0 = this.resCount(0), r1 = this.resCount(1);
    var base = D.recruitTrack[this.week];
    for (s = 0; s < 2; s++) {
      var cm = s === 0 ? c0 : c1, co = s === 0 ? c1 : c0;
      this.drawCards(s, 5 + (cm > co ? 1 : 0));
      var rm = s === 0 ? r0 : r1, ro = s === 0 ? r1 : r0;
      var nb = base + (rm >= ro ? 1 : 0);
      for (var i = 0; i < nb; i++) { var id = this.bag[s].pop(); if (id != null) { this.blocks[id].loc = 'rec'; this.rec[s].push(id); } }
      this.emit('reinforce', { side: s, blocks: nb, cards: this.hand[s].length });
    }
  };
  P.sanitizeCards = function (side, resp, min, max) {
    var hand = this.hand[side], out = [], seen = {};
    (Array.isArray(resp) ? resp : []).forEach(function (u) {
      var uid = (u && u.uid != null) ? u.uid : u;
      if (seen[uid]) return; var c = hand.filter(function (x) { return x.uid === uid; })[0]; if (c) { seen[uid] = 1; out.push(c); }
    });
    if (out.length > max) out.length = max;
    // completar si faltan
    for (var i = 0; out.length < min && i < hand.length; i++) { if (!seen[hand[i].uid]) { seen[hand[i].uid] = 1; out.push(hand[i]); } }
    return out;
  };

  /* --- 6.3 Orden de turno --- */
  P.turnOrder = function* () {
    this.phase = 'bid';
    var picks = [null, null];
    for (var s = 0; s < 2; s++) {
      if (this.hand[s].length === 0) continue;
      var resp = yield { side: s, kind: 'bid', hand: this.hand[s].slice() };
      var c = this.sanitizeCards(s, resp == null ? [] : [resp], 1, 1)[0];
      picks[s] = c;
    }
    var b0 = picks[0] ? picks[0].bid : 0, b1 = picks[1] ? picks[1].bid : 0;
    var winner = b1 > b0 ? 1 : 0;
    for (s = 0; s < 2; s++) if (picks[s]) { this.discardCard(s, this.takeCard(s, picks[s].uid)); }
    this.emit('bid', { cards: [picks[0] ? picks[0].uid : null, picks[1] ? picks[1].uid : null], winner: winner });
    var f = yield { side: winner, kind: 'first' };
    this.first = (f === 0 || f === 1) ? f : winner;
    this.emit('first', { first: this.first });
  };

  /* ---------------- MOVIMIENTO ---------------- */
  P.movementPhase = function* (side) {
    this.phase = 'move';
    this.blocks.forEach(function (b) { b.moved = false; b.fresh = false; b.mus = false; b.from = null; });
    this.usedSeg = {}; this.activated = {};
    var hand = this.hand[side];
    var opts = ['none', 'minimal'];
    if (hand.length >= 1) opts.push('limited');
    if (hand.length >= 2) opts.push('total');
    var lvl = yield { side: side, kind: 'moveLevel', options: opts };
    if (opts.indexOf(lvl) < 0) lvl = 'minimal';
    var stacksLeft = 0, musterLeft = 1, stackOrMuster = false;
    if (lvl === 'none') {
      if (this.hand[side].length > 0) {
        var rr = yield { side: side, kind: 'redraw', hand: this.hand[side].slice() };
        var chosen = this.sanitizeCards(side, rr, 0, this.hand[side].length);
        chosen.forEach(function (c) { this.discardCard(side, this.takeCard(side, c.uid)); }, this);
        this.drawCards(side, chosen.length);
        this.emit('redraw', { side: side, n: chosen.length });
      }
    } else if (lvl === 'minimal') { stacksLeft = 1; stackOrMuster = true; }
    else if (lvl === 'limited') { stacksLeft = 3; stackOrMuster = true; var pc = yield { side: side, kind: 'payCards', n: 1, hand: this.hand[side].slice(), purpose: 'Movimiento limitado' }; this.payCards(side, pc, 1); }
    else { stacksLeft = 999; var pc2 = yield { side: side, kind: 'payCards', n: 2, hand: this.hand[side].slice(), purpose: 'Movimiento total' }; this.payCards(side, pc2, 2); }
    this.emit('moveLevel', { side: side, level: lvl });
    var mustered = false;
    this.moveCtx = { side: side, level: lvl };
    // bucle de acciones
    var guard = 0;
    while (guard++ < 400) {
      var stacks = [];
      if (stacksLeft > 0 || (stackOrMuster && false)) stacks = this.movableStacks(side);
      var canMuster = lvl !== 'none' && !mustered && this.rec[side].length > 0 && (!stackOrMuster || stacksLeft > 0);
      if (canMuster) canMuster = this.musterOptions(side).length > 0;
      var canMori = side === 0 && this.moriBox.length > 0 && this.hand[0].length > 0;
      if (stacks.length === 0 && !canMuster && !canMori) break;
      var act = yield { side: side, kind: 'moveAction', stacks: stacks, canMuster: canMuster, canMori: canMori, stacksLeft: stacksLeft, level: lvl };
      if (!act || act.a === 'end') break;
      if (act.a === 'muster' && canMuster) {
        yield* this.doMuster(side);
        mustered = true; if (stackOrMuster) stacksLeft--;
      } else if (act.a === 'mori' && canMori) {
        yield* this.doMori();
      } else if (act.a === 'stack' && stacks.indexOf(act.loc) >= 0) {
        stacksLeft--;
        yield* this.doStackMove(side, act.loc);
        this.checkInstant();
      }
    }
    this.moveCtx = null;
    this.blocks.forEach(function (b) { b.fresh = false; }); this.conceal();
  };
  P.payCards = function (side, resp, n) {
    var cs = this.sanitizeCards(side, resp, n, n);
    cs.forEach(function (c) { this.discardCard(side, this.takeCard(side, c.uid)); }, this);
    this.emit('pay', { side: side, cards: cs.map(function (c) { return c.uid; }) });
    return cs;
  };
  P.movableBlocks = function (side, loc) {
    var self = this;
    var tk = this.week + this.turn;
    return this.blocksAt(loc, side).filter(function (b) { return !b.moved && !b.fresh && b.arr !== tk && !self.besieged(loc, side); }); // b.arr: 9.3 «no pueden moverse el mismo turno en que llegan a Osaka»
  };
  P.movableStacks = function (side) {
    var out = [];
    for (var i = 0; i < D.locs.length; i++) { var id = D.locs[i].id; if (!this.activated[id] && this.movableBlocks(side, id).length > 0 && this.hasAnyStep(side, id)) out.push(id); }
    return out;
  };
  P.hasAnyStep = function (side, loc) {
    var nb = ADJ[loc];
    for (var i = 0; i < nb.length; i++) if (!this.usedSeg[ekey(loc, nb[i])]) return true;
    return false;
  };
  // liderazgo en el origen
  P.hasLeadership = function (side, loc) {
    var l = LOCS[loc];
    if (this.blocksAt(loc, side).some(function (b) { return b.kind === 'leader'; })) return 'leader';
    if (l.castle === side && this.holder[loc] === side) return 'castle';
    if (l.cap === side) return 'capital';
    return null;
  };
  // 7.3.4: el liderazgo puede venir de un líder (hay que declararlo) o de un castillo/capital (no se revela nada); si hay ambos, elige el jugador
  P.leadSources = function (side, loc) {
    var l = LOCS[loc], leader = this.blocksAt(loc, side).some(function (b) { return b.kind === 'leader'; });
    var other = (l.castle === side && this.holder[loc] === side) || l.cap === side;
    return { leader: leader, other: !!other };
  };
  // 8.2.1: «después de la batalla, los bloques revelados vuelven a quedar ocultos»; igual los mostrados al reclutar/declarar líder (3.1)
  P.leaderBlocksAt = function (side, loc) { return this.blocksAt(loc, side).filter(function (b) { return b.kind === 'leader'; }); };
  P.conceal = function () { this.blocks.forEach(function (b) { if (b.loc !== 'dead' && b.loc !== 'mori') b.known = false; }); };
  function sizePenalty(n) { return n <= 4 ? 0 : n <= 8 ? 1 : n <= 12 ? 2 : n <= 16 ? 3 : 4; }
  // capacidad de movimiento de un grupo de tamaño n con 'steps' tramos iniciales
  P.pathHighway = function (src, path, k) { // los primeros k tramos son todos autopista
    var prev = src;
    for (var i = 0; i < k; i++) { if (!HW[ekey(prev, path[i])]) return false; prev = path[i]; }
    return true;
  };
  // ¿necesita el plan el +1 de liderazgo? (algún bloque recorre más tramos de los que permite sin él)
  P.needsLeadership = function (side, plan) {
    var ids = plan.blocks, force = !!plan.force, pen = sizePenalty(ids.length), steps = {};
    ids.forEach(function (id) { steps[id] = plan.path.length; });
    var routes = {}; ids.forEach(function (id) { routes[id] = plan.path; });
    (plan.drops || []).forEach(function (d) { d.ids.forEach(function (id) { if (steps[id] != null) steps[id] = d.at + 1; }); });
    (plan.forks || []).forEach(function (f) { var r = plan.path.slice(0, f.at + 1).concat(f.path || []); f.ids.forEach(function (id) { if (steps[id] != null) { steps[id] = r.length; routes[id] = r; } }); });
    for (var i = 0; i < ids.length; i++) { var st = steps[ids[i]], fcx = force; (plan.forks || []).forEach(function (f) { if (f.ids.indexOf(ids[i]) >= 0) fcx = !!f.force; }); if (st > 1 + (fcx ? 1 : 0) + (this.pathHighway(plan.src, routes[ids[i]], st) ? 1 : 0) - pen) return true; }
    return false;
  };
  // Validar un plan de movimiento. plan={src, blocks:[ids], path:[locs], force:uid|null, drops:[{at,ids}]}
  P.validateMove = function (side, plan) {
    var self = this, src = plan.src;
    if (!plan.path || plan.path.length === 0) return 'sin ruta';
    var ids = plan.blocks || [];
    if (ids.length === 0) return 'sin bloques';
    var movable = this.movableBlocks(side, src).map(function (b) { return b.id; });
    for (var i = 0; i < ids.length; i++) if (movable.indexOf(ids[i]) < 0) return 'bloque no movible';
    if (new Set(ids).size !== ids.length) return 'duplicados';
    var lead = !!this.hasLeadership(side, src);
    var force = !!plan.force;
    var forks = plan.forks || [];
    if (force) { if (plan.drops && plan.drops.length) return 'marcha forzada sin soltar bloques'; if (!this.hand[side].some(function (c) { return c.uid === plan.force; })) return 'carta no disponible'; }
    // bifurcaciones (7.3.1; diseñador 2011-09-15): parte del grupo, tras viajar junto, sigue por otro camino; cada grupo que acaba en un sitio distinto paga su propia marcha forzada
    var forkIds = {}, cardsUsed = force ? [plan.force] : [];
    for (var fi = 0; fi < forks.length; fi++) {
      var f0 = forks[fi];
      if (!f0 || !Number.isInteger(f0.at) || f0.at < 0 || !plan.path || f0.at >= plan.path.length || !Array.isArray(f0.ids) || !f0.ids.length || !Array.isArray(f0.path) || !f0.path.length) return 'bifurcación inválida';
      for (var fj = 0; fj < f0.ids.length; fj++) { var fid = f0.ids[fj]; if (ids.indexOf(fid) < 0 || forkIds[fid] || (plan.drops || []).some(function (d) { return d.ids.indexOf(fid) >= 0; })) return 'bifurcación inválida'; forkIds[fid] = fi + 1; }
      if (f0.force) { if (!this.hand[side].some(function (c) { return c.uid === f0.force; }) || cardsUsed.indexOf(f0.force) >= 0) return 'carta no disponible'; cardsUsed.push(f0.force); }
    }
    // tramos
    var prev = src, seen = {};
    for (var k = 0; k < plan.path.length; k++) {
      var to = plan.path[k];
      if (ADJ[prev].indexOf(to) < 0) return 'no adyacente';
      var key = ekey(prev, to);
      if (this.usedSeg[key] || seen[key]) return 'tramo ya usado';
      seen[key] = 1; prev = to;
    }
    for (fi = 0; fi < forks.length; fi++) {
      prev = plan.path[forks[fi].at];
      for (k = 0; k < forks[fi].path.length; k++) {
        to = forks[fi].path[k];
        if (!ADJ[prev] || ADJ[prev].indexOf(to) < 0) return 'no adyacente';
        key = ekey(prev, to);
        if (this.usedSeg[key] || seen[key]) return 'tramo ya usado';
        seen[key] = 1; prev = to;
      }
    }
    var dropsBad = (plan.drops || []).some(function (d) { return !d || !Number.isInteger(d.at) || d.at < 0 || d.at >= plan.path.length || !Array.isArray(d.ids) || d.ids.some(function (id) { return ids.indexOf(id) < 0; }); });
    if (dropsBad) return 'soltar inválido';
    // soltar: map index -> ids
    var dropAt = {}; (plan.drops || []).forEach(function (d) { dropAt[d.at] = (dropAt[d.at] || []).concat(d.ids); });
    var steps = {}; ids.forEach(function (id) { steps[id] = plan.path.length; });
    var dropped = {};
    for (var di in dropAt) { dropAt[di].forEach(function (id) { if (ids.indexOf(id) < 0) steps[-1] = 1; steps[id] = +di + 1; dropped[id] = 1; }); }
    if (steps[-1]) return 'soltar inválido';
    var pen = sizePenalty(ids.length), routeOf = {};
    ids.forEach(function (id) { routeOf[id] = plan.path; });
    forks.forEach(function (f) { var r = plan.path.slice(0, f.at + 1).concat(f.path); f.ids.forEach(function (id) { steps[id] = r.length; routeOf[id] = r; }); });
    for (i = 0; i < ids.length; i++) {
      var st = steps[ids[i]]; if (!(st >= 1)) return 'soltar inválido'; var fcard = forkIds[ids[i]] ? !!forks[forkIds[ids[i]] - 1].force : force; var cap = 1 + (lead ? 1 : 0) + (fcard ? 1 : 0) + (this.pathHighway(src, routeOf[ids[i]], st) ? 1 : 0) - pen;
      if (st > cap) return 'movimiento excedido';
    }
    // todos deben terminar: los no soltados terminan al final. Reglas de enemigos
    var remaining = ids.slice(); prev = src;
    for (k = 0; k < plan.path.length; k++) {
      to = plan.path[k];
      var inGroup = remaining.length;
      if (inGroup === 0) return 'ruta sobrante';
      var enemy = this.hasUnits(to, O(side));
      var forkHere = forks.some(function (f) { return f.at === k; });
      if (enemy) {
        if (!this.canOverrun(side, to, inGroup) && (k !== plan.path.length - 1 || forkHere)) return 'debe detenerse ante el enemigo';
      }
      if (dropAt[k]) remaining = remaining.filter(function (id) { return dropAt[k].indexOf(id) < 0; });
      forks.forEach(function (f) { if (f.at === k) remaining = remaining.filter(function (id) { return f.ids.indexOf(id) < 0; }); });
      prev = to;
    }
    for (fi = 0; fi < forks.length; fi++) {
      var fp = forks[fi].path;
      for (k = 0; k < fp.length; k++) {
        if (this.hasUnits(fp[k], O(side)) && !this.canOverrun(side, fp[k], forks[fi].ids.length) && k !== fp.length - 1) return 'debe detenerse ante el enemigo';
      }
    }
    return null;
  };
  P.execMove = function* (side, plan) {
    var self = this, src = plan.src, ids = plan.blocks.slice();
    var lead = this.hasLeadership(side, src), srcs = this.leadSources(side, src);
    /* 7.3.4: el líder solo se declara si se USA para el +1 */
    if (lead === 'leader' && this.needsLeadership(side, plan) && !(plan.hide && srcs.other)) { var ls = this.leaderBlocksAt(side, src); ls.forEach(function (b) { b.known = true; }); this.emit('leaderDeclared', { side: side, at: src, ids: ls.map(function (b) { return b.id; }) }); }
    if (plan.force) { var fc = this.takeCard(side, plan.force); this.discardCard(side, fc); this.emit('force', { side: side, card: plan.force }); }
    (plan.forks || []).forEach(function (f) { if (f.force) { var fc2 = self.takeCard(side, f.force); self.discardCard(side, fc2); self.emit('force', { side: side, card: f.force }); } });
    var dropAt = {}; (plan.drops || []).forEach(function (d) { dropAt[d.at] = (dropAt[d.at] || []).concat(d.ids); });
    var prev = src, group = ids.slice();
    this.emit('moveStart', { side: side, src: src, ids: ids, path: plan.path, drops: plan.drops || [], forks: plan.forks || [], force: !!plan.force, hide: !!plan.hide });
    for (var k = 0; k < plan.path.length; k++) {
      var to = plan.path[k];
      this.usedSeg[ekey(prev, to)] = 1;
      // mover el grupo a 'to'
      group.forEach(function (id) { var b = self.blocks[id]; self.removeFromStack(b); b.loc = to; self.stack[to].push(id); b.moved = true; b.from = prev; });
      if (this.hasUnits(to, O(side)) && this.canOverrun(side, to, 0)) yield* this.doOverrun(side, to);
      if (LOCS[to].res) { if (this.cube[to] !== side) { yield* this.ann('Recurso en ' + LOCS[to].name, [SIDENAME[side] + ' reclama el recurso al pasar.']); this.cube[to] = side; this.emit('cube', { loc: to, side: side }); } }
      this.updateHolder(prev); this.updateHolder(to);
      if (dropAt[k]) group = group.filter(function (id) { return dropAt[k].indexOf(id) < 0; });
      (plan.forks || []).forEach(function (f) { if (f.at === k) group = group.filter(function (id) { return f.ids.indexOf(id) < 0; }); });
      prev = to;
    }
    for (var fx = 0; fx < (plan.forks || []).length; fx++) {
      var fk = plan.forks[fx], fg = fk.ids.slice(), fprev = plan.path[fk.at];
      this.emit('forkStart', { side: side, src: fprev, ids: fk.ids, path: fk.path, force: !!fk.force });
      for (var fy = 0; fy < fk.path.length; fy++) {
        var fto = fk.path[fy];
        this.usedSeg[ekey(fprev, fto)] = 1;
        fg.forEach(function (id) { var b = self.blocks[id]; self.removeFromStack(b); b.loc = fto; self.stack[fto].push(id); b.moved = true; b.from = fprev; });
        if (this.hasUnits(fto, O(side)) && this.canOverrun(side, fto, 0)) yield* this.doOverrun(side, fto);
        if (LOCS[fto].res) { if (this.cube[fto] !== side) { yield* this.ann('Recurso en ' + LOCS[fto].name, [SIDENAME[side] + ' reclama el recurso al pasar.']); this.cube[fto] = side; this.emit('cube', { loc: fto, side: side }); } }
        this.updateHolder(fprev); this.updateHolder(fto);
        fprev = fto;
      }
      this.emit('forkEnd', { side: side, to: fk.path[fk.path.length - 1] });
    }
    this.emit('moveEnd', { side: side, src: src, to: plan.path[plan.path.length - 1] });
    this.updateHolder(src);
  };
  P.doOverrun = function* (side, loc) {
    var en = this.blocksAt(loc, O(side)), n = en.length;
    yield* this.ann('Arrollada en ' + LOCS[loc].name, ['Los ' + n + ' bloques de ' + SIDENAME[O(side)] + ' son eliminados (se aplica a ' + (this.blocksAt(loc, side).length) + ' bloques de ' + SIDENAME[side] + ' presentes: ≥ 4 contra 1).', SIDENAME[O(side)] + ' roba ' + Math.floor(n / 2) + ' carta(s).']);
    this.emit('overrun', { side: side, loc: loc, n: n, ids: en.map(function (b) { return b.id; }) });
    en.forEach(function (b) { b.known = true; this.killBlock(b, 'overrun'); }, this);
    this.drawCards(O(side), Math.floor(n / 2));
    this.updateHolder(loc);
    this.checkInstantDeferred();
  };
  P.checkInstantDeferred = function () { /* se comprueba al final de la acción de movimiento/combate */ };

  P.doStackMove = function* (side, src) {
    this.activated[src] = true;
    var guard = 0;
    while (guard++ < 60) {
      var avail = this.movableBlocks(side, src);
      if (avail.length === 0) break;
      var req = { side: side, kind: 'moveGroup', loc: src, available: avail.map(function (b) { return b.id; }), canForce: this.hand[side].length > 0, lead: this.hasLeadership(side, src), hideOK: this.leadSources(side, src).leader && this.leadSources(side, src).other };
      var resp = yield req;
      if (!resp || resp.a === 'endStack') break;
      var plan = { src: src, blocks: Array.isArray(resp.blocks) ? resp.blocks : [], path: Array.isArray(resp.path) ? resp.path : [], force: resp.force || null, drops: Array.isArray(resp.drops) ? resp.drops : [], forks: Array.isArray(resp.forks) ? resp.forks : [], hide: !!resp.hide };
      var err; try { err = this.validateMove(side, plan); } catch (ex) { err = 'respuesta mal formada'; }
      if (err) { this.emit('illegal', { side: side, msg: err }); if (side === this.opts.humanSide) continue; break; }
      yield* this.execMove(side, plan);
      this.checkInstant();
    }
  };

  /* Reclutamiento */
  P.musterOptions = function (side) {
    var out = [], box = this.rec[side].map(function (id) { return this.blocks[id]; }, this);
    if (box.length === 0) return out;
    var recLocs = D.locs.filter(function (l) { return l.rec && l.recSide === side; });
    var self = this;
    var okLoc = function (loc, n) {
      if (!self.hasUnits(loc, O(side))) return true;
      // FAQ muster-overrun / muster-into-enemy-held-recruitment (diseñador 2011-09-28/10-04/10-08): un reclutamiento NUNCA inicia combate ni arrollamiento:
      // en un lugar con enemigos solo se recluta si ya hay bloques propios en él (el 4:1 arrolla con presencia propia)
      return self.blocksAt(loc, side).length > 0;
    };
    recLocs.forEach(function (l) {
      // opción B: un bloque cualquiera
      box.forEach(function (b) { if (okLoc(l.id, 1)) out.push({ mode: 'B', block: b.id, loc: l.id }); });
      // opción A: todos los de un daimyo con mon coincidente
      l.rec.forEach(function (clan) {
        var same = box.filter(function (b) { return b.clan === clan; });
        if (same.length > 0 && okLoc(l.id, same.length)) out.push({ mode: 'A', clan: clan, loc: l.id, blocks: same.map(function (b) { return b.id; }) });
      });
    });
    return out;
  };
  P.doMuster = function* (side) {
    var opts = this.musterOptions(side);
    var resp = yield { side: side, kind: 'muster', options: opts, box: this.rec[side].slice() };
    if (!resp) return;
    var self = this, ids, loc = resp.loc;
    var ok = opts.some(function (o) { return o.mode === resp.mode && o.loc === loc && (o.mode === 'B' ? o.block === resp.block : (o.clan === resp.clan)); });
    if (!ok) return;
    if (resp.mode === 'B') ids = [resp.block];
    else { var o2 = opts.filter(function (o) { return o.mode === 'A' && o.loc === loc && o.clan === resp.clan; })[0]; ids = o2.blocks; }
    if (resp.mode === 'A') ids.forEach(function (i) { self.blocks[i].known = true; });
    ids.forEach(function (id) {
      var b = self.blocks[id], k = self.rec[side].indexOf(id); if (k >= 0) self.rec[side].splice(k, 1);
      b.loc = loc; self.stack[loc].push(id); b.fresh = true; b.arr = self.week + self.turn; b.moved = false; b.from = null; b.mus = true;
    });
    this.emit('muster', { side: side, loc: loc, ids: ids, mode: resp.mode });
    if (this.hasUnits(loc, O(side)) && this.canOverrun(side, loc, 0)) yield* this.doOverrun(side, loc);
    this.updateHolder(loc);
    this.checkInstant();
  };
  /* Mori */
  P.doMori = function* () {
    var max = Math.min(this.hand[0].length, this.moriBox.length);
    var resp = yield { side: 0, kind: 'moriSac', max: max, hand: this.hand[0].slice() };
    var cs = this.sanitizeCards(0, resp, 0, max);
    if (cs.length === 0) return;
    cs.forEach(function (c) { this.discardCard(0, this.takeCard(0, c.uid)); }, this);
    this.emit('moriSac', { n: cs.length });
    for (var i = 0; i < cs.length; i++) {
      var box = this.moriBox.map(function (id) { return this.blocks[id]; }, this);
      if (box.length === 0) break;
      var nonLeader = box.filter(function (b) { return b.kind !== 'leader'; });
      var pick;
      if (nonLeader.length === 0) pick = box[0];
      else if (nonLeader.length === 1) pick = nonLeader[0];
      else {
        var r = yield { side: 0, kind: 'moriPick', options: nonLeader.map(function (b) { return b.id; }) };
        pick = nonLeader.filter(function (b) { return b.id === r; })[0] || nonLeader[0];
      }
      yield* this.moriArrive(pick);
    }
    this.updateHolder('osaka');
    this.checkInstant();
  };
  P.moriArrive = function* (b) {
    yield* this.ann('Llega un bloque Mōri a Osaka', ['Un bloque Mōri entra boca arriba en Osaka (no podrá moverse este turno).']);
    var k = this.moriBox.indexOf(b.id); if (k >= 0) this.moriBox.splice(k, 1);
    b.loc = 'osaka'; this.stack.osaka.push(b.id); b.fresh = true; b.arr = this.week + this.turn; b.known = true;
    this.emit('moriArrive', { id: b.id });
    if (this.hasUnits('osaka', 1) && this.canOverrun(0, 'osaka', 0)) yield* this.doOverrun(0, 'osaka');
  };

  /* ---------------- COMBATE ---------------- */
  P.contested = function () {
    var out = [];
    for (var i = 0; i < D.locs.length; i++) { var id = D.locs[i].id; if (this.hasUnits(id, 0) && this.hasUnits(id, 1)) out.push(id); }
    return out;
  };
  P.combatPhase = function* (side) {
    this.phase = 'combat';
    this.combatDone = {}; var done = this.combatDone, guard = 0;
    while (guard++ < 100) {
      var self2 = this;
      /* 7.2: un ataque no puede venir de la Caja de Reclutamiento: si el atacante solo tiene bloques recién reclutados en el lugar, no puede iniciar el combate */
      var cs = this.contested().filter(function (l) { return !done[l] && (self2.diskList(l, side).length > 0 || self2.blocksAt(l, side).some(function (b) { return !b.mus; })); });
      if (cs.length === 0) break;
      var loc = cs[0];
      if (cs.length > 1) { var r = yield { side: side, kind: 'combatPick', locs: cs }; if (cs.indexOf(r) >= 0) loc = r; }
      done[loc] = 1;
      yield* this.resolveCombat(side, loc);
      this.conceal();
      this.checkInstant();
    }
  };
  P.resolveCombat = function* (att, loc, follow) {
    var def = O(att), l = LOCS[loc];
    this.combatDone[loc] = 1;
    this.emit('combatDeclared', { att: att, loc: loc, follow: !!follow });
    // Mori llega a Osaka cuando Tokugawa ataca
    if (loc === 'osaka' && att === 1 && this.moriBox.length > 0) {
      yield* this.ann('Aparecen los Mōri', ['Tokugawa declara combate en Osaka: los ' + this.moriBox.length + ' bloques Mōri restantes aparecen y se unen a la defensa.']);
      var mb = this.moriBox.slice(); mb.forEach(function (id) { var b = this.blocks[id]; var k = this.moriBox.indexOf(id); this.moriBox.splice(k, 1); b.loc = 'osaka'; this.stack.osaka.push(id); b.known = true; b.arr = this.week + this.turn; this.emit('moriArrive', { id: id }); }, this);
    }
    var inside = false;
    if (l.castle !== undefined) {
      var owner = this.holder[loc];
      var ownerBlocks = this.blocksAt(loc, owner).length;
      var enemyBlocks = this.blocksAt(loc, O(owner)).length;
      if (this.hasUnits(loc, owner) && this.hasUnits(loc, O(owner))) {
        if (ownerBlocks <= 2) {
          var canChoose = ownerBlocks > 0;
          var choice = 'in';
          if (canChoose) choice = yield { side: owner, kind: 'castleChoice', loc: loc, blocks: ownerBlocks, attacker: att };
          inside = choice !== 'out';
        } else inside = false;
        if (inside && owner === att) { this.emit('noCombat', { loc: loc, side: att }); return; }
        if (inside) {
          yield* this.siege(att, loc);
          return;
        }
      }
    }
    yield* this.battle(att, loc);
  };

  /* ---- impacto ---- */
  P.calcImpact = function (st, side, b, card, isSecondOfDouble, siege) {
    var imp = b.mon;
    var tbl = st.table[side];
    // bonus daimyo
    var same = tbl.filter(function (r) { return r.block.clan === b.clan; }).length;
    imp += same;
    // ataque especial
    var cavgun = (b.kind === 'cav' || b.kind === 'gun') ? b.kind : null;
    var special = false, sp = 0;
    if (!siege && cavgun && card && card.type === 'sword') {
      special = true;
      var prev = tbl.filter(function (r) { return r.block.kind === cavgun; }).length;
      sp = 2 + 2 * prev; imp += sp;
    }
    return { impact: imp, special: special, bonus: same, sp: sp };
  };
  P.deployRecord = function (st, side, b, card, imp) {
    var rec = { block: b, card: card, impact: imp.impact, special: imp.special, sp: imp.sp || 0, owner: side };
    st.table[side].push(rec); st.total[side] += imp.impact; st.deployed[b.id] = true; b.known = true;
    return rec;
  };
  P.deployOptions = function (st, side, siege) {
    // devuelve {leaders:[ids], cards:[{card, blocks:[ids], double:boolean}]}
    var self = this;
    var avail = st.pool[side].filter(function (b) { return !st.deployed[b.id]; });
    var leaders = [];
    if (!st.cardUsed[side]) leaders = avail.filter(function (b) { return b.kind === 'leader'; }).map(function (b) { return b.id; });
    var cards = [];
    this.hand[side].forEach(function (c) {
      if (c.type === 'lc') return;
      var bl = avail.filter(function (b) { return self.cardMatches(c, b); });
      if (bl.length > 0) cards.push({ card: c.uid, blocks: bl.map(function (b) { return b.id; }), double: c.type === 'double' });
    });
    return { leaders: leaders, cards: cards };
  };

  P.newBattleState = function (att, loc, siege) {
    var def = O(att);
    var st = { loc: loc, att: att, def: def, siege: !!siege, table: [[], []], total: [0, 0], deployed: {}, cardUsed: [false, false], done: [false, false], played: [[], []], pool: [[], []], defected: {}, lcCards: [[], []] };
    st.pool[att] = this.blocksAt(loc, att).slice();
    if (!siege) st.pool[def] = this.blocksAt(loc, def).slice();
    return st;
  };

  P.battle = function* (att, loc) {
    var def = O(att);
    var st = this.newBattleState(att, loc, false);
    this.cur = st; this.phase = 'battle'; st.holderBefore = this.holder[loc]; st.attOrig = this.attackOrigins(att, loc);
    this.emit('battleStart', { att: att, loc: loc, nAtt: st.pool[att].length, nDef: st.pool[def].length });
    var guard = 0;
    while (guard++ < 400) {
      var actor;
      var behind = st.total[att] > st.total[def] ? def : att;
      if (!st.done[0] && !st.done[1]) actor = behind;
      else if (st.done[0] && st.done[1]) break;
      else actor = st.done[0] ? 1 : 0;
      var opts = this.deployOptions(st, actor, false);
      if (opts.leaders.length === 0 && opts.cards.length === 0) { st.done[actor] = true; this.emit('declareDone', { side: actor, auto: true }); continue; }
      var resp = yield { side: actor, kind: 'deploy', st: st, options: opts, siege: false };
      yield* this.applyDeploy(st, actor, resp, opts);
    }
    // fin
    var winner = st.total[att] > st.total[def] ? att : def;
    this.emit('battleEnd', { att: att, loc: loc, total: st.total.slice(), winner: winner });
    yield* this.battleLosses(st, att, def, loc, winner);
    this.cur = null; this.phase = 'combat';
  };

  P.applyDeploy = function* (st, actor, resp, opts) {
    var self = this;
    if (!resp || resp.act === 'finish') { st.done[actor] = true; this.emit('declareDone', { side: actor }); return; }
    var freeDeploy = false, blocks = [], card = null;
    if (resp.act === 'leader') {
      if (opts.leaders.indexOf(resp.block) < 0) { st.done[actor] = true; this.emit('declareDone', { side: actor, invalid: true }); return; }
      blocks = [this.blocks[resp.block]]; freeDeploy = true;
    } else if (resp.act === 'card') {
      var co = opts.cards.filter(function (c) { return c.card === resp.card; })[0];
      if (!co) { st.done[actor] = true; this.emit('declareDone', { side: actor, invalid: true }); return; }
      card = this.cards[resp.card];
      var chosen = (Array.isArray(resp.blocks) ? resp.blocks : []).filter(function (id) { return co.blocks.indexOf(id) >= 0; });
      if (chosen.length === 0) chosen = [co.blocks[0]];
      chosen = chosen.filter(function (id, i, a2) { return a2.indexOf(id) === i; });
      var maxb = co.double ? 2 : 1; if (chosen.length > maxb) chosen.length = maxb;
      blocks = chosen.map(function (id) { return self.blocks[id]; });
      if (blocks.length === 2) { // ambos mismo daimyo; no 'cualquier carta'
        if (this.anyCardBlock(blocks[0]) || this.anyCardBlock(blocks[1]) || blocks[0].clan !== blocks[1].clan) blocks = [blocks[0]];
      }
      if (this.anyCardBlock(blocks[0])) blocks = [blocks[0]];
    } else { st.done[actor] = true; this.emit('declareDone', { side: actor, invalid: true }); return; }
    // aplicar
    var recs = [];
    if (card) { this.takeCard(actor, card.uid); st.played[actor].push(card); st.cardUsed[actor] = true; }
    blocks.forEach(function (b, i) {
      var imp = self.calcImpact(st, actor, b, card, i === 1, st.siege);
      recs.push(self.deployRecord(st, actor, b, card, imp));
    });
    this.emit('deploy', { side: actor, card: card ? card.uid : null, ids: blocks.map(function (b) { return b.id; }), impacts: recs.map(function (r) { return r.impact; }), special: recs.some(function (r) { return r.special; }), free: freeDeploy, total: st.total.slice() });
    // desafío de lealtad
    if (!st.siege && !freeDeploy) {
      var opp = O(actor);
      var lcs = this.hand[opp].filter(function (c) { return c.type === 'lc'; });
      if (lcs.length > 0) {
        var lr = yield { side: opp, kind: 'lc', st: st, deployer: actor, blocks: blocks.map(function (b) { return b.id; }), card: card ? card.uid : null, lcCards: lcs.map(function (c) { return c.uid; }) };
        var lcCard = lr && lcs.filter(function (c) { return c.uid === lr; })[0];
        if (lcCard) {
          this.takeCard(opp, lcCard.uid); st.played[opp].push(lcCard);
          this.emit('lcPlayed', { side: opp, card: lcCard.uid, ids: blocks.map(function (b) { return b.id; }) });
          // refutar
          var refs = this.hand[actor].filter(function (c) { return c.type !== 'lc' && blocks.every(function (b) { return self.cardMatches(c, b); }); });
          var refuted = false;
          if (refs.length > 0) {
            yield* this.ann('Desafío de Lealtad refutado', [SIDENAME[actor] + ' muestra la carta «' + refs[0].clan + '» capaz de desplegar el/los bloque(s) y vuelve a su mano: los bloques siguen leales.']);
            refuted = true; this.emit('refute', { side: actor, card: refs[0].uid });
          }
          if (!refuted) {
            // cambian de bando
            recs.forEach(function (r) {
              var tbl = st.table[actor], ix = tbl.indexOf(r); if (ix >= 0) tbl.splice(ix, 1);
              st.total[actor] -= r.impact; /* 8.6.2: el bloque que traiciona no ejecuta el Ataque Especial en ese momento */ r.impact -= r.sp; r.special = false; r.sp = 0; st.total[opp] += r.impact; r.owner = opp; st.table[opp].push(r); st.defected[r.block.id] = true;
            });
            this.emit('defect', { ids: blocks.map(function (b) { return b.id; }), to: opp, total: st.total.slice() });
          } else this.emit('loyal', { ids: blocks.map(function (b) { return b.id; }) });
        }
      }
    }
  };

  /* ---- bajas ---- */
  P.battleLosses = function* (st, att, def, loc, winner) {
    var self = this;
    var lossN = [0, 0];
    lossN[att] = Math.floor(st.total[def] / 7) + (winner === def ? 1 : 0);
    lossN[def] = Math.floor(st.total[att] / 7) + (winner === att ? 1 : 0);
    var order = [att, def];
    var killed = [[], []];
    yield* this.ann('Resultado de la batalla en ' + LOCS[loc].name, ['Gana ' + SIDENAME[winner] + '.'], { head: ['', 'Impacto', 'Bajas'], rows: [[SIDENAME[att] + ' (atacante)', st.total[att], lossN[att] + ' = ⌊' + st.total[def] + '/7⌋' + (winner === def ? ' + 1 (pierde)' : '')], [SIDENAME[def] + ' (defensor)', st.total[def], lossN[def] + ' = ⌊' + st.total[att] + '/7⌋' + (winner === att ? ' + 1 (pierde)' : '')]] });
    var allIds = [];
    for (var oi = 0; oi < 2; oi++) {
      var s = order[oi];
      var here = this.blocksAt(loc, s);
      var n = Math.min(lossN[s], here.length);
      if (n <= 0) continue;
      var tier1 = here.filter(function (b) { return st.defected[b.id]; }).map(function (b) { return b.id; });
      var tier2 = here.filter(function (b) { return !st.defected[b.id] && st.deployed[b.id]; }).map(function (b) { return b.id; });
      var tier3 = here.filter(function (b) { return !st.deployed[b.id]; }).map(function (b) { return b.id; });
      var tiers = [tier1, tier2, tier3], chosen = [], rem = n, partial = null;
      for (var ti = 0; ti < 3 && rem > 0; ti++) {
        var tier = tiers[ti];
        if (tier.length === 0) continue;
        if (tier.length <= rem) { chosen = chosen.concat(tier); rem -= tier.length; }
        else { partial = { from: tier, k: rem }; break; }
      }
      if (partial) {
        var resp = yield { side: s, kind: 'losses', n: n, forced: chosen.slice(), pick: partial, loc: loc };
        var got = (Array.isArray(resp) ? resp : []).filter(function (id, i, a2) { return partial.from.indexOf(id) >= 0 && a2.indexOf(id) === i; }).slice(0, partial.k);
        partial.from.forEach(function (id) { if (got.length < partial.k && got.indexOf(id) < 0) got.push(id); });
        chosen = chosen.concat(got);
      }
      killed[s] = chosen;
    }
    // aplicar simultáneamente
    for (oi = 0; oi < 2; oi++) { s = order[oi]; killed[s].forEach(function (id) { this.killBlock(this.blocks[id], 'battle'); }, this); }
    this.emit('losses', { att: att, def: def, killed: killed });
    this.updateHolder(loc);
    this.checkInstant();
    // retirada del perdedor
    var loser = winner === att ? def : att;
    var follow = yield* this.retreat(loser, loc, att, st, winner);
    // reposición de cartas
    for (s = 0; s < 2; s++) {
      var used = st.played[s].length;
      st.played[s].forEach(function (c) { this.discardCard(s, c); }, this); st.played[s] = [];
      var want = used + Math.floor(killed[s].length / 2);
      if (want > 0) yield* this.ann('Reposición de cartas', [SIDENAME[s] + ' roba ' + want + ' carta(s): ' + used + ' jugadas + ⌊' + killed[s].length + ' bajas / 2⌋.']);
      var d = this.drawCards(s, want);
      this.emit('replenish', { side: s, n: d });
    }
    this.checkInstant();
    if (follow) { yield* this.resolveCombat(follow.side, follow.loc, true); }
  };

  P.attackOrigins = function (side, loc) {
    var o = {};
    this.blocksAt(loc, side).forEach(function (b) { if (b.from) o[b.from] = 1; });
    return Object.keys(o);
  };
  P.retreat = function* (loser, loc, att, st, winner) {
    var self = this;
    var mine = this.blocksAt(loc, loser);
    if (mine.length === 0) return null;
    var holderBefore = st.holderBefore != null ? st.holderBefore : this.holder[loc];
    var castleOK = LOCS[loc].castle !== undefined && holderBefore === loser;
    var enemy = O(loser), enemyOrigins = (st && st.attOrig && enemy === att) ? st.attOrig : this.attackOrigins(enemy, loc);
    var cand = [];
    var adj = ADJ[loc];
    if (loser === att) {
      var origins = ((st && st.attOrig && loser === att) ? st.attOrig : this.attackOrigins(loser, loc)).filter(function (o) { return adj.indexOf(o) >= 0; });
      cand = origins.length ? origins : adj.slice();
    } else {
      cand = adj.filter(function (a) { return !self.hasUnits(a, enemy) && enemyOrigins.indexOf(a) < 0; });
      if (cand.length === 0) cand = adj.slice();
    }
    var options = cand.map(function (c) { return { to: c }; });
    if (castleOK) options.push({ to: 'castle' });
    if (options.length === 0) return null;
    var resp = yield { side: loser, kind: 'retreat', loc: loc, options: options, blocks: mine.map(function (b) { return b.id; }), castleOK: castleOK };
    var chosen = options.filter(function (o) { return resp && o.to === resp.to; })[0] || options[0];
    var stay = [], go = mine.map(function (b) { return b.id; });
    if (chosen.to === 'castle') {
      var stayIds = (resp && Array.isArray(resp.stay) ? resp.stay : go).filter(function (id, i, a2) { return go.indexOf(id) >= 0 && a2.indexOf(id) === i; }).slice(0, 2);
      if (stayIds.length === 0) stayIds = go.slice(0, 2);
      stay = stayIds; go = go.filter(function (id) { return stay.indexOf(id) < 0; });
      this.emit('retreatCastle', { side: loser, loc: loc, ids: stay });
      if (go.length > 0) {
        // el resto se retira como grupo según las reglas normales
        var cand2 = (loser === att ? (((st && st.attOrig) ? st.attOrig : this.attackOrigins(loser, loc)).filter(function (o) { return adj.indexOf(o) >= 0; })) : []);
        var base2;
        if (loser === att) base2 = cand2.length ? cand2 : adj.slice();
        else { base2 = adj.filter(function (a) { return !self.hasUnits(a, enemy) && enemyOrigins.indexOf(a) < 0; }); if (base2.length === 0) base2 = adj.slice(); }
        var resp2 = yield { side: loser, kind: 'retreat', loc: loc, options: base2.map(function (c) { return { to: c }; }), blocks: go, castleOK: false, second: true };
        var to2 = base2.filter(function (c) { return resp2 && resp2.to === c; })[0] || base2[0];
        return yield* this.moveRetreat(loser, loc, go, to2, att);
      }
      return null;
    }
    return yield* this.moveRetreat(loser, loc, go, chosen.to, att);
  };
  P.moveRetreat = function* (loser, from, ids, to, att) {
    var self = this;
    ids.forEach(function (id) { var b = self.blocks[id]; self.removeFromStack(b); b.loc = to; self.stack[to].push(id); b.from = from; });
    this.emit('retreat', { side: loser, from: from, to: to, ids: ids });
    if (LOCS[to].res && this.cube[to] !== loser) { this.cube[to] = loser; this.emit('cube', { loc: to, side: loser }); }
    this.updateHolder(from); this.updateHolder(to);
    if (this.hasUnits(to, O(loser))) {
      if (this.canOverrun(loser, to, 0)) { yield* this.doOverrun(loser, to); this.updateHolder(to); return null; }
      return { side: loser, loc: to };
    }
    return null;
  };

  /* ---- asedio ---- */
  P.siege = function* (att, loc) {
    var def = O(att);
    var st = this.newBattleState(att, loc, true);
    st.holderBefore = def;
    this.cur = st; this.phase = 'battle';
    this.emit('siegeStart', { att: att, loc: loc });
    var guard = 0;
    while (guard++ < 200) {
      if (st.done[att]) break;
      var opts = this.deployOptions(st, att, true);
      if (opts.leaders.length === 0 && opts.cards.length === 0) { st.done[att] = true; break; }
      var resp = yield { side: att, kind: 'deploy', st: st, options: opts, siege: true };
      yield* this.applyDeploy(st, att, resp, opts);
    }
    var n = Math.floor(st.total[att] / 7);
    yield* this.ann('Asedio de ' + LOCS[loc].name, ['Impacto del asedio: ' + st.total[att] + ' → ' + n + ' baja(s) entre los defensores (el defensor elige).'], { head: ['', 'Impacto', 'Bajas'], rows: [[SIDENAME[att], st.total[att], '⌊' + st.total[att] + '/7⌋ = ' + n]] });
    var blocksIn = this.blocksAt(loc, def), disks = this.diskList(loc, def);
    var lostBlocks = 0;
    this.emit('siegeImpact', { att: att, loc: loc, total: st.total[att], losses: n });
    for (var i = 0; i < n; i++) {
      blocksIn = this.blocksAt(loc, def); disks = this.diskList(loc, def);
      if (blocksIn.length === 0 && disks.length === 0) break;
      var options = [];
      blocksIn.forEach(function (b) { options.push({ t: 'block', id: b.id }); });
      disks.forEach(function (k) {
        if (k === 'hideyori' && blocksIn.length > 0) return; // el último en caer
        options.push({ t: 'disk', id: k });
      });
      var pick = options[0];
      if (options.length > 1) {
        var resp2 = yield { side: def, kind: 'siegeLoss', options: options, loc: loc };
        pick = options.filter(function (o) { return resp2 && o.t === resp2.t && o.id === resp2.id; })[0] || options[0];
      }
      if (pick.t === 'block') { this.killBlock(this.blocks[pick.id], 'siege'); lostBlocks++; }
      else this.killDisk(pick.id, 'siege');
      this.checkInstant();
    }
    this.updateHolder(loc);
    // ¿cae el castillo?
    if (!this.hasUnits(loc, def)) { yield* this.ann('Cae el castillo de ' + LOCS[loc].name, [SIDENAME[att] + ' toma el castillo.']); this.holder[loc] = att; this.emit('castleFalls', { loc: loc, to: att }); }
    // reposición de cartas
    var used = st.played[att].length;
    st.played[att].forEach(function (c) { this.discardCard(att, c); }, this); st.played[att] = [];
    var d1 = this.drawCards(att, used); var d2 = this.drawCards(def, lostBlocks);
    this.emit('replenish', { side: att, n: d1 }); this.emit('replenish', { side: def, n: d2 });
    this.cur = null; this.phase = 'combat';
    this.emit('siegeEnd', { att: att, loc: loc, lost: lostBlocks });
    this.checkInstant();
  };
  P.checkInstantNow = function () { /* se resuelve al terminar la acción */ };

  /* ---------------- vistas ---------------- */

  Game.D = D; Game.LOCS = LOCS; Game.ADJ = ADJ; Game.HW = HW; Game.CASTLES = CASTLES; Game.RESOURCES = RESOURCES; Game.ekey = ekey; Game.GameOver = GameOver; Game.O = O;
  if (typeof module !== 'undefined' && module.exports) module.exports = Game; else root.SekiGame = Game;
})(typeof window !== 'undefined' ? window : globalThis);
