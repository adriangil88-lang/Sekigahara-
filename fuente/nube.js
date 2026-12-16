/* Sekigahara - nube y partidas asíncronas sobre GitHub (sin servidor propio).
 *  - Copia en la nube: un gist SECRETO de tu cuenta con tus partidas guardadas, estadísticas y lo aprendido por la IA.
 *  - Partidas asíncronas: cada partida es una incidencia (issue) del repositorio; cada tanda de jugadas es un comentario.
 *    El motor es determinista: ambos jugadores simulan la misma partida (semilla común) y se intercambian solo decisiones.
 *    El aviso al rival lo da GitHub (menciones @usuario → notificación en su móvil/correo).
 * Requiere un token de GitHub (clásico, permisos «public_repo» y «gist»; «repo» si el repositorio es privado). Se guarda solo en este navegador. */
(function () {
  'use strict';
  var X = window.SekiX, G = window.SekiGame; if (!X || !G) return;
  var el = X.el, btn = X.btn, overlay = X.overlay;
  var C = { token: '', repo: 'adriangil88-lang/Sekigahara-', login: '', gist: '', auto: 0 };
  try { var raw = JSON.parse(localStorage.getItem('seki_cloud') || 'null'); if (raw) Object.keys(raw).forEach(function (k) { C[k] = raw[k]; }); } catch (e) { }
  function save() { try { localStorage.setItem('seki_cloud', JSON.stringify(C)); } catch (e) { } }
  var GIST_FILE = 'sekigahara_copia.json', TITLE = 'Sekigahara · ';

  /* ---------- cliente de la API ---------- */
  function api(path, o) {
    o = o || {}; var h = { 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
    if (C.token) h.Authorization = 'Bearer ' + C.token; if (o.body) h['Content-Type'] = 'application/json'; if (o.etag) h['If-None-Match'] = o.etag;
    return fetch('https://api.github.com' + path, { method: o.method || 'GET', headers: h, body: o.body ? JSON.stringify(o.body) : undefined, keepalive: !!o.keepalive, cache: 'no-store' }).then(function (r) {
      if (r.status === 304) return { status: 304 };
      return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok) { var m = (j && j.message) || ('HTTP ' + r.status); if (r.status === 401) m = 'Token no válido o caducado'; if (r.status === 403 || r.status === 404) m += ' (¿permisos del token o nombre del repositorio?)'; throw new Error(m); }
        return { status: r.status, json: j, etag: r.headers.get('ETag') };
      });
    });
  }
  function whoami() { if (!C.token) return Promise.reject(new Error('Falta el token de GitHub')); return api('/user').then(function (r) { C.login = r.json.login; save(); return C.login; }); }

  /* ---------- copia en la nube (gist secreto) ---------- */
  function findGist() {
    if (C.gist) return Promise.resolve(C.gist);
    return api('/gists?per_page=100').then(function (r) { var g = (r.json || []).filter(function (x) { return x.files && x.files[GIST_FILE]; })[0]; if (g) { C.gist = g.id; save(); } return C.gist; });
  }
  function cloudUp() {
    var body = JSON.stringify(X.backup(true)), files = {}; files[GIST_FILE] = { content: body };
    return findGist().then(function (id) {
      if (id) return api('/gists/' + id, { method: 'PATCH', body: { files: files } });
      return api('/gists', { method: 'POST', body: { description: 'Sekigahara: copia de seguridad (partidas, estadísticas, IA)', public: false, files: files } }).then(function (r) { C.gist = r.json.id; save(); return r; });
    }).then(function () { return Math.round(body.length / 1024); });
  }
  function cloudDown(withWeights) {
    return findGist().then(function (id) {
      if (!id) throw new Error('Aún no hay copia en la nube de esta cuenta');
      return api('/gists/' + id).then(function (r) { var f = r.json.files[GIST_FILE]; if (!f) throw new Error('El gist no contiene la copia'); if (f.truncated && f.raw_url) return fetch(f.raw_url).then(function (x) { return x.text(); }); return f.content; });
    }).then(function (txt) { return X.merge(JSON.parse(txt), withWeights); });
  }
  window.addEventListener('load', function () { /* subida automática al terminar una partida (opcional) */
    var oe = G.prototype.emit; G.prototype.emit = function (t, d) { var e = oe.call(this, t, d); if (t === 'end' && C.auto && C.token && window.__S && window.__S.g === this && !window.__S.fast) setTimeout(function () { cloudUp().catch(function () { }); }, 3000); return e; };
  });

  /* ---------- partidas asíncronas ---------- */
  var HDR = /<!--SEKI (\{[\s\S]*?\})-->/;
  function parseHdr(body) { var m = HDR.exec(body || ''); if (!m) return null; try { return JSON.parse(m[1]); } catch (e) { return null; } }
  function sideName(s) { return s === 1 ? 'Tokugawa' : 'Ishida'; }
  function gameKey(n) { return C.repo + '#' + n; }
  function listGames() { return ensureLogin().then(listGames2); }
  function listGames2() {
    return api('/repos/' + C.repo + '/issues?state=open&per_page=50&sort=updated').then(function (r) {
      return (r.json || []).filter(function (i) { return !i.pull_request && i.title.indexOf(TITLE) === 0; }).map(function (i) { var h = parseHdr(i.body); return h ? { n: i.number, h: h, title: i.title, upd: i.updated_at } : null; })
        .filter(function (g) { return g && (g.h.host === C.login || g.h.guest === C.login); });
    });
  }
  function fetchComments(n, page, acc) {
    page = page || 1; acc = acc || [];
    return api('/repos/' + C.repo + '/issues/' + n + '/comments?per_page=100&page=' + page).then(function (r) { var j = r.json || []; acc = acc.concat(j); if (j.length === 100 && page < 30) return fetchComments(n, page + 1, acc); return acc; });
  }
  function entriesOf(comments) {
    var out = {}, last = 0;
    comments.forEach(function (c) { var m = /<!--SEKI (\{[\s\S]*?\})-->/.exec(c.body || ''); if (!m) return; var o; try { o = JSON.parse(m[1]); } catch (e) { return; } if (!o.m) return; o.m.forEach(function (p) { if (out[p[0]] === undefined) out[p[0]] = p[1]; }); });
    return out;
  }
  /* reconstruye, sin interfaz, el punto de la partida: cuántas decisiones hay, de quién es la siguiente petición y la lista de respuestas para reanudar */
  function build(seed, human, log) {
    var g = new G(seed, { announce: true, humanSide: human }), it = g.run(), x = it.next(), out = [], n = 0, guard = 0;
    while (!x.done) {
      if (++guard > 200000) break; var r = x.value;
      if (r.kind === 'announce') { out.push({ r: true }); x = it.next(true); continue; }
      var k = n + 1; if (log[k] === undefined) return { replay: out, n: n, pending: r.side, over: false };
      out.push({ r: log[k] }); n = k; x = it.next(log[k]);
    }
    return { replay: out, n: n, pending: null, over: true, winner: g.winner };
  }

  function transport(game, human) {
    var T = { async: true, n: 0, out: [], waiting: null, inbox: {}, closed: false, timer: null, known: 0, flushing: null };
    var opp = human === game.h.hostSide ? (game.h.host === C.login ? game.h.guest : game.h.host) : null;
    opp = game.h.host === C.login ? game.h.guest : game.h.host;
    T.send = function (o) { T.out.push([o.n, o.r]); clearTimeout(T.safety); T.safety = setTimeout(function () { T.flush(false).catch(function () { }); }, 600000); };
    T.flush = function (mention) {
      if (!T.out.length) return Promise.resolve(); var batch = T.out.splice(0), nn = batch[batch.length - 1][0];
      var txt = '<!--SEKI ' + JSON.stringify({ v: 1, side: human, m: batch }) + '-->\n🎴 **' + sideName(human) + '** ha jugado (decisiones ' + batch[0][0] + '–' + nn + ').' + (mention && opp ? '\n\n@' + opp + ' te toca.' : '');
      T.flushing = api('/repos/' + C.repo + '/issues/' + game.n + '/comments', { method: 'POST', body: { body: txt }, keepalive: true }).then(function () { }, function (e) { T.out = batch.concat(T.out); toast('No se pudieron enviar tus jugadas: ' + e.message + '. Se reintentará.'); throw e; });
      return T.flushing;
    };
    function apply(log) { Object.keys(log).forEach(function (k) { if (T.inbox[k] === undefined && +k > T.n0) T.inbox[k] = log[k]; }); }
    function check() { if (T.waiting && T.inbox[T.waiting.n] !== undefined) { var w = T.waiting; T.waiting = null; var v = T.inbox[w.n]; delete T.inbox[w.n]; w.res(v); return true; } return false; }
    function poll() {
      clearTimeout(T.timer); if (T.closed || !T.waiting) return;
      fetchComments(game.n).then(function (cs) { apply(entriesOf(cs)); if (!check()) T.timer = setTimeout(poll, document.hidden ? 60000 : 20000); }, function () { T.timer = setTimeout(poll, 45000); });
    }
    T.poll = poll;
    T.recv = function (n) { return T.flush(true).catch(function () { }).then(function () { return new Promise(function (res) { T.waiting = { n: n, res: res }; if (!check()) { setNote(true); poll(); } }); }); };
    document.addEventListener('visibilitychange', function () { if (document.hidden) { if (T.out.length) T.flush(!!T.waiting).catch(function () { }); } else if (T.waiting) poll(); });
    window.addEventListener('pagehide', function () { if (T.out.length) T.flush(false).catch(function () { }); });
    return T;
  }
  function toast(t) { try { var b = document.getElementById('toast'); b.innerHTML = t; b.style.display = 'block'; setTimeout(function () { b.style.display = 'none'; }, 4000); } catch (e) { } }
  var note = null;
  function setNote(on) { if (!note) { note = el('div'); note.id = 'xwait'; document.body.appendChild(note); } if (on) { note.innerHTML = '⏳ Esperando la jugada de tu rival. Te llegará un aviso de GitHub cuando juegue. <button id="xwchk">Comprobar ya</button>'; note.style.display = 'block'; var b = document.getElementById('xwchk'); b.onclick = function () { var S = window.__S; if (S && S.online && S.online.poll) S.online.poll(); }; } else note.style.display = 'none'; }

  function openGame(game) { return ensureLogin().then(function () { return openGame2(game); }); }
  function openGame2(game) {
    var human = game.h.host === C.login ? game.h.hostSide : 1 - game.h.hostSide;
    return fetchComments(game.n).then(function (cs) {
      var log = entriesOf(cs), b = build(game.h.seed, human, log), T = transport(game, human); T.n = b.n; T.n0 = b.n;
      var S = window.__S; S.fast = true;
      window.__startGame({ human: human, level: 'medio', seed: game.h.seed, replay: b.replay, online: T }); S.fast = false;
      var watch = setInterval(function () { if (!S.online || S.online !== T) { clearInterval(watch); setNote(false); return; } if (S.over) { clearInterval(watch); setNote(false); T.flush(false).then(function () { return api('/repos/' + C.repo + '/issues/' + game.n, { method: 'PATCH', body: { state: 'closed' } }); }).catch(function () { }); } }, 1500);
      var hook = setInterval(function () { if (!S.online || S.online !== T) { clearInterval(hook); return; } if (!T.waiting) setNote(false); }, 800);
      return b;
    });
  }
  function createGame(side, friend) { return ensureLogin().then(function () { return createGame2(side, friend); }); }
  function createGame2(side, friend) {
    var seed = (Math.random() * 1e9) | 0, h = { v: 1, seed: seed, hostSide: side, host: C.login, guest: friend, t: Date.now() };
    var body = 'Partida asíncrona de **Sekigahara** entre @' + C.login + ' (' + sideName(side) + ') y @' + friend + ' (' + sideName(1 - side) + ').\n\nAbre la aplicación y entra en «Partidas asíncronas». No borres ni edites los comentarios: contienen las jugadas.\n\n<!--SEKI ' + JSON.stringify(h) + '-->';
    return api('/repos/' + C.repo + '/issues', { method: 'POST', body: { title: TITLE + sideName(side) + ' vs ' + friend + ' · ' + seed, body: body } }).then(function (r) { return { n: r.json.number, h: h }; });
  }

  /* ---------- pantallas ---------- */
  function ensureLogin() { return C.login && C.token ? Promise.resolve(C.login) : whoami(); }
  function cloudUI() {
    overlay('☁ Nube y partidas asíncronas', function (b, close) {
      b.appendChild(el('p', 'sub', 'No hace falta ningún servidor mío: se usa tu cuenta de GitHub. El <b>token</b> se guarda solo en este navegador. Créalo en GitHub → Settings → Developer settings → Personal access tokens → <b>Tokens (classic)</b>, con permisos <b>public_repo</b> y <b>gist</b> (añade <b>repo</b> si usas un repositorio privado).'));
      var t = el('input', 'xin'); t.type = 'password'; t.placeholder = 'Token de GitHub (ghp_…)'; t.value = C.token; t.autocomplete = 'off'; b.appendChild(t);
      var r = el('input', 'xin'); r.placeholder = 'Repositorio de las partidas (usuario/nombre)'; r.value = C.repo; b.appendChild(r);
      var st = el('p', 'sub', C.login ? 'Conectado como <b>' + C.login + '</b>.' : 'Sin conectar.'); b.appendChild(st);
      function sv() { C.token = t.value.trim(); C.repo = r.value.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\/$/, ''); save(); }
      b.appendChild(btn('Probar conexión', function () { sv(); st.textContent = 'Comprobando…'; whoami().then(function (l) { st.innerHTML = '✔ Conectado como <b>' + l + '</b>.'; }, function (e) { st.textContent = '✖ ' + e.message; }); }, 'ok'));
      b.appendChild(el('h4', '', 'Copia en la nube'));
      b.appendChild(btn('☁ Subir mi copia ahora', function () { sv(); st.textContent = 'Subiendo…'; cloudUp().then(function (kb) { st.textContent = '✔ Copia subida (' + kb + ' KB).'; }, function (e) { st.textContent = '✖ ' + e.message; }); }));
      b.appendChild(btn('☁ Bajar la copia (se une con lo que ya tengo)', function () { sv(); st.textContent = 'Descargando…'; var w = confirm('¿Usar también lo que la IA ha aprendido guardado en la nube?\n\nAceptar: sí · Cancelar: conservar lo mío'); cloudDown(w).then(function (n) { st.textContent = '✔ Copia unida. Partidas añadidas: ' + n + '. Vuelve al inicio para verlas.'; }, function (e) { st.textContent = '✖ ' + e.message; }); }));
      var au = btn('', function () { C.auto = C.auto ? 0 : 1; save(); paint(); }, 'tg'); function paint() { au.innerHTML = (C.auto ? '☑ ' : '☐ ') + 'Subir la copia automáticamente al terminar cada partida'; } paint(); b.appendChild(au);
      b.appendChild(btn('📬 Partidas asíncronas…', function () { sv(); close(); asyncUI(); }, 'ok'));
      b.appendChild(el('p', 'sub', 'La copia es un <b>gist secreto</b> (no aparece en tu perfil, pero cualquiera con el enlace podría verlo): no contiene contraseñas.'));
    });
  }
  function asyncUI() {
    if (!C.token) { cloudUI(); return; }
    overlay('📬 Partidas asíncronas', function (b, close) {
      var info = el('p', 'sub', 'Cargando…'); b.appendChild(info); var list = el('div'); b.appendChild(list);
      b.appendChild(el('h4', '', 'Nueva partida con un amigo'));
      var fr = el('input', 'xin'); fr.placeholder = 'Usuario de GitHub de tu amigo'; b.appendChild(fr);
      var side = 1, row = el('div', 'xrow'); [['Tokugawa', 1], ['Ishida', 0]].forEach(function (o) { var q = btn(o[0], function () { side = o[1]; [].forEach.call(row.querySelectorAll('button'), function (x) { x.classList.remove('sel'); }); q.classList.add('sel'); }, o[1] === 1 ? 'sel' : ''); row.appendChild(q); }); b.appendChild(row);
      b.appendChild(btn('Crear y empezar', function () {
        var f = fr.value.trim().replace(/^@/, ''); if (!f) { info.textContent = 'Escribe el usuario de tu amigo.'; return; } info.textContent = 'Creando la partida…';
        ensureLogin().then(function () { return createGame(side, f); }).then(function (g) { close(); document.getElementById('menu').style.display = 'none'; return openGame({ n: g.n, h: g.h }); }).catch(function (e) { info.textContent = '✖ ' + e.message; });
      }, 'ok'));
      b.appendChild(el('p', 'sub', 'Tu amigo recibirá una mención de GitHub (notificación en su móvil o correo) al crearse la partida y cada vez que te toque a ti. Necesita su propia cuenta y token (la misma configuración de «Nube»). Si el repositorio es público, las decisiones de la partida son visibles para quien abra la incidencia.'));
      function refresh() {
        ensureLogin().then(listGames).then(function (gs) {
          list.innerHTML = ''; info.textContent = gs.length ? 'Tus partidas abiertas:' : 'No tienes partidas abiertas en ' + C.repo + '.';
          gs.forEach(function (g) {
            var row = el('div', 'xrow'), me = g.h.host === C.login, mySide = me ? g.h.hostSide : 1 - g.h.hostSide, rival = me ? g.h.guest : g.h.host; var lab = el('span', 'xi', '<b>' + sideName(mySide) + '</b> vs @' + rival + '<br><small>#' + g.n + ' · actualizada ' + new Date(g.upd).toLocaleString() + '</small><br><small class="st">…</small>'); row.appendChild(lab);
            fetchComments(g.n).then(function (cs) { var bb = build(g.h.seed, mySide, entriesOf(cs)); lab.querySelector('.st').textContent = bb.over ? 'Terminada' : bb.pending === mySide ? '▶ Te toca a ti' : '⏳ Juega el rival'; }, function () { });
            row.appendChild(btn('Abrir', function () { close(); document.getElementById('menu').style.display = 'none'; openGame(g).catch(function (e) { alert('No se pudo abrir: ' + e.message); document.getElementById('menu').style.display = 'flex'; }); }, 'ok')); list.appendChild(row);
          });
        }).catch(function (e) { info.textContent = '✖ ' + e.message; });
      }
      refresh();
    });
  }
  X.cloudUI = cloudUI; X.asyncUI = asyncUI; X._cloud = { api: api, C: C, build: build, entriesOf: entriesOf, cloudUp: cloudUp, cloudDown: cloudDown, createGame: createGame, listGames: listGames, openGame: openGame };
  var st = document.createElement('style'); st.textContent = '.xin{width:100%;background:#17130f;color:#f1e9d8;border:1px solid #6b5a45;border-radius:8px;padding:9px;margin:4px 0;font-size:15px}#xwait{display:none;position:fixed;left:8px;right:8px;top:calc(max(6px,env(safe-area-inset-top)) + 36px);z-index:9;background:#2b241df2;border:1px solid #e3c447;border-radius:8px;padding:6px 10px;font-size:12.5px}#xwait button{margin-left:6px;background:#4a3f31;color:#f1e9d8;border:1px solid #8a7656;border-radius:6px;padding:3px 8px}'; document.head.appendChild(st);
})();
