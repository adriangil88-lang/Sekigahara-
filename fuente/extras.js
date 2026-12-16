/* Sekigahara - módulo de extras (v6): sonido sintetizado, panel de estado, medidor de batalla, ayuda en contexto,
 * tutorial guiado, consejero, estilos de IA, accesibilidad, estadísticas, exportar/importar partidas.
 * No toca las reglas: solo escucha eventos del motor y peticiones de la interfaz. Todo funciona sin conexión. */
(function () {
  'use strict';
  var G = window.SekiGame, AI = window.SekiAI, LV = window.SEKI_LEVELS;
  if (!G) return;
  var LOCS = G.LOCS, O = function (s) { return 1 - s; };
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function SS() { return window.__S; }
  var NAMES = ['Ishida', 'Tokugawa'];

  /* ---------- ajustes ---------- */
  var CFG = { sfx: 1, music: 1, vol: 0.7, haptic: 1, fs: 0, hc: 0, cb: 0, rm: 0, coach: 0, persona: 'equilibrado', panel: 0 };
  try { var raw = JSON.parse(localStorage.getItem('seki_x') || 'null'); if (raw) Object.keys(raw).forEach(function (k) { CFG[k] = raw[k]; }); } catch (e) { }
  function saveCfg() { try { localStorage.setItem('seki_x', JSON.stringify(CFG)); } catch (e) { } applyCfg(); }
  function applyCfg() {
    var c = document.body.classList;
    c.toggle('xfs1', CFG.fs === 1); c.toggle('xfs2', CFG.fs === 2); c.toggle('xhc', !!CFG.hc); c.toggle('xcb', !!CFG.cb); c.toggle('xrm', !!CFG.rm);
    if (master) master.gain.value = CFG.vol;
    if (CFG.music) musicStart(); else musicStop();
  }

  /* ---------- audio (todo sintetizado con WebAudio: sin archivos) ---------- */
  var AC = null, master, sfxG, musG;
  function ensure() {
    if (AC) return AC; var C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    try { AC = new C(); } catch (e) { return null; }
    master = AC.createGain(); master.gain.value = CFG.vol; master.connect(AC.destination);
    sfxG = AC.createGain(); sfxG.gain.value = 0.9; sfxG.connect(master); musG = AC.createGain(); musG.gain.value = 0.32; musG.connect(master);
    return AC;
  }
  function unlock() { var a = ensure(); if (!a) return; if (a.state === 'suspended') a.resume(); if (CFG.music) musicStart(); }
  ['pointerdown', 'touchend', 'keydown'].forEach(function (ev) { document.addEventListener(ev, unlock, { passive: true }); });
  document.addEventListener('visibilitychange', function () { if (!AC) return; if (document.hidden) AC.suspend(); else AC.resume(); });
  function tone(f, dur, type, vol, t0, dest, slide, lp) {
    if (!AC) return; t0 = t0 || AC.currentTime; var o = AC.createOscillator(), g = AC.createGain(), out = o;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    if (lp) { var fl = AC.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); fl.connect(g); } else o.connect(g);
    g.connect(dest || sfxG); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  var nbuf = null;
  function noise(dur, ftype, ff, vol, t0, dest) {
    if (!AC) return; t0 = t0 || AC.currentTime;
    if (!nbuf) { nbuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); var d = nbuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    var s = AC.createBufferSource(); s.buffer = nbuf; s.loop = true; var f = AC.createBiquadFilter(); f.type = ftype; f.frequency.value = ff; var g = AC.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(dest || sfxG); s.start(t0); s.stop(t0 + dur + 0.05);
  }
  function taiko(vol, t0, dest) { t0 = t0 || (AC && AC.currentTime); tone(120, 0.5, 'sine', vol, t0, dest, 48); noise(0.12, 'lowpass', 600, vol * 0.5, t0, dest); }
  function pluck(f, vol, t0, dest) { tone(f, 1.1, 'triangle', vol, t0, dest, null, 2400); tone(f * 2.003, 0.5, 'sine', vol * 0.25, t0, dest); }
  var SFX = {
    click: function () { tone(520, 0.05, 'triangle', 0.08); },
    card: function () { noise(0.09, 'highpass', 3000, 0.22); tone(180, 0.08, 'triangle', 0.1); },
    deploy: function () { noise(0.08, 'highpass', 2500, 0.2); tone(95, 0.28, 'sine', 0.45, null, null, 55); },
    step: function () { var t = AC.currentTime; tone(210, 0.07, 'triangle', 0.18, t); tone(180, 0.07, 'triangle', 0.14, t + 0.11); tone(200, 0.07, 'triangle', 0.14, t + 0.22); },
    die: function () { noise(0.5, 'lowpass', 900, 0.5); tone(70, 0.6, 'sawtooth', 0.25, null, null, 38, 500); },
    battle: function () { var t = AC.currentTime; taiko(0.6, t); taiko(0.7, t + 0.32); taiko(0.85, t + 0.64); },
    horn: function () { var t = AC.currentTime; tone(196, 0.9, 'sawtooth', 0.18, t, null, 262, 900); tone(294, 0.9, 'sawtooth', 0.1, t, null, 392, 900); },
    gong: function () { var t = AC.currentTime; [1, 2.76, 5.4, 8.9].forEach(function (m, i) { tone(110 * m, 2.2 - i * 0.35, 'sine', 0.3 / (i + 1), t); }); },
    cube: function () { tone(880, 0.25, 'sine', 0.2); tone(1320, 0.3, 'sine', 0.12, AC.currentTime + 0.06); },
    bid: function () { var t = AC.currentTime; tone(260, 0.12, 'square', 0.08, t, null, null, 1200); tone(330, 0.14, 'square', 0.08, t + 0.14, null, null, 1200); },
    week: function () { var t = AC.currentTime, n = [293.7, 349.2, 440, 466.2, 587.3]; n.forEach(function (f, i) { pluck(f, 0.22, t + i * 0.13); }); },
    win: function () { var t = AC.currentTime, n = [293.7, 349.2, 440, 587.3, 698.5]; n.forEach(function (f, i) { pluck(f, 0.28, t + i * 0.16); }); taiko(0.7, t + 0.9); },
    lose: function () { var t = AC.currentTime, n = [440, 392, 349.2, 293.7]; n.forEach(function (f, i) { tone(f, 0.7, 'triangle', 0.2, t + i * 0.25, null, null, 1200); }); },
    alert: function () { tone(440, 0.1, 'square', 0.07, null, null, null, 1500); tone(660, 0.12, 'square', 0.07, AC.currentTime + 0.11, null, null, 1500); }
  };
  var lastS = {};
  function play(n) {
    if (!CFG.sfx || !ensure() || AC.state !== 'running') return; var now = Date.now(); if (lastS[n] && now - lastS[n] < 70) return; lastS[n] = now;
    try { SFX[n](); } catch (e) { }
  }
  function buzz(p) { if (CFG.haptic && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { } }
  /* música generativa: escala hirajoshi sobre re, koto + taiko, el tempo sube con las semanas y en batalla */
  var mus = { on: false, timer: null, next: 0, step: 0, idx: 2, drone: [] }, battleMode = false, SC = [0, 2, 3, 7, 8, 12, 14, 15, 19];
  function musicStart() {
    if (!CFG.music || mus.on || !ensure() || AC.state !== 'running') return; mus.on = true; mus.next = AC.currentTime + 0.15;
    [73.42, 110.0].forEach(function (f, i) { var o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f * (i ? 1.002 : 1); g.gain.value = 0.0001; g.gain.linearRampToValueAtTime(0.05, AC.currentTime + 3); o.connect(g); g.connect(musG); o.start(); mus.drone.push([o, g]); });
    mus.timer = setInterval(sched, 120);
  }
  function musicStop() { if (!mus.on) return; mus.on = false; clearInterval(mus.timer); mus.drone.forEach(function (d) { try { d[1].gain.linearRampToValueAtTime(0.0001, AC.currentTime + 1); d[0].stop(AC.currentTime + 1.1); } catch (e) { } }); mus.drone = []; }
  function sched() {
    if (!AC || !mus.on) return; var s = SS(), wk = s && s.g ? s.g.week : 1, bpm = 56 + wk * 3 + (battleMode ? 22 : 0), eighth = 60 / bpm / 2;
    while (mus.next < AC.currentTime + 0.4) {
      var i = mus.step++, t = mus.next;
      if (i % 8 === 0) taiko(battleMode ? 0.32 : 0.14, t, musG); else if (battleMode && i % 2 === 0) taiko(0.18, t, musG);
      if (i % 2 === 0 && Math.random() < (battleMode ? 0.45 : 0.6)) { mus.idx = Math.max(0, Math.min(SC.length - 1, mus.idx + (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.3 ? 2 : 1))); pluck(146.83 * Math.pow(2, SC[mus.idx] / 12), 0.1, t, musG); }
      mus.next += eighth;
    }
  }

  /* ---------- eventos del motor → sonido, háptica, medidor ---------- */
  var meter = null, meterTimer = null;
  function showMeter(txt, a, b) {
    if (!meter) { meter = el('div'); meter.id = 'xmeter'; document.body.appendChild(meter); }
    var tot = Math.max(1, a + b); meter.innerHTML = txt + '<div class="xbar"><i class="b0" style="width:' + Math.round(100 * a / tot) + '%"></i><i class="b1" style="width:' + (100 - Math.round(100 * a / tot)) + '%"></i></div>';
    meter.style.display = 'block'; clearTimeout(meterTimer);
  }
  function hideMeter(ms) { clearTimeout(meterTimer); meterTimer = setTimeout(function () { if (meter) meter.style.display = 'none'; battleMode = false; }, ms || 1800); }

  function push(loc) { try { var c = window.__cam, l = LOCS[loc]; if (!c || !l) return; c.tx = (l.x - 1725) / 100 * 0.8; c.tz = (l.y - 1125) / 100 * 0.8; c.dist = Math.min(c.dist, window.innerWidth < window.innerHeight ? 30 : 20); } catch (x) { } }
  function pop(e) { if (CFG.rm || !e.impacts) return; var n = e.impacts.reduce(function (a, b) { return a + b; }, 0); var d = el('div', 'xpop s' + e.side, '+' + n + (e.special ? ' ⚔' : '')); document.body.appendChild(d); setTimeout(function () { d.remove(); }, 1400); }
  var curB = null;
  function onEv(e, g) {
    var s = SS(); if (!s || s.g !== g) return; if (s.fast) return;
    if (!stats.cur) stats.cur = { start: Date.now() };
    switch (e.t) {
      case 'week': play('week'); break;
      case 'bid': play('bid'); break;
      case 'moveStart': play('step'); break;
      case 'muster': play('deploy'); break;
      case 'cube': play('cube'); break;
      case 'overrun': play('die'); buzz(40); break;
      case 'battleStart': case 'siegeStart': push(e.loc); play('battle'); buzz([30, 40, 60]); battleMode = true; curB = { loc: e.loc, att: e.att, siege: e.t === 'siegeStart', t: [0, 0] }; showMeter((curB.siege ? '🏯 Asedio' : '⚔ Batalla') + ' en ' + LOCS[e.loc].name, 1, 1); break;
      case 'deploy': play('deploy'); pop(e); if (curB && e.total) { curB.t = e.total.slice(); var l = Math.floor(curB.t[1] / 7), r = Math.floor(curB.t[0] / 7); showMeter((curB.siege ? '🏯' : '⚔') + ' ' + LOCS[curB.loc].name + ' · <b class="s0">Ishida ' + curB.t[0] + '</b> — <b class="s1">' + curB.t[1] + ' Tokugawa</b><br><small>bajas ahora: Ishida ' + l + ' · Tokugawa ' + r + '</small>', curB.t[0], curB.t[1]); } break;
      case 'die': case 'diskDie': play('die'); buzz(60); break;
      case 'battleEnd': case 'siegeEnd': play('horn'); hideMeter(2200); break;
      case 'castleFalls': play('gong'); buzz([80, 40, 80]); break;
      case 'defect': play('alert'); buzz([40, 30, 40]); break;
      case 'lcPlayed': play('alert'); break;
      case 'end': play(e.winner === s.human ? 'win' : 'lose'); battleMode = false; recordStats(e, g); break;
    }
    refreshPanel();
  }
  var oe = G.prototype.emit; G.prototype.emit = function (t, d) { var e = oe.call(this, t, d); try { onEv(e, this); } catch (x) { } return e; };
  document.addEventListener('pointerdown', function (ev) { var t = ev.target; if (t && t.classList && (t.classList.contains('btn') || t.tagName === 'BUTTON') && !t.closest('#xov')) play('click'); }, true);

  /* ---------- estadísticas locales ---------- */
  var stats = { cur: null };
  function readStats() { try { return JSON.parse(localStorage.getItem('seki_stats') || 'null') || { n: 0, w: 0, bySide: { 0: [0, 0], 1: [0, 0] }, byLevel: {}, hist: [] }; } catch (e) { return { n: 0, w: 0, bySide: { 0: [0, 0], 1: [0, 0] }, byLevel: {}, hist: [] }; } }
  function recordStats(e, g) {
    var s = SS(); if (!s || s.online) return; var st = readStats(), win = e.winner === s.human;
    st.n++; if (win) st.w++; var h = st.bySide[s.human] || (st.bySide[s.human] = [0, 0]); h[0]++; if (win) h[1]++;
    var lv = st.byLevel[s.level] || (st.byLevel[s.level] = [0, 0]); lv[0]++; if (win) lv[1]++;
    st.hist.unshift({ d: Date.now(), side: s.human, level: s.level, persona: CFG.persona, win: win, vp: [g.vp(0), g.vp(1)], weeks: g.week, why: e.reason, seed: s.seed, resp: (s.resp || []).slice() });
    st.hist = st.hist.slice(0, 12); try { localStorage.setItem('seki_stats', JSON.stringify(st)); } catch (x) { st.hist.forEach(function (q) { q.resp = null; }); try { localStorage.setItem('seki_stats', JSON.stringify(st)); } catch (y) { } }
    stats.cur = null;
  }

  /* ---------- panel de estado ---------- */
  var panel = null;
  function buildPanel() {
    panel = el('div'); panel.id = 'xpanel'; document.body.appendChild(panel); panel.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  }
  function togglePanel() { if (!panel) buildPanel(); CFG.panel = panel.style.display === 'block' ? 0 : 1; panel.style.display = CFG.panel ? 'block' : 'none'; refreshPanel(true); }
  var lastRef = 0;
  function refreshPanel(force) {
    if (!panel || panel.style.display !== 'block') return; var n = Date.now(); if (!force && n - lastRef < 350) return; lastRef = n;
    var s = SS(), g = s && s.g; if (!g) { panel.innerHTML = '<b>Sin partida</b>'; return; }
    function cnt(side) { var onMap = 0; g.blocks.forEach(function (b) { if (b.side === side && b.loc && b.loc !== 'bag' && b.loc !== 'rec' && b.loc !== 'mori' && b.loc !== 'dead') onMap++; }); return onMap; }
    var track = ''; for (var w = 1; w <= 7; w++) for (var t = 0; t < 2; t++) { var cur = (w === g.week && (t ? 'B' : 'A') === g.turn), past = w < g.week || (w === g.week && t === 0 && g.turn === 'B'); track += '<i class="' + (cur ? 'cur' : past ? 'past' : '') + '"></i>'; if (t) track += '<u></u>'; }
    var cas = G.CASTLES.map(function (c) { return '<span class="cs c' + g.holder[c] + '" title="' + LOCS[c].name + '">' + LOCS[c].name + '</span>'; }).join('');
    function row(l, f) { return '<tr><th>' + l + '</th><td>' + f(0) + '</td><td>' + f(1) + '</td></tr>'; }
    var rows = row('Puntos', function (q) { return '<b>' + g.vp(q) + '</b>'; }) + row('Castillos', function (q) { return g.castleCount(q); }) + row('Recursos', function (q) { return g.resCount(q); }) +
      row('Cartas en mano', function (q) { return g.hand[q].length; }) + row('Mazo / descarte', function (q) { return g.deck[q].length + ' / ' + g.disc[q].length; }) +
      row('Bloques en el mapa', cnt) + row('Caja de reclutas', function (q) { return g.rec[q].length; }) + row('Bajas definitivas', function (q) { return g.dead[q].length; });
    panel.innerHTML = '<div class="xph"><b>Estado de la partida</b><button id="xpx">✕</button></div><div class="xtrack">' + track + '</div><div class="sub">Semana ' + g.week + '/7 · turno ' + g.turn + ' · mueve primero <b class="s' + g.first + '">' + NAMES[g.first] + '</b></div>' +
      '<table class="xt"><tr><th></th><td class="s0">Ishida</td><td class="s1">Tokugawa</td></tr>' + rows + '</table><div class="sub">Mōri en su caja: ' + g.moriBox.length + ' · Hideyori ' + (g.disks.hideyori.alive ? 'en pie' : '<b>capturado</b>') + ' · Sanada ' + (g.disks.sanada.alive ? 'en pie' : 'caído') + '</div>' +
      '<div class="xcas">' + cas + '</div><div class="sub">Gana el más alto: 2 PV por castillo, 1 por recurso (empate: Ishida). Victoria inmediata: muerte de Ieyasu (Ishida) o de Mitsunari / captura de Hideyori (Tokugawa).</div>';
    var x = $('xpx'); if (x) x.onclick = togglePanel;
  }

  /* ---------- ayuda en contexto ---------- */
  var HELP = {
    discardHalf: ['Refuerzos', '6.2', 'Descartas la mitad de tu mano (redondeo hacia abajo). Luego robas hasta 5 cartas (6 si controlas más castillos) y llegan bloques nuevos a tu caja.', 'Descarta primero lo que menos te sirve: cartas de clanes cuyos bloques ya no tienes y duplicados. Guarda los Desafíos de Lealtad si temes una deserción.'],
    bid: ['Puja por el orden', '6.3', 'Cada jugador baja una carta boca abajo; gana el número mayor (Ishida usa impares, Tokugawa pares: no hay empates). Las dos cartas se descartan. El ganador decide quién mueve primero en los dos turnos de la semana.', 'Mover primero suele convenir en semanas de refuerzos grandes. No gastes una carta valiosa si ya ganas con una barata.'],
    first: ['Has ganado la puja', '6.3', 'Eliges quién conduce el primer movimiento y combate en los turnos A y B. El otro jugador mueve después.', 'Mover primero permite atacar antes de que el rival se organice; mover segundo permite reaccionar a su avance.'],
    moveLevel: ['Nivel de movimiento', '7.1', 'Ninguno (0 cartas): no mueves, pero puedes descartar y robar. Mínimo (0 cartas): un grupo o un reclutamiento. Limitado (1 carta): hasta 3 grupos. Total (2 cartas): todos los grupos, más reclutar.', 'Pagar cartas reduce lo que podrás desplegar en los combates; no gastes dos si un solo grupo basta.'],
    redraw: ['Descartar y robar', '7.1', 'Sin movimiento puedes descartar las cartas que quieras y robar otras tantas.', 'Cambia las cartas que no puedas usar con tus bloques en el mapa.'],
    payCards: ['Pagar cartas', '7.1 / 7.3.3', 'Se descartan las cartas indicadas para pagar el movimiento o una marcha forzada.', 'Paga con las cartas menos útiles.'],
    moveAction: ['Qué mover', '7.1 – 7.3', 'Eliges un grupo (todos los bloques de un lugar), reclutar o terminar. Un bloque se mueve una sola vez por turno y un tramo de camino lo usa un solo grupo.', 'Los castillos y capitales propios, y llevar un líder, dan +1 de distancia. Los grupos grandes pierden alcance (5+ bloques: −1; 17+ no se mueven).'],
    moveGroup: ['Mover un grupo', '7.3', 'Elige los bloques y el camino. Distancia = 1 +1 si todo es autopista, +1 con líder (o castillo/capital propio en el origen), +1 con marcha forzada (cuesta una carta); −1 por cada 4 bloques. Hay que parar ante un enemigo salvo que lo arrolles con 4+ bloques.', 'Pasar por un recurso lo reclama. Dividir el grupo permite dejar bloques atrás.'],
    muster: ['Reclutar', '7.2', 'Opción A: todos los bloques de un daimyo en su lugar de reclutamiento. Opción B: un solo bloque de cualquier daimyo a cualquier lugar de reclutamiento amigo. Esos bloques no se mueven este turno.', 'Reclutar en un lugar amenazado refuerza la defensa; en uno seguro, prepara el siguiente avance.'],
    combatPick: ['Declarar combate', '8.1', 'Cada lugar con fuerzas enfrentadas se resuelve uno a uno; tú eliges el orden en tus combates.', 'Resuelve primero el combate donde más te juegues, para saber con qué cartas cuentas después.'],
    castleChoice: ['Castillo atacado', '8.9.1 – 8.9.2', 'Si eres dueño del castillo y tienes 2 bloques o menos, eliges: dentro (asedio, el atacante solo gana bajas sin recibir daño) o fuera (batalla normal). Si el atacante activo se queda dentro, no hay combate.', 'Dentro de un castillo cuesta más que te echen, pero un asedio largo desgasta tus bloques.'],
    deploy: ['Batalla: despliegue', '8.2 – 8.5', 'Juega una carta que coincida con el clan de un bloque y despliégalo. Impacto = su valor en mon + 1 por cada bloque del mismo clan ya desplegado. Con espada y caballería/mosquetes: +2 por cada de ese tipo. Pierde la iniciativa quien va ganando; si empatan, el defensor.', 'No gastes tu mejor carta si ya vas por delante. El rival pierde 1 bloque por cada 7 de impacto y el perdedor, 1 más.'],
    lc: ['Desafío de Lealtad', '8.6', 'Tras desplegar el rival con carta, puedes jugar un Desafío: si no muestra otra carta que habría permitido desplegar ese bloque, el bloque se pasa a tu bando.', 'Solo vale la pena contra grupos de un clan del que el rival tiene pocas cartas.'],
    refute: ['Refutar el desafío', '8.6.1', 'Muestra otra carta de tu mano que pudiera haber desplegado ese bloque para quedártelo.', 'Si no puedes, el bloque deserta.'],
    losses: ['Elegir bajas', '8.7.2', 'Se pierde 1 bloque por cada 7 de impacto del rival (+1 al perdedor de una batalla). Deben salir primero los desertores, luego los desplegados y después los no desplegados.', 'Sacrifica bloques de bajo valor; protege a tu líder (si muere Mitsunari o Ieyasu, la partida termina).'],
    retreat: ['Retirada', '8.8', 'El perdedor se retira a un lugar preferente: el atacante, a uno de donde vinieron sus fuerzas; el defensor, a uno sin enemigos y por donde no entraron. Los que no pueden salir mueren.', 'Un castillo propio acoge hasta 2 bloques.'],
    siegeLoss: ['Bajas del asedio', '8.9.4', 'El atacante despliega sin límite. Se pierde 1 bloque dentro por cada 7 de impacto; Hideyori cae el último y Sanada puede sustituir a un bloque.', 'Si cae todo lo de dentro, el castillo cambia de manos.'],
    moriSac: ['Mōri', '9.3', 'Cada carta que sacrificas hace llegar un bloque Mōri a Osaka (el líder el último). No podrán moverse ese turno.', 'Sacrifica cartas flojas si necesitas refuerzos en Osaka.'],
    moriPick: ['Mōri', '9.3', 'Elige qué bloque Mōri llega a Osaka.', 'Mantén al líder para el final.'],
    announce: ['Aviso del motor', '', 'El juego te anuncia una acción automática antes de ejecutarla.', 'Pulsa OK cuando hayas leído.']
  };
  var lastReq = null;
  function onReq(req) {
    lastReq = req; window.__lastReq = req; var s = SS(); var h = HELP[req.kind];
    if (h && (CFG.coach || (s && s.tutorial))) coach(req.kind);
    refreshPanel();
  }
  var coachEl = null, coachSeen = {};
  function coach(kind) {
    var h = HELP[kind]; if (!h) return; var s = SS(), first = !coachSeen[kind]; if (!s.tutorial && !first && !CFG.coach) return;
    if (kind === 'announce') return; coachSeen[kind] = 1;
    if (!coachEl) { coachEl = el('div'); coachEl.id = 'xcoach'; document.body.appendChild(coachEl); }
    coachEl.innerHTML = '<div class="xch"><b>🎓 ' + h[0] + '</b>' + (h[1] ? ' <small>regla ' + h[1] + '</small>' : '') + '<button>✕</button></div><div class="xcb">' + h[2] + '</div>' + (s.tutorial ? '<div class="xtip xcbody">💡 ' + h[3] + '</div>' : '') + '<div class="xmore">▾ toca para leer</div>';
    coachEl.classList.remove('open'); coachEl.style.display = 'block'; coachEl.querySelector('button').onclick = function (ev) { ev.stopPropagation(); coachEl.style.display = 'none'; }; coachEl.onclick = function () { coachEl.classList.toggle('open'); clearTimeout(coach.t); };
    clearTimeout(coach.t); coach.t = setTimeout(function () { if (coachEl) coachEl.style.display = 'none'; }, 30000);
  }
  function overlay(title, build) {
    var ov = el('div'); ov.id = 'xov'; var box = el('div', 'xbox'); var h = el('div', 'xh', '<b>' + title + '</b>'); var x = el('button', '', '✕'); x.onclick = function () { ov.remove(); }; h.appendChild(x);
    var body = el('div', 'xb'); box.appendChild(h); box.appendChild(body); ov.appendChild(box); ov.addEventListener('pointerdown', function (e) { e.stopPropagation(); }); document.body.appendChild(ov); build(body, function () { ov.remove(); }); return ov;
  }
  function btn(t, f, c) { var b = el('button', 'xbtn ' + (c || ''), t); b.onclick = f; return b; }
  function helpPopup() {
    var req = lastReq, h = req && HELP[req.kind];
    overlay('💡 ' + (h ? h[0] : 'Ayuda'), function (b, close) {
      if (!h) { b.appendChild(el('p', '', 'No hay una decisión pendiente. Pulsa «?» para el resumen de reglas.')); return; }
      b.appendChild(el('p', '', '<small>Regla ' + h[1] + '</small>')); b.appendChild(el('p', '', h[2])); b.appendChild(el('p', 'xtip', '💡 ' + h[3]));
      var out = el('div', 'xadv'); b.appendChild(btn('🧠 Pedir consejo a la IA difícil', function () { out.innerHTML = adviceHtml(req); }, 'ok')); b.appendChild(out);
    });
  }
  function cardTxt(uid) { var g = SS().g, c = g.cards[uid]; if (!c) return '?'; return (c.type === 'lc' ? 'Desafío de Lealtad' : c.clan + ' (' + ({ single: 'sencilla', sword: 'espada', double: 'doble' }[c.type] || c.type) + ', puja ' + c.bid + ')'); }
  function bnm(id) { var b = SS().g.blocks[id]; return b.clan + ' ' + ({ leader: 'líder', inf: 'infantería', cav: 'caballería', gun: 'mosquetes', ii: 'Ii Naomasa' }[b.kind] || b.kind) + ' ' + b.mon; }
  function descA(k, a, req) {
    var g = SS().g;
    switch (k) {
      case 'bid': return 'Pujar con ' + cardTxt(a);
      case 'first': return a === req.side ? 'Mover primero' : 'Que mueva primero el rival';
      case 'moveLevel': return { none: 'Ningún movimiento', minimal: 'Movimiento mínimo', limited: 'Movimiento limitado (1 carta)', total: 'Movimiento total (2 cartas)' }[a] || a;
      case 'moveAction': return a.a === 'stack' ? 'Mover el grupo de ' + LOCS[a.loc].name : a.a === 'muster' ? 'Reclutar' : a.a === 'mori' ? 'Sacrificar cartas por los Mōri' : 'Terminar el movimiento';
      case 'moveGroup': return a.a === 'endStack' ? 'Terminar este grupo' : (a.blocks ? a.blocks.length + ' bloque(s) → ' + a.path.map(function (p) { return LOCS[p].name; }).join(' → ') + (a.force ? ' (marcha forzada)' : '') + (a.hide ? ' (sin revelar líder)' : '') + (a.drops ? ' (suelta bloques)' : '') : '?');
      case 'muster': return a ? (a.mode === 'A' ? 'Reclutar todos los de ' + a.clan + ' en ' + LOCS[a.loc].name : 'Reclutar ' + bnm(a.block) + ' en ' + LOCS[a.loc].name) : 'No reclutar';
      case 'combatPick': return 'Combatir en ' + LOCS[a].name;
      case 'castleChoice': return a === 'in' ? 'Quedarse dentro del castillo (asedio)' : 'Salir a combatir fuera';
      case 'deploy': return a.act === 'finish' ? 'Terminar el despliegue' : a.act === 'leader' ? 'Desplegar al líder ' + bnm(a.block) : 'Jugar ' + cardTxt(a.card) + ' con ' + a.blocks.map(bnm).join(' y ');
      case 'lc': return a ? 'Jugar un Desafío de Lealtad' : 'No desafiar';
      case 'refute': return a ? 'Refutar con ' + cardTxt(a) : 'No refutar';
      case 'retreat': return a.to === 'castle' ? 'Retirar ' + a.stay.length + ' bloque(s) al castillo' : 'Retirarse a ' + LOCS[a.to].name;
      case 'siegeLoss': return a.t === 'disk' ? 'Perder el disco ' + a.id : 'Perder ' + bnm(a.id);
    }
    return JSON.stringify(a).slice(0, 60);
  }
  var advPol = null;
  function adviceHtml(req) {
    try {
      var s = SS(), g = s.g; if (!req || req.side !== s.human) return '<p>Ahora no te toca decidir.</p>';
      if (!advPol) { var W = JSON.parse(JSON.stringify(LV.dificil.W)); try { var sv = localStorage.getItem('seki_W6_dificil'); if (sv) W = JSON.parse(sv); } catch (e) { } advPol = new AI.Policy({ W: W, T: 0.35, learn: false }); }
      var gen = AI.GEN[req.kind];
      if (gen) { var c = gen(g, req); if (!c.length) return '<p>No hay alternativas que valorar.</p>'; var p = advPol.probs(req.side, req.kind, c), agg = {}; c.forEach(function (x, i) { var d = descA(req.kind, x.a, req); agg[d] = (agg[d] || 0) + p[i]; }); var ix = Object.keys(agg).sort(function (a, b) { return agg[b] - agg[a]; }).slice(0, 3);
        return '<p><b>La IA difícil valora así:</b></p><ol>' + ix.map(function (d) { return '<li>' + d + ' <small>(' + Math.round(100 * agg[d]) + ' %)</small></li>'; }).join('') + '</ol><p class="sub">Es la política aprendida por autoaprendizaje, no un cálculo exacto: úsala como segunda opinión.</p>'; }
      var ag = new AI.Agent(advPol), r = ag.decide(g, req); if (Array.isArray(r)) return '<p><b>La IA elegiría:</b> ' + (r.length ? r.map(function (u) { return req.kind === 'losses' ? bnm(u) : cardTxt(u); }).join(', ') : 'ninguna') + '</p>';
      return '<p>La IA no tiene sugerencia para esta decisión.</p>';
    } catch (e) { return '<p>No se pudo calcular el consejo.</p>'; }
  }

  /* ---------- tutorial ---------- */
  var SLIDES = [
    ['El objetivo', 'Sekigahara enfrenta a dos ejércitos en el Japón de 1600. Ganas al terminar la semana 7 con más puntos: 2 por castillo y 1 por recurso (empate: Ishida). También se gana al instante matando al líder rival: Ieyasu para Ishida; Mitsunari (o capturar el disco de Hideyori) para Tokugawa.'],
    ['Los bloques', 'Cada ficha es un bloque de madera con la cara hacia ti: el rival no ve cuáles son los tuyos. El número de «mon» (1–3) es su fuerza base. Hay líderes, infantería, caballería y mosquetes. Tus bloques de un mismo clan se refuerzan entre sí.'],
    ['Las cartas', 'Las cartas son tu lealtad: para desplegar un bloque en una batalla hace falta una carta de su clan. Tu mano es limitada; además se paga con cartas el movimiento extra. Cada semana descartas la mitad y robas más.'],
    ['Una semana', '1) Refuerzos: robas cartas y recibes bloques. 2) Puja por el orden: gana la carta más alta. 3) Dos turnos (A y B): quien va primero mueve y combate; después el otro. En tu movimiento eliges cuántas cartas pagas: más cartas, más grupos pueden moverse.'],
    ['La batalla', 'Cuando dos ejércitos coinciden, se alternan los despliegues: juegas una carta, despliegas un bloque y suma su impacto. Pierde la iniciativa quien va ganando. Por cada 7 de impacto del rival pierdes un bloque, y el perdedor pierde uno más. ¡Ojo con el Desafío de Lealtad!'],
    ['Esta guía', 'En esta partida de práctica jugarás con Tokugawa contra la IA fácil. Cada vez que el juego te pida una decisión nueva verás un recuadro 🎓 con la regla y un consejo. Puedes pulsar 💡 para pedir una segunda opinión a la IA. ¡Suerte, general!']
  ];
  function tutorial() {
    var i = 0;
    overlay('🎓 Tutorial · ' + 1 + '/' + SLIDES.length, function (b, close) {
      var ov = $('xov'), h = ov.querySelector('.xh b'), body = b;
      function draw() {
        body.innerHTML = ''; h.textContent = '🎓 ' + SLIDES[i][0] + ' · ' + (i + 1) + '/' + SLIDES.length; body.appendChild(el('p', '', SLIDES[i][1]));
        var row = el('div', 'xrow'); if (i > 0) row.appendChild(btn('◀ Atrás', function () { i--; draw(); }));
        if (i < SLIDES.length - 1) row.appendChild(btn('Siguiente ▶', function () { i++; draw(); }, 'ok')); else row.appendChild(btn('¡Empezar práctica!', function () { close(); startTutorialGame(); }, 'ok'));
        body.appendChild(row);
      }
      draw();
    });
  }
  function startTutorialGame() {
    coachSeen = {}; try { window.__startGame({ human: 1, level: 'facil', seed: 7, tutorial: true }); } catch (e) { }
  }

  /* ---------- ajustes, accesibilidad, estadísticas, exportar/importar ---------- */
  function toggle(label, key, extra) { var b = btn('', function () { CFG[key] = CFG[key] ? 0 : 1; saveCfg(); upd(); if (extra) extra(); }, 'tg'); function upd() { b.innerHTML = (CFG[key] ? '☑ ' : '☐ ') + label; } upd(); return b; }
  function settings() {
    overlay('⚙ Ajustes', function (b, close) {
      b.appendChild(el('h4', '', 'Sonido')); b.appendChild(toggle('Efectos de sonido', 'sfx')); b.appendChild(toggle('Música ambiental', 'music'));
      var vol = el('div', 'xrow', 'Volumen '); var r = el('input'); r.type = 'range'; r.min = 0; r.max = 100; r.value = Math.round(CFG.vol * 100); r.oninput = function () { CFG.vol = r.value / 100; saveCfg(); }; vol.appendChild(r); b.appendChild(vol);
      b.appendChild(toggle('Vibración (si el dispositivo la permite)', 'haptic')); b.appendChild(el('p', 'sub', 'El iPhone no deja a las páginas web vibrar; en Android y algunos PC sí.'));
      b.appendChild(el('h4', '', 'Ayuda')); b.appendChild(toggle('Recuadros de ayuda en cada decisión', 'coach')); b.appendChild(btn('🎓 Tutorial guiado', function () { close(); tutorial(); }, 'ok'));
      b.appendChild(el('h4', '', 'Accesibilidad'));
      var fs = el('div', 'xrow', 'Tamaño del texto '); [['Normal', 0], ['Grande', 1], ['Muy grande', 2]].forEach(function (o) { var q = btn(o[0], function () { CFG.fs = o[1]; saveCfg(); [].forEach.call(fs.querySelectorAll('button'), function (x) { x.classList.remove('sel'); }); q.classList.add('sel'); }, CFG.fs === o[1] ? 'sel' : ''); fs.appendChild(q); }); b.appendChild(fs);
      b.appendChild(toggle('Alto contraste', 'hc')); b.appendChild(toggle('Marcas de bando para daltonismo (▲ Ishida · ■ Tokugawa)', 'cb')); b.appendChild(toggle('Reducir animaciones de la interfaz', 'rm'));
      b.appendChild(el('h4', '', 'Estilo de la IA'));
      var sel = el('select', 'xsel'); Object.keys(AI.PERSONAS).forEach(function (k) { var o = el('option', '', AI.PERSONAS[k].name); o.value = k; sel.appendChild(o); }); sel.value = CFG.persona;
      var d = el('p', 'sub', AI.PERSONAS[CFG.persona].desc); sel.onchange = function () { CFG.persona = sel.value; saveCfg(); d.textContent = AI.PERSONAS[sel.value].desc; }; b.appendChild(sel); b.appendChild(d); b.appendChild(el('p', 'sub', 'Se aplica a la próxima partida. La IA sigue aprendiendo; el estilo solo inclina sus decisiones.'));
      b.appendChild(el('h4', '', 'Datos')); b.appendChild(btn('📊 Estadísticas e historial', function () { close(); statsView(); })); b.appendChild(btn('⬇ Exportar mis partidas guardadas', exportSaves)); b.appendChild(btn('⬆ Importar partidas guardadas', importSaves));
      b.appendChild(btn('☁ Nube y partidas asíncronas (GitHub)', function () { close(); if (X.cloudUI) X.cloudUI(); }, 'ok')); b.appendChild(btn('📴 Funcionamiento sin conexión', function () { close(); offlineInfo(); }));
    });
  }
  function dl(name, text) { var a = el('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); URL.revokeObjectURL(a.href); }, 500); }
  function backup(forCloud) {
    var o = { app: 'sekigahara', v: 1, ts: Date.now(), saves: JSON.parse(localStorage.getItem('seki_saves') || '[]'), stats: readStats(), cfg: { persona: CFG.persona }, weights: {} };
    ['facil', 'medio', 'dificil'].forEach(function (l) { var w = localStorage.getItem('seki_W6_' + l); if (w) o.weights[l] = JSON.parse(w); });
    if (forCloud) o.stats.hist.forEach(function (h) { h.resp = null; });
    return o;
  }
  /* fusión no destructiva: une partidas guardadas, conserva las estadísticas más completas y, si se pide, adopta lo aprendido por la IA */
  function mergeBackup(o, withWeights) {
    if (!o || o.app !== 'sekigahara') throw new Error('Formato no reconocido');
    var cur = JSON.parse(localStorage.getItem('seki_saves') || '[]'), ids = {}, added = 0; cur.forEach(function (x) { ids[x.id] = 1; }); (o.saves || []).forEach(function (x) { if (!ids[x.id]) { cur.push(x); added++; } });
    localStorage.setItem('seki_saves', JSON.stringify(cur));
    var ls = readStats(); if (o.stats && (o.stats.n || 0) > (ls.n || 0)) { o.stats.hist = (o.stats.hist || []).map(function (h) { var m = (ls.hist || []).filter(function (q) { return q.d === h.d && q.resp; })[0]; if (m) h.resp = m.resp; return h; }); localStorage.setItem('seki_stats', JSON.stringify(o.stats)); }
    if (withWeights) Object.keys(o.weights || {}).forEach(function (l) { localStorage.setItem('seki_W6_' + l, JSON.stringify(o.weights[l])); });
    return added;
  }
  function exportSaves() { dl('sekigahara_copia.json', JSON.stringify(backup(false))); }
  function importSaves() {
    var i = el('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = function () {
      var f = i.files[0]; if (!f) return; var r = new FileReader(); r.onload = function () { try { mergeBackup(JSON.parse(r.result), true); alert('Copia importada. Vuelve al inicio para verla.'); } catch (e) { alert('El archivo no es una copia de Sekigahara.'); } };
      r.readAsText(f); }; i.click();
  }
  function statsView() {
    overlay('📊 Estadísticas', function (b) {
      var st = readStats(); if (!st.n) { b.appendChild(el('p', '', 'Aún no hay partidas terminadas.')); return; }
      var pc = function (a) { return a && a[0] ? a[1] + '/' + a[0] + ' (' + Math.round(100 * a[1] / a[0]) + ' %)' : '—'; };
      b.appendChild(el('p', '', 'Partidas: <b>' + st.n + '</b> · victorias: <b>' + st.w + '</b> (' + Math.round(100 * st.w / st.n) + ' %)<br>Como Ishida: ' + pc(st.bySide[0]) + ' · como Tokugawa: ' + pc(st.bySide[1]) + '<br>Contra IA fácil: ' + pc(st.byLevel.facil) + ' · media: ' + pc(st.byLevel.medio) + ' · difícil: ' + pc(st.byLevel.dificil)));
      b.appendChild(el('h4', '', 'Últimas partidas'));
      st.hist.forEach(function (h) { var row = el('div', 'xrow'); row.appendChild(el('span', 'xi', (h.win ? '🏆 ' : '✖ ') + NAMES[h.side] + ' vs ' + h.level + ' · PV ' + h.vp[0] + '–' + h.vp[1] + ' · sem. ' + h.weeks + '<br><small>' + new Date(h.d).toLocaleString() + '</small>')); if (h.resp) row.appendChild(btn('▶ Ver', function () { watch(h); }, '')); b.appendChild(row); });
    });
  }
  function watch(h) { var ov = $('xov'); if (ov) ov.remove(); var s = SS(); s.fast = false; try { window.__startGame({ human: h.side, level: h.level, seed: h.seed, replay: h.resp.map(function (r) { return { r: r }; }), watch: true }); } catch (e) { } }
  function offlineInfo() {
    overlay('📴 Sin conexión', function (b) {
      b.appendChild(el('p', '', 'Este archivo lleva dentro el motor, la IA, las imágenes, los modelos 3D y los reglamentos: <b>no necesita internet</b> para jugar contra la IA, guardar, deshacer, ver repeticiones, estadísticas y tutorial.'));
      b.appendChild(el('p', '', '<b>Sí necesita conexión:</b> solo el modo online entre dos dispositivos (WebRTC), y únicamente para el primer intercambio de códigos.'));
      b.appendChild(el('p', '', 'Tus partidas, estadísticas y lo que la IA ha aprendido se guardan en este navegador. Usa «Exportar» para tener una copia o llevarlas a otro dispositivo.'));
      b.appendChild(el('p', 'sub', 'Para instalarlo como app (icono propio, pantalla completa y actualización automática) hay una carpeta «pwa» con una versión lista para alojar; ver LEEME.'));
    });
  }

  /* ---------- integración en la interfaz existente ---------- */
  function addTools() {
    var t = $('tools'); if (!t || $('bX')) return;
    [['bX', '📊', 'Estado de la partida', togglePanel], ['bHelp', '💡', 'Ayuda y consejo para la decisión actual', helpPopup], ['bSet', '⚙', 'Ajustes', settings]].forEach(function (d) { var b = el('button', '', d[1]); b.id = d[0]; b.title = d[2]; b.onclick = d[3]; t.appendChild(b); });
  }
  function patchMenu() {
    var mc = $('menucard'); if (mc && !mc.querySelector('.xmenu') && mc.children.length > 3) {
      var d = el('div', 'xmenu'); d.appendChild(btn('🎓 Tutorial: aprende jugando', tutorial, 'ok big')); d.appendChild(btn('📬 Partidas asíncronas con un amigo (GitHub)', function () { if (X.asyncUI) X.asyncUI(); }, 'ok big')); d.appendChild(btn('⚙ Ajustes, accesibilidad, estilo de la IA y estadísticas', settings, 'sec')); mc.appendChild(d);
    }
    var md = $('modals'); if (md) [].forEach.call(md.querySelectorAll('.mbox'), function (bx) {
      if (bx.dataset.x) return; bx.dataset.x = 1; var mh = bx.querySelector('.mh'); var t = mh ? mh.textContent : '';
      if (t === 'Menú') { var body = bx.querySelector('.mbody'); body.insertBefore(btn('⚙ Ajustes, accesibilidad y estadísticas', function () { settings(); }, 'sec'), body.firstChild); return; }
      if (lastReq && HELP[lastReq.kind] && !/Partida online|Unirme|Crear partida|Resumen/.test(t) && mh) { var q = el('button', 'xq', '💡'); q.title = '¿Qué hago aquí? / consejo'; q.onclick = function (e) { e.stopPropagation(); helpPopup(); }; mh.appendChild(q); }
    });
  }
  var X = window.SekiX = { el: el, btn: btn, overlay: overlay, saveCfg: saveCfg, backup: backup, merge: mergeBackup, dl: dl, req: onReq, bias: function () { var p = AI.PERSONAS[CFG.persona]; return p ? p.bias : null; }, cfg: CFG, play: play, help: HELP, adviceHtml: adviceHtml, stats: readStats };


  /* ---------- sin conexión / instalación (solo cuando se sirve por http/https; desde un archivo local ya funciona sin conexión) ---------- */
  function swInit() {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    function banner(w) {
      if ($('xupd')) return; var b = el('div'); b.id = 'xupd'; b.innerHTML = '<span>Hay una versión nueva</span>'; var k = btn('Actualizar', function () { try { w.postMessage('SKIP_WAITING'); } catch (e) { location.reload(); } }, 'ok'); b.appendChild(k); document.body.appendChild(b);
    }
    navigator.serviceWorker.register('./sw.js').then(function (reg) {
      if (reg.waiting && navigator.serviceWorker.controller) banner(reg.waiting);
      reg.addEventListener('updatefound', function () { var w = reg.installing; if (!w) return; w.addEventListener('statechange', function () { if (w.state === 'installed' && navigator.serviceWorker.controller) banner(w); }); });
      function up() { try { reg.update(); } catch (e) { } } up(); setInterval(up, 300000); document.addEventListener('visibilitychange', function () { if (!document.hidden) up(); });
    }).catch(function () { });
    var rl = false; navigator.serviceWorker.addEventListener('controllerchange', function () { if (rl) return; rl = true; location.reload(); });
  }
  window.addEventListener('load', swInit);

  var css = '#xmeter{display:none;position:fixed;left:50%;transform:translateX(-50%);top:calc(max(6px,env(safe-area-inset-top)) + 36px);z-index:7;background:#2b241df2;border:1px solid #e3c447;border-radius:10px;padding:5px 12px;text-align:center;font-size:13px;pointer-events:none;min-width:200px}.xbar{display:flex;height:7px;border-radius:4px;overflow:hidden;margin-top:4px;background:#000}.xbar i{display:block;height:100%}.xbar .b0{background:#e3c447}.xbar .b1{background:#8d867b}' +
    '#xpanel{display:none;position:fixed;left:6px;top:calc(max(6px,env(safe-area-inset-top)) + 40px);width:min(86vw,320px);max-height:78vh;overflow:auto;z-index:21;background:#2b241df5;border:1px solid #8a7656;border-radius:10px;padding:8px 10px;font-size:12.5px}.xph{display:flex;justify-content:space-between;align-items:center}.xph button,#xcoach button,.xh button{background:none;border:0;color:#f1e9d8;font-size:16px}' +
    '.xtrack{display:flex;align-items:center;gap:2px;margin:6px 0}.xtrack i{width:10px;height:10px;border-radius:50%;background:#4a3f31}.xtrack i.past{background:#8a6d1f}.xtrack i.cur{background:#e3c447;box-shadow:0 0 6px #e3c447}.xtrack u{width:5px}.xt{width:100%;border-collapse:collapse;margin:6px 0}.xt th{text-align:left;font-weight:400;opacity:.8}.xt td,.xt th{padding:2px 4px;border-bottom:1px solid #4a3f31}.xt td{text-align:right}' +
    '.xcas{display:flex;flex-wrap:wrap;gap:3px;margin:6px 0}.cs{padding:1px 6px;border-radius:10px;font-size:11px;border:1px solid #000}.cs.c0{background:#e3c447;color:#1b1713}.cs.c1{background:#34302a;color:#f1e9d8;border-color:#8d867b}' +
    '#xcoach{display:none;position:fixed;left:50%;transform:translateX(-50%);bottom:calc(138px + env(safe-area-inset-bottom));width:min(94vw,440px);max-height:40vh;overflow:auto;z-index:55;background:#1f3a2cf2;border:1px solid #6fd39a;border-radius:10px;padding:8px 10px;font-size:13px}.xcbody{display:none}#xcoach.open .xcbody{display:block}#xcoach.open .xmore{display:none}.xmore{font-size:11px;opacity:.75}.xch{display:flex;justify-content:space-between;gap:6px}.xtip{margin-top:5px;color:#ffe9a8}' +
    '#xov{position:fixed;inset:0;z-index:70;background:#000b;display:flex;align-items:center;justify-content:center}.xbox{background:#2b241d;border:1px solid #8a7656;border-radius:12px;width:min(94vw,520px);max-height:88vh;display:flex;flex-direction:column}.xh{display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-bottom:1px solid #4a3f31}.xb{padding:10px 14px;overflow:auto;-webkit-overflow-scrolling:touch}' +
    '.xbtn{background:#4a3f31;color:#f1e9d8;border:1px solid #8a7656;border-radius:8px;padding:9px 12px;margin:3px;font-size:14px}.xbtn.ok{background:#8a6d1f;border-color:#e3c447;color:#fff}.xbtn.sel{border-color:#e3c447}.xbtn.tg{display:block;width:100%;text-align:left}.xbtn.big{display:block;width:100%;padding:12px}.xrow{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:6px 0}.xsel{width:100%;background:#3a3126;color:#f1e9d8;border:1px solid #6b5a45;border-radius:8px;padding:8px;font-size:14px}.xi{flex:1}.xq{position:absolute;right:34px;top:5px;background:none;border:1px solid #8a7656;border-radius:12px;color:#ffe9a8;font-size:13px;padding:0 6px}.xmenu{margin-top:8px}' +
    'body.xfs1 .mbox,body.xfs1 #hud,body.xfs1 #actbar,body.xfs1 #toast,body.xfs1 #cap,body.xfs1 #xpanel,body.xfs1 #xcoach{zoom:1.15}body.xfs2 .mbox,body.xfs2 #hud,body.xfs2 #actbar,body.xfs2 #toast,body.xfs2 #cap,body.xfs2 #xpanel,body.xfs2 #xcoach{zoom:1.32}' +
    'body.xhc{--hc:1}body.xhc .mbox,body.xhc #actbar,body.xhc #toast,body.xhc #xpanel{background:#000;border-color:#fff}body.xhc .btn,body.xhc #tools button{border-color:#fff;background:#000}body.xhc .s0{color:#ffd800}body.xhc .s1{color:#fff}' +
    'body.xcb .s0::before{content:"▲ "}body.xcb .s1::before{content:"■ "}body.xcb .cs.c0::before{content:"▲ "}body.xcb .cs.c1::before{content:"■ "}body.xrm .xpop{display:none}.xpop{position:fixed;left:50%;top:38%;transform:translateX(-50%);z-index:8;font-size:34px;font-weight:800;text-shadow:0 2px 6px #000;pointer-events:none;animation:xup 1.3s ease-out forwards}@keyframes xup{0%{opacity:0;transform:translate(-50%,20px) scale(.6)}20%{opacity:1;transform:translate(-50%,0) scale(1.15)}100%{opacity:0;transform:translate(-50%,-70px) scale(1)}}body.xrm *{transition:none!important;animation:none!important}#xupd{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(150px + env(safe-area-inset-bottom));z-index:80;background:#1f3a2c;border:1px solid #6fd39a;border-radius:10px;padding:6px 10px;display:flex;gap:8px;align-items:center}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  window.addEventListener('load', function () { setTimeout(function () { addTools(); applyCfg(); patchMenu(); new MutationObserver(function () { patchMenu(); }).observe(document.body, { childList: true, subtree: true }); }, 300); });
})();
