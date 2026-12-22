/* Sekigahara - interfaz 3D (Three.js) y flujo de decisiones del jugador humano. Todo en español. */
(function () {
  'use strict';
  var G = window.SekiGame, AI = window.SekiAI, A = window.SEKI_ASSETS, LV = window.SEKI_LEVELS;
  var D = G.D, LOCS = G.LOCS, ADJ = G.ADJ, O = G.O, ekey = G.ekey;
  var NAMES = ['Ishida', 'Tokugawa'];
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  var KIND = { leader: 'Líder', inf: 'Infantería', cav: 'Caballería', gun: 'Mosquetes', ii: 'Ii Naomasa' };

  /* ================= estado global ================= */
  var S = window.__S = { hidePieces: false, confirmOn: false, hl: null, aiBusy: false, speed: 1, camAuto: true, runId: 0, segs: [], waitHuman: false, replaying: false, g: null, human: 1, level: 'medio', agent: null, pol: null, it: null, resp: [], seed: 0, busy: false, replay: null, over: false, pieces: {}, disks: {}, targets: null, pendingTap: null };

  /* ================= escena 3D ================= */
  var scene, camera, renderer, mapMesh, root3, rayc, mouse, hitDiscs = [], ringGroup, castleMeshes = {}, cubeMeshes = {}, pathLine = null;
  var cam = { tx: 0, tz: 0, dist: 34, tilt: 0.95, rot: 0, ttilt: 0.95 };
  var W3 = 34.5, H3 = 22.5;
  function wx(x) { return (x - 1725) / 100; } function wz(y) { return (y - 1125) / 100; }
  var texCache = {};
  function loadTex(url) { if (texCache[url]) return texCache[url]; var t = new THREE.TextureLoader().load(url); t.encoding = THREE.sRGBEncoding; if (renderer) t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); texCache[url] = t; return t; }

  function initScene() {
    var cv = $('c3d');
    renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.outputEncoding = THREE.sRGBEncoding;
    scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b1713);
    camera = new THREE.PerspectiveCamera(42, 1, 0.5, 200);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x6b5a45, 0.9));
    var dl = new THREE.DirectionalLight(0xfff2d8, 0.7); dl.position.set(-12, 25, 14); scene.add(dl);
    root3 = new THREE.Group(); scene.add(root3);
    var mt = loadTex(A.map);
    mapMesh = new THREE.Mesh(new THREE.PlaneGeometry(W3, H3), new THREE.MeshBasicMaterial({ map: mt }));
    mapMesh.rotation.x = -Math.PI / 2; root3.add(mapMesh);
    var tbl = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ color: 0x241d17 })); tbl.rotation.x = -Math.PI / 2; tbl.position.y = -0.05; root3.add(tbl);
    rayc = new THREE.Raycaster(); mouse = new THREE.Vector2();
    ringGroup = new THREE.Group(); root3.add(ringGroup); hlGroup = new THREE.Group(); root3.add(hlGroup);
    D.locs.forEach(function (l) {
      var m = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.05, 20), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      m.position.set(wx(l.x), 0.03, wz(l.y)); m.userData.loc = l.id; root3.add(m); hitDiscs.push(m);
    });
    buildCastles(); buildPieces();
    resize(); window.addEventListener('resize', resize);
    inputInit(cv);
    (function loop() { requestAnimationFrame(loop); frame(); })();
  }
  function resize() { var w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  function parseOBJ(txt) {
    var v = [], vt = [], pos = [], uv = [];
    txt.split('\n').forEach(function (ln) {
      var p = ln.trim().split(/\s+/);
      if (p[0] === 'v') v.push([+p[1], +p[2], +p[3]]);
      else if (p[0] === 'f') { var idx = p.slice(1).map(function (t) { return +t.split('/')[0] - 1; }); for (var i = 1; i + 1 < idx.length; i++) [idx[0], idx[i], idx[i + 1]].forEach(function (k) { pos.push(v[k][0], v[k][1], v[k][2]); }); }
    });
    var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals(); return geo;
  }
  var castleGeo;
  function buildCastles() {
    castleGeo = parseOBJ(A.castle);
    G.CASTLES.forEach(function (id) {
      var l = LOCS[id], m = new THREE.Mesh(castleGeo, new THREE.MeshLambertMaterial({ color: 0x888888 }));
      m.scale.setScalar(0.9); m.position.set(wx(l.x), 0, wz(l.y) - 0.75); root3.add(m); castleMeshes[id] = m;
    });
    G.RESOURCES.forEach(function (id) {
      var l = LOCS[id], m = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), new THREE.MeshLambertMaterial({ color: 0x777777 }));
      m.position.set(wx(l.x) + 1.15, 0.21, wz(l.y) + 0.7); root3.add(m); cubeMeshes[id] = m;
    });
  }
  var BW = 1.55, BH = 0.78, BT = 0.22;
  var blankMat = [new THREE.MeshLambertMaterial({ color: 0xd9b83a }), new THREE.MeshLambertMaterial({ color: 0x2a2623 })];
  function makeBlockMesh(b) {
    var geo = new THREE.BoxGeometry(BW, BH, BT);
    var side = new THREE.MeshLambertMaterial({ color: b.side === 0 ? 0xb89a2a : 0x25221f });
    var front = new THREE.MeshLambertMaterial({ color: b.side === 0 ? 0xe3c447 : 0x3a3631 });
    var mats = [side, side, side, side, front, side];
    var m = new THREE.Mesh(geo, mats); m.userData.block = b.id; m.userData.front = front; m.userData.faceOn = false; m.castShadow = false;
    m.position.set(0, -5, 0); m.userData.tp = new THREE.Vector3(0, -5, 0); root3.add(m); return m;
  }
  function setFace(m, on) {
    var b = S.g.blocks[m.userData.block];
    if (m.userData.faceOn === on) return; m.userData.faceOn = on;
    var f = m.userData.front;
    if (on) { f.map = loadTex(A.tex[b.tex]); f.color.set(0xffffff); } else { f.map = null; f.color.set(b.side === 0 ? 0xe3c447 : 0x3a3631); }
    f.needsUpdate = true;
  }
  function buildPieces() {
    // los bloques se crean al empezar partida (cuando existe S.g)
  }
  function makePieces() {
    Object.keys(S.pieces).forEach(function (k) { root3.remove(S.pieces[k]); }); S.pieces = {};
    Object.keys(S.disks).forEach(function (k) { root3.remove(S.disks[k]); }); S.disks = {};
    S.g.blocks.forEach(function (b) { S.pieces[b.id] = makeBlockMesh(b); });
    ['hideyori', 'sanada'].forEach(function (k) {
      var cnv = document.createElement('canvas'); cnv.width = cnv.height = 128; var c = cnv.getContext('2d');
      c.fillStyle = '#e3c447'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#222'; c.font = 'bold 84px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(k === 'hideyori' ? '秀' : '真', 64, 70);
      var t = new THREE.CanvasTexture(cnv); var side = new THREE.MeshLambertMaterial({ color: 0xb89a2a });
      var m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.12, 24), [side, new THREE.MeshLambertMaterial({ map: t }), side]);
      m.userData.tp = new THREE.Vector3(0, -5, 0); m.position.set(0, -5, 0); root3.add(m); S.disks[k] = m;
    });
  }
  // posiciones destino
  function layout() {
    var g = S.g, human = S.human;
    D.locs.forEach(function (l) {
      var both = g.hasUnits(l.id, 0) && g.hasUnits(l.id, 1);
      var cx = wx(l.x), cz = wz(l.y);
      [0, 1].forEach(function (s) {
        var ids = g.stack[l.id].filter(function (id) { return g.blocks[id].side === s; });
        var disks = g.diskList(l.id, s);
        var n = ids.length + disks.length, cols = n > 12 ? 4 : n > 6 ? 3 : 2;
        var base = both ? (s === 0 ? -0.95 : 0.95) : 0;
        var arr = ids.map(function (id) { return S.pieces[id]; }).concat(disks.map(function (k) { return S.disks[k]; }));
        arr.forEach(function (m, i) {
          var col = i % cols, row = Math.floor(i / cols);
          var x = cx + base + (col - (cols - 1) / 2) * 0.7, z = cz + 0.35 - row * 0.34 + (s === human ? 0 : 0);
          var isDisk = !m.userData.block && m.userData.block !== 0;
          m.userData.tp.set(x, isDisk ? 0.08 + row * 0.0 : BH / 2 + 0.02 + row * 0.0, z);
          m.userData.tr = 0;
        });
      });
    });
    // fuera del mapa: reclutamiento, Mōri, bolsa, muertos
    var placeRow = function (ids, x0, z0, dx, tag) {
      ids.forEach(function (id, i) { var m = S.pieces[id]; m.userData.tp.set(x0 + (i % 6) * dx, BH / 2, z0 + Math.floor(i / 6) * 0.75); });
    };
    placeRow(g.rec[0], -16.5, H3 / 2 + 1.2, 0.7); placeRow(g.rec[1], 3.5, H3 / 2 + 1.2, 0.7);
    placeRow(g.moriBox, wx(300), wz(2000), 0.7);
    var all = {}; g.blocks.forEach(function (b) { if (b.loc === 'bag' || b.loc === 'dead') { var m = S.pieces[b.id]; m.userData.tp.set(0, -6, 0); } });
    g.blocks.forEach(function (b) {
      var m = S.pieces[b.id];
      var show = b.side === S.human || b.known || b.loc === 'dead';
      setFace(m, show);
      if (b.loc === 'rec' && b.side !== S.human) setFace(m, false);
      if (b.loc === 'rec' && b.side === S.human) setFace(m, true);
    });
    // marcadores de castillo y recursos
    G.CASTLES.forEach(function (id) { var h = g.holder[id]; castleMeshes[id].material.color.set(h === 0 ? 0xd9b83a : 0x3a3631); });
    G.RESOURCES.forEach(function (id) { var c = g.cube[id]; cubeMeshes[id].material.color.set(c === 0 ? 0xe3c447 : c === 1 ? 0x2a2623 : 0x777777); });
  }
  var camTarget = new THREE.Vector3(), hlGroup = null;
  function slide(m, now) {
    var u = m.userData, f = (S.aiBusy || S.replaying) ? 0.2 / S.speed : 0.2;
    if (u.way && u.way.length) {
      if (now < (u.delay || 0)) return;
      var w = u.way[0]; m.position.lerp(w, f); if (m.position.distanceTo(w) < 0.14) u.way.shift(); return;
    }
    m.position.lerp(u.tp, f);
  }
  function frame() {
    if (!S.g) { camPlace(); renderer.render(scene, camera); return; }
    var now = performance.now(), vis = !S.hidePieces;
    Object.keys(S.pieces).forEach(function (k) { var m = S.pieces[k]; m.visible = vis; slide(m, now); m.rotation.x = -cam.tilt * 0.92; });
    Object.keys(S.disks).forEach(function (k) { var m = S.disks[k]; m.visible = vis; slide(m, now); });
    var t = now / 1000;
    ringGroup.children.forEach(function (r) { var s = 1 + 0.12 * Math.sin(t * 5); r.scale.set(s, s, s); });
    hlGroup.children.forEach(function (r) { if (r.userData.pulse) { var s = 1 + 0.1 * Math.sin(t * 6); r.scale.set(s, s, s); } });
    camPlace(); renderer.render(scene, camera);
  }
  function camPlace() {
    if (cam.goal) { var kk = 0.07 / S.speed; cam.tx += (cam.goal.x - cam.tx) * kk; cam.tz += (cam.goal.z - cam.tz) * kk; cam.dist += (cam.goal.d - cam.dist) * kk; }
    cam.tilt += (cam.ttilt - cam.tilt) * 0.12;
    var r = cam.dist, ph = cam.tilt, th = cam.rot + (S.human === 0 ? Math.PI : 0) * 0;
    camera.position.set(cam.tx + r * Math.sin(th) * Math.cos(ph), r * Math.sin(ph), cam.tz + r * Math.cos(th) * Math.cos(ph));
    camera.lookAt(cam.tx, 0, cam.tz);
  }
  /* entrada: arrastre = mover, pellizco = zoom, rueda = zoom, botón derecho/mayús = girar */
  function inputInit(cv) {
    var ptrs = {}, last = null, moved = 0, startT = 0, startXY = null;
    function pd(e) { cam.goal = null; cv.setPointerCapture(e.pointerId); ptrs[e.pointerId] = { x: e.clientX, y: e.clientY }; moved = 0; startXY = { x: e.clientX, y: e.clientY }; startT = Date.now(); last = null; }
    function pm(e) {
      var p = ptrs[e.pointerId]; if (!p) return; var ids = Object.keys(ptrs);
      if (ids.length === 1) {
        var dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy);
        if (e.buttons & 2 || e.shiftKey) { cam.rot -= dx * 0.005; cam.ttilt = Math.max(0.25, Math.min(1.5, cam.ttilt + dy * 0.004)); cam.tilt = cam.ttilt; }
        else { var k = cam.dist * 0.0012; cam.tx -= (dx * Math.cos(cam.rot) + dy * Math.sin(cam.rot) * 0) * k * 1.4; cam.tz -= dy * k * 1.8 * Math.cos(cam.rot) - dx * Math.sin(cam.rot) * k * 1.4 * -1 * 0; }
        p.x = e.clientX; p.y = e.clientY;
      } else if (ids.length === 2) {
        var a = ptrs[ids[0]], b = ptrs[ids[1]]; var d0 = Math.hypot(a.x - b.x, a.y - b.y), ang0 = Math.atan2(b.y - a.y, b.x - a.x);
        if (e.pointerId == ids[0]) { a.x = e.clientX; a.y = e.clientY; } else { b.x = e.clientX; b.y = e.clientY; }
        var d1 = Math.hypot(a.x - b.x, a.y - b.y), ang1 = Math.atan2(b.y - a.y, b.x - a.x);
        cam.dist = Math.max(8, Math.min(60, cam.dist * d0 / Math.max(10, d1))); cam.rot -= (ang1 - ang0) * 0.8; moved += 20;
      }
    }
    function pu(e) {
      var wasOne = Object.keys(ptrs).length === 1; delete ptrs[e.pointerId];
      if (wasOne && moved < 8 && Date.now() - startT < 600) tap(e.clientX, e.clientY);
    }
    cv.addEventListener('pointerdown', pd); cv.addEventListener('pointermove', pm); cv.addEventListener('pointerup', pu); cv.addEventListener('pointercancel', function (e) { delete ptrs[e.pointerId]; });
    cv.addEventListener('wheel', function (e) { e.preventDefault(); cam.dist = Math.max(8, Math.min(60, cam.dist * (1 + e.deltaY * 0.001))); }, { passive: false });
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    window.addEventListener('keydown', function (e) {
      var k = e.key, s = cam.dist * 0.03;
      if (k === 'ArrowLeft' || k === 'a') cam.tx -= s; else if (k === 'ArrowRight' || k === 'd') cam.tx += s; else if (k === 'ArrowUp' || k === 'w') cam.tz -= s; else if (k === 'ArrowDown' || k === 's') cam.tz += s;
      else if (k === '+' || k === '=') cam.dist = Math.max(8, cam.dist * 0.9); else if (k === '-') cam.dist = Math.min(60, cam.dist * 1.1); else if (k === 'q') cam.rot += 0.1; else if (k === 'e') cam.rot -= 0.1;
    });
  }
  var lastTap = {};
  function tap(x, y) {
    if (S.replaying) return;
    mouse.x = (x / window.innerWidth) * 2 - 1; mouse.y = -(y / window.innerHeight) * 2 + 1; rayc.setFromCamera(mouse, camera);
    var best = null, bd = 1e9;
    var inter = rayc.intersectObject(mapMesh)[0];
    if (inter) {
      var px = inter.point.x, pz = inter.point.z;
      D.locs.forEach(function (l) { var d = Math.hypot(wx(l.x) - px, wz(l.y) - pz); if (d < 1.9 && d < bd) { bd = d; best = l.id; } });
    }
    // alternativa: golpe directo a una pieza
    if (!S.hidePieces) { var pcs = rayc.intersectObjects(Object.keys(S.pieces).map(function (k) { return S.pieces[k]; })); if (pcs.length) { var bb = S.g.blocks[pcs[0].object.userData.block]; if (bb && LOCS[bb.loc]) best = bb.loc; } }
    if (!best) return;
    var now = Date.now();
    if (lastTap.loc === best && now - lastTap.t < 380 && !lastTap.acted) { lastTap = {}; showLocUnits(best); return; }   // doble toque: desglose de unidades
    var acted = false;
    if (S.pendingTap) { var before = S.pendingTap; S.pendingTap(best); acted = S.pendingTap !== before; } else showLocInfo(best);
    lastTap = { loc: best, t: now, acted: acted };
  }
  function showLocUnits(id) {
    var g = S.g, l = LOCS[id];
    modal(l.name, function (body, done) {
      var info = []; if (l.castle !== undefined) info.push('Castillo (' + NAMES[g.holder[id]] + ')'); if (l.res) info.push('Recurso' + (g.cube[id] != null ? ' (' + NAMES[g.cube[id]] + ')' : '')); if (l.rec) info.push('Reclutamiento ' + NAMES[l.recSide]);
      if (info.length) body.appendChild(el('p', 'sub', info.join(' · ')));
      var any = false;
      [S.human, O(S.human)].forEach(function (s) {
        var ids = g.stack[id].filter(function (b) { return g.blocks[b].side === s; }), dk = g.diskList(id, s);
        if (!ids.length && !dk.length) return; any = true;
        body.appendChild(el('h4', '', '<span class="s' + s + '">' + NAMES[s] + '</span> · ' + ids.length + ' bloque(s)' + (dk.length ? ' + ' + dk.length + ' disco(s)' : '') + (s === S.human ? ' (tuyos)' : '')));
        var row = el('div', 'prow');
        ids.forEach(function (b) { var c = el('div', 'pcell'), bk = g.blocks[b]; if (bk.side === S.human || bk.known) { c.appendChild(pieceImg(b)); c.appendChild(el('div', 'pl', bn(b))); } else { c.appendChild(blankImg(bk.side)); c.appendChild(el('div', 'pl', 'Bloque oculto')); } row.appendChild(c); });
        dk.forEach(function (k) { var c = el('div', 'pcell'); c.appendChild(el('div', 'pimg disk', k === 'hideyori' ? '秀' : '真')); c.appendChild(el('div', 'pl', k === 'hideyori' ? 'Disco Hideyori' : 'Disco Sanada')); row.appendChild(c); });
        body.appendChild(row);
      });
      if (!any) body.appendChild(el('p', '', 'No hay unidades en este lugar.'));
      body.appendChild(btn('Cerrar', function () { done(); }, 'ok'));
    }, { close: true, noTools: true });
  }
  function showLocInfo(id) {
    var g = S.g, l = LOCS[id], t = '<b>' + l.name + '</b>';
    if (l.castle !== undefined) t += ' · Castillo (' + NAMES[g.holder[id]] + ')';
    if (l.res) t += ' · Recurso' + (g.cube[id] != null ? ' (' + NAMES[g.cube[id]] + ')' : '');
    if (l.rec) t += ' · Reclutamiento ' + NAMES[l.recSide];
    var mine = g.blocksAt(id, S.human).length, en = g.blocksAt(id, O(S.human)).length;
    t += '<br>Tus bloques: ' + mine + ' · Bloques rivales: ' + en;
    if (mine > 0 || en > 0) { var row = el('div', 'pcs'); g.stack[id].forEach(function (bid) { var b = g.blocks[bid]; if (b.side === S.human || b.known) row.appendChild(pieceImg(bid)); else row.appendChild(blankImg(b.side)); }); toast(t, row); } else toast(t);
  }
  window.__rings = function () { return S.targets || []; };
  function setTargets(locs) {
    S.targets = locs || [];
    while (ringGroup.children.length) ringGroup.remove(ringGroup.children[0]);
    (locs || []).forEach(function (id) {
      var l = LOCS[id], m = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.3, 32), new THREE.MeshBasicMaterial({ color: 0x35e0ff, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
      m.rotation.x = -Math.PI / 2; m.position.set(wx(l.x), 0.12, wz(l.y)); ringGroup.add(m);
    });
  }
  function setPath(src, path) {
    if (pathLine) { root3.remove(pathLine); pathLine = null; }
    if (!path || !path.length) return;
    var pts = [src].concat(path).map(function (id) { var l = LOCS[id]; return new THREE.Vector3(wx(l.x), 0.2, wz(l.y)); });
    pathLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xff4a4a })); root3.add(pathLine);
  }
  function focusOn(id) { var l = LOCS[id]; cam.tx = wx(l.x) * 0.8; cam.tz = wz(l.y) * 0.8; }

  /* ================= imágenes de piezas y cartas ================= */
  function pieceImg(bid) {
    var b = S.g.blocks[bid], d = el('div', 'pimg'); d.style.backgroundImage = 'url(' + A.tex[b.tex] + ')'; d.title = b.clan + ' · ' + KIND[b.kind] + ' ' + b.mon;
    var tag = el('span', 'ptag', b.mon + (b.kind === 'cav' ? 'C' : b.kind === 'gun' ? 'M' : b.kind === 'leader' ? 'L' : '')); d.appendChild(tag); return d;
  }
  function blankImg(side) { var d = el('div', 'pimg blank' + side, '?'); return d; }
  function cardEl(c, cls) {
    var d = el('div', 'card ' + (cls || '')); d.style.backgroundImage = 'url(' + A.sheets[c.side] + ')';
    var col = c.sprite % 7, row = Math.floor(c.sprite / 7); d.style.backgroundSize = '700% 200%'; d.style.backgroundPosition = (col * 100 / 6) + '% ' + (row * 100) + '%';
    d.title = cardName(c); return d;
  }
  function cardBack(side) { var d = el('div', 'card'); d.style.backgroundImage = 'url(' + A.sheets[side] + ')'; d.style.backgroundSize = '700% 200%'; d.style.backgroundPosition = '100% 100%'; return d; }
  function cardName(c) { return c.type === 'lc' ? 'Desafío de Lealtad' : c.clan + ' · ' + ({ single: 'normal', sword: 'espada', double: 'doble' }[c.type]) + ' (puja ' + c.bid + ')'; }

  /* ================= popups ================= */
  var modalStack = [];
  function modal(title, build, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var back = el('div', 'mback'), box = el('div', 'mbox' + (opts.wide ? ' wide' : ''));
      var h = el('div', 'mh', title); box.appendChild(h);
      var mn = el('button', 'mmn', '▁'); mn.title = 'Minimizar para ver el mapa'; h.insertBefore(mn, h.firstChild);
      var dx = 0, dy = 0, mini = false;
      function place() { box.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; }
      mn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      mn.addEventListener('click', function (e) { e.stopPropagation(); mini = !mini; back.classList.toggle('min', mini); box.classList.toggle('min', mini); mn.textContent = mini ? '▢' : '▁'; mn.title = mini ? 'Restaurar' : 'Minimizar para ver el mapa'; dx = dy = 0; place(); });
      h.addEventListener('pointerdown', function (e) {
        if (e.target.closest('button')) return; e.stopPropagation(); var sx = e.clientX, sy = e.clientY, ox = dx, oy = dy; try { h.setPointerCapture(e.pointerId); } catch (x) { }
        function mv(ev) { var r = box.getBoundingClientRect(), nx = ox + ev.clientX - sx, ny = oy + ev.clientY - sy; var cx = r.left - dx + nx, cy = r.top - dy + ny; if (cx > -r.width + 60 && cx < innerWidth - 60) dx = nx; if (cy > -10 && cy < innerHeight - 40) dy = ny; place(); }
        function up() { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); }
        h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
      });
      if (opts.close) { var x = el('button', 'mx', '✕'); x.onclick = function (e) { e.stopPropagation(); done(opts.closeVal); }; box.appendChild(x); }
      var body = el('div', 'mbody'); box.appendChild(body); back.appendChild(box); $('modals').appendChild(back);
      back.addEventListener('pointerdown', function (e) { e.stopPropagation(); }); back.addEventListener('click', function (e) { e.stopPropagation(); });
      function done(v) { if (back.parentNode) back.parentNode.removeChild(back); resolve(v); }
      build(body, done, box);
      if (S.waitHuman && !S.replaying && !opts.noTools) { // atajos dentro del popup: deshacer y repetir turno rival
        var ft = el('div', 'mfoot'), uT = undoTarget(), rT = lastRivalSeg();
        if (uT.i >= 0) ft.appendChild(btn('↶ Deshacer', function (e) { e.stopPropagation(); doUndo(); }, 'sec'));
        if (rT) ft.appendChild(btn('⟲ Repetir turno rival', function (e) { e.stopPropagation(); replayRival(); }, 'sec'));
        if (ft.childNodes.length) box.appendChild(ft);
      }
    });
  }
  // doble toque: zoom de carta. toggle=true => el 2º toque deshace el 1º y amplía; delayed => el toque simple se retrasa
  function dtap(elm, single, dbl, delayed) {
    var last = 0, timer = null;
    elm.addEventListener('click', function (e) {
      e.stopPropagation(); var now = Date.now();
      if (now - last < 340) { last = 0; if (timer) { clearTimeout(timer); timer = null; } else if (single) single(e); dbl(); return; }
      last = now; if (delayed) { timer = setTimeout(function () { timer = null; single && single(e); }, 300); } else if (single) single(e);
    });
  }
  function btn(txt, fn, cls) { var b = el('button', 'btn ' + (cls || ''), txt); b.onclick = fn; return b; }
  function toast(html, extra) { var t = $('toast'); t.innerHTML = html; if (extra) t.appendChild(extra); t.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(function () { t.style.display = 'none'; }, 6000); }
  function bar(html, buttons) { // barra inferior de acción (no bloquea el mapa)
    var b = $('actbar'); b.innerHTML = ''; if (!html) { b.style.display = 'none'; return; }
    b.style.display = 'flex'; b.appendChild(el('div', 'at', html)); buttons = buttons || [];
    if (document.body.classList.contains('land') && document.body.classList.contains('phone') && buttons.length > 1) { // horizontal en móvil: desplegable de acciones
      var sel = el('select', 'actsel'); buttons.forEach(function (x, i) { var o = el('option', '', x.textContent); o.value = i; if (x.disabled) o.disabled = true; sel.appendChild(o); });
      var go = btn('▶ Hacer', function () { var x = buttons[+sel.value]; if (x && !x.disabled) x.onclick(); }, 'ok');
      var first = buttons.findIndex(function (x) { return !x.disabled; }); if (first >= 0) sel.value = first;
      b.appendChild(sel); b.appendChild(go); b._bs = buttons; return;
    }
    buttons.forEach(function (x) { b.appendChild(x); });
  }
  function announceModal(req) {
    return modal(req.title, function (body, done) {
      (req.lines || []).forEach(function (l) { body.appendChild(el('p', '', l)); });
      if (req.table) {
        var t = el('table', 'tbl'); var tr = el('tr'); req.table.head.forEach(function (h) { tr.appendChild(el('th', '', h)); }); t.appendChild(tr);
        req.table.rows.forEach(function (r) { var q = el('tr'); r.forEach(function (c) { q.appendChild(el('td', '', String(c))); }); t.appendChild(q); }); body.appendChild(t);
      }
      body.appendChild(btn('OK', function () { done(true); }, 'ok'));
    });
  }
  // popup de apilamiento: piezas reales con botón «Elegir»; ✕ cierra sin pasar el toque al mapa
  function pickPieces(ids, o) {
    o = o || {}; var min = o.min == null ? 1 : o.min, max = o.max == null ? 1 : o.max, multi = max > 1 || o.multi;
    if (!multi && ids.length === 1 && !o.force) return Promise.resolve([ids[0]]);
    return modal(o.title || 'Elige una pieza', function (body, done) {
      var sel = {}, row = el('div', 'prow'); body.appendChild(el('p', 'sub', o.sub || (multi ? 'Elegidas: 0 (mín. ' + min + ', máx. ' + max + ')' : '')));
      var sub = body.firstChild;
      function upd() { var n = Object.keys(sel).length; if (multi) { sub.textContent = (o.sub ? o.sub + ' · ' : '') + 'Elegidas: ' + n + ' (mín. ' + min + ', máx. ' + max + ')'; ok.disabled = n < min || n > max; } }
      var ok;
      ids.forEach(function (id) {
        var cell = el('div', 'pcell'); cell.appendChild(pieceImg(id));
        var b = S.g.blocks[id]; cell.appendChild(el('div', 'pl', b.clan + ' ' + KIND[b.kind]));
        if (!multi) cell.appendChild(btn('Elegir', function () { done([id]); }));
        else { var tb = btn('Elegir', function () { if (sel[id]) { delete sel[id]; tb.textContent = 'Elegir'; cell.classList.remove('on'); } else { sel[id] = 1; tb.textContent = '✔ Elegida'; cell.classList.add('on'); } upd(); }); cell.appendChild(tb); }
        row.appendChild(cell);
      });
      body.appendChild(row);
      if (multi) {
        var ctr = el('div', 'ctr');
        if (o.all) ctr.appendChild(btn('Todas', function () { ids.slice(0, max).forEach(function (id) { sel[id] = 1; }); row.querySelectorAll('.pcell').forEach(function (c) { c.classList.add('on'); }); upd(); }));
        ok = btn('Confirmar', function () { done(Object.keys(sel).map(Number)); }, 'ok'); ok.disabled = min > 0; ctr.appendChild(ok);
        if (o.cancel) ctr.appendChild(btn(o.cancel, function () { done(null); }, 'sec')); body.appendChild(ctr); upd();
      } else if (o.cancel) body.appendChild(btn(o.cancel, function () { done(null); }, 'sec'));
    }, { close: !!o.closable, closeVal: null, wide: true });
  }
  function pickCards(cards, o) {
    return modal(o.title, function (body, done) {
      var sel = {}; var info = el('p', 'sub', o.sub || ''); body.appendChild(info); var row = el('div', 'crow');
      function upd() { var n = Object.keys(sel).length; ok.disabled = n < o.min || n > o.max; cnt.textContent = 'Seleccionadas: ' + n + (o.min === o.max ? ' / ' + o.max : ' (máx. ' + o.max + ')'); }
      cards.forEach(function (c) {
        var w = el('div', 'cwrap'), ce = cardEl(c); w.appendChild(ce);
        dtap(w, function () { if (sel[c.uid]) { delete sel[c.uid]; w.classList.remove('on'); } else { if (o.max === 1) { sel = {}; row.querySelectorAll('.cwrap').forEach(function (x) { x.classList.remove('on'); }); } sel[c.uid] = 1; w.classList.add('on'); } upd(); }, function () { zoomCard(c); });
        row.appendChild(w);
      });
      body.appendChild(row); var cnt = el('div', 'cnt'); body.appendChild(cnt);
      var ctr = el('div', 'ctr'), ok = btn(o.okText || 'Confirmar', function () { done(Object.keys(sel).map(Number)); }, 'ok'); ctr.appendChild(ok);
      (o.extra || []).forEach(function (e) { ctr.appendChild(btn(e.t, function () { done(e.v); }, 'sec')); }); body.appendChild(ctr); upd();
    }, { wide: true });
  }
  function choice(title, text, options) { // options: [{t,v,sub}]
    return modal(title, function (body, done) {
      if (text) body.appendChild(el('p', '', text));
      options.forEach(function (o) { var b = btn(o.t, function () { done(o.v); }, 'big'); if (o.sub) b.appendChild(el('small', '', o.sub)); body.appendChild(b); });
    });
  }
  function pickLoc(locs, html, buttons) {
    return new Promise(function (resolve) {
      var bs = (buttons || []).map(function (b) { return btn(b.t, function () { finish(b.v); }, b.cls); });
      function finish(v) { S.pendingTap = null; setTargets(null); bar(null); resolve(v); }
      setTargets(locs); bar(html, bs); S.pendingTap = function (id) { if (locs.indexOf(id) >= 0) finish(id); else showLocInfo(id); };
    });
  }

  /* ================= mano / HUD ================= */
  function renderHud() {
    var g = S.g; if (!g) return;
    $('h1').innerHTML = 'Semana ' + g.week + '/7 · Turno ' + g.turn + ' · ' + ({ reinforce: 'Refuerzos', bid: 'Puja', move: 'Movimiento', combat: 'Combate', battle: 'Batalla', setup: 'Preparación' }[g.phase] || '') + (g.active != null && g.phase !== 'bid' && g.phase !== 'reinforce' ? ' · <b class="s' + g.active + '">' + NAMES[g.active] + '</b>' : '');
    $('h2').innerHTML = '<span class="s0">Ishida</span> ' + g.vp(0) + ' PV (🏯' + g.castleCount(0) + ' ◼' + g.resCount(0) + ') · <span class="s1">Tokugawa</span> ' + g.vp(1) + ' PV (🏯' + g.castleCount(1) + ' ◼' + g.resCount(1) + ') · Rival: ' + g.hand[O(S.human)].length + ' cartas';
    var hand = $('hand'); hand.innerHTML = '';
    g.hand[S.human].forEach(function (c) { var w = el('div', 'hc'); w.appendChild(cardEl(c)); dtap(w, function () { w.classList.toggle('up'); }, function () { zoomCard(c); }); hand.appendChild(w); });
    layout();
  }
  function zoomCard(c) { modal(cardName(c), function (body, done) { var d = cardEl(c, 'big'); body.appendChild(d); body.appendChild(el('p', 'sub', cardName(c))); body.appendChild(btn('Cerrar', function () { done(); })); }, { close: true, noTools: true }); }
  var logLines = [];
  function logEv(e) { var s = fmt(e); if (s) { logLines.push(s); if (logLines.length > 120) logLines.shift(); var lg = $('log'); lg.innerHTML = logLines.slice(-40).map(function (x) { return '<div>' + x + '</div>'; }).join(''); lg.scrollTop = 1e9; } }
  function bn(id) { var b = S.g.blocks[id]; return b.clan + ' ' + KIND[b.kind] + ' ' + b.mon; }
  function fmt(e) {
    var g = S.g, n = function (s) { return '<b class="s' + s + '">' + NAMES[s] + '</b>'; };
    switch (e.t) {
      case 'week': return '<hr>Semana ' + e.week;
      case 'turn': return 'Turno ' + e.turn + ' — mueve primero ' + n(e.first);
      case 'moveLevel': return n(e.side) + ' elige movimiento ' + ({ none: 'ninguno', minimal: 'mínimo', limited: 'limitado', total: 'total' }[e.level]);
      case 'moveStart': return n(e.side) + ' mueve ' + e.ids.length + ' bloque(s) desde ' + LOCS[e.src].name + ' hasta ' + LOCS[e.path[e.path.length - 1]].name;
      case 'muster': return n(e.side) + ' recluta ' + e.ids.length + ' bloque(s) en ' + LOCS[e.loc].name;
      case 'overrun': return 'Arrollada en ' + LOCS[e.loc].name + ': ' + e.n + ' bloque(s) eliminados';
      case 'combatDeclared': return 'Combate en ' + LOCS[e.loc].name + ' (declara ' + n(e.att) + ')';
      case 'deploy': return n(e.side) + ' despliega ' + e.ids.map(function (i) { return bn(i); }).join(' + ') + ' · impacto ' + e.impacts.join('+') + (e.special ? ' (ataque especial)' : '') + ' · total ' + e.total[0] + ':' + e.total[1];
      case 'declareDone': return n(e.side) + ' termina de desplegar';
      case 'lcPlayed': return n(e.side) + ' juega Desafío de Lealtad';
      case 'defect': return 'Los bloques ' + e.ids.map(function (i) { return bn(i); }).join(', ') + ' desertan';
      case 'loyal': return 'Refutado: los bloques siguen leales';
      case 'losses': return 'Bajas — ' + [0, 1].map(function (s) { return NAMES[s] + ': ' + e.killed[s].map(bn).join(', '); }).join(' | ');
      case 'retreat': return n(e.side) + ' se retira de ' + LOCS[e.from].name + ' a ' + LOCS[e.to].name;
      case 'castleFalls': return 'El castillo de ' + LOCS[e.loc].name + ' cae en manos de ' + n(e.to);
      case 'siegeImpact': return 'Asedio de ' + LOCS[e.loc].name + ': impacto ' + e.total + ', ' + e.losses + ' baja(s)';
      case 'cube': return LOCS[e.loc].name + ': recurso para ' + n(e.side);
      case 'moriArrive': return 'Aparece un bloque Mōri en Osaka';
      case 'bid': return 'Pujas resueltas: gana ' + n(e.winner);
      case 'end': return '<b>FIN: ' + e.reason + '</b>';
    }
    return '';
  }

  /* ================= peticiones del motor al humano ================= */
  async function ask(req) {
    var g = S.g; try { if (window.SekiX) window.SekiX.req(req); } catch (e) { }
    switch (req.kind) {
      case 'announce': renderHud(); return announceModal(req);
      case 'discardHalf': return pickCards(req.hand, { title: 'Refuerzos: descarta ' + req.n + ' carta(s)', sub: 'Descarta la mitad de tu mano (redondeo hacia abajo).', min: req.n, max: req.n });
      case 'bid': return (await pickCards(req.hand, { title: 'Puja por el orden de turno', sub: 'Gana la puja la carta de mayor valor; la carta se descarta. (Ishida usa impares, Tokugawa pares.)', min: 1, max: 1, okText: 'Pujar' }))[0];
      case 'first': return choice('Has ganado la puja', '¿Quién mueve primero en los dos turnos de la semana?', [{ t: 'Mover primero', v: S.human }, { t: 'Que mueva primero el rival', v: O(S.human) }]);
      case 'moveLevel': {
        var info = { none: ['Ningún movimiento', 'Puedes descartar y robar tantas cartas como quieras.'], minimal: ['Movimiento mínimo (0 cartas)', 'Mueves UN grupo o reclutas.'], limited: ['Movimiento limitado (1 carta)', 'Hasta 3 grupos; un reclutamiento puede sustituir a un movimiento.'], total: ['Movimiento total (2 cartas)', 'Todos tus grupos y además un reclutamiento.'] };
        return choice('Nivel de movimiento', 'Elige cuánto quieres mover en esta fase.', req.options.map(function (o) { return { t: info[o][0], v: o, sub: info[o][1] }; }));
      }
      case 'redraw': return pickCards(req.hand, { title: 'Sin movimiento: descarta y roba', sub: 'Elige las cartas que quieras descartar (se robarán otras tantas).', min: 0, max: req.hand.length });
      case 'payCards': return pickCards(req.hand, { title: req.purpose + ': paga ' + req.n + ' carta(s)', min: req.n, max: req.n });
      case 'moveAction': return moveAction(req);
      case 'moveGroup': return moveGroup(req);
      case 'muster': return musterUI(req);
      case 'moriSac': return pickCards(req.hand, { title: 'Mōri: sacrifica cartas', sub: 'Por cada carta descartada llega un bloque Mōri boca arriba a Osaka (no podrá moverse este turno).', min: 0, max: req.max, okText: 'Sacrificar' });
      case 'moriPick': return (await pickPieces(req.options, { title: 'Mōri: elige el bloque que llega a Osaka' }))[0];
      case 'combatPick': focusOn(req.locs[0]); return pickLoc(req.locs, 'Elige dónde declarar el combate (toca el mapa)');
      case 'castleChoice': return choice('Combate en ' + LOCS[req.loc].name, (req.attacker === S.human ? 'Eres el dueño del castillo y el atacante: si te quedas dentro no hay combate en este lugar en esta fase (8.9.2).' : 'Eres el dueño del castillo. ¿Dónde combates?'), [{ t: 'Dentro del castillo (asedio)', v: 'in', sub: 'Máx. 2 bloques dentro; ' + (req.attacker === S.human ? 'no habrá combate aquí esta fase.' : 'el atacante asedia y tú no juegas cartas.') }, { t: 'Fuera (batalla)', v: 'out', sub: 'Batalla campal fuera de las murallas.' }]);
      case 'deploy': return deployUI(req);
      case 'lc': return lcUI(req);
      case 'refute': return refuteUI(req);
      case 'losses': return lossesUI(req);
      case 'retreat': return retreatUI(req);
      case 'siegeLoss': return siegeLossUI(req);
    }
    return null;
  }
  async function moveAction(req) {
    var g = S.g;
    var btns = [];
    if (req.canMuster) btns.push(btn('Reclutar', function () { S.pendingTap && S.pendingTap('__muster'); }, 'ok'));
    if (req.canMori) btns.push(btn('Sacrificar cartas (Mōri)', function () { S.pendingTap && S.pendingTap('__mori'); }, 'ok'));
    btns.push(btn('Terminar movimiento', function () { S.pendingTap && S.pendingTap('__end'); }, 'sec'));
    var txt = 'Toca un grupo para moverlo (' + (req.stacksLeft > 100 ? 'todos' : 'quedan ' + req.stacksLeft) + ')';
    return new Promise(function (resolve) {
      function fin(v) { S.pendingTap = null; setTargets(null); bar(null); resolve(v); }
      setTargets(req.stacks); bar(txt, btns);
      S.pendingTap = function (id) {
        if (id === '__muster') fin({ a: 'muster' }); else if (id === '__mori') fin({ a: 'mori' }); else if (id === '__end') fin({ a: 'end' });
        else if (req.stacks.indexOf(id) >= 0) fin({ a: 'stack', loc: id }); else showLocInfo(id);
      };
    });
  }
  async function moveGroup(req) {
    var g = S.g, s = req.side, src = req.loc;
    focusOn(src);
    var sel = await pickPieces(req.available, { title: 'Mover desde ' + LOCS[src].name, sub: 'Elige los bloques del grupo', min: 1, max: req.available.length, multi: true, all: true, cancel: 'Terminar con este grupo', force: true });
    if (!sel) return { a: 'endStack' };
    var path = [], drops = [], forks = [], force = null, remaining = sel.slice(), hide = false;
    function segUsedByPlan(a, b) { var k = ekey(a, b), p = src, hit = false; path.forEach(function (x) { if (ekey(p, x) === k) hit = true; p = x; }); forks.forEach(function (f) { var q = path[f.at]; f.path.forEach(function (x) { if (ekey(q, x) === k) hit = true; q = x; }); }); return hit; }
    for (;;) {
      var last = path.length ? path[path.length - 1] : src;
      var plan = { src: src, blocks: sel, path: path, force: force, drops: drops, forks: forks };
      var err = path.length ? g.validateMove(s, plan) : 'Elige el destino';
      var nb = ADJ[last].filter(function (a) { return !g.usedSeg[ekey(last, a)] && !segUsedByPlan(last, a) && path.indexOf(a) < 0 && a !== src; });
      var res = await new Promise(function (resolve) {
        var bs = [];
        if (path.length && !err) bs.push(btn('✔ Mover', function () { fin({ ok: 1 }); }, 'ok'));
        if (path.length) bs.push(btn('Quitar último tramo', function () { fin({ undo: 1 }); }, 'sec'));
        if (path.length && remaining.length > 1 && !force) bs.push(btn('Dejar bloques aquí', function () { fin({ drop: 1 }); }, 'sec'));
        if (path.length && remaining.length > 1 && !force) bs.push(btn('Bifurcar aquí (parte sigue por otro camino)', function () { fin({ fork: 1 }); }, 'sec'));
        if (!force && g.hand[s].length) bs.push(btn('Marcha forzada (+1, 1 carta)', function () { fin({ force: 1 }); }, 'sec'));
        else if (force) bs.push(btn('Cancelar marcha forzada', function () { fin({ unforce: 1 }); }, 'sec'));
        if (req.hideOK) bs.push(btn(hide ? 'Liderazgo: castillo/capital (líder oculto) ✔' : 'Liderazgo: usar el líder (se revela solo si hace falta)', function () { fin({ hideT: 1 }); }, 'sec'));
        bs.push(btn('Cancelar', function () { fin({ cancel: 1 }); }, 'sec'));
        function fin(v) { S.pendingTap = null; setTargets(null); setPath(null); bar(null); resolve(v); }
        setTargets(nb.concat(path.length && !err ? [] : [])); setPath(src, path);
        var lead = g.hasLeadership(s, src);
        bar('<b>' + sel.length + ' bloque(s)</b> · tramos: ' + path.length + (lead ? ' · liderazgo +1' : '') + (force ? ' · marcha forzada' : '') + (path.length && err ? '<br><span class="err">' + err + '</span>' : '') + '<br>Toca el siguiente destino', bs);
        S.pendingTap = function (id) { if (nb.indexOf(id) >= 0) fin({ step: id }); else showLocInfo(id); };
      });
      if (res.step) { path.push(res.step); }
      else if (res.undo) { path.pop(); drops = drops.filter(function (d) { return d.at < path.length; }); forks = forks.filter(function (f) { return f.at < path.length; }); remaining = sel.filter(function (id) { return !drops.some(function (d) { return d.ids.indexOf(id) >= 0; }) && !forks.some(function (f) { return f.ids.indexOf(id) >= 0; }); }); }
      else if (res.hideT) hide = !hide;
      else if (res.cancel) return { a: 'redo' };
      else if (res.force) {
        var cs = await pickCards(g.hand[s], { title: 'Marcha forzada: paga 1 carta', min: 1, max: 1 }); if (cs) force = cs[0];
      } else if (res.unforce) force = null;
      else if (res.drop) {
        var dl = await pickPieces(remaining, { title: 'Bloques que se quedan en ' + LOCS[last].name, min: 1, max: remaining.length - 1, multi: true, cancel: 'Cancelar' });
        if (dl) { drops.push({ at: path.length - 1, ids: dl }); remaining = remaining.filter(function (id) { return dl.indexOf(id) < 0; }); }
      } else if (res.fork) {
        var fl = await pickPieces(remaining, { title: 'Bloques que siguen por otro camino desde ' + LOCS[last].name, min: 1, max: remaining.length - 1, multi: true, cancel: 'Cancelar' });
        if (fl) {
          var fat = path.length - 1, fpath = [], fdone = false;
          while (!fdone) {
            var fcur = fpath.length ? fpath[fpath.length - 1] : path[fat];
            var fplan = { src: src, blocks: sel, path: path, force: force, drops: drops, forks: forks.concat([{ at: fat, ids: fl, path: fpath }]) };
            var ferr = fpath.length ? g.validateMove(s, fplan) : 'Elige el destino de la rama';
            var nb2 = ADJ[fcur].filter(function (a) { return !g.usedSeg[ekey(fcur, a)] && !segUsedByPlan(fcur, a) && a !== src && fpath.indexOf(a) < 0 && !(fpath.length === 0 && a === path[fat]); });
            var fr = await new Promise(function (resolve) {
              var fb = [];
              if (fpath.length && !ferr) fb.push(btn('✔ Rama lista', function () { fin2({ ok: 1 }); }, 'ok'));
              if (fpath.length) fb.push(btn('Quitar último tramo', function () { fin2({ undo: 1 }); }, 'sec'));
              fb.push(btn('Cancelar rama', function () { fin2({ cancel: 1 }); }, 'sec'));
              function fin2(v) { S.pendingTap = null; setTargets(null); setPath(null); bar(null); resolve(v); }
              setTargets(nb2); setPath(src, path.slice(0, fat + 1).concat(fpath));
              bar('<b>Rama de ' + fl.length + ' bloque(s)</b> desde ' + LOCS[path[fat]].name + ' · tramos: ' + fpath.length + (fpath.length && ferr ? '<br><span class="err">' + ferr + '</span>' : '') + '<br>Toca el destino de la rama', fb);
              S.pendingTap = function (id) { if (nb2.indexOf(id) >= 0) fin2({ step: id }); else showLocInfo(id); };
            });
            if (fr.step) fpath.push(fr.step); else if (fr.undo) fpath.pop(); else if (fr.cancel) fdone = true; else if (fr.ok) { forks.push({ at: fat, ids: fl, path: fpath }); remaining = remaining.filter(function (id) { return fl.indexOf(id) < 0; }); fdone = true; }
          }
        }
      } else if (res.ok) {
        S.lastGroup = true; return { blocks: sel, path: path, force: force, drops: drops, forks: forks.length ? forks : undefined, hide: hide && req.hideOK ? true : undefined };
      }
    }
  }
  async function musterUI(req) {
    var g = S.g, opts = req.options;
    return modal('Reclutar', function (body, done) {
      body.appendChild(el('p', 'sub', 'Opción A: todos los bloques de un daimyo (se muestran) a un lugar con su mon. Opción B: un solo bloque de cualquier daimyo a un lugar de reclutamiento amigo.'));
      var byLoc = {}; opts.forEach(function (o) { (byLoc[o.loc] = byLoc[o.loc] || []).push(o); });
      Object.keys(byLoc).forEach(function (loc) {
        body.appendChild(el('h4', '', LOCS[loc].name));
        var bl = byLoc[loc].filter(function (o) { return o.mode === 'A'; });
        bl.forEach(function (o) { var r = el('div', 'orow'); r.appendChild(el('span', 'ol', 'A · ' + o.clan + ' (' + o.blocks.length + ')')); var pr = el('div', 'pcs'); o.blocks.forEach(function (i) { pr.appendChild(pieceImg(i)); }); r.appendChild(pr); r.appendChild(btn('Elegir', function () { done({ mode: 'A', clan: o.clan, loc: loc }); })); body.appendChild(r); });
        var bb = byLoc[loc].filter(function (o) { return o.mode === 'B'; });
        if (bb.length) { var r2 = el('div', 'orow'); r2.appendChild(el('span', 'ol', 'B · un bloque')); body.appendChild(r2); var pr2 = el('div', 'prow'); bb.forEach(function (o) { var c = el('div', 'pcell'); c.appendChild(pieceImg(o.block)); c.appendChild(btn('Elegir', function () { done({ mode: 'B', block: o.block, loc: loc }); })); pr2.appendChild(c); }); body.appendChild(pr2); }
      });
      body.appendChild(btn('No reclutar', function () { done(null); }, 'sec'));
    }, { wide: true });
  }

  /* ---- batalla ---- */
  function battlePanel(req, extra) {
    var g = S.g, st = req.st, h = S.human;
    var box = el('div', 'bp');
    [0, 1].forEach(function (s) {
      var col = el('div', 'bcol'); col.appendChild(el('div', 'bh s' + s, NAMES[s] + (st.att === s ? ' (atacante)' : ' (defensor)') + (s === h ? ' · tú' : '') + ' — Impacto ' + st.total[s]));
      var r = el('div', 'pcs'); st.table[s].forEach(function (rec) { var d = pieceImg(rec.block.id); d.title += ' · impacto ' + rec.impact; d.appendChild(el('span', 'imp', '+' + rec.impact)); r.appendChild(d); }); col.appendChild(r);
      box.appendChild(col);
    });
    return box;
  }
  async function deployUI(req) {
    var g = S.g, st = req.st, s = req.side, o = req.options;
    focusOn(st.loc);
    for (;;) {
      var r = await modal((req.siege ? 'Asedio' : 'Batalla') + ' en ' + LOCS[st.loc].name, function (body, done) {
        body.appendChild(battlePanel(req));
        body.appendChild(el('p', 'sub', 'Eres ' + (st.att === s ? 'el atacante' : 'el defensor') + '. Impacto: ' + st.total[s] + ' (tú) frente a ' + st.total[O(s)] + ' (rival). Cartas del rival: ' + g.hand[O(s)].length + '.')); (function () { var mine = Math.floor(st.total[O(s)] / 7), theirs = Math.floor(st.total[s] / 7); var win = st.total[s] > st.total[O(s)] || (st.total[s] === st.total[O(s)] && st.att !== s); if (!req.siege) { if (win) theirs += 1; else mine += 1; } body.appendChild(el('p', 'sub', '🔮 Si terminara ahora: ' + (win ? 'ganarías' : 'perderías') + ' · bajas tuyas: ' + (req.siege ? 0 : mine) + ' · bajas del rival: ' + (req.siege ? theirs : theirs) + (req.siege ? ' (en un asedio solo pierde el defensor)' : ' (la batalla se decide también si el rival sigue desplegando)') + '.')); })();
        if (o.leaders.length) { body.appendChild(el('h4', '', 'Líderes (despliegue gratuito)')); var row = el('div', 'prow'); o.leaders.forEach(function (id) { var c = el('div', 'pcell'); c.appendChild(pieceImg(id)); c.appendChild(btn('Desplegar', function () { done({ act: 'leader', block: id }); })); row.appendChild(c); }); body.appendChild(row); }
        body.appendChild(el('h4', '', 'Tus cartas (toca para jugar)'));
        var cr = el('div', 'crow'); g.hand[s].forEach(function (c) {
          var cand = o.cards.filter(function (x) { return x.card === c.uid; })[0]; var w = el('div', 'cwrap' + (cand ? '' : ' dim')); w.appendChild(cardEl(c));
          if (cand) dtap(w, function () { done({ pickCard: cand }); }, function () { zoomCard(c); }, true); else dtap(w, null, function () { zoomCard(c); }); cr.appendChild(w);
        }); body.appendChild(cr);
        body.appendChild(btn(req.siege ? 'Terminar asedio' : 'Terminar despliegue', function () { done({ act: 'finish' }); }, 'sec'));
      }, { wide: true });
      if (r.act) return r;
      var cand = r.pickCard, double = g.cards[cand.card].type === 'double';
      var ids = await pickPieces(cand.blocks, { title: 'Elige el/los bloque(s) para ' + cardName(g.cards[cand.card]), min: 1, max: double ? 2 : 1, multi: double, cancel: 'Volver', force: true });
      if (ids) return { act: 'card', card: cand.card, blocks: ids };
    }
  }
  async function lcUI(req) {
    var g = S.g, c = g.cards[req.lcCards[0]];
    var res = await modal('Desafío de Lealtad', function (body, done) {
      body.appendChild(el('p', '', NAMES[req.deployer] + ' despliega ' + req.blocks.map(bn).join(' + ') + '. ¿Juegas Desafío de Lealtad? Si no puede refutarlo con otra carta capaz, los bloques pasan a tu bando hasta el final de la batalla.'));
      body.appendChild(cardEl(c, 'big')); body.appendChild(btn('Jugar Desafío de Lealtad', function () { done(c.uid); }, 'ok')); body.appendChild(btn('No jugar', function () { done(null); }, 'sec'));
    });
    return res;
  }
  async function refuteUI(req) {
    var g = S.g;
    var r = await pickCards(req.options.map(function (u) { return g.cards[u]; }), { title: 'Desafío de Lealtad contra tus bloques', sub: 'Puedes refutarlo mostrando otra carta capaz de desplegarlos (vuelve a tu mano).', min: 0, max: 1, okText: 'Refutar con la carta elegida' });
    return r && r.length ? r[0] : null;
  }
  async function lossesUI(req) {
    var g = S.g, p = req.pick;
    var forced = req.forced.length ? 'Bajas obligatorias (primero los desertores, luego los desplegados): ' + req.forced.map(bn).join(', ') + '. ' : '';
    var r = await pickPieces(p.from, { title: 'Elige ' + p.k + ' baja(s) en ' + LOCS[req.loc].name, sub: forced, min: p.k, max: p.k, multi: true });
    return r;
  }
  async function retreatUI(req) {
    var g = S.g, locs = req.options.filter(function (o) { return o.to !== 'castle'; }).map(function (o) { return o.to; });
    var hasCastle = req.options.some(function (o) { return o.to === 'castle'; });
    var btns = hasCastle ? [{ t: 'Quedarse en el castillo (máx. 2)', v: '__castle', cls: 'ok' }] : [];
    focusOn(req.loc);
    var c = await pickLoc(locs, 'Retirada: elige destino para ' + req.blocks.length + ' bloque(s) desde ' + LOCS[req.loc].name, btns);
    if (c === '__castle') {
      var st = await pickPieces(req.blocks, { title: 'Bloques que se quedan en el castillo', sub: 'Hasta 2; el resto se retira como grupo.', min: 1, max: Math.min(2, req.blocks.length), multi: true });
      return { to: 'castle', stay: st || req.blocks.slice(0, 2) };
    }
    return { to: c };
  }
  async function siegeLossUI(req) {
    var g = S.g;
    return modal('Asedio: elige una baja', function (body, done) {
      body.appendChild(el('p', 'sub', 'El impacto del asedio mata un bloque o disco de tu elección (Hideyori debe ser el último).'));
      var row = el('div', 'prow');
      req.options.forEach(function (o) {
        var c = el('div', 'pcell');
        if (o.t === 'block') c.appendChild(pieceImg(o.id)); else c.appendChild(el('div', 'pimg disk', o.id === 'hideyori' ? '秀' : '真'));
        c.appendChild(el('div', 'pl', o.t === 'block' ? bn(o.id) : (o.id === 'hideyori' ? 'Disco Hideyori' : 'Disco Sanada')));
        c.appendChild(btn('Elegir', function () { done(o); })); row.appendChild(c);
      }); body.appendChild(row);
    }, { wide: true });
  }

  /* ================= bucle de partida ================= */
  async function runGame(replayResp) {
    var g = S.g, id = ++S.runId; S.it = g.run(); var x = S.it.next(); var evSeen = 0; var rp = replayResp ? replayResp.slice() : null;
    S.segs = []; S.waitHuman = false; updateTools();
    while (!x.done) {
      if (id !== S.runId) return;
      while (evSeen < g.events.length) logEv(g.events[evSeen++]);
      var req = x.value, resp, isAI = false, evB = g.events.length;
      var meta = { kind: req.kind, side: req.side, active: g.active, ev0: evB };
      // segmentos de turno (para repetir el turno del rival)
      var key = g.week + g.turn + ':' + g.active, ls = S.segs[S.segs.length - 1];
      if (!ls || ls.key !== key) { if (ls) ls.to = S.resp.length; S.segs.push({ key: key, active: g.active, from: S.resp.length, to: null, ai: 0 }); ls = S.segs[S.segs.length - 1]; if (g.active === O(S.human) && !(rp && rp.length)) hlClear(); }
      if (rp && rp.length) { resp = rp.shift().r; if (!rp.length) rp = null; }
      else {
        rp = null;
        if (req.side === S.human || req.kind === 'announce') {
          if (req.kind !== 'announce') { cam.goal = null; caption(null); }
          renderHud(); S.waitHuman = req.kind !== 'announce'; updateTools();
          do {
            resp = await ask(req); if (id !== S.runId) return;
            if (S.confirmOn && !S.replaying && resp && resp.a !== 'redo' && needsConfirm(req)) { var okc = await confirmSummary(req, resp); if (id !== S.runId) return; if (!okc) resp = { a: 'redo' }; }
          } while (resp && resp.a === 'redo');
          if (req.kind === 'moveGroup' || req.kind === 'muster' || req.kind === 'combatPick') hlClear();
          S.waitHuman = false; updateTools();
          if (S.online && req.kind !== 'announce') { S.online.n++; S.online.send({ n: S.online.n, r: resp }); }
        } else if (S.online) {
          S.online.n++; renderHud(); caption('Esperando la jugada de tu rival…'); resp = await S.online.recv(S.online.n); caption(null); if (id !== S.runId) return; if (resp === undefined) return;
        } else { resp = S.agent.decide(g, req); isAI = true; }
      }
      if (req.side !== S.human && req.kind !== 'announce') ls.ai++;
      S.resp.push({ r: resp, kind: meta.kind, side: meta.side, active: meta.active, ev0: meta.ev0 }); saveGame();
      x = S.it.next(resp);
      queueSlides(g.events.slice(evB));
      if ((isAI || (S.online && req.side !== S.human && req.kind !== 'announce')) && !S.fast) { await aiShow(evB); if (id !== S.runId) return; }
    }
    if (S.segs.length) S.segs[S.segs.length - 1].to = S.resp.length;
    while (evSeen < g.events.length) logEv(g.events[evSeen++]);
    caption(null); renderHud(); S.over = true; updateTools(); endGame();
  }

  /* ================= resaltado de las acciones del rival ================= */
  function hlEmpty() { return { src: {}, pass: {}, dst: {}, fight: {}, ids: {}, paths: [], texts: [] }; }
  function hlClear() { S.hl = hlEmpty(); hlRender(); }
  function hlAdd(evs, texts) {
    if (!S.hl) S.hl = hlEmpty(); var H = S.hl, rv = O(S.human);
    evs.forEach(function (e) {
      switch (e.t) {
        case 'moveStart': if (e.side !== rv) return; H.src[e.src] = 1; e.path.forEach(function (l, i) { if (i < e.path.length - 1) H.pass[l] = 1; else H.dst[l] = 1; }); H.paths.push([e.src].concat(e.path)); e.ids.forEach(function (i) { H.ids[i] = 1; }); break;
        case 'muster': if (e.side !== rv) return; H.dst[e.loc] = 1; (e.ids || []).forEach(function (i) { H.ids[i] = 1; }); break;
        case 'retreat': if (e.side !== rv) return; H.src[e.from] = 1; H.dst[e.to] = 1; H.paths.push([e.from, e.to]); (e.ids || []).forEach(function (i) { H.ids[i] = 1; }); break;
        case 'combatDeclared': if (e.att !== rv) return; H.fight[e.loc] = 1; break;
        case 'overrun': if (e.side !== rv) return; H.fight[e.loc] = 1; break;
      }
    });
    (texts || []).forEach(function (t) { if (H.texts.indexOf(t) < 0) H.texts.push(t); }); if (H.texts.length > 7) H.texts = H.texts.slice(-7);
    hlRender();
  }
  function hlRender() {
    if (!hlGroup) return; while (hlGroup.children.length) hlGroup.remove(hlGroup.children[0]);
    Object.keys(S.pieces || {}).forEach(function (k) { var m = S.pieces[k]; if (m.userData.glow) { m.remove(m.userData.glow); m.userData.glow = null; } });
    var H = S.hl, box = $('rlast'); if (!H || (!H.paths.length && !Object.keys(H.fight).length && !Object.keys(H.dst).length)) { if (box) box.style.display = 'none'; return; }
    var mk = function (geo, col, op) { return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: op, depthWrite: false })); };
    var at = function (id) { var l = LOCS[id]; return { x: wx(l.x), z: wz(l.y) }; };
    Object.keys(H.src).forEach(function (id) { var m = mk(new THREE.RingGeometry(0.95, 1.1, 32), 0xffd24a, 0.95); m.rotation.x = -Math.PI / 2; var p = at(id); m.position.set(p.x, 0.14, p.z); hlGroup.add(m); });
    Object.keys(H.pass).forEach(function (id) { var m = mk(new THREE.CircleGeometry(0.3, 20), 0xff9a1a, 0.9); m.rotation.x = -Math.PI / 2; var p = at(id); m.position.set(p.x, 0.15, p.z); hlGroup.add(m); });
    Object.keys(H.dst).forEach(function (id) { var m = mk(new THREE.RingGeometry(1.12, 1.42, 32), 0xff5a1a, 0.95); m.rotation.x = -Math.PI / 2; var p = at(id); m.position.set(p.x, 0.16, p.z); m.userData.pulse = 1; hlGroup.add(m); });
    Object.keys(H.fight).forEach(function (id) { var p = at(id); [1.5, 1.78].forEach(function (r, i) { var m = mk(new THREE.RingGeometry(r, r + 0.12, 32), 0xff2a2a, 0.9); m.rotation.x = -Math.PI / 2; m.position.set(p.x, 0.17, p.z); m.userData.pulse = 1; hlGroup.add(m); }); });
    H.paths.forEach(function (pth) {
      for (var i = 0; i < pth.length - 1; i++) {
        var a = at(pth[i]), b = at(pth[i + 1]), dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz); if (len < 0.1) continue;
        var m = mk(new THREE.PlaneGeometry(Math.max(0.1, len - 1.1), 0.2), 0xff7a1a, 0.85); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.atan2(dz, dx) * -1 + 0; m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, 0, 0); m.rotation.y = 0;
        var g2 = new THREE.Group(); g2.position.set((a.x + b.x) / 2, 0.18, (a.z + b.z) / 2); g2.rotation.y = -Math.atan2(dz, dx); m.position.set(0, 0, 0); g2.add(m);
        if (i === pth.length - 2) { var cone = mk(new THREE.ConeGeometry(0.34, 0.7, 3), 0xff5a1a, 0.95); cone.rotation.z = -Math.PI / 2; cone.rotation.x = Math.PI / 2; cone.position.set(len / 2 - 1.15, 0.05, 0); cone.rotation.set(Math.PI / 2, 0, -Math.PI / 2); g2.add(cone); }
        hlGroup.add(g2);
      }
    });
    Object.keys(H.ids).forEach(function (bid) { var m = S.pieces[bid]; if (!m) return; var gl = new THREE.Mesh(new THREE.BoxGeometry(BW * 1.2, BH * 1.2, BT * 1.7), new THREE.MeshBasicMaterial({ color: 0xff9a1a, side: THREE.BackSide, transparent: true, opacity: 0.8, depthWrite: false })); m.add(gl); m.userData.glow = gl; });
    if (box) { box.innerHTML = '<div class="rlh"><b>Última jugada del rival</b><button id="rlx">✕</button></div>' + H.texts.map(function (t) { return '<div>' + t + '</div>'; }).join(''); box.style.display = 'block'; $('rlx').onclick = function (e) { e.stopPropagation(); hlClear(); }; }
  }
  function queueSlides(evs) { // las fichas recorren los nodos de la ruta (deslizamiento animado)
    if (S.fast || S.hidePieces) return;
    evs.forEach(function (e) {
      if (e.t !== 'moveStart' && e.t !== 'retreat') return;
      var path = e.t === 'moveStart' ? e.path : [e.to], drops = e.drops || [];
      (e.ids || []).forEach(function (id, i) {
        var m = S.pieces[id]; if (!m) return; var upto = path.length - 1;
        drops.forEach(function (d) { if (d.ids.indexOf(id) >= 0) upto = Math.min(upto, d.at); });
        var route = path.slice(0, upto + 1);
        (e.forks || []).forEach(function (f) { if (f.ids.indexOf(id) >= 0) route = path.slice(0, f.at + 1).concat(f.path); });
        m.userData.way = route.map(function (loc) { var l = LOCS[loc]; return new THREE.Vector3(wx(l.x) + (i % 3 - 1) * 0.25, BH / 2 + 0.5, wz(l.y) + Math.floor(i / 3) * 0.25); });
        m.userData.delay = performance.now() + i * 90;
      });
    });
  }
  /* ================= confirmar mis acciones (opcional) ================= */
  var CONFIRMA = { moveGroup: 1, muster: 1, combatPick: 1, castleChoice: 1, deploy: 1, lc: 1, losses: 1, retreat: 1, siegeLoss: 1, discardHalf: 1, bid: 1, first: 1, moveLevel: 1, redraw: 1, payCards: 1, moriSac: 1, moriPick: 1 };
  function needsConfirm(req) { return !!CONFIRMA[req.kind]; }
  function cardList(uids, req) { var pool = req.hand || S.g.hand[S.human]; return (uids || []).map(function (u) { var c = pool.filter(function (x) { return x.uid === u; })[0] || S.g.cards[u]; return c ? cardName(c) : 'carta'; }).join(', ') || 'ninguna'; }
  function describeResp(req, r) {
    var g = S.g, L = function (id) { return LOCS[id] ? LOCS[id].name : String(id); }, cn = function (u) { return g.cards[u] ? cardName(g.cards[u]) : 'carta'; };
    try {
      switch (req.kind) {
        case 'moveGroup': var t = 'Mover <b>' + r.blocks.map(bn).join(', ') + '</b> desde <b>' + L(req.loc) + '</b> por ' + r.path.map(L).join(' → '); if (r.force) t += '<br>Marcha forzada: pagas ' + cn(r.force); (r.forks || []).forEach(function (f) { t += '<br>Bifurcan en ' + L(r.path[f.at]) + ' hacia ' + f.path.map(L).join(' → ') + ': ' + f.ids.map(bn).join(', '); }); (r.drops || []).forEach(function (d) { t += '<br>Se quedan en ' + L(r.path[d.at]) + ': ' + d.ids.map(bn).join(', '); }); return t;
        case 'muster': return r ? 'Reclutar' + (r.loc ? ' en <b>' + L(r.loc) + '</b>' : '') + (r.block != null ? ': ' + bn(r.block) : '') + (r.blocks ? ': ' + r.blocks.map(bn).join(', ') : '') : 'No reclutar';
        case 'combatPick': return 'Declarar combate en <b>' + L(r) + '</b>';
        case 'castleChoice': return r === 'in' ? 'Combatir dentro del castillo (asedio)' : 'Combatir fuera del castillo';
        case 'deploy': if (r.act === 'finish') return req.st && req.st.siege ? 'Terminar el asedio' : 'Terminar el despliegue'; if (r.act === 'card') return 'Jugar la carta <b>' + cn(r.card) + '</b> y desplegar ' + (r.blocks || []).map(bn).join(', '); return 'Acción de despliegue';
        case 'lc': return r ? 'Jugar <b>' + cn(r) + '</b> (Desafío de Lealtad)' : 'No jugar Desafío de Lealtad';
        case 'retreat': return r.to === 'castle' ? 'Retirarse al castillo (se quedan: ' + (r.stay || []).map(bn).join(', ') + ')' : 'Retirarse a <b>' + L(r.to) + '</b>';
        case 'losses': return 'Bajas: <b>' + (Array.isArray(r) ? r.map(bn).join(', ') : '') + '</b>';
        case 'siegeLoss': return 'Pierdes: <b>' + (r.t === 'block' ? bn(r.id) : r.id === 'hideyori' ? 'disco de Hideyori' : 'disco de Sanada') + '</b>';
        case 'discardHalf': case 'redraw': case 'payCards': case 'moriSac': return (req.kind === 'payCards' ? 'Pagar: ' : req.kind === 'moriSac' ? 'Sacrificar: ' : 'Descartar: ') + '<b>' + cardList(r, req) + '</b>';
        case 'bid': return 'Pujar con <b>' + cardList([r], req) + '</b>';
        case 'first': return r === S.human ? 'Mover primero' : 'Que mueva primero el rival';
        case 'moveLevel': return 'Nivel de movimiento: <b>' + ({ none: 'ninguno', minimal: 'mínimo', limited: 'limitado', total: 'total' }[r] || r) + '</b>';
        case 'moriPick': return 'Bloque Mōri que llega a Osaka: <b>' + bn(r) + '</b>';
      }
    } catch (e) { }
    return 'Confirmar esta decisión';
  }
  function confirmSummary(req, resp) {
    return modal('Confirmar acción', function (body, done) {
      body.appendChild(el('p', '', describeResp(req, resp)));
      body.appendChild(btn('Confirmar', function () { done(true); }, 'ok'));
      body.appendChild(btn('Cancelar', function () { done(false); }, 'sec'));
    }, { noTools: true });
  }
  /* ---- guía visual del turno de la IA (cámara + texto + ruta) y repetición ---- */
  function caption(html) { var c = $('cap'); if (!html) { c.style.display = 'none'; return; } c.innerHTML = html; c.style.display = 'block'; }
  function focusOf(g, evs) { // devuelve {loc,path,src,delay,html} del acontecimiento más relevante de la acción
    var best = null, texts = [];
    evs.forEach(function (e) {
      if (e.t === 'combatDeclared' || e.t === 'battleStart' || e.t === 'siegeStart') S.focusLoc = e.loc;
      var t = fmt(e); if (t && e.t !== 'week' && e.t !== 'turn') texts.push(t);
      var f = null;
      switch (e.t) {
        case 'moveStart': f = { loc: e.path[e.path.length - 1], src: e.src, path: e.path, delay: 1500, d: 22 + 3 * e.path.length, pr: 5 }; break;
        case 'muster': f = { loc: e.loc, delay: 1200, d: 20, pr: 4 }; break;
        case 'combatDeclared': f = { loc: e.loc, delay: 1300, d: 18, pr: 6 }; break;
        case 'deploy': case 'declareDone': case 'lcPlayed': case 'defect': case 'loyal': f = S.focusLoc ? { loc: S.focusLoc, delay: 1500, d: 17, pr: 6 } : null; break;
        case 'losses': case 'siegeImpact': f = { loc: e.loc || S.focusLoc, delay: 1500, d: 17, pr: 6 }; break;
        case 'retreat': f = { loc: e.to, src: e.from, path: [e.to], delay: 1400, d: 22, pr: 5 }; break;
        case 'castleFalls': f = { loc: e.loc, delay: 1500, d: 18, pr: 7 }; break;
        case 'overrun': f = { loc: e.loc, delay: 1200, d: 20, pr: 5 }; break;
        case 'cube': f = { loc: e.loc, delay: 800, d: 22, pr: 2 }; break;
        case 'moriArrive': f = { loc: 'osaka', delay: 1200, d: 20, pr: 4 }; break;
      }
      if (f && f.loc && LOCS[f.loc] && (!best || f.pr >= best.pr)) best = f;
    });
    var html = texts.slice(-3).join('<br>');
    if (!best) return html ? { delay: 600, html: html } : null;
    best.html = html; return best;
  }
  function goalFor(f) {
    var l = LOCS[f.loc], x = wx(l.x), z = wz(l.y);
    if (f.src) { var s0 = LOCS[f.src]; x = (x + wx(s0.x)) / 2; z = (z + wz(s0.y)) / 2; }
    return { x: x, z: z, d: Math.max(14, Math.min(cam.dist > 40 ? 40 : 60, f.d + (window.innerWidth < window.innerHeight ? 12 : 0))) };
  }
  async function aiShow(evB) {
    var g = S.g, evs = g.events.slice(evB); renderHud();
    var f = focusOf(g, evs);
    hlAdd(evs, evs.map(fmt).filter(function (t) { return t; }));
    S.aiBusy = true;
    if (f) {
      caption(f.html);
      if (S.camAuto && f.loc) cam.goal = goalFor(f);
      if (f.src) setPath(f.src, f.path);
    }
    await sleep((f ? f.delay : 350) * S.speed); setPath(null); S.aiBusy = false;
  }
  function snapPieces() { Object.keys(S.pieces).forEach(function (k) { var m = S.pieces[k]; m.userData.way = null; m.position.copy(m.userData.tp); }); Object.keys(S.disks).forEach(function (k) { var m = S.disks[k]; m.position.copy(m.userData.tp); }); }
  function lastRivalSeg() {
    for (var i = S.segs.length - 1; i >= 0; i--) { var q = S.segs[i]; if (q.active === O(S.human) && q.ai > 0) return { from: q.from, to: q.to == null ? S.resp.length : q.to }; }
    return null;
  }
  async function replayRival() {
    if (S.replaying || !S.g || !S.waitHuman) return;
    var seg = lastRivalSeg(); if (!seg) { toast('Todavía no hay un turno del rival que repetir.'); return; }
    var sp = await choice('Repetir el turno del rival', 'Vuelve a ver lo que hizo el rival en su último turno.', [{ t: 'Velocidad normal (x1)', v: 1 }, { t: 'Media velocidad (x½)', v: 2 }, { t: 'Cancelar', v: 0 }]);
    if (!sp) return;
    var keepSpeed = S.speed; S.speed = sp; S.replaying = true; S.stopReplay = false;
    var real = S.g, saved = { x: cam.tx, z: cam.tz, d: cam.dist, rot: cam.rot, tilt: cam.ttilt };
    var hlSaved = S.hl; hlClear(); var hide = ['modals', 'actbar', 'hand', 'toast', 'rlast']; hide.forEach(function (k) { $(k).style.visibility = 'hidden'; }); ringGroup.visible = false;
    var rp = $('rp'); rp.innerHTML = ''; rp.style.display = 'flex'; var lab = el('span', '', '⟲ Repetición del turno del rival'); rp.appendChild(lab);
    var bsp = btn(S.speed === 1 ? 'x1' : 'x½', function () { S.speed = S.speed === 1 ? 2 : 1; bsp.textContent = S.speed === 1 ? 'x1' : 'x½'; }, 'sec'); rp.appendChild(bsp);
    rp.appendChild(btn('■ Parar', function () { S.stopReplay = true; }, 'ok'));
    try {
      var g2 = new G(S.seed, { announce: true, humanSide: S.human }), it = g2.run(), x = it.next(), i = 0;
      while (!x.done && i < seg.from) { x = it.next(S.resp[i++].r); }
      S.g = g2; S.focusLoc = null; layout(); snapPieces(); cam.goal = null;
      while (!x.done && i < seg.to && !S.stopReplay) {
        var req = x.value, evB = g2.events.length; x = it.next(S.resp[i++].r);
        if (req.kind === 'announce') continue;
        queueSlides(g2.events.slice(evB)); layout(); var f = focusOf(g2, g2.events.slice(evB));
        if (f) { caption(f.html); if (f.loc) cam.goal = goalFor(f); if (f.src) setPath(f.src, f.path); }
        await sleep((f ? f.delay : 250) * S.speed); setPath(null);
      }
    } catch (e) { }
    S.g = real; caption(null); setPath(null); layout(); snapPieces(); S.hl = hlSaved; hlRender();
    cam.goal = { x: saved.x, z: saved.z, d: saved.d }; setTimeout(function () { cam.goal = null; }, 1200);
    hide.forEach(function (k) { $(k).style.visibility = ''; }); ringGroup.visible = true; rp.style.display = 'none'; S.replaying = false; S.speed = keepSpeed; renderHud(); updateTools();
  }
  /* ---- deshacer dentro de tu turno ---- */
  var BARRERA = { redraw: 1, replenish: 1, reinforce: 1, reshuffle: 1, moriArrive: 1, bid: 1, battleStart: 1, siegeStart: 1, turn: 1, week: 1, discardHalf: 1 };
  function undoTarget() {
    var g = S.g, R = S.resp; if (!g) return { i: -1, why: '' };
    for (var i = R.length - 1; i >= 0; i--) {
      var e = R[i]; if (e.kind === 'announce') continue;
      if (e.side !== S.human) return { i: -1, why: 'El rival ya ha actuado después de tu última acción: no se puede deshacer.' };
      for (var k = e.ev0; k < g.events.length; k++) if (BARRERA[g.events[k].t]) return { i: -1, why: 'Después de esa acción hubo un resultado aleatorio (robo de cartas o bloques, o información que se revela): deshacerla podría dar al rival un resultado distinto. No se puede deshacer más.' };
      return { i: i };
    }
    return { i: -1, why: 'Todavía no has hecho ninguna acción que se pueda deshacer.' };
  }
  function doUndo() {
    if (S.online) { toast('Deshacer no está disponible en partidas online.'); return; }
    if (!S.waitHuman || S.replaying) return;
    var t = undoTarget(); if (t.i < 0) { toast(t.why); return; }
    S.runId++; $('modals').innerHTML = ''; bar(null); setTargets(null); setPath(null); S.pendingTap = null; caption(null); cam.goal = null;
    var keep = S.resp.slice(0, t.i); S.resp = []; logLines = []; $('log').innerHTML = '';
    S.g = new G(S.seed, { announce: true, humanSide: S.human }); makePieces(); renderHud(); snapPieces();
    toast('Acción deshecha.'); runGame(keep);
  }
  window.__cam = cam; window.__undoTarget = function () { return undoTarget(); }; window.__doUndo = function () { doUndo(); };
  function toggleHide() { S.hidePieces = !S.hidePieces; $('bHide').style.opacity = S.hidePieces ? 0.55 : 1; $('bHide').textContent = S.hidePieces ? '◻' : '◼'; toast(S.hidePieces ? 'Mapa sin fichas. Pulsa otra vez para volver a verlas.' : 'Fichas visibles otra vez.'); }
  function updateTools() {
    var u = $('bUndo'), r = $('bReplay'); if (!u) return;
    var can = S.waitHuman && !S.replaying && !S.over; u.style.opacity = can && undoTarget().i >= 0 ? 1 : 0.4; r.style.opacity = can && lastRivalSeg() ? 1 : 0.4;
  }
  function setSpeedLabel() { var b = $('bSpeed'); if (b) b.textContent = S.speed === 1 ? 'x1' : 'x½'; try { localStorage.setItem('seki_speed', S.speed); } catch (e) { } }
  function readSaves() { try { var a = JSON.parse(localStorage.getItem('seki_saves') || '[]'); return Array.isArray(a) ? a.filter(function (x) { return x && x.v === 3; }) : []; } catch (e) { return []; } }
  function writeSaves(a) { try { localStorage.setItem('seki_saves', JSON.stringify(a.slice(0, 12))); } catch (e) { } }
  function saveGame() {
    if (S.online || !S.g || !S.saveId) return;
    var a = readSaves(), g = S.g, rec = { v: 3, id: S.saveId, seed: S.seed, human: S.human, level: S.level, resp: S.resp.map(function (e) { return e.r; }), t: Date.now(), wk: g.week, turn: g.turn, vp: [g.vp(0), g.vp(1)] };
    var i = a.findIndex(function (x) { return x.id === S.saveId; }); if (i >= 0) a.splice(i, 1); a.unshift(rec); writeSaves(a);
  }
  function deleteSave(id) { writeSaves(readSaves().filter(function (x) { return x.id !== id; })); }
  function endGame() {
    if (S.saveId) deleteSave(S.saveId);
    var g = S.g, win = g.winner === S.human;
    // autoaprendizaje online de la IA con la partida jugada
    if (!S.online) try { var R = (g.winner === O(S.human) ? 1 : -1) + 0.03 * (g.vp(O(S.human)) - g.vp(S.human)); S.pol.update(O(S.human), R); localStorage.setItem('seki_W6_' + S.level, JSON.stringify(S.pol.W)); } catch (e) { }
    modal(win ? '¡Victoria!' : 'Derrota', function (body, done) {
      body.appendChild(el('p', '', g.reason)); body.appendChild(el('p', '', 'La IA ' + AI.LEVELS[S.level].name + ' ha aprendido de esta partida y mejora para la próxima.'));
      body.appendChild(btn('Nueva partida', function () { done(); menu(); }, 'ok'));
    });
  }

  /* ================= menú ================= */
  function loadWeights(level) {
    var W = JSON.parse(JSON.stringify(LV[level].W));
    try { var s = localStorage.getItem('seki_W6_' + level); if (s) W = JSON.parse(s); } catch (e) { }
    return W;
  }
  window.__startGame = function (o) { return startGame(o); };
  function startGame(opts) {
    S.tutorial = !!opts.tutorial; S.human = opts.human; S.level = opts.level; S.seed = opts.seed; S.resp = []; S.over = false; logLines = []; $('log').innerHTML = ''; S.online = opts.online || null; S.hl = null; hlRender();
    S.saveId = opts.online ? null : (opts.saveId || String(Date.now()));
    var W = loadWeights(opts.level || 'medio');
    S.pol = new AI.Policy({ W: W, T: LV[opts.level || 'medio'].T, learn: true, lr: 0.02, bias: (window.SekiX && window.SekiX.bias && window.SekiX.bias()) || null }); S.agent = new AI.Agent(S.pol);
    S.g = new G(S.seed, { announce: true, humanSide: S.human });
    makePieces(); cam.tx = 0; cam.tz = 0; cam.dist = window.innerWidth < window.innerHeight ? 52 : 34; cam.rot = 0; cam.ttilt = 0.95;
    $('menu').style.display = 'none'; renderHud(); runGame(opts.replay || null);
  }
  /* ================= modo online (WebRTC directo, sin servidor de partida) ================= */
  function b64e(o) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))); }
  function b64d(t) { return JSON.parse(decodeURIComponent(escape(atob(t.replace(/\s+/g, ''))))); }
  function mkPeer() {
    var pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    var net = { pc: pc, dc: null, n: 0, inbox: {}, waiting: null, closed: false, onhello: null };
    net.send = function (o) { if (net.dc && net.dc.readyState === 'open') net.dc.send(JSON.stringify(o)); };
    net.recv = function (n) { return new Promise(function (res) { if (net.inbox[n] !== undefined) { var v = net.inbox[n]; delete net.inbox[n]; res(v); } else net.waiting = { n: n, res: res }; }); };
    net.bind = function (dc) {
      net.dc = dc;
      dc.onmessage = function (e) { var m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m.hello) { net.onhello && net.onhello(m.hello); return; } if (m.bye) { toast('El rival ha abandonado.'); return; } if (net.waiting && net.waiting.n === m.n) { var w = net.waiting; net.waiting = null; w.res(m.r); } else net.inbox[m.n] = m.r; };
      dc.onclose = function () { if (!net.closed && S.online === net && !S.over) { toast('Se ha perdido la conexión con el rival.'); caption('Conexión perdida. Vuelve al inicio desde ☰.'); } };
    };
    return net;
  }
  function iceDone(pc) { return new Promise(function (res) { if (pc.iceGatheringState === 'complete') return res(); var t = setTimeout(res, 4500); pc.addEventListener('icegatheringstatechange', function () { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } }); }); }
  function copyBox(label, text) {
    var d = el('div', 'code'); d.appendChild(el('div', 'sub', label)); var ta = el('textarea'); ta.value = text; ta.readOnly = true; ta.rows = 4; ta.onclick = function () { ta.select(); }; d.appendChild(ta);
    d.appendChild(btn('Copiar código', function () { ta.select(); try { navigator.clipboard.writeText(text); } catch (e) { document.execCommand('copy'); } toast('Código copiado.'); }, 'sec')); return d;
  }
  function pasteBox(label) { var d = el('div', 'code'); d.appendChild(el('div', 'sub', label)); var ta = el('textarea'); ta.rows = 4; ta.placeholder = 'Pega aquí el código'; d.appendChild(ta); d.ta = ta; return d; }
  function onlineMenu() {
    modal('Partida online', function (body, done) {
      body.appendChild(el('p', 'sub', 'Conexión directa entre los dos dispositivos (WebRTC), sin servidor de partida. Solo hay que pasarse un código una vez (por mensajería); después se juega en tiempo real. Ambos necesitáis la app abierta.'));
      body.appendChild(btn('Crear partida (soy el anfitrión)', function () { done(); hostFlow(); }, 'ok big'));
      body.appendChild(btn('Unirme con un código', function () { done(); guestFlow(); }, 'sec big'));
      body.appendChild(btn('Volver', function () { done(); }, 'sec'));
    }, { noTools: true });
  }
  function hostFlow() {
    var net = mkPeer(), side = 1;
    modal('Crear partida online', function (body, done) {
      var d = el('div', 'seg'); d.appendChild(el('div', 'sl', 'Tu bando')); var bs = [];
      [{ t: 'Tokugawa', v: 1 }, { t: 'Ishida', v: 0 }].forEach(function (it) { var b = btn(it.t, function () { bs.forEach(function (x) { x.classList.remove('sel'); }); b.classList.add('sel'); side = it.v; }, 'tog' + (it.v === 1 ? ' sel' : '')); bs.push(b); d.appendChild(b); }); body.appendChild(d);
      var area = el('div'); body.appendChild(area); var st = el('p', 'sub', 'Preparando el código…'); area.appendChild(st);
      net.bind(net.pc.createDataChannel('seki'));
      net.dc.onopen = function () { var seed = (Math.random() * 1e9) | 0; net.send({ hello: { seed: seed, host: side } }); done(); startOnline(net, seed, side); };
      net.pc.createOffer().then(function (o) { return net.pc.setLocalDescription(o); }).then(function () { return iceDone(net.pc); }).then(function () {
        area.innerHTML = ''; area.appendChild(copyBox('1) Envía este código a tu rival:', b64e(net.pc.localDescription)));
        var pb = pasteBox('2) Pega aquí el código de respuesta que te devuelva:'); area.appendChild(pb);
        area.appendChild(btn('Conectar', function () { try { net.pc.setRemoteDescription(b64d(pb.ta.value)).catch(function () { toast('Código no válido.'); }); } catch (e) { toast('Código no válido.'); } }, 'ok'));
      }).catch(function () { st.textContent = 'Este navegador no permite conexiones directas (WebRTC).'; });
      body.appendChild(btn('Cancelar', function () { net.closed = true; try { net.pc.close(); } catch (e) { } done(); }, 'sec'));
    }, { noTools: true });
  }
  function guestFlow() {
    var net = mkPeer();
    modal('Unirme a una partida', function (body, done) {
      var pb = pasteBox('1) Pega el código del anfitrión:'); body.appendChild(pb); var area = el('div'); body.appendChild(area);
      net.pc.ondatachannel = function (e) { net.bind(e.channel); };
      net.onhello = function (h) { done(); startOnline(net, h.seed, 1 - h.host); };
      body.appendChild(btn('Generar mi código de respuesta', function () {
        var off; try { off = b64d(pb.ta.value); } catch (e) { toast('Código no válido.'); return; } area.innerHTML = ''; area.appendChild(el('p', 'sub', 'Generando…'));
        net.pc.setRemoteDescription(off).then(function () { return net.pc.createAnswer(); }).then(function (a) { return net.pc.setLocalDescription(a); }).then(function () { return iceDone(net.pc); }).then(function () {
          area.innerHTML = ''; area.appendChild(copyBox('2) Devuelve este código al anfitrión; la partida empezará sola:', b64e(net.pc.localDescription)));
        }).catch(function () { area.innerHTML = ''; toast('Código no válido.'); });
      }, 'ok'));
      body.appendChild(btn('Cancelar', function () { net.closed = true; try { net.pc.close(); } catch (e) { } done(); }, 'sec'));
    }, { noTools: true });
  }
  function startOnline(net, seed, side) { net.n = 0; net.inbox = {}; net.waiting = null; startGame({ human: side, level: 'medio', seed: seed, online: net }); toast('¡Conectado! Juegas con ' + (side === 1 ? 'Tokugawa' : 'Ishida') + '.'); }
  function ago(t) { var m = Math.round((Date.now() - t) / 60000); if (m < 1) return 'ahora mismo'; if (m < 60) return 'hace ' + m + ' min'; var h = Math.round(m / 60); if (h < 24) return 'hace ' + h + ' h'; return 'hace ' + Math.round(h / 24) + ' d'; }
  function toggleBtn(label, get, set) { var b = btn('', function () { set(!get()); paint(); }, 'tog'); function paint() { b.textContent = label + ': ' + (get() ? 'Sí' : 'No'); b.classList.toggle('sel', !!get()); } paint(); return b; }
  function setConfirm(v) { S.confirmOn = v; try { localStorage.setItem('seki_confirm', v ? '1' : '0'); } catch (e) { } }
  function menu() {
    $('menu').style.display = 'flex'; $('menu').style.backgroundImage = 'linear-gradient(#1b1713d9,#1b1713f7),url(' + A.map + ')'; var m = $('menucard'); m.innerHTML = '';
    try { var old = JSON.parse(localStorage.getItem('seki_save') || 'null'); if (old && old.v === 3) { var a0 = readSaves(); a0.push({ v: 3, id: 'old', seed: old.seed, human: old.human, level: old.level, resp: (old.resp || []).map(function (e) { return e && e.r !== undefined ? e.r : e; }), t: Date.now(), wk: 0, turn: '' , vp: [0, 0] }); writeSaves(a0); } localStorage.removeItem('seki_save'); } catch (e) { }
    coverInit();
    var saves = readSaves(), svBox = el('div', 'svbox');
    if (saves.length) {
      svBox.appendChild(el('h4', '', 'Partidas guardadas'));
      saves.forEach(function (sv) {
        var row = el('div', 'srow'), info = el('div', 'sinfo', '<b>' + (sv.human === 1 ? 'Tokugawa' : 'Ishida') + '</b> vs IA ' + AI.LEVELS[sv.level].name + (sv.wk ? ' · Semana ' + sv.wk + ' · Turno ' + sv.turn : '') + '<br><small>' + (sv.wk ? 'PV ' + sv.vp[0] + ' – ' + sv.vp[1] + ' · ' : '') + ago(sv.t) + ' · ' + sv.resp.length + ' decisiones</small>');
        row.appendChild(info);
        row.appendChild(btn('Continuar', function () { S.fast = true; startGame({ human: sv.human, level: sv.level, seed: sv.seed, saveId: sv.id, replay: sv.resp.map(function (r) { return { r: r }; }) }); S.fast = false; }, 'ok'));
        row.appendChild(btn('🗑', function () { if (confirm('¿Borrar esta partida guardada?')) { deleteSave(sv.id); menu(); } }, 'sec'));
        svBox.appendChild(row);
      });
    }
    m.className = 'cozy';
    var side = 1, level = 'medio';
    function seg(name, items, init, cb) { var d = el('div', 'seg'); d.appendChild(el('div', 'sl', name)); var bs = []; items.forEach(function (it) { var b = btn(it.t, function () { bs.forEach(function (x) { x.classList.remove('sel'); }); b.classList.add('sel'); cb(it.v); }, 'tog' + (it.v === init ? ' sel' : '')); bs.push(b); d.appendChild(b); }); m.appendChild(d); }
    seg('Tu bando', [{ t: 'Tokugawa (negro)', v: 1 }, { t: 'Ishida (dorado)', v: 0 }], 1, function (v) { side = v; });
    seg('Dificultad de la IA', [{ t: 'Fácil', v: 'facil' }, { t: 'Medio', v: 'medio' }, { t: 'Difícil', v: 'dificil' }], 'medio', function (v) { level = v; });
    var st = btn('▶ Empezar la partida', function () { startGame({ human: side, level: level, seed: (Math.random() * 1e9) | 0 }); }, 'ok big start'); st.id = 'start'; m.appendChild(st);
    var d1 = el('details', 'fold'); d1.appendChild(el('summary', '', '🛠 Opciones de la partida'));
    d1.appendChild(toggleBtn('Confirmar mis acciones', function () { return S.confirmOn; }, setConfirm));
    d1.appendChild(btn('📄 Reglamento y hojas de ayuda (PDF)', function () { openDocs(); }, 'sec'));
    d1.appendChild(el('p', 'sub', 'La IA se entrena por autoaprendizaje (REINFORCE): sus decisiones opcionales salen de una política aprendida y sigue aprendiendo con cada partida tuya. Arrastra para mover el mapa, pellizca o rueda para el zoom, botón derecho para girar. Doble toque en una carta: zoom; doble toque en un lugar del mapa: todas sus unidades.'));
    m.appendChild(d1);
    var d2 = el('details', 'fold'); d2.appendChild(el('summary', '', '🌐 Jugar online')); d2.appendChild(btn('Jugar online contra otra persona (2 jugadores)', function () { onlineMenu(); }, 'sec big')); m.appendChild(d2);
    if (saves.length) m.appendChild(svBox);
  }
  /* ---- carátula: tablero con bloques Tokugawa (negro) e Ishida (dorado) girando, con las imágenes del propio juego ---- */
  var cov = null;
  function coverInit() {
    var menuEl = $('menu'); if (cov) { cov.on = true; return; }
    var cv = document.createElement('canvas'); cv.id = 'cover'; menuEl.insertBefore(cv, menuEl.firstChild);
    var sh = el('div', 'cv-shade'); menuEl.insertBefore(sh, cv.nextSibling);
    var tt = el('div', 'cv-title', '<div class="cv-eye">GMT · reglamento 2016</div><h1>SEKI<span>GAHARA</span></h1><div class="cv-sub">☕ La unificación de Japón · 1600</div>'); menuEl.insertBefore(tt, sh.nextSibling);
    var r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true }); r.setClearColor(0, 0);
    var sc = new THREE.Scene(), ca = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    sc.add(new THREE.HemisphereLight(0xffe7c2, 0x3a2a1a, 0.95)); var dl = new THREE.DirectionalLight(0xffb55e, 0.9); dl.position.set(4, 7, 3); sc.add(dl); var bl = new THREE.DirectionalLight(0x7fa3ff, 0.35); bl.position.set(-5, 3, -4); sc.add(bl);
    var grp = new THREE.Group(); sc.add(grp);
    var mapT = new THREE.TextureLoader().load(A.map);
    var disc = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.3, 0.18, 64), [new THREE.MeshLambertMaterial({ color: 0x6b5320 }), new THREE.MeshLambertMaterial({ map: mapT }), new THREE.MeshLambertMaterial({ color: 0x6b5320 })]); grp.add(disc);
    var rim = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.07, 12, 80), new THREE.MeshLambertMaterial({ color: 0xe3c447 })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.09; grp.add(rim);
    function kan(ch, bg, fg) { var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 128, 128); x.fillStyle = fg; x.font = 'bold 84px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 64, 70); return new THREE.CanvasTexture(c); }
    function block(px, pz, ry, dark, ch) {
      var col = dark ? 0x1d1a17 : 0xc9a22c, side = new THREE.MeshLambertMaterial({ color: col }), top = new THREE.MeshLambertMaterial({ map: dark ? kan(ch, '#1d1a17', '#e3c447') : kan(ch, '#c9a22c', '#241d12') });
      var m = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.34, 0.62), [side, side, top, side, side, side]); m.position.set(px, 0.27, pz); m.rotation.y = ry; grp.add(m); return m;
    }
    block(-1.5, -0.6, 0.3, true, '徳'); block(-0.7, 0.9, -0.2, true, '徳'); block(-1.9, 0.9, 0.5, true, '家');
    block(1.5, 0.5, -0.4, false, '石'); block(0.6, -1.0, 0.25, false, '田'); block(1.8, -0.9, 0.6, false, '石');
    var t0 = performance.now(); cov = { on: true };
    function size() { var w = cv.clientWidth || 300, h = cv.clientHeight || 300; r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.setSize(w, h, false); ca.aspect = w / h; var far = Math.max(7.4, 4.1 / (0.344 * Math.min(ca.aspect, 1.7))); ca.position.set(0, far * 0.62, far); ca.lookAt(0, 0, 0); ca.updateProjectionMatrix(); }
    window.addEventListener('resize', size); size();
    (function loop() { requestAnimationFrame(loop); if ($('menu').style.display === 'none') return; var t = (performance.now() - t0) / 1000; grp.rotation.y = t * 0.18; grp.position.y = Math.sin(t * 0.8) * 0.04; if (cv.clientWidth !== r.domElement.width / (r.getPixelRatio()) && Math.abs(cv.clientWidth - r.domElement.width / r.getPixelRatio()) > 2) size(); r.render(sc, ca); })();
  }
  function gameMenu() {
    modal('Menú', function (body, done) {
      body.appendChild(toggleBtn('Confirmar mis acciones', function () { return S.confirmOn; }, setConfirm));
      body.appendChild(toggleBtn('Cámara guiada en el turno del rival', function () { return S.camAuto; }, function (v) { S.camAuto = v; try { localStorage.setItem('seki_cam', v ? '1' : '0'); } catch (e) { } $('bCam').style.opacity = v ? 1 : 0.45; if (!v) cam.goal = null; }));
      body.appendChild(btn('Velocidad de la IA / repetición: ' + (S.speed === 1 ? 'normal (x1)' : 'media (x½)'), function () { S.speed = S.speed === 1 ? 2 : 1; setSpeedLabel(); done(); gameMenu(); }, 'tog'));
      body.appendChild(btn('📄 Reglamento y hojas de ayuda (PDF)', function () { done(); openDocs(); }, 'sec'));
      body.appendChild(btn(S.online && !S.online.async ? 'Abandonar la partida online' : 'Guardar y volver al inicio', function () { var as = S.online && S.online.async; if (confirm(as ? '¿Volver al inicio? Tus jugadas se envían y la partida sigue en GitHub: podrás continuarla desde «Partidas asíncronas».' : S.online ? '¿Abandonar la partida online?' : '¿Volver al inicio? La partida queda guardada y podrás continuarla.')) { if (as) S.online.flush(false).then(function () { location.reload(); }, function () { location.reload(); }); else location.reload(); } }, 'sec'));
      body.appendChild(btn('Cerrar', function () { done(); }, 'ok'));
    }, { close: true, noTools: true });
  }
  function devClass() {
    var w = window.innerWidth, h = window.innerHeight, c = document.body.classList, land = w > h, short = Math.min(w, h);
    c.toggle('land', land); c.toggle('port', !land);
    c.toggle('phone', short < 600); c.toggle('tablet', short >= 600 && short < 900 && ('ontouchstart' in window || navigator.maxTouchPoints > 0)); c.toggle('desk', !(short < 600) && !(short < 900 && ('ontouchstart' in window || navigator.maxTouchPoints > 0)));
    if (S.g && !S.over && S.waitHuman && $('actbar').style.display !== 'none' && $('actbar')._bs) { /* recomponer barra al girar */ }
  }
  window.addEventListener('resize', devClass); window.addEventListener('orientationchange', function () { setTimeout(devClass, 200); });
  window.addEventListener('load', function () {
    devClass();
    initScene(); menu();
    $('bTilt').onclick = function () { cam.ttilt = cam.ttilt > 1.3 ? 0.95 : 1.5; };
    $('bReset').onclick = function () { cam.tx = 0; cam.tz = 0; cam.dist = window.innerWidth < window.innerHeight ? 52 : 34; cam.rot = 0; };
    $('bLog').onclick = function () { var l = $('log'); l.style.display = l.style.display === 'block' ? 'none' : 'block'; };
    $('bMenu').onclick = gameMenu;
    $('bRules').onclick = function () { rulesPopup(); };
    try { S.speed = +localStorage.getItem('seki_speed') === 2 ? 2 : 1; S.camAuto = localStorage.getItem('seki_cam') !== '0'; } catch (e) { }
    setSpeedLabel(); $('bCam').style.opacity = S.camAuto ? 1 : 0.45;
    $('bSpeed').onclick = function () { S.speed = S.speed === 1 ? 2 : 1; setSpeedLabel(); toast('Velocidad de las acciones de la IA: ' + (S.speed === 1 ? 'normal (x1)' : 'media velocidad (x½)')); };
    $('bCam').onclick = function () { S.camAuto = !S.camAuto; try { localStorage.setItem('seki_cam', S.camAuto ? '1' : '0'); } catch (e) { } $('bCam').style.opacity = S.camAuto ? 1 : 0.45; if (!S.camAuto) cam.goal = null; toast('Cámara guiada en el turno de la IA: ' + (S.camAuto ? 'activada' : 'desactivada')); };
    $('bUndo').onclick = doUndo; $('bReplay').onclick = replayRival; $('bDocs').onclick = openDocs;
    $('bHide').onclick = toggleHide;
    try { S.confirmOn = localStorage.getItem('seki_confirm') === '1'; } catch (e) { }
  });
  /* ================= visor de documentos (PDF) con desplegable y buscador ================= */
  function normT(t) { return String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ''); }
  function openDocs() {
    var DOCS = window.SEKI_DOCS || []; if (!DOCS.length) { toast('No hay documentos incluidos.'); return; }
    var ov = el('div', 'dv'), head = el('div', 'dvh'), sel = el('select', 'dvsel');
    DOCS.forEach(function (d, i) { var o = el('option', '', d.title); o.value = i; sel.appendChild(o); });
    var inp = el('input', 'dvin'); inp.type = 'search'; inp.placeholder = 'Buscar palabra o frase…'; inp.setAttribute('autocomplete', 'off'); inp.setAttribute('autocapitalize', 'off');
    var cnt = el('span', 'dvc', ''), cur = 0, zoom = 1, matches = [], mi = -1;
    var bPrev = btn('▲', function () { go(mi - 1); }, 'sec'), bNext = btn('▼', function () { go(mi + 1); }, 'sec');
    var bZm = btn('−', function () { zoom = Math.max(1, zoom - 0.25); render(); }, 'sec'), bZp = btn('+', function () { zoom = Math.min(3, zoom + 0.25); render(); }, 'sec');
    var bX = btn('✕', function () { document.body.removeChild(ov); }, 'sec');
    var r1 = el('div', 'dvr'), r2 = el('div', 'dvr'), chips = el('div', 'dvr chips');
    r1.appendChild(sel); r1.appendChild(bX); r2.appendChild(inp); r2.appendChild(bPrev); r2.appendChild(bNext); r2.appendChild(cnt); r2.appendChild(bZm); r2.appendChild(bZp);
    head.appendChild(r1); head.appendChild(r2); head.appendChild(chips); ov.appendChild(head);
    var sc = el('div', 'dvs'); ov.appendChild(sc); document.body.appendChild(ov);
    ['pointerdown', 'pointerup', 'wheel', 'keydown'].forEach(function (ev) { ov.addEventListener(ev, function (e) { e.stopPropagation(); }); });
    function tokens() { return inp.value.split(/\s+/).map(normT).filter(Boolean); }
    function findIn(doc, tk) {
      var out = [];
      doc.pages.forEach(function (p, pi) {
        var nw = p._n || (p._n = p.words.map(function (w) { return normT(w[4]); }));
        for (var i = 0; i < nw.length; i++) {
          var ok = true; for (var j = 0; j < tk.length; j++) { if (!nw[i + j] || nw[i + j].indexOf(tk[j]) < 0) { ok = false; break; } }
          if (ok) out.push({ page: pi, idx: i, n: tk.length });
        }
      });
      return out;
    }
    function render() {
      sc.innerHTML = ''; var d = DOCS[cur];
      d.pages.forEach(function (p, pi) {
        var w = el('div', 'dp'); w.style.width = (zoom * 100) + '%';
        var box = el('div', 'dpi'); box.style.paddingTop = (p.ratio * 100) + '%'; var img = new Image(); img.src = p.img; img.className = 'dimg'; img.draggable = false; box.appendChild(img);
        w.appendChild(box); w.appendChild(el('div', 'dpn', 'Pág. ' + (pi + 1) + ' / ' + d.pages.length)); p._box = box; sc.appendChild(w);
      });
      search(false);
    }
    function search(jump) {
      var d = DOCS[cur], tk = tokens(); matches = []; mi = -1; chips.innerHTML = '';
      if (!tk.length) { cnt.textContent = ''; return; }
      findIn(d, tk).forEach(function (m) {
        var p = d.pages[m.page], els = [];
        for (var j = 0; j < m.n; j++) { var w = p.words[m.idx + j], h = el('div', 'hl'); h.style.cssText = 'left:' + (w[0] / 10 - 0.15) + '%;top:' + (w[1] / 10 - 0.1) + '%;width:' + (w[2] / 10 + 0.3) + '%;height:' + (w[3] / 10 + 0.2) + '%'; p._box.appendChild(h); els.push(h); }
        matches.push(els);
      });
      cnt.textContent = matches.length ? '0 / ' + matches.length : 'sin resultados';
      DOCS.forEach(function (o, i) { if (i === cur) return; var n = findIn(o, tk).length; if (n) { var c = btn(o.title.split(' (')[0] + ': ' + n, function () { cur = i; sel.value = i; render(); if (matches.length) go(0); }, 'sec'); c.classList.add('chip'); chips.appendChild(c); } });
      if (jump !== false && matches.length) go(0);
    }
    function go(k) {
      if (!matches.length) return; mi = ((k % matches.length) + matches.length) % matches.length;
      sc.querySelectorAll('.hl.cur').forEach(function (x) { x.classList.remove('cur'); });
      matches[mi].forEach(function (x) { x.classList.add('cur'); }); cnt.textContent = (mi + 1) + ' / ' + matches.length;
      matches[mi][0].scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
    }
    sel.onchange = function () { cur = +sel.value; render(); };
    inp.addEventListener('input', function () { search(true); });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(e.shiftKey ? mi - 1 : mi + 1); inp.blur(); } });
    render();
  }
  function rulesPopup() {
    modal('Resumen de reglas', function (body, done) {
      body.innerHTML = '<p><b>Victoria (2):</b> gana Ishida al instante si muere Ieyasu; gana Tokugawa si muere Mitsunari o cae el disco de Hideyori (si ocurren a la vez, Ishida). Si se llega al final de la semana 7: 2 PV por castillo y 1 por recurso; empate para Ishida.</p>' +
        '<p><b>Semana (6):</b> refuerzos (descarta ⌊mano/2⌋, roba 5, o 6 con más castillos; bloques 2/2/2/1/1/1, +1 con más recursos; no en la semana 1), puja por el orden y turnos A y B (cada jugador: Movimiento y luego Combate).</p>' +
        '<p><b>Movimiento (7):</b> ninguno (descartas y robas las que quieras), mínimo (0 cartas, 1 grupo o reclutar), limitado (1 carta, 3 grupos) o total (2 cartas, todos + reclutar). Distancia 1, +1 autopista (todo el recorrido), +1 liderazgo (líder, castillo propio o capital de tu color), +1 marcha forzada (1 carta; el grupo no se divide). Tamaño: −1 con 5–8 bloques, −2 con 9–12, −3 con 13–16; 17 o más no se mueven. Hay que parar ante el enemigo salvo arrollada (≥ 4 veces sus bloques; no contra quien controla un castillo).</p>' +
        '<p><b>Batalla (8):</b> el atacante despliega primero; la iniciativa es de quien va perdiendo (el empate favorece al defensor). Impacto = mon +1 por cada bloque del mismo daimyo ya desplegado; carta con espada y bloque de caballería/mosquete: +2 y +2 por cada bloque de ese tipo ya desplegado. Bajas = ⌊impacto rival / 7⌋, +1 el perdedor. El perdedor se retira. Después se reponen las cartas jugadas + 1 por cada 2 bajas.</p>' +
        '<p><b>Asedio (8.9):</b> el dueño del castillo con 2 bloques o menos puede quedarse dentro; solo el atacante despliega, sin ataques especiales ni Desafíos, y no sufre daño. Una baja por cada 7 de impacto.</p>' +
        '<p><b>Toques:</b> mapa → pieza/lugar; doble toque en un lugar: todas sus unidades; en una carta: zoom. Los popups con piezas reales llevan botón «Elegir».</p>';
      body.appendChild(btn('📄 Abrir reglamento y hojas de ayuda (PDF)', function () { done(); openDocs(); }, 'sec'));
      body.appendChild(btn('Cerrar', function () { done(); }, 'ok'));
    }, { close: true });
  }
})();
