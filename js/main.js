// ===== Tag Rush — app: game sessions, main loop, online flow =====
(function () {
  const TR = window.TR;
  const $ = (s) => document.querySelector(s);
  const DT = TR.DT;

  const app = (TR.app = { session: null, party: null, menuGame: null });
  let renderer, menuRenderer, last = performance.now(), acc = 0, menuAcc = 0, lastTick = -1;

  function me() {
    const p = TR.account.profile;
    return { name: p.username, guest: !!TR.account.guest, skin: p.skin, hat: p.hat, trail: p.trail, level: TR.account.level(), power: TR.ABILITIES[p.power] ? p.power : 'double' };
  }
  // Random: with 4 players or fewer (1v1, 2v2) pick one of the small maps, otherwise a big one
  function pickMap(id, n) {
    if (id && id !== 'random') return id;
    const pool = TR.MAPS.filter((m) => !!m.small === ((n || 99) <= 4));
    return (pool.length ? pool : TR.MAPS)[Math.floor(Math.random() * (pool.length || TR.MAPS.length))].id;
  }
  function botRoster(n, diff, used) {
    const names = TR.rng(Date.now()).shuffle(TR.BOT_NAMES.slice()).filter((x) => !used.includes(x));
    const skins = TR.SKINS.filter((s) => s.price <= 900).map((s) => s.id);
    const hats = TR.HATS.map((h) => h.id), trails = ['dust', 'sparkle', 'bubbles', 'fire', 'stars', 'none'];
    const out = [];
    for (let i = 0; i < n; i++) out.push({ power: TR.ABILITY_IDS[Math.floor(Math.random() * TR.ABILITY_IDS.length)], id: 'bot' + i, name: names[i % names.length], kind: 'bot', level: diff, skin: skins[Math.floor(Math.random() * skins.length)], hat: Math.random() < 0.6 ? hats[Math.floor(Math.random() * hats.length)] : 'none', trail: trails[Math.floor(Math.random() * trails.length)] });
    return out;
  }
  function needBots(mode, humans, bots) {
    if (mode === 'freeze') return Math.max(bots, 7 - humans);
    return Math.max(bots, 2 - humans);
  }

  // ---------------- local game ----------------
  app.startLocal = function (s) {
    TR.sfx.unlock();
    const roster = [];
    const P = me();
    roster.push({ id: 'L0', name: P.name, kind: 'local', slot: 0, skin: P.skin, hat: P.hat, trail: P.trail, team: s.team || null, power: P.power });
    if (s.locals >= 2) roster.push({ id: 'L1', name: s.p2.name || 'Player 2', kind: 'local', slot: 1, skin: s.p2.skin, hat: 'none', trail: 'dust', power: s.p2.power });
    if (s.locals >= 3) roster.push({ id: 'L2', name: s.p3.name || 'Player 3', kind: 'local', slot: 2, skin: s.p3.skin, hat: 'none', trail: 'dust', power: s.p3.power });
    if (s.locals >= 4 && s.p4) roster.push({ id: 'L3', name: s.p4.name || 'Player 4', kind: 'local', slot: 3, skin: s.p4.skin, hat: 'none', trail: 'dust', power: s.p4.power });
    const nb = needBots(s.mode, roster.length, s.bots);
    roster.push(...botRoster(nb, s.diff, roster.map((r) => r.name)));
    const cfg = { mapId: pickMap(s.map, roster.length), mode: s.mode, time: s.time, roundTime: s.round || 30, noPowers: s.powers === 'off', noBoxes: s.boxes === 'off', seed: (Math.random() * 1e9) | 0, roster };
    begin({ kind: 'local', cfg, game: new TR.Game(cfg), locals: roster.filter((r) => r.kind === 'local'), again: () => app.startLocal(s) });
  };

  function begin(sess) {
    app.session = sess;
    const state = sess.game || sess.view;
    renderer.setMap(TR.mapById(sess.cfg.mapId));
    state.localIds = sess.locals.map((l) => l.id);
    state.splitLabels = false;
    // key hint shown on each local player's power badge
    const solo = sess.locals.length === 1;
    app.refreshKeys = () => {
      state.localKeys = {};
      for (const l of sess.locals) { const b = TR.input.bindings[l.slot || 0]; state.localKeys[l.id] = TR.input.isTouch() && solo ? '' : TR.input.keyName(b.power); }
    };
    app.refreshKeys();
    const myPower = (TR.ABILITIES[(sess.locals[0] && sess.locals[0].power) || me().power] || TR.ABILITIES.double);
    $('#touch-pw').textContent = myPower.icon;
    state.noPowers = !!sess.cfg.noPowers; // 'No powers' match: nobody can use a picked power
    $('#touch-pw').classList.toggle('hidden', state.noPowers);
    TR.input.solo = sess.locals.length === 1;
    sess.resultsShown = false;
    acc = 0; lastTick = -1;
    document.body.classList.add('in-game');
    TR.ui.hideAll();
    $('#modal-results').classList.add('hidden');
    $('#touch').classList.toggle('hidden', !(TR.input.isTouch() && sess.locals.length === 1));
    $('#pause-btn').classList.remove('hidden');
    TR.sfx.startMusic();
  }
  function endSession(toScreen) {
    const sess = app.session;
    app.session = null;
    document.body.classList.remove('in-game');
    $('#touch').classList.add('hidden'); $('#pause-btn').classList.add('hidden'); $('#modal-pause').classList.add('hidden');
    TR.sfx.stopMusic();
    TR.ui.go(toScreen || 'home');
    return sess;
  }
  app.quit = function () {
    const sess = app.session;
    if (sess && sess.kind === 'host' && app.party) { app.party.inGame = false; app.party.broadcast({ t: 'abort' }); }
    endSession(sess && sess.kind !== 'local' && app.party ? 'online' : 'home');
  };

  function layout(n) {
    const W = renderer.canvas.width, H = renderer.canvas.height;
    if (n <= 1) return { views: [{ x: 0, y: 0, w: W, h: H }] };
    if (n === 2) return { views: [{ x: 0, y: 0, w: W / 2, h: H }, { x: W / 2, y: 0, w: W / 2, h: H }] };
    return { views: [{ x: 0, y: 0, w: W / 2, h: H / 2 }, { x: W / 2, y: 0, w: W / 2, h: H / 2 }, { x: 0, y: H / 2, w: W / 2, h: H / 2 }], overview: { x: W / 2, y: H / 2, w: W / 2, h: H / 2 } };
  }

  function finishMatch(sess) {
    if (sess.resultsShown) return;
    sess.resultsShown = true;
    const game = sess.game;
    const res = sess.results || game.results();
    const mode = sess.cfg.mode;
    const mine = sess.locals.map((l) => l.id);
    const myRes = res.find((r) => r.id === mine[0]);
    let reward = '';
    if (myRes) {
      const out = TR.account.applyResult(myRes, mode);
      reward = `+${myRes.coins} <span class="coin-icon"></span> coins · +${myRes.xp} XP`;
      if (out.levelUp) reward += `<br>⭐ LEVEL UP! You are now level ${out.levelUp} (+${out.bonus} bonus coins)`;
      if (TR.account.guest) reward += '<br><small style="color:var(--muted)">Log in to save progress to your account</small>';
      TR.sfx.play(myRes.won ? 'win' : 'lose');
    }
    const winText = sess.game ? game.winText : sess.view.winText;
    const title = myRes ? (myRes.won ? '🏆 You win!' : (mode === 'freeze' ? 'Your team lost' : '💥 You lost!')) : 'Match over';
    const isClient = sess.kind === 'client', isHost = sess.kind === 'host';
    TR.ui.showResults(res, {
      title, sub: winText, mine, mode, reward,
      againText: isHost ? 'Play again' : 'Play again',
      onAgain: isClient ? null : () => (isHost ? app.hostStart() : sess.again()),
      menuText: sess.kind === 'local' ? 'Menu' : 'Back to lobby',
      onMenu: () => { if (isHost && app.party) { app.party.inGame = false; app.party.broadcast({ t: 'tolobby' }); } endSession(sess.kind === 'local' ? 'home' : 'online'); },
    });
    if (isHost && app.party) app.party.broadcast({ t: 'end', results: res, winText });
  }

  // ---------------- online: host ----------------
  app.createParty = async function () {
    $('#online-error').textContent = 'Creating party…';
    try {
      app.party = new TR.Party();
      wireParty(app.party);
      await app.party.host(me(), TR.ui.lobby);
      $('#online-error').textContent = '';
      TR.ui.renderOnline();
    } catch (e) { $('#online-error').textContent = e.message; app.party = null; }
  };
  app.hostStart = function () {
    const party = app.party; if (!party || !party.isHost) return;
    const L = TR.ui.lobby;
    const roster = party.members.map((m) => ({ id: m.id, name: m.name, kind: m.id === 'h' ? 'local' : 'remote', slot: 0, skin: m.skin, hat: m.hat, trail: m.trail, power: m.power }));
    const nb = needBots(L.mode, roster.length, L.bots);
    roster.push(...botRoster(nb, L.diff, roster.map((r) => r.name)));
    const cfg = { mapId: pickMap(L.map, roster.length), mode: L.mode, time: L.time, roundTime: L.round || 30, noPowers: L.powers === 'off', noBoxes: L.boxes === 'off', seed: (Math.random() * 1e9) | 0, roster };
    const game = new TR.Game(cfg);
    cfg.roster = game.players.map((p) => ({ id: p.id, name: p.name, kind: p.kind === 'bot' ? 'bot' : 'human', skin: p.skin, hat: p.hat, trail: p.trail, team: p.team }));
    party.inGame = true; party.stq = {}; party.viewTick = {};
    party.broadcast({ t: 'start', cfg });
    begin({ kind: 'host', cfg, game, locals: [{ id: 'h', slot: 0 }], snapT: 0, events: [] });
  };
  function wireParty(party) {
    party.on('members', () => { if (TR.ui.screen === 'online') TR.ui.renderLobby(); });
    party.on('left', (id, m) => {
      TR.ui.toast(`${m ? m.name : 'A player'} left`);
      const s = app.session;
      if (s && s.kind === 'host') { const p = s.game.players.find((x) => x.id === id); if (p) { p.kind = 'bot'; p.owned = false; p.brain = new TR.Bot(p, 'medium'); } }
    });
    // client messages
    party.on('lobby', () => { if (TR.ui.screen === 'online') TR.ui.renderLobby(); });
    party.on('start', (msg) => {
      const view = new TR.RemoteView(msg.cfg, party.myId);
      begin({ kind: 'client', cfg: msg.cfg, view, locals: [{ id: party.myId, slot: 0 }] });
    });
    party.on('snap', (msg) => {
      const s = app.session; if (!s || s.kind !== 'client') return;
      s.view.push(msg.s);
    });
    party.on('ev', (msg) => {
      const s = app.session; if (!s || s.kind !== 'client' || !msg.ev) return;
      const ev = s.view.filterEvents(msg.ev);
      if (ev.length) s.pendingEvents = (s.pendingEvents || []).concat(ev);
    });
    party.on('end', (msg) => {
      const s = app.session; if (!s || s.kind !== 'client') return;
      s.results = msg.results; s.view.winText = msg.winText;
      setTimeout(() => finishMatch(s), 300);
    });
    party.on('abort', () => { if (app.session && app.session.kind === 'client') { TR.ui.toast('The host ended the match'); endSession('online'); } });
    party.on('tolobby', () => { $('#modal-results').classList.add('hidden'); if (app.session && app.session.kind === 'client') endSession('online'); });
    party.on('closed', (why) => {
      TR.ui.toast(why || 'Disconnected');
      if (app.session && app.session.kind === 'client') endSession('online');
      app.party = null; $('#modal-results').classList.add('hidden');
      if (TR.ui.screen === 'online') TR.ui.renderOnline();
    });
  }
  app.joinParty = async function (code) {
    $('#online-error').textContent = 'Joining…';
    try {
      app.party = new TR.Party();
      wireParty(app.party);
      await app.party.join(code, me());
      $('#online-error').textContent = '';
      TR.ui.renderOnline();
      TR.ui.toast('Joined the party!');
    } catch (e) { $('#online-error').textContent = e.message; app.party = null; }
  };
  app.leaveParty = function () {
    if (app.party) { if (app.party.isHost) app.party.broadcast({ t: 'abort' }); app.party.leave(); }
    app.party = null; TR.ui.renderOnline();
  };

  // ---------------- menu background: a live bot match ----------------
  function newMenuGame() {
    const map = TR.MAPS[Math.floor(Math.random() * TR.MAPS.length)];
    const roster = botRoster(6, 'hard', []);
    app.menuGame = new TR.Game({ mapId: map.id, mode: 'classic', time: 60, seed: (Math.random() * 1e9) | 0, roster });
    app.menuGame.phase = 'play';
    app.menuGame.localIds = [];
    menuRenderer.setMap(map);
    app.menuFollow = roster[0].id;
  }

  // ---------------- main loop ----------------
  // bg = called by the background timer (the host's tab is hidden or slowed down): run the game, skip drawing
  let lastRaf = 0;
  function frame(now, bg) {
    if (bg) { if (!(app.session && app.session.kind === 'host' && !app.session.paused)) return; }
    else { requestAnimationFrame(frame); lastRaf = performance.now(); }
    let dt = (now - last) / 1000; last = now;
    if (dt > 0.1) dt = 0.1;
    const sess = app.session;
    if (sess) {
      if (sess.paused) { renderer.update(0, null); }
      else if (sess.kind === 'local' || sess.kind === 'host') {
        const g = sess.game;
        acc += dt;
        let steps = 0;
        while (acc >= DT && steps < 6) {
          const inputs = {};
          for (const l of sess.locals) inputs[l.id] = TR.input.read(l.slot, sess.locals.length === 1);
          if (sess.kind === 'host') for (const p of g.players) if (p.kind === 'remote') inputs[p.id] = { net: (ep) => app.party.takeStates(p.id, ep) }; // they move themselves; we copy
          g.step(inputs);
          if (g.events.length) {
            renderer.onEvents(g.events, g, g.localIds);
            if (sess.kind === 'host') sess.events.push(...g.events);
            g.events.length = 0;
          }
          acc -= DT; steps++;
        }
        if (steps >= 6) acc = 0;
        if (sess.kind === 'host') {
          sess.snapT += dt;
          if (sess.snapT >= 1 / 30) { sess.snapT = 0; app.party.broadcastFast({ t: 'snap', s: g.snapshot() }); if (sess.events.length) app.party.broadcast({ t: 'ev', ev: sess.events.slice(-40) }); sess.events = []; }
        }
        if (g.phase === 'over' && g.phaseT <= 0) finishMatch(sess);
      } else if (sess.kind === 'client') {
        // fixed 60Hz input ticks: each one is numbered, sent to the host, and moves my player right away
        const v = sess.view; v.pacc += dt; let n = 0;
        while (v.pacc >= DT && n < 6) {
          const inp = v.phase === 'play' ? TR.input.read(0, true) : { l: false, r: false, j: false, dash: 0, pw: false }; // keys pressed before GO don't count
          v.tickInput(inp);
          v.pacc -= DT; n++;
        }
        if (n >= 6) v.pacc = 0;
        const out = v.takeOut(); if (out) app.party.sendStates(out);
        v.update(dt);
        if (v.localEv.length) { renderer.onEvents(v.localEv, v, v.localIds); v.localEv = []; }
        if (sess.pendingEvents) { renderer.onEvents(sess.pendingEvents, sess.view, sess.view.localIds); sess.pendingEvents = null; }
      }
      if (bg) return;
      const state = sess.game || sess.view;
      renderer.update(sess.paused ? 0 : dt, state);
      // one shared screen for everyone on this device (the camera zooms to fit them all)
      const lay = layout(1);
      const views = [Object.assign({ pid: sess.locals[0].id, pids: sess.locals.length > 1 ? sess.locals.map((l) => l.id) : null }, lay.views[0])];
      const alpha = sess.kind === 'client' ? 1 : TR.clamp(acc / DT, 0, 1);
      renderer.render(state, views, alpha, {
        dt, overview: lay.overview,
        tick: (n) => { if (n !== lastTick && n > 0) { lastTick = n; TR.sfx.play('tick'); } },
      });
    } else if (app.menuGame) {
      const g = app.menuGame;
      menuAcc += dt;
      while (menuAcc >= DT) { g.step({}); g.phase = g.phase === 'over' ? 'over' : 'play'; if (g.events.length) { menuRenderer.onEvents(g.events.filter((e) => !['count', 'go', 'msg', 'feed', 'over'].includes(e.t)), g, []); g.events.length = 0; } menuAcc -= DT; }
      if (g.phase === 'over' || g.timeLeft <= 1) newMenuGame();
      // follow whoever is IT for an exciting view
      const it = g.players.find((p) => p.it);
      if (it) app.menuFollow = it.id;
      menuRenderer.update(dt, g);
      menuRenderer.render(g, [{ pid: app.menuFollow, x: 0, y: 0, w: menuRenderer.canvas.width, h: menuRenderer.canvas.height }], TR.clamp(menuAcc / DT, 0, 1), { dt, noHud: true });
    }
  }

  // ---------------- pause ----------------
  function pause(on) {
    const s = app.session; if (!s) return;
    showPauseSettings(false);
    if (s.kind !== 'local') { // online games can't freeze time for everyone
      $('#modal-pause').classList.toggle('hidden', !on); s.paused = false; return;
    }
    s.paused = on; $('#modal-pause').classList.toggle('hidden', !on);
    if (on) TR.input.clear();
  }
  function showPauseSettings(on) {
    $('#pause-main').classList.toggle('hidden', on); $('#pause-set').classList.toggle('hidden', !on);
    $('#modal-pause .panel').classList.toggle('set-open', on);
    if (on) TR.ui.renderPauseSettings();
  }
  window.addEventListener('keydown', (e) => {
    if ((e.code === 'Escape' || e.code === 'KeyP') && app.session && !TR.input.capturing && $('#modal-results').classList.contains('hidden')) pause($('#modal-pause').classList.contains('hidden'));
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && app.session && app.session.kind === 'local' && !app.session.resultsShown) pause(true); });

  // ---------------- boot ----------------
  async function boot() {
    renderer = new TR.Renderer($('#game'));
    menuRenderer = new TR.Renderer($('#menu-bg'));
    window.addEventListener('resize', () => { renderer.resize(); menuRenderer.resize(); });
    TR.input.setupTouch($('#touch'));
    $('#pause-btn').onclick = () => pause(true);
    $('#pause-resume').onclick = () => pause(false);
    $('#pause-resume2').onclick = () => pause(false);
    $('#pause-settings').onclick = () => { TR.sfx.play('click'); showPauseSettings(true); };
    $('#pause-back').onclick = () => { TR.sfx.play('click'); showPauseSettings(false); };
    $('#pause-quit').onclick = () => { $('#modal-pause').classList.add('hidden'); app.quit(); };
    document.addEventListener('pointerdown', () => TR.sfx.unlock(), { once: true });
    TR.ui.init();
    await TR.account.init();
    TR.ui.go('home');
    if (TR.account.dailyGift) TR.ui.toast('🎁 Daily bonus: +100 coins!', 3500);
    if (TR.account.gift) setTimeout(() => TR.ui.showGift(), TR.account.dailyGift ? 3800 : 300);
    newMenuGame();
    requestAnimationFrame(frame);
    // When the HOST's tab is in the background, browsers stop drawing it (and slow its timers to 1 a second), which froze the
    // whole match and made the other players jump around. A tiny background worker keeps ticking at full speed: it keeps the
    // host's game running whenever normal frames stop coming.
    try {
      const wk = new Worker(URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},16)'], { type: 'text/javascript' })));
      wk.onmessage = () => { if (performance.now() - lastRaf > 60) frame(performance.now(), true); };
    } catch (e) { /* no workers: nothing to do */ }
    TR.debug = { app, renderer };
    checkForUpdate();
    setInterval(() => { if (!app.session) checkForUpdate(); }, 5 * 60 * 1000);
  }
  // Browsers (and Macs, where Ctrl+F5 does nothing) can keep an old copy of the game.
  // Ask the site which version is live; if it's newer, reload once to pick it up.
  async function checkForUpdate() {
    try {
      const html = await (await fetch('index.html?check=' + Date.now(), { cache: 'no-store' })).text();
      const m = html.match(/\?v=([0-9a-z-]+)/i);
      if (!m || m[1] === TR.GAME_VERSION) return;
      if (sessionStorage.getItem('tr-upd') === m[1]) return; // already tried this one
      sessionStorage.setItem('tr-upd', m[1]);
      TR.ui.toast('⬆️ Updating to the newest version…', 2000);
      setTimeout(() => location.replace(location.pathname + '?v=' + m[1]), 900);
    } catch (e) { /* offline: keep playing */ }
  }
  boot();
})();
