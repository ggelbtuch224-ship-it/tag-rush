// ===== Tag Rush — online parties (PeerJS / WebRTC, works on static hosting) =====
// The host's device runs the game. Friends join with a 5-letter party code,
// send their key presses, and get back what's happening ~30 times a second.
(function () {
  const TR = window.TR;
  const PREFIX = 'tagrush-v1-';
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const PeerCls = () => window.Peer || (window.peerjs && window.peerjs.Peer);

  class Party {
    constructor() {
      this.inq = {}; this.acks = {};
      this.peer = null; this.conns = {}; this.isHost = false; this.code = null;
      this.members = []; // [{id, name, skin, hat, trail, level, host}]
      this.inputs = {}; this.handlers = {}; this.myId = null; this.hostConn = null;
      this.settings = null;
    }
    on(ev, fn) { this.handlers[ev] = fn; }
    emit(ev, ...a) { if (this.handlers[ev]) this.handlers[ev](...a); }
    static available() { return !!PeerCls(); }

    // ---------------- host ----------------
    host(me, settings, tries = 0) {
      return new Promise((resolve, reject) => {
        const P = PeerCls(); if (!P) return reject(new Error('Online play could not load (no internet?)'));
        let code = ''; for (let i = 0; i < 5; i++) code += ALPHA[Math.floor(Math.random() * ALPHA.length)];
        const peer = new P(PREFIX + code, { debug: 0 });
        let done = false;
        peer.on('open', () => {
          done = true; this.peer = peer; this.code = code; this.isHost = true; this.myId = 'h';
          this.members = [Object.assign({ id: 'h', host: true }, me)];
          this.settings = settings;
          resolve(code);
        });
        peer.on('error', (err) => {
          if (!done && err.type === 'unavailable-id' && tries < 4) { peer.destroy(); this.host(me, settings, tries + 1).then(resolve, reject); return; }
          if (!done) { reject(new Error(niceErr(err))); return; }
          console.warn('peer error', err);
        });
        peer.on('connection', (conn) => this.accept(conn));
        peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
      });
    }
    accept(conn) {
      let id = null;
      conn.on('data', (msg) => {
        if (!msg || typeof msg !== 'object') return;
        if (msg.t === 'hello') {
          if (msg.v !== TR.GAME_VERSION) { conn.send({ t: 'oldver' }); setTimeout(() => conn.close(), 300); return; }
          if (this.members.length >= 10) { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 300); return; }
          if (this.inGame) { conn.send({ t: 'busy' }); setTimeout(() => conn.close(), 300); return; }
          id = 'p' + TR.uid().slice(0, 5);
          this.conns[id] = conn;
          const m = { id, name: clean(msg.name), skin: msg.skin, hat: msg.hat, trail: msg.trail, level: msg.level | 0, power: TR.ABILITIES[msg.power] ? msg.power : 'double' };
          this.members.push(m);
          conn.send({ t: 'welcome', id, code: this.code });
          this.broadcastLobby();
          this.emit('members', this.members);
        } else if (msg.t === 'in' && id && msg.b) {
          // numbered inputs, one per client tick: the host plays them back one per game tick
          const q = this.inq[id] || (this.inq[id] = []);
          msg.b.forEach((a, k) => q.push({ s: msg.s + k, l: !!a[0], r: !!a[1], j: !!a[2], dash: a[3] | 0, pw: a[4] | 0, c: !!a[5] }));
        } else if (msg.t === 'in' && id) {
          const a = msg.i || [];
          const prev = this.inputs[id];
          this.inputs[id] = { l: !!a[0], r: !!a[1], j: !!a[2], dash: (a[3] | 0) || (prev ? prev.dash : 0), pw: (a[4] | 0) || (prev ? prev.pw : 0) };
        } else if (msg.t === 'update' && id) {
          const m = this.members.find((x) => x.id === id);
          if (m) { m.name = clean(msg.name); m.skin = msg.skin; m.hat = msg.hat; m.trail = msg.trail; if (TR.ABILITIES[msg.power]) m.power = msg.power; this.broadcastLobby(); this.emit('members', this.members); }
        }
      });
      conn.on('close', () => {
        if (!id) return;
        delete this.conns[id]; delete this.inputs[id]; delete this.inq[id]; delete this.acks[id];
        const m = this.members.find((x) => x.id === id);
        this.members = this.members.filter((x) => x.id !== id);
        this.broadcastLobby();
        this.emit('left', id, m);
        this.emit('members', this.members);
      });
    }
    broadcast(msg) { for (const id in this.conns) { try { if (this.conns[id].open) this.conns[id].send(msg); } catch (e) {} } }
    broadcastLobby() { this.broadcast({ t: 'lobby', members: this.members, settings: this.settings }); }
    setSettings(s) { this.settings = s; this.broadcastLobby(); }
    // The key presses to play for this player this tick, in order, each exactly once.
    // Normally 1. Empty during a lag hiccup (the player waits instead of the host guessing,
    // which used to make the joiner snap / teleport). 2 while catching up after a hiccup.
    takeInputs(id) {
      const q = this.inq[id];
      if (!q || !q.length) return this.acks[id] === undefined && this.inputs[id] ? [this.takeHeld(id)] : [];
      // a huge pile-up (over 1.5s behind): skip ahead, keeping any dash / power / jump presses
      while (q.length > 90) { const d = q.shift(); q[0].dash = q[0].dash || d.dash; q[0].pw = q[0].pw || d.pw; q[0].j = q[0].j || d.j; }
      const n = q.length > 3 ? 2 : 1, out = [];
      for (let i = 0; i < n && q.length; i++) { const k = q.shift(); this.acks[id] = k.s; out.push({ l: k.l, r: k.r, j: k.j, dash: k.dash, pw: k.pw, c: k.c }); }
      return out;
    }
    takeInput(id) { const a = this.takeInputs(id); return a.length ? a[a.length - 1] : null; }
    takeHeld(id) { const i = this.inputs[id]; if (!i) return null; const out = Object.assign({}, i); if (i.dash) i.dash = 0; if (i.pw) i.pw = 0; return out; }

    // ---------------- client ----------------
    join(code, me) {
      code = (code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      return new Promise((resolve, reject) => {
        const P = PeerCls(); if (!P) return reject(new Error('Online play could not load (no internet?)'));
        if (code.length !== 5) return reject(new Error('Party codes have 5 letters'));
        const peer = new P(undefined, { debug: 0 });
        let settled = false;
        const fail = (m) => { if (!settled) { settled = true; reject(new Error(m)); try { peer.destroy(); } catch (e) {} } };
        const timer = setTimeout(() => fail('Could not reach that party. Check the code and try again.'), 12000);
        peer.on('error', (err) => { if (err.type === 'peer-unavailable') fail('No party with code ' + code); else if (!settled) fail(niceErr(err)); else this.emit('closed', 'Connection problem'); });
        peer.on('open', () => {
          const conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
          conn.on('open', () => conn.send(Object.assign({ t: 'hello', v: TR.GAME_VERSION }, me)));
          conn.on('data', (msg) => {
            if (!msg || typeof msg !== 'object') return;
            if (msg.t === 'welcome') { clearTimeout(timer); settled = true; this.peer = peer; this.hostConn = conn; this.myId = msg.id; this.code = code; resolve(code); }
            else if (msg.t === 'full') fail('That party is full');
            else if (msg.t === 'oldver') fail('You and the host have different versions of the game. BOTH of you: refresh the page (Mac: Cmd + Shift + R, Windows: Ctrl + F5), then try again.');
            else if (msg.t === 'busy') fail('That party is in a match — try again when it ends');
            else if (msg.t === 'lobby') { this.members = msg.members; this.settings = msg.settings; this.emit('lobby', msg); }
            else this.emit(msg.t, msg);
          });
          conn.on('close', () => { if (settled) this.emit('closed', 'The host closed the party'); else fail('Connection closed'); });
        });
      });
    }
    sendInput(inp) {
      if (!this.hostConn || !this.hostConn.open) return;
      const key = (inp.l ? 1 : 0) + (inp.r ? 2 : 0) + (inp.j ? 4 : 0);
      const now = performance.now();
      // send on change, on dash, and every 100ms as a keep-alive
      if (key !== this.lastKey || inp.dash || inp.pw || now - (this.lastSend || 0) > 100) {
        this.hostConn.send({ t: 'in', i: [inp.l ? 1 : 0, inp.r ? 1 : 0, inp.j ? 1 : 0, inp.dash || 0, inp.pw ? 1 : 0] });
        this.lastKey = key; this.lastSend = now;
      }
    }
    sendInputs(first, batch) { if (this.hostConn && this.hostConn.open && batch.length) this.hostConn.send({ t: 'in', s: first, b: batch }); }
    sendUpdate(me) { if (this.hostConn && this.hostConn.open) this.hostConn.send(Object.assign({ t: 'update' }, me)); }
    leave() {
      try { if (this.peer) this.peer.destroy(); } catch (e) {}
      this.peer = null; this.conns = {}; this.hostConn = null; this.members = []; this.code = null;
    }
  }
  function clean(n) { return String(n || 'Player').replace(/[^\w \-]/g, '').slice(0, 16) || 'Player'; }
  function niceErr(err) {
    const t = err && err.type;
    if (t === 'browser-incompatible') return 'This browser does not support online play';
    if (t === 'network' || t === 'server-error' || t === 'socket-error') return 'Could not connect to the online server. Check your internet.';
    return (err && err.message) || 'Connection error';
  }
  TR.Party = Party;

  // ---------- client-side view of a match, built from host snapshots ----------
  // the movement part of powers, copied from Game.usePower so the joiner sees them instantly
  TR.PRED_POWERS = {
    double: (b, fx) => { b.vy = -TR.PHYS.JUMP * (fx.jump ? 1.28 : 1); b.onGround = false; },
    rocket: (b) => { b.vy = -TR.PHYS.PAD * 0.92; b.onGround = false; },
    dash: (b) => { b.dashT = 0.36; b.dashDir = b.facing || 1; b.dashCd = 0; },
  };
  class RemoteView {
    constructor(cfg, myId) {
      this.cfg = cfg; this.mode = cfg.mode; this.map = TR.mapById(cfg.mapId); this.myId = myId;
      this.snaps = []; this.players = []; this.items = []; this.portals = []; this.traps = [];
      this.timeLeft = cfg.time; this.phase = 'countdown'; this.round = 1;
      this.meta = {}; for (const r of cfg.roster) this.meta[r.id] = r;
      this.byId = {};
      // prediction: my own player moves on my screen right away, then gets corrected by the host
      this.world = new TR.World(this.map);
      this.doors = (this.map.doors || []).map((d) => Object.assign({}, d, { held: 0, openT: 0, isOpen: false }));
      this.seq = 0; this.hist = []; this.pred = null; this.errX = 0; this.errY = 0; this.pacc = 0;
    }
    canPredict(r, ph) {
      if (!r || ph !== 'play') return false;
      const f = r[8];
      return !!(f & 4) && !(f & 2) && !(f & 16) && !(f & 32) && !r[10];
    }
    predMods(r) {
      const fx = {}; if (r[9]) for (const kv of r[9].split(',')) fx[kv.split(':')[0]] = 1;
      const it = !!(r[8] & 1), team = (this.meta[r[0]] || {}).team;
      return { fx, m: { speed: (fx.speed ? 1.4 : 1) * (this.mode !== 'freeze' ? (it ? 1.07 : 1) : team === 'blue' ? 1.08 : 1), jump: fx.jump ? 1.28 : 1, grav: fx.feather ? 0.55 : 1, doubleJump: !!fx.double } };
    }
    // one fixed 60Hz tick of my own input: remember it, move my predicted player
    tickInput(inp) {
      const seq = ++this.seq;
      const latest = this.snaps[this.snaps.length - 1];
      const r = latest && latest.pl.find((x) => x[0] === this.myId);
      if (this.pred && this.canPredict(r, latest.ph)) {
        const b = this.pred;
        const h = { seq, inp, st: { coyote: b.coyote, buffer: b.buffer, jHeld: b.jHeld, jumping: b.jumping, airJumps: b.airJumps, comboJumps: b.comboJumps, dashDir: b.dashDir, dashT: b.dashT, dashCd: b.dashCd, facing: b.facing, padLaunch: b.padLaunch, groundType: b.groundType } };
        this.hist.push(h);
        if (this.hist.length > 120) this.hist.shift();
        const pm = this.predMods(r); b.phase = !!pm.fx.ghost;
        // my power: fire it here too (same moment as the host), so I don't snap when the host does it
        const pow = r[14], ready = !this.cfg.noPowers && !(r[15] > 0) && !(this.lastFire && seq - this.lastFire < 45) && !this.hist.some((x) => x.fire);
        if (ready && TR.PRED_POWERS[pow] && (inp.pw || (pow === 'double' && TR.airJumpPress(b, inp)))) { h.fire = pow; this.lastFire = seq; }
        // the host fires these powers exactly when my screen did (never on its own), so we can't disagree
        if (TR.PRED_POWERS[pow]) inp.pw = h.fire ? 1 : 0;
        if (h.fire) TR.PRED_POWERS[h.fire](b, pm.fx);
        TR.stepActor(this.world, b, inp, TR.DT, pm.m);
        h.px = b.x; h.py = b.y; // where I predicted I'd be after this key press
      } else this.hist.length = 0;
      return seq;
    }
    reconcile(s) {
      const r = s.pl.find((x) => x[0] === this.myId);
      if (!this.canPredict(r, s.ph)) { this.pred = null; this.hist.length = 0; return; }
      const ack = s.ak ? s.ak[this.myId] : undefined;
      if (ack === undefined) { this.pred = null; return; } // host isn't sending acks: no prediction
      // the host agrees with where I predicted I'd be: keep my prediction untouched (no rounding errors creep in)
      const done = this.hist.find((h) => h.seq === ack);
      const agree = this.pred && done && done.px !== undefined && Math.abs(done.px - r[1]) < 1 && Math.abs(done.py - r[2]) < 1;
      while (this.hist.length && this.hist[0].seq <= ack) this.hist.shift();
      if (agree) return;
      const old = this.pred ? { x: this.pred.x, y: this.pred.y } : null;
      const b = this.pred && this.pred.w === r[5] && this.pred.h === r[6] ? this.pred : (this.pred = TR.newBody(r[1], r[2], r[5], r[6]));
      if (this.hist.length) Object.assign(b, this.hist[0].st);
      b.x = r[1]; b.y = r[2]; b.vx = r[3]; b.vy = r[4]; b.facing = r[7]; b.onGround = !!(r[8] & 8);
      if (!this.hist.length) { b.dashT = r[11]; b.dashCd = r[12]; } // otherwise exact values came from my own history
      if (b.onGround) b.coyote = Math.max(b.coyote, TR.PHYS.COYOTE);
      const pm = this.predMods(r); b.phase = !!pm.fx.ghost;
      for (const h of this.hist) { if (h.fire) TR.PRED_POWERS[h.fire](b, pm.fx); TR.stepActor(this.world, b, h.inp, TR.DT, pm.m); }
      if (old) {
        const ex = old.x - b.x, ey = old.y - b.y;
        if (Math.abs(ex) + Math.abs(ey) > 700) { this.errX = 0; this.errY = 0; } // a real teleport (blink, portal): snap
        // anything smaller (a box launched me, a tag knocked me back): glide there quickly instead of blinking
        else { this.errX += ex; this.errY += ey; } // small difference: glide into place
      }
    }
    isChaser(p) { return this.mode === 'freeze' ? p.team === 'red' : p.it; }
    push(s) {
      if (this.lastTk !== undefined && s.tk !== undefined && s.tk <= this.lastTk) return; // an older update arriving late: ignore it
      this.lastTk = s.tk;
      s.rt = performance.now();
      // doors: copy the host's state, and open/close them in my own world before re-predicting
      if (s.dr) s.dr.forEach((r, i) => {
        const d = this.doors[i]; if (!d) return;
        const open = !!r[0]; d.held = r[1]; d.openT = r[2];
        if (open !== d.isOpen) { d.isOpen = open; for (const [tx, ty] of d.tiles) this.world.tiles[ty * this.world.W + tx] = open ? TR.AIR : TR.ONEWAY; }
      });
      this.reconcile(s);
      this.snaps.push(s); if (this.snaps.length > 30) this.snaps.shift();
    }
    // interpolate ~100ms in the past for smooth movement
    update() {
      if (!this.snaps.length) return;
      this.errX *= 0.82; this.errY *= 0.82; if (Math.abs(this.errX) < 0.3) this.errX = 0; if (Math.abs(this.errY) < 0.3) this.errY = 0;
      const now = performance.now() - 100;
      let a = this.snaps[0], b = this.snaps[this.snaps.length - 1];
      for (let i = this.snaps.length - 1; i > 0; i--) { if (this.snaps[i - 1].rt <= now) { a = this.snaps[i - 1]; b = this.snaps[i]; break; } }
      const k = b.rt === a.rt ? 1 : TR.clamp((now - a.rt) / (b.rt - a.rt), 0, 1);
      const latest = this.snaps[this.snaps.length - 1];
      this.phase = latest.ph; this.timeLeft = latest.tl; this.round = latest.rd; this.winText = latest.wt;
      const amap = {}; for (const r of a.pl) amap[r[0]] = r;
      this.players = b.pl.map((r) => {
        const ra = amap[r[0]] || r;
        const m = this.meta[r[0]] || {};
        let p = this.byId[r[0]];
        if (!p) p = this.byId[r[0]] = { id: r[0] };
        const big = Math.abs(ra[1] - r[1]) + Math.abs(ra[2] - r[2]) > 200 && !(r[10] && r[10].startsWith('travel')); // teleported: don't slide across the map (but do follow the comet flight)
        p.x = big ? r[1] : TR.lerp(ra[1], r[1], k); p.y = big ? r[2] : TR.lerp(ra[2], r[2], k);
        p.prevX = p.x; p.prevY = p.y;
        p.vx = r[3]; p.vy = r[4]; p.w = r[5]; p.h = r[6]; p.facing = r[7];
        const f = r[8];
        p.it = !!(f & 1); p.frozen = !!(f & 2); p.alive = !!(f & 4); p.onGround = !!(f & 8); p.stun = !!(f & 16); p.dizzy = !!(f & 32); p.immune = !!(f & 64);
        p.fx = {}; if (r[9]) for (const kv of r[9].split(',')) { const [kk, vv] = kv.split(':'); p.fx[kk] = parseFloat(vv); }
        p.warp = r[10] ? { phase: r[10].split(':')[0], t: parseFloat(r[10].split(':')[1]), color: +r[10].split(':')[2] } : null;
        p.dashT = r[11]; p.dashCd = r[12]; p.squash = r[13]; p.power = r[14]; p.powerCd = r[15] || 0;
        p.name = m.name; p.skin = m.skin; p.hat = m.hat; p.trail = m.trail; p.team = m.team || null;
        if (r[0] === this.myId) {
          const usePred = !!this.pred;
          const rx = usePred ? this.pred.x : p.x, ry = usePred ? this.pred.y : p.y;
          // switching between "my prediction" and "the host's copy" (e.g. stunned after a tag): glide, don't hop
          if (this.lastMode !== undefined && usePred !== this.lastMode && this.lastShown && !p.warp) {
            const ex = this.lastShown.x - rx, ey = this.lastShown.y - ry;
            if (Math.abs(ex) + Math.abs(ey) < 400) { this.errX = ex; this.errY = ey; } else { this.errX = 0; this.errY = 0; }
          }
          this.lastMode = usePred;
          if (p.warp) { this.errX = 0; this.errY = 0; }
          // show my own player where I predicted (instant controls), easing out small corrections
          p.x = rx + this.errX; p.y = ry + this.errY; p.prevX = p.x; p.prevY = p.y;
          if (usePred) { const b = this.pred; p.vx = b.vx; p.vy = b.vy; p.facing = b.facing; p.onGround = b.onGround; p.dashT = b.dashT; }
          this.lastShown = { x: p.x, y: p.y };
        }
        return p;
      });
      this.items = latest.it.map((r) => ({ id: r[0], kind: r[1], x: r[2], y: r[3], t: r[4] }));
      this.portals = latest.po.map((r) => ({ id: r[0], a: { x: r[1], y: r[2] }, b: { x: r[3], y: r[4] }, t: r[5], open: !!r[6], closeT: r[7], hue: r[8] }));
      this.traps = latest.tr.map((r) => ({ id: r[0], x: r[1], y: r[2], t: r[3] }));
    }
  }
  TR.RemoteView = RemoteView;
})();
