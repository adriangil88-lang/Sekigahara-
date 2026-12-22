/* Sekigahara - IA de autoaprendizaje (política softmax lineal por tipo de decisión, REINFORCE).
 * Solo usa información pública / propia: nunca identidades de bloques ocultos ni la mano rival. */
(function (root) {
  'use strict';
  var G = (typeof module !== 'undefined' && module.exports) ? require('./engine.js') : root.SekiGame;
  var D = G.D, LOCS = G.LOCS, ADJ = G.ADJ, HW = G.HW, ekey = G.ekey, O = G.O, CASTLES = G.CASTLES, RESOURCES = G.RESOURCES;
  var F = 33;

  // distancias BFS
  var DIST = {};
  D.locs.forEach(function (l) {
    var d = {}; d[l.id] = 0; var q = [l.id];
    while (q.length) { var c = q.shift(); ADJ[c].forEach(function (n) { if (d[n] == null) { d[n] = d[c] + 1; q.push(n); } }); }
    DIST[l.id] = d;
  });
  function nearest(loc, list) { var m = 99; list.forEach(function (x) { if (DIST[loc][x] < m) m = DIST[loc][x]; }); return m; }
  var CAPITAL = { 0: 'kyoto', 1: 'edo' };

  /* ---- política ---- */
  function Policy(opts) {
    opts = opts || {};
    this.W = opts.W || [{}, {}];
    this.bias = opts.bias || null; this.T = opts.T || 1; this.lr = opts.lr || 0.03; this.learn = !!opts.learn;
    this.rnd = opts.rnd || Math.random;
    this.traj = [[], []];
  }
  Policy.prototype.w = function (side, kind) {
    var o = this.W[side]; if (!o[kind]) { o[kind] = new Array(F); for (var i = 0; i < F; i++) o[kind][i] = 0; }
    while (o[kind].length < F) o[kind].push(0);
    return o[kind];
  };
  Policy.prototype.probs = function (side, kind, cands) {
    var w = this.w(side, kind), sc = [], mx = -1e9, i, j;
    var bz = this.bias && this.bias[kind]; for (i = 0; i < cands.length; i++) { var s = 0, f = cands[i].f; for (j = 0; j < f.length; j++) s += (w[j] + (bz && bz[j] || 0)) * f[j]; sc.push(s / this.T); if (sc[i] > mx) mx = sc[i]; }
    var z = 0, p = sc.map(function (x) { var e = Math.exp(x - mx); z += e; return e; });
    return p.map(function (x) { return x / z; });
  };
  Policy.prototype.choose = function (side, kind, cands) {
    if (cands.length === 1) return 0;
    var p = this.probs(side, kind, cands), r = this.rnd(), a = 0, k = cands.length - 1;
    for (var i = 0; i < p.length; i++) { a += p[i]; if (r <= a) { k = i; break; } }
    if (this.learn) this.traj[side].push({ kind: kind, f: cands.map(function (c) { return c.f; }), p: p, k: k });
    return k;
  };
  // REINFORCE con recompensa final R (por bando)
  Policy.prototype.update = function (side, R) {
    var t = this.traj[side], n = t.length; if (!n) return;
    var scale = this.lr * R / Math.sqrt(n / 20 + 1);
    for (var i = 0; i < n; i++) {
      var d = t[i], w = this.w(side, d.kind), j, m;
      for (j = 0; j < F; j++) {
        var e = 0; for (m = 0; m < d.f.length; m++) e += d.p[m] * (d.f[m][j] || 0);
        var g = (d.f[d.k][j] || 0) - e;
        w[j] += scale * g;
        if (w[j] > 8) w[j] = 8; else if (w[j] < -8) w[j] = -8;
      }
    }
    this.traj[side] = [];
  };
  Policy.prototype.clear = function () { this.traj = [[], []]; };

  /* ---- rasgos ---- */
  function z() { var a = new Array(F); for (var i = 0; i < F; i++) a[i] = 0; return a; }
  function threat(g, s, loc) { var t = 0; ADJ[loc].forEach(function (a) { t += g.blocksAt(a, O(s)).length; }); return t; }
  function support(g, s, loc) { var t = 0; ADJ[loc].forEach(function (a) { t += g.blocksAt(a, s).length; }); return t; }
  function strength(bl) { var t = 0; bl.forEach(function (b) { t += b.mon + (b.kind === 'cav' || b.kind === 'gun' ? 1 : 0); }); return t; }
  // información visible: de los bloques rivales ocultos solo se conoce que existen (valor medio); la IA no ve su identidad (3.1)
  function strengthV(bl) { var t = 0; bl.forEach(function (b) { t += b.known ? b.mon + (b.kind === 'cav' || b.kind === 'gun' ? 1 : 0) : 2.4; }); return t; }
  function locFeat(g, s, loc, f, o) { // rellena f desde o con rasgos de localización
    var l = LOCS[loc], e = O(s);
    f[o + 0] = (l.castle !== undefined && g.holder[loc] === e) ? 1 : 0;
    f[o + 1] = (l.castle !== undefined && g.holder[loc] === s) ? 1 : 0;
    f[o + 2] = (l.res && g.cube[loc] !== s) ? 1 : 0;
    f[o + 3] = (l.rec && l.recSide === s) ? 1 : 0;
    f[o + 4] = g.blocksAt(loc, e).length / 6 + g.diskList(loc, e).length / 3;
    f[o + 5] = g.blocksAt(loc, s).length / 6;
    f[o + 6] = threat(g, s, loc) / 8;
    f[o + 7] = support(g, s, loc) / 8;
    f[o + 8] = nearest(loc, CASTLES.filter(function (c) { return g.holder[c] === e; })) / 6;
    f[o + 9] = nearest(loc, CASTLES.filter(function (c) { return g.holder[c] === s; })) / 6;
    f[o + 10] = loc === CAPITAL[e] ? 1 : 0;
    f[o + 11] = nearest(loc, RESOURCES.filter(function (c) { return g.cube[c] !== s; })) / 6;
  }
  function cardF(g, s, c, f, o) {
    f[o] = c.type === 'single' ? 1 : 0; f[o + 1] = c.type === 'sword' ? 1 : 0; f[o + 2] = c.type === 'double' ? 1 : 0; f[o + 3] = c.type === 'lc' ? 1 : 0;
    f[o + 4] = (c.bid || 0) / 5;
    var n = 0; g.blocks.forEach(function (b) { if (b.side === s && b.loc !== 'dead' && b.loc !== 'bag' && c.clan === b.clan) n++; }); f[o + 5] = n / 10;
  }
  var HOLDS = 1;

  /* ---- generación de candidatos por tipo de petición ---- */
  function cardsOf(hand) { return hand; }
  var GEN = {
    first: function (g, r) { return [{ a: r.side, f: (function () { var f = z(); f[0] = 1; return f; })() }, { a: O(r.side), f: (function () { var f = z(); f[1] = 1; return f; })() }]; },
    bid: function (g, r) { return r.hand.map(function (c) { var f = z(); cardF(g, r.side, c, f, 0); f[8] = g.hand[r.side].length / 8; return { a: c.uid, f: f }; }); },
    moveLevel: function (g, r) {
      return r.options.map(function (o) {
        var f = z(); var i = ['none', 'minimal', 'limited', 'total'].indexOf(o); f[i] = 1; f[4] = g.hand[r.side].length / 8;
        f[5] = g.rec[r.side].length / 5; f[6] = g.movableStacks(r.side).length / 8; f[7] = g.contested().length / 3; f[8] = g.week / 7;
        f[9] = i * g.week / 7; f[10] = i * g.hand[r.side].length / 8; return { a: o, f: f };
      });
    },
    moveAction: function (g, r) {
      var s = r.side, out = [];
      r.stacks.forEach(function (loc) {
        var f = z(); f[0] = 1; var bl = g.movableBlocks(s, loc); f[1] = bl.length / 8; f[2] = strength(bl) / 20; f[3] = g.hasLeadership(s, loc) ? 1 : 0;
        locFeat(g, s, loc, f, 4); out.push({ a: { a: 'stack', loc: loc }, f: f });
      });
      if (r.canMuster) { var f2 = z(); f2[16] = 1; f2[17] = g.rec[s].length / 6; f2[18] = r.stacksLeft / 3; out.push({ a: { a: 'muster' }, f: f2 }); }
      if (r.canMori) { var f3 = z(); f3[19] = 1; f3[20] = g.moriBox.length / 5; f3[21] = g.hand[0].length / 8; out.push({ a: { a: 'mori' }, f: f3 }); }
      var f4 = z(); f4[22] = 1; f4[23] = (r.stacks.length) / 8; out.push({ a: { a: 'end' }, f: f4 });
      return out;
    },
    moveGroup: function (g, r) {
      var s = r.side, src = r.loc, out = [], avail = r.available.map(function (id) { return g.blocks[id]; });
      var sorted = avail.slice().sort(function (a, b) { return (b.mon + (b.kind === 'leader' ? 0 : 0)) - (a.mon + 0) || a.id - b.id; });
      var subsets = [];
      subsets.push(avail.map(function (b) { return b.id; }));
      if (avail.length > 1) {
        subsets.push([sorted[0].id]);
        subsets.push(sorted.slice(0, Math.ceil(avail.length / 2)).map(function (b) { return b.id; }));
        var ld = avail.filter(function (b) { return b.kind === 'leader'; }).map(function (b) { return b.id; }); if (ld.length) subsets.push(ld);
        var nl = avail.filter(function (b) { return b.kind !== 'leader'; }).map(function (b) { return b.id; }); if (nl.length && nl.length < avail.length) subsets.push(nl);
        var cg = avail.filter(function (b) { return b.kind === 'cav'; }).map(function (b) { return b.id; }); if (cg.length && cg.length < avail.length) subsets.push(cg);
      }
      var seenS = {}; subsets = subsets.filter(function (x) { var k = x.slice().sort().join(','); if (seenS[k]) return false; seenS[k] = 1; return true; });
      var paths = []; // rutas de hasta 3 tramos
      (function dfs(path, last, depth) {
        ADJ[last].forEach(function (nx) {
          if (path.indexOf(nx) >= 0 || nx === src) return;
          var np = path.concat([nx]); paths.push(np);
          if (depth < 3 && !g.hasUnits(nx, O(s))) dfs(np, nx, depth + 1);
        });
      })([], src, 1);
      // cartas de marcha forzada: distintas por tipo/clan (decisión aprendida, no siempre la última)
      var forceCards = [];
      if (r.canForce) { var fs_ = {}; g.hand[s].forEach(function (c) { var k = c.type + '|' + c.clan; if (!fs_[k] && forceCards.length < 4) { fs_[k] = 1; forceCards.push(c); } }); }
      subsets.forEach(function (sub) {
        paths.forEach(function (path) {
          var plan = { src: src, blocks: sub, path: path, force: null, drops: [] };
          var err = g.validateMove(s, plan);
          if (!err) out.push(mkMove(g, s, src, sub, plan, path));
          else forceCards.forEach(function (fc) {
            var p2 = { src: src, blocks: sub, path: path, force: fc.uid, drops: [] };
            if (!g.validateMove(s, p2)) out.push(mkMove(g, s, src, sub, p2, path, fc));
          });
          // soltar bloques por el camino (el más débil, o la mitad) en el primer nodo
          if (sub.length > 1 && path.length > 1) {
            var bls = sub.map(function (i) { return g.blocks[i]; }).sort(function (a, b) { return a.mon - b.mon || a.id - b.id; });
            [[bls[0].id], bls.slice(0, Math.floor(bls.length / 2)).map(function (b) { return b.id; })].forEach(function (ids, ix) {
              if (ix === 1 && ids.length < 2) return;
              var p3 = { src: src, blocks: sub, path: path, force: null, drops: [{ at: 0, ids: ids }] };
              if (!g.validateMove(s, p3)) out.push(mkMove(g, s, src, sub, p3, path));
            });
          }
          // bifurcar tras el primer tramo: parte del grupo sigue por otro camino (7.3.1; decisión aprendida, no siempre)
          if (sub.length > 1) {
            var bls2 = sub.map(function (i) { return g.blocks[i]; }).sort(function (a, b) { return a.mon - b.mon || a.id - b.id; });
            var alts = ADJ[path[0]].filter(function (nx) { return nx !== src && path.indexOf(nx) < 0; });
            [[bls2[0].id], bls2.slice(0, Math.floor(bls2.length / 2)).map(function (b) { return b.id; })].forEach(function (ids, ix) {
              if (ix === 1 && ids.length < 2) return;
              alts.slice(0, 3).forEach(function (nx) {
                var p4 = { src: src, blocks: sub, path: path, force: null, drops: [], forks: [{ at: 0, ids: ids, path: [nx] }] };
                if (!g.validateMove(s, p4)) out.push(mkMove(g, s, src, sub, p4, path));
              });
            });
          }
        });
      });
      if (out.length > 80) { out = out.sort(function () { return g.arand() - .5; }).slice(0, 80); }
      if (r.hideOK) { // 7.3.4: usar el castillo/capital en vez del líder para no revelarlo (decisión aprendida)
        out.slice().forEach(function (c) { var h = { a: Object.assign({}, c.a, { hide: true }), f: c.f.slice() }; h.f[32] = 1; out.push(h); });
      }
      var fe = z(); fe[23] = 1; fe[22] = out.length ? 0 : 1; out.push({ a: { a: 'endStack' }, f: fe });
      return out;
    },
    muster: function (g, r) {
      var s = r.side, out = r.options.map(function (o) {
        var f = z(); f[0] = o.mode === 'A' ? 1 : 0; f[1] = o.mode === 'B' ? 1 : 0;
        var bl = o.mode === 'B' ? [g.blocks[o.block]] : o.blocks.map(function (i) { return g.blocks[i]; });
        f[2] = bl.length / 5; f[3] = strength(bl) / 12; f[4] = bl.some(function (b) { return b.kind === 'leader'; }) ? 1 : 0;
        f[5] = bl.some(function (b) { return b.kind === 'cav' || b.kind === 'gun'; }) ? 1 : 0;
        locFeat(g, s, o.loc, f, 8);
        return { a: o.mode === 'B' ? { mode: 'B', block: o.block, loc: o.loc } : { mode: 'A', clan: o.clan, loc: o.loc }, f: f };
      });
      if (out.length > 80) out = out.sort(function () { return g.arand() - .5; }).slice(0, 80);
      return out;
    },
    moriPick: function (g, r) { return r.options.map(function (id) { var b = g.blocks[id], f = z(); f[0] = b.mon / 3; f[1] = b.kind === 'cav' ? 1 : 0; f[2] = b.kind === 'gun' ? 1 : 0; f[3] = b.kind === 'inf' ? 1 : 0; return { a: id, f: f }; }); },
    combatPick: function (g, r) {
      return r.locs.map(function (loc) { var f = z(), s = r.side; locFeat(g, s, loc, f, 0); f[12] = strength(g.blocksAt(loc, s)) / 20; f[13] = g.blocksAt(loc, O(s)).length / 6; f[14] = g.blocksAt(loc, s).length / g.blocksAt(loc, O(s)).length / 4; return { a: loc, f: f }; });
    },
    castleChoice: function (g, r) {
      var s = r.side, f1 = z(), f2 = z(), cnt = r.blocks, en = g.blocksAt(r.loc, O(s)).length;
      f1[0] = 1; f1[1] = cnt / 2; f1[2] = en / 8; f1[3] = (r.attacker === s) ? 1 : 0; f1[4] = g.hand[s].length / 8; f1[5] = g.diskList(r.loc, s).length / 2; f1[6] = en / 8 * cnt;
      f2[7] = 1; f2[8] = cnt / 2; f2[9] = en / 8; f2[10] = g.hand[s].length / 8; f2[11] = (r.attacker === s) ? 1 : 0; f2[12] = en / 8 * cnt;
      return [{ a: 'in', f: f1 }, { a: 'out', f: f2 }];
    },
    deploy: function (g, r) {
      var st = r.st, s = r.side, out = [], o = r.options, e = O(s);
      var base = z(); base[0] = (st.total[s] - st.total[e]) / 14; base[1] = st.total[s] / 14; base[2] = st.total[e] / 14; base[3] = g.hand[s].length / 8; base[4] = r.siege ? 1 : 0;
      var ff = base.slice(); ff[5] = 1; out.push({ a: { act: 'finish' }, f: ff });
      var seen = {};
      o.leaders.forEach(function (id) { var b = g.blocks[id], f = base.slice(); var imp = g.calcImpact(st, s, b, null, false, r.siege); f[6] = 1; f[7] = imp.impact / 7; f[8] = 1; out.push({ a: { act: 'leader', block: id }, f: f }); });
      o.cards.forEach(function (c) {
        var card = g.cards[c.card];
        c.blocks.forEach(function (id) {
          var b = g.blocks[id], f = base.slice(); var imp = g.calcImpact(st, s, b, card, false, r.siege);
          f[9] = 1; f[10] = imp.impact / 7; f[11] = imp.special ? 1 : 0; f[12] = card.type === 'double' ? 1 : 0; f[13] = card.type === 'sword' ? 1 : 0;
          f[14] = b.mon / 3; f[15] = (b.kind === 'cav' || b.kind === 'gun') ? 1 : 0; f[16] = g.anyCardBlock(b) ? 1 : 0;
          var kk = card.type + b.mon + b.kind + (b.clan); if (seen[kk]) return; seen[kk] = 1;
          // cartas del mismo clan restantes
          var same = 0; g.hand[s].forEach(function (h) { if (h.clan === b.clan) same++; }); f[17] = same / 6;
          var after = st.total[s] + imp.impact; f[18] = (after - st.total[e]) / 14; f[19] = Math.floor(after / 7) / 3; f[20] = Math.floor(st.total[e] / 7) / 3;
          f[21] = (st.table[s].length) / 6; f[22] = (g.hand[e].length) / 8; // tamaño de mano rival (público)
          var doubleOpt = card.type === 'double' && c.blocks.length > 1 && !g.anyCardBlock(b);
          out.push({ a: { act: 'card', card: c.card, blocks: [id] }, f: f });
          if (doubleOpt) {
            c.blocks.forEach(function (id2) {
              if (id2 <= id) return; var b2 = g.blocks[id2]; if (b2.clan !== b.clan) return;
              var f2 = f.slice(); f2[10] = (imp.impact + b2.mon + 1) / 7; f2[23] = 1; out.push({ a: { act: 'card', card: c.card, blocks: [id, id2] }, f: f2 });
            });
          }
        });
      });
      if (out.length > 70) { var rest = out.slice(1).sort(function () { return g.arand() - .5; }).slice(0, 69); out = [out[0]].concat(rest); }
      return out;
    },
    lc: function (g, r) {
      var s = r.side, f0 = z(), out = []; f0[0] = 1; f0[1] = g.hand[s].length / 8; f0[2] = (r.st.total[s] - r.st.total[O(s)]) / 14; out.push({ a: null, f: f0 });
      var bl = r.blocks.map(function (id) { return g.blocks[id]; }); var imp = 0; r.st.table[r.deployer].forEach(function (rec) { if (r.blocks.indexOf(rec.block.id) >= 0) imp += rec.impact; });
      var f1 = z(); f1[3] = 1; f1[4] = imp / 7; f1[5] = g.hand[s].length / 8; f1[6] = (r.st.total[s] - r.st.total[O(s)]) / 14; f1[7] = (g.hand[O(s)].length) / 8; f1[8] = bl.length / 2; f1[9] = (r.st.total[s] + imp - (r.st.total[O(s)] - imp)) / 14; f1[10] = r.lcCards.length / 3;
      r.lcCards.slice(0, 3).forEach(function (u, ix) { var fx = f1.slice(); fx[11] = ix / 2; var cc = g.cards[u]; if (cc) { fx[12] = (cc.bid || 0) / 5; fx[13] = cc.clan ? 1 : 0; } out.push({ a: u, f: fx }); });
      return out;
    },
    refute: function (g, r) {
      var s = r.side, f0 = z(); f0[0] = 1; f0[1] = g.hand[s].length / 8; var out = [{ a: null, f: f0 }];
      r.options.forEach(function (u) { var c = g.cards[u], f = z(); f[2] = 1; cardF(g, s, c, f, 3); f[9] = g.hand[s].length / 8; out.push({ a: u, f: f }); });
      return out.length > 8 ? out.slice(0, 8) : out;
    },
    retreat: function (g, r) {
      var s = r.side, fr = r.loc, out = [];
      r.options.forEach(function (o) {
        if (o.to === 'castle') {
          // qué bloques (1 o 2) se quedan en el castillo: decisión aprendida
          var ids = r.blocks, subs = [];
          ids.forEach(function (a, i) { subs.push([a]); for (var j = i + 1; j < ids.length; j++) subs.push([a, ids[j]]); });
          if (subs.length > 10) subs = subs.sort(function () { return g.arand() - .5; }).slice(0, 10);
          subs.forEach(function (st) {
            var bl = st.map(function (i) { return g.blocks[i]; }), f = z();
            f[0] = 1; f[1] = r.blocks.length / 4; f[2] = g.blocksAt(fr, O(s)).length / 6; f[3] = g.hand[s].length / 8;
            f[21] = st.length / 2; f[22] = strength(bl) / 8; f[23] = bl.some(function (b) { return b.kind === 'leader'; }) ? 1 : 0;
            f[24] = bl.some(function (b) { return b.kind === 'cav' || b.kind === 'gun'; }) ? 1 : 0; f[25] = (r.blocks.length - st.length) / 6;
            out.push({ a: { to: 'castle', stay: st }, f: f });
          });
          return;
        }
        var f = z(); locFeat(g, s, o.to, f, 4); f[16] = g.hasUnits(o.to, O(s)) ? 1 : 0; f[17] = r.blocks.length / 6; f[18] = g.hasUnits(o.to, s) ? 1 : 0;
        f[19] = g.attackOrigins(O(s), fr).indexOf(o.to) >= 0 ? 1 : 0; f[20] = g.attackOrigins(s, fr).indexOf(o.to) >= 0 ? 1 : 0;
        out.push({ a: { to: o.to }, f: f });
      });
      return out;
    },
    siegeLoss: function (g, r) {
      return r.options.map(function (o) {
        var f = z(); if (o.t === 'disk') { f[0] = 1; f[1] = o.id === 'hideyori' ? 1 : 0; f[2] = o.id === 'sanada' ? 1 : 0; return { a: o, f: f }; }
        var b = g.blocks[o.id]; f[3] = b.mon / 3; f[4] = b.kind === 'leader' ? 1 : 0; f[5] = b.kind === 'cav' || b.kind === 'gun' ? 1 : 0; f[6] = b.kind === 'inf' ? 1 : 0; f[7] = b.clan === 'Ishida' || b.kind === 'ii' ? 1 : 0; return { a: o, f: f };
      });
    }
  };
  function mkMove(g, s, src, sub, plan, path, fcard) {
    var f = z(), dest = path[path.length - 1], bl = sub.map(function (i) { return g.blocks[i]; });
    f[0] = bl.length / 8; f[1] = strength(bl) / 20; f[2] = sub.length / (g.blocksAt(src, s).length || 1);
    f[3] = path.length / 3; f[4] = plan.force ? 1 : 0; locFeat(g, s, dest, f, 5);
    f[17] = g.hasUnits(dest, O(s)) ? 1 : 0;
    var rem = g.blocksAt(src, s).length - sub.length; f[18] = (rem > 0 ? 1 : 0); f[19] = bl.some(function (b) { return b.kind === 'leader'; }) ? 1 : 0;
    f[20] = path.reduce(function (a, p) { return a + (LOCS[p].res && g.cube[p] !== s ? 1 : 0); }, 0) / 2;
    f[21] = g.hasUnits(src, O(s)) ? 1 : 0; f[22] = plan.forks && plan.forks.length ? 1 : 0;
    f[23] = (g.blocksAt(dest, s).length + bl.length) / Math.max(1, threat(g, s, dest) + 1) / 3;
    var dr = plan.drops && plan.drops.length ? plan.drops[0].ids.length : 0;
    f[24] = dr ? 1 : 0; f[25] = dr / 8;
    f[26] = fcard ? (fcard.bid || 0) / 5 : 0; f[27] = fcard && fcard.type === 'lc' ? 1 : 0;
    var en = strengthV(g.blocksAt(dest, O(s))); f[28] = f[17] ? Math.max(-2, Math.min(2, (strength(bl) - en) / 10)) : 0; // sacrificio / ataque desventajoso
    f[29] = nearest(dest, CASTLES.filter(function (c) { return g.holder[c] === O(s); })) / 6; // posicionamiento hacia castillos rivales
    f[30] = (threat(g, s, dest) - support(g, s, dest)) / 8; f[31] = g.hand[s].length / 8;
    return { a: { blocks: sub, path: path, force: plan.force || undefined, drops: plan.drops && plan.drops.length ? plan.drops : undefined, forks: plan.forks && plan.forks.length ? plan.forks : undefined }, f: f };
  }

  /* ---- decisiones en serie (selección de cartas / bloques) ---- */
  function seqCards(pol, g, r, list, n, cardFeat) {
    var chosen = [], pool = list.slice(), s = r.side;
    for (var i = 0; i < n && pool.length; i++) {
      var cands = pool.map(function (c) { var f = z(); cardFeat(c, f); f[20] = (n - i) / 4; return { a: c, f: f }; });
      var k = pol.choose(s, r.kind, cands); chosen.push(pool[k]); pool.splice(k, 1);
    }
    return chosen;
  }

  /* ---- agente ---- */
  function Agent(policy) { this.pol = policy; }
  Agent.prototype.decide = function (g, r) {
    var pol = this.pol, s = r.side, k = r.kind, cands, i;
    switch (k) {
      case 'discardHalf': return seqCards(pol, g, r, r.hand, r.n, function (c, f) { cardF(g, s, c, f, 0); f[8] = g.week / 7; }).map(function (c) { return c.uid; });
      case 'payCards': return seqCards(pol, g, r, r.hand, r.n, function (c, f) { cardF(g, s, c, f, 0); f[8] = g.week / 7; f[9] = r.n / 2; }).map(function (c) { return c.uid; });
      case 'moriSac': {
        var out = [], pool = r.hand.slice();
        for (i = 0; i < r.max && pool.length; i++) {
          var cs = [{ a: null, f: (function () { var f = z(); f[22] = 1; f[21] = g.moriBox.length / 5; f[20] = pool.length / 8; return f; })() }];
          pool.forEach(function (c) { var f = z(); cardF(g, s, c, f, 0); f[8] = g.moriBox.length / 5; f[9] = (r.max - i) / 5; f[10] = g.week / 7; cs.push({ a: c, f: f }); });
          var kk = pol.choose(s, 'moriSac', cs); if (!cs[kk].a) break; out.push(cs[kk].a.uid); pool = pool.filter(function (c) { return c.uid !== cs[kk].a.uid; });
        }
        return out;
      }
      case 'redraw': {
        var res = [];
        r.hand.forEach(function (c) { var f1 = z(), f0 = z(); cardF(g, s, c, f1, 0); f1[8] = 1; cardF(g, s, c, f0, 12); f0[20] = 1; var kk = pol.choose(s, 'redraw', [{ a: 1, f: f1 }, { a: 0, f: f0 }]); if (kk === 0) res.push(c.uid); });
        return res;
      }
      case 'losses': {
        var got = [], pool2 = r.pick.from.slice();
        for (i = 0; i < r.pick.k; i++) {
          var c2 = pool2.map(function (id) { var b = g.blocks[id], f = z(); f[0] = b.mon / 3; f[1] = b.kind === 'leader' ? 1 : 0; f[2] = (b.kind === 'cav' || b.kind === 'gun') ? 1 : 0; f[3] = b.kind === 'inf' ? 1 : 0; f[4] = b.clan === 'Ishida' || b.kind === 'ii' ? 1 : 0;
            var same = 0; g.blocksAt(b.loc, s).forEach(function (x) { if (x.clan === b.clan) same++; }); f[5] = same / 5; f[6] = (b.kind === 'leader' && (b.clan === 'Ishida' || b.clan === 'Tokugawa')) ? 1 : 0; return { a: id, f: f }; });
          var kk2 = pol.choose(s, 'losses', c2); got.push(c2[kk2].a); pool2.splice(kk2, 1);
        }
        return got;
      }
    }
    var gen = GEN[k];
    if (!gen) return this.fallback(g, r);
    cands = gen(g, r);
    if (!cands.length) return this.fallback(g, r);
    var kc = pol.choose(s, k, cands);
    return cands[kc].a;
  };
  Agent.prototype.fallback = function (g, r) {
    switch (r.kind) {
      case 'muster': return null; case 'moveGroup': return { a: 'endStack' };
      case 'lc': return null; case 'refute': return null;
    }
    return null;
  };

  /* ---- niveles ---- */
  var LEVELS = { facil: { T: 3.0, name: 'Fácil' }, medio: { T: 1.5, name: 'Medio' }, dificil: { T: 0.8, name: 'Difícil' } };


  // Estilos de juego de la IA: sesgos sobre los rasgos de las decisiones (se suman a lo aprendido; no sustituyen el autoaprendizaje)
  function bz(o) { var r = {}; Object.keys(o).forEach(function (k) { var a = new Array(F); for (var i = 0; i < F; i++) a[i] = 0; Object.keys(o[k]).forEach(function (j) { a[+j] = o[k][j]; }); r[k] = a; }); return r; }
  var PERSONAS = {
    equilibrado: { name: 'Equilibrado', desc: 'Sin sesgo: juega lo que ha aprendido.', bias: null },
    agresivo: { name: 'Agresivo', desc: 'Busca el combate, avanza hacia los castillos rivales y despliega hasta el final.', bias: bz({ moveGroup: { 17: 1.2, 29: -1.0, 28: 0.3 }, moveLevel: { 3: 0.6, 2: 0.3 }, deploy: { 5: -0.7, 10: 0.5 }, castleChoice: { 7: 0.5 }, combatPick: { 13: 0.3 } }) },
    cauteloso: { name: 'Cauteloso', desc: 'Ataca solo con ventaja, mantiene los grupos juntos y defiende castillos.', bias: bz({ moveGroup: { 17: -0.7, 23: 1.0, 18: 0.5, 28: 0.8, 30: -0.6 }, moveLevel: { 0: 0.2, 1: 0.3 }, deploy: { 5: 0.3 }, castleChoice: { 0: 0.7 } }) },
    recursos: { name: 'Economista', desc: 'Va a por recursos y refuerzos; recluta siempre que puede.', bias: bz({ moveGroup: { 20: 1.6 }, moveAction: { 16: 0.7 }, muster: { 0: 0.4 }, moveLevel: { 2: 0.3 } }) },
    astuto: { name: 'Astuto', desc: 'Oculta al líder, usa la marcha forzada y rodea al rival.', bias: bz({ moveGroup: { 32: 1.2, 4: 0.6, 17: -0.2, 19: 0.3 }, moveLevel: { 3: 0.3 } }) }
  };
  var API = { PERSONAS: PERSONAS, Policy: Policy, Agent: Agent, GEN: GEN, F: F, LEVELS: LEVELS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.SekiAI = API;
})(typeof window !== 'undefined' ? window : globalThis);
