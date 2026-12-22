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
      this.stq = {}; this.viewTick = {};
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
      conn.on('open', () => { conn._fast = openFast(conn, (m) => handle(m)); });
      const handle = (msg) => {
        if (!msg || typeof msg !== 'object') return;
        if (msg.t === 'hello') {
          if (msg.v !== TR.GAME_VERSION) { conn.send({ t: 'oldver' }); setTimeout(() => conn.close(), 300); return; }
          if (this.members.length >= 10) { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 300); return; }
          if (this.inGame) { conn.send({ t: 'busy' }); setTimeout(() => conn.close(), 300); return; }
          id = 'p' + TR.uid().slice(0, 5);
          this.conns[id] = conn;
          const m = { id, name: clean(msg.name), guest: !!msg.guest, skin: msg.skin, hat: msg.hat, trail: msg.trail, level: msg.level | 0, power: TR.ABILITIES[msg.power] ? msg.power : 'double' };
          this.members.push(m);
          conn.send({ t: 'welcome', id, code: this.code });
          this.broadcastLobby();
          this.emit('members', this.members);
        } else if (msg.t === 'st' && id && Array.isArray(msg.b)) {
          // where the joiner's player is, straight from their own screen (they move themselves)
          let q = this.stq[id];
          if (!q || msg.e > q.e) q = this.stq[id] = Object.assign([], { e: msg.e, top: 0 }); // a new turn: older moves no longer count
          if (msg.e !== q.e) return;
          for (const a of msg.b) if (a[0] > q.top) { q.push(a); q.top = a[0]; } // late / doubled messages are skipped
          if (msg.vt > (this.viewTick[id] || 0)) this.viewTick[id] = msg.vt;
        } else if (msg.t === 'update' && id) {
          const m = this.members.find((x) => x.id === id);
          if (m) { m.name = m.nick || clean(msg.name); m.skin = msg.skin; m.hat = msg.hat; m.trail = msg.trail; if (TR.ABILITIES[msg.power]) m.power = msg.power; this.broadcastLobby(); this.emit('members', this.members); }
        }
      };
      conn.on('data', handle);
      conn.on('close', () => {
        if (!id) return;
        delete this.conns[id]; delete this.inputs[id]; delete this.stq[id]; delete this.viewTick[id];
        const m = this.members.find((x) => x.id === id);
        this.members = this.members.filter((x) => x.id !== id);
        this.broadcastLobby();
        this.emit('left', id, m);
        this.emit('members', this.members);
      });
    }
    broadcast(msg) { for (const id in this.conns) { try { if (this.conns[id].open) this.conns[id].send(msg); } catch (e) {} } }
    // the fast lane (game updates): a lost packet is simply skipped, so it can never hold up the next ones
    broadcastFast(msg) {
      let str = null;
      for (const id in this.conns) {
        const c = this.conns[id];
        try {
          if (c._fast && c._fast.readyState === 'open') c._fast.send(str || (str = JSON.stringify(msg)));
          else if (c.open) c.send(msg);
        } catch (e) {}
      }
    }
    broadcastLobby() { this.broadcast({ t: 'lobby', members: this.members, settings: this.settings }); }
    // only the host can rename, and only players without an account (guests)
    rename(id, name) {
      if (!this.isHost) return false;
      const m = this.members.find((x) => x.id === id);
      if (!m || !m.guest) return false;
      m.nick = clean(name); m.name = m.nick;
      this.broadcastLobby(); this.emit('members', this.members);
      return true;
    }
    setSettings(s) { this.settings = s; this.broadcastLobby(); }
    // The joiner's newest moves for this tick (they always move themselves, the host never guesses).
    // Normally 1. Behind after a hiccup: a few at a time (a quick fast-forward, not a teleport).
    // That only changes what OTHER people see; the joiner's own screen is never pulled back.
    takeStates(id, epoch) {
      const q = this.stq[id];
      if (!q || q.e !== epoch || !q.length) return null;
      const n = q.length <= 4 ? 1 : Math.min(8, Math.ceil(q.length / 4));
      const ev = []; let last = null;
      for (let i = 0; i < n; i++) { last = q.shift(); if (last[11]) ev.push(last[11]); }
      return { s: last, pc: last[10] | 0, ev, vt: this.viewTick[id] };
    }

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
          const handle = (msg) => {
            if (!msg || typeof msg !== 'object') return;
            if (msg.t === 'welcome') { clearTimeout(timer); settled = true; this.peer = peer; this.hostConn = conn; this.myId = msg.id; this.code = code; resolve(code); }
            else if (msg.t === 'full') fail('That party is full');
            else if (msg.t === 'oldver') fail('You and the host have different versions of the game. BOTH of you: refresh the page (Mac: Cmd + Shift + R, Windows: Ctrl + F5), then try again.');
            else if (msg.t === 'busy') fail('That party is in a match — try again when it ends');
            else if (msg.t === 'lobby') { this.members = msg.members; this.settings = msg.settings; this.emit('lobby', msg); }
            else this.emit(msg.t, msg);
          };
          conn.on('open', () => { this.hostFast = openFast(conn, handle); conn.send(Object.assign({ t: 'hello', v: TR.GAME_VERSION }, me)); });
          conn.on('data', handle);
          conn.on('close', () => { if (settled) this.emit('closed', 'The host closed the party'); else fail('Connection closed'); });
        });
      });
    }
    sendStates(msg) {
      const c = this.hostConn; if (!c || !c.open) return;
      msg.t = 'st';
      try { if (this.hostFast && this.hostFast.readyState === 'open') this.hostFast.send(JSON.stringify(msg)); else c.send(msg); } catch (e) {}
    }
    sendUpdate(me) { if (this.hostConn && this.hostConn.open) this.hostConn.send(Object.assign({ t: 'update' }, me)); }
    leave() {
      try { if (this.peer) this.peer.destroy(); } catch (e) {}
      this.peer = null; this.conns = {}; this.hostConn = null; this.hostFast = null; this.members = []; this.code = null;
    }
  }
  // A second WebRTC channel on the same connection, set up the same way on both sides (no extra handshake):
  // unordered and never re-sent, so one lost packet can't freeze everything behind it like the main channel does.
  function openFast(conn, onMsg) {
    try {
      const pc = conn.peerConnection; if (!pc) return null;
      const fc = pc.createDataChannel('fast', { negotiated: true, id: 9, ordered: false, maxRetransmits: 0 });
      fc.onmessage = (e) => { let m = null; try { m = JSON.parse(e.data); } catch (er) { return; } onMsg(m); };
      return fc;
    } catch (e) { return null; }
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
  // the movement part of powers, the same as Game.usePower, so they happen on my screen instantly
  TR.PRED_POWERS = {
    double: (b, fx) => { b.vy = -TR.PHYS.JUMP * (fx.jump ? 1.28 : 1); b.onGround = false; },
    rocket: (b) => { b.vy = -TR.PHYS.PAD * 0.92; b.onGround = false; },
    dash: (b) => { b.dashT = 0.36; b.dashDir = b.facing || 1; b.dashCd = 0; },
  };
  const MOVE_EV = { jump: 1, djump: 1, land: 1, pad: 1, dash: 1 };
  const r1 = (v) => Math.round(v * 10) / 10, r3 = (v) => Math.round(v * 1000) / 1000;
  // How online works for the joiner:
  //  * MY player is moved by MY screen, always (instant controls). The host just copies where I say I am.
  //    A slow or lost packet can't pull me back or teleport me, because the host never "corrects" my moves.
  //  * Only when the host itself moves me (a teleporter, a stun, being frozen, my Blink, a size change)
  //    does it take over; then it hands control back and my screen carries on from there.
  //  * Everyone else is played back ~100ms in the past on a smooth clock. If updates stop for a moment,
  //    they pause, then play a little faster until caught up, instead of jumping across the map.
  class RemoteView {
    constructor(cfg, myId) {
      this.cfg = cfg; this.mode = cfg.mode; this.map = TR.mapById(cfg.mapId); this.myId = myId;
      this.snaps = []; this.players = []; this.items = []; this.portals = []; this.traps = [];
      this.timeLeft = cfg.mode === 'knockout' ? cfg.roundTime || 30 : cfg.time; this.phase = 'countdown'; this.round = 1;
      this.meta = {}; for (const r of cfg.roster) this.meta[r.id] = r;
      this.byId = {};
      this.world = new TR.World(this.map);
      this.doors = (this.map.doors || []).map((d) => Object.assign({}, d, { held: 0, openT: 0, isOpen: false }));
      this.me = null; this.myEpoch = null; this.seq = 0; this.pc = 0; this.out = []; this.localEv = [];
      this.errX = 0; this.errY = 0; this.pacc = 0; this.ghostT = 0; this.squashT = 0; this.adoptN = 0;
      this.rt = undefined; this.off = undefined; this.delay = 6; // render clock, in host ticks (60 a second)
    }
    // the host lets my screen move me: alive, not stunned / frozen / dizzy / teleporting, and the match is on
    isFree(r, ph) { return !!r && ph === 'play' && !!r[17]; }
    predMods(r) {
      const fx = {}; if (r[9]) for (const kv of r[9].split(',')) fx[kv.split(':')[0]] = 1;
      const it = !!(r[8] & 1), team = (this.meta[r[0]] || {}).team;
      return { fx, m: { speed: (fx.speed ? 1.4 : 1) * (this.mode !== 'freeze' ? (it ? 1.07 : 1) : team === 'blue' ? 1.08 : 1), jump: fx.jump ? 1.28 : 1, grav: fx.feather ? 0.55 : 1, doubleJump: !!fx.double } };
    }
    // take over my player from the host's copy (start of the match, or after the host moved me)
    adopt(r) {
      const b = TR.newBody(r[1], r[2], r[5], r[6]);
      b.vx = r[3]; b.vy = r[4]; b.facing = r[7] || 1; b.onGround = !!(r[8] & 8); b.dashT = r[11] || 0; b.dashCd = r[12] || 0;
      if (b.onGround) b.coyote = TR.PHYS.COYOTE;
      b.jHeld = true; // a jump key still held from before doesn't fire a new jump
      this.me = b; this.myEpoch = r[16]; this.out.length = 0; this.adoptN++;
    }
    localEvent(t, extra) {
      const b = this.me; this.localEv.push(Object.assign({ t, id: this.myId, x: b.x + b.w / 2, y: b.y + b.h }, extra || {}));
    }
    // one fixed 60Hz tick of my own input: move my player right here
    tickInput(inp) {
      const latest = this.snaps[this.snaps.length - 1];
      const r = latest && latest.pl.find((x) => x[0] === this.myId);
      if (!this.isFree(r, latest && latest.ph)) { this.me = null; return; }
      if (!this.me || r[16] !== this.myEpoch) this.adopt(r);
      const b = this.me, pm = this.predMods(r);
      if (this.ghostT > 0) this.ghostT -= TR.DT;
      if (this.squashT > 0) this.squashT -= TR.DT;
      b.phase = !!pm.fx.ghost || this.ghostT > 0;
      // my power: fire it here at once; the host is told (a press counter, so a lost packet can't lose it)
      const pow = r[14], def = TR.ABILITIES[pow];
      const ready = def && !this.cfg.noPowers && !(r[15] > 0.2) && !(this.lastFire && this.seq - this.lastFire < 45);
      if (ready && (inp.pw || (pow === 'double' && TR.airJumpPress(b, inp)))) {
        this.pc++; this.lastFire = this.seq;
        if (TR.PRED_POWERS[pow]) {
          TR.PRED_POWERS[pow](b, pm.fx);
          if (pow === 'double') this.localEvent('djump'); else if (pow === 'rocket') this.localEvent('pad', { power: true }); else this.localEvent('dash', { big: true });
        }
        if (pow === 'invis') this.ghostT = def.dur || 0;
      }
      const ev = TR.stepActor(this.world, b, inp, TR.DT, pm.m);
      if (ev) { this.localEvent(ev); if (ev === 'land') this.squashT = 0.12; }
      // never leave the map (can't really happen, but never get lost)
      const W = this.map.w * TR.T, H = this.map.h * TR.T;
      if (!(b.x > 0 && b.x < W && b.y > -200 && b.y < H)) { this.me = null; return; }
      this.seq++;
      this.out.push([this.seq, r1(b.x), r1(b.y), r1(b.vx), r1(b.vy), b.facing, b.onGround ? 1 : 0, r3(b.dashT), r3(b.dashCd), (inp.l ? 1 : 0) | (inp.r ? 2 : 0) | (inp.j ? 4 : 0), this.pc, ev || 0]);
    }
    // my moves since last time, to send to the host (only while I move myself)
    takeOut() {
      if (!this.out.length || !this.me) { this.out.length = 0; return null; }
      const msg = { e: this.myEpoch, vt: this.rt === undefined ? 0 : Math.floor(this.rt), b: this.out.slice(-12) };
      this.out.length = 0; return msg;
    }
    isChaser(p) { return this.mode === 'freeze' ? p.team === 'red' : p.it; }
    push(s) {
      if (this.lastTk !== undefined && s.tk !== undefined && s.tk <= this.lastTk) return; // an older update arriving late: ignore it
      this.lastTk = s.tk;
      const now = performance.now();
      s.rt = now;
      // the host's clock vs mine: the quickest-arriving update tells best (slowly forgets, in case the host slows down)
      const o = s.tk - now * 0.06;
      this.off = this.off === undefined ? o : Math.max(o, this.off - 0.03);
      // doors: copy the host's state into my own world
      if (s.dr) s.dr.forEach((r, i) => {
        const d = this.doors[i]; if (!d) return;
        const open = !!r[0]; d.held = r[1]; d.openT = r[2];
        if (open !== d.isOpen) { d.isOpen = open; for (const [tx, ty] of d.tiles) this.world.tiles[ty * this.world.W + tx] = open ? TR.AIR : TR.ONEWAY; }
      });
      this.snaps.push(s); if (this.snaps.length > 400) this.snaps.shift();
    }
    // events from the host: my own jumps / landings already happened on my screen, so skip those
    filterEvents(evs) { return evs.filter((e) => !(e.id === this.myId && MOVE_EV[e.t])); }
    update(dt) {
      if (!this.snaps.length) return;
      dt = dt || 1 / 60;
      const latest = this.snaps[this.snaps.length - 1], now = performance.now();
      // smooth render clock: normally real time; behind (after a pause in updates) -> play a bit faster to catch up
      const target = now * 0.06 + this.off - this.delay;
      if (this.rt === undefined || Math.abs(target - this.rt) > 300) this.rt = Math.min(target, latest.tk);
      else {
        const e = target - this.rt;
        this.rt += dt * 60 * (1 + TR.clamp(e * 0.04, -0.3, 1));
        if (this.rt > latest.tk) this.rt = latest.tk; // no news yet: wait right here (never guess ahead)
      }
      const t = this.rt;
      let a = this.snaps[0], b = latest;
      for (let i = this.snaps.length - 1; i > 0; i--) { if (this.snaps[i - 1].tk <= t) { a = this.snaps[i - 1]; b = this.snaps[i]; break; } }
      if (a.tk > t) b = a;
      const span = b.tk - a.tk, k = span > 0 ? TR.clamp((t - a.tk) / span, 0, 1) : 1;
      this.phase = latest.ph; this.timeLeft = latest.tl; this.round = latest.rd; this.winText = latest.wt;
      const amap = {}; for (const r of a.pl) amap[r[0]] = r;
      // my own player's glide (only after the host moved me, and only if it's close by)
      const ease = Math.exp(-dt * 12);
      this.errX *= ease; this.errY *= ease; if (Math.abs(this.errX) < 0.3) this.errX = 0; if (Math.abs(this.errY) < 0.3) this.errY = 0;
      const mine = latest.pl.find((r) => r[0] === this.myId);
      this.players = b.pl.map((rb) => {
        const own = rb[0] === this.myId;
        const ra = amap[rb[0]] || rb;
        const r = own && mine ? mine : rb; // my own flags (IT, powers...) come from the newest update
        const m = this.meta[r[0]] || {};
        let p = this.byId[r[0]];
        if (!p) p = this.byId[r[0]] = { id: r[0] };
        // a teleport between two updates: show the new spot (don't slide across the map); the comet flight is followed
        const big = Math.abs(ra[1] - rb[1]) + Math.abs(ra[2] - rb[2]) > 120 + 30 * Math.max(1, span) && !(rb[10] && rb[10].startsWith('travel'));
        p.x = big ? rb[1] : TR.lerp(ra[1], rb[1], k); p.y = big ? rb[2] : TR.lerp(ra[2], rb[2], k);
        p.prevX = p.x; p.prevY = p.y;
        p.vx = rb[3]; p.vy = rb[4]; p.w = rb[5]; p.h = rb[6]; p.facing = rb[7];
        const f = r[8];
        p.it = !!(f & 1); p.frozen = !!(f & 2); p.alive = !!(f & 4); p.onGround = !!(rb[8] & 8); p.stun = !!(f & 16); p.dizzy = !!(f & 32); p.immune = !!(f & 64);
        p.fx = {}; if (r[9]) for (const kv of r[9].split(',')) { const [kk, vv] = kv.split(':'); p.fx[kk] = parseFloat(vv); }
        p.warp = rb[10] ? { phase: rb[10].split(':')[0], t: parseFloat(rb[10].split(':')[1]), color: +rb[10].split(':')[2] } : null;
        p.dashT = rb[11]; p.dashCd = r[12]; p.squash = rb[13]; p.power = r[14]; p.powerCd = r[15] || 0;
        p.name = m.name; p.skin = m.skin; p.hat = m.hat; p.trail = m.trail; p.team = m.team || null;
        if (own) {
          const b2 = this.me, mode = b2 ? this.adoptN : -1;
          const rx = b2 ? b2.x : p.x, ry = b2 ? b2.y : p.y;
          // switching who moves me (host <-> my screen): glide from where I was shown, unless it's a real teleport
          if (this.lastMode !== undefined && mode !== this.lastMode && this.lastShown) {
            const ex = this.lastShown.x - rx, ey = this.lastShown.y - ry;
            if (Math.abs(ex) + Math.abs(ey) < 250 && !p.warp) { this.errX = ex; this.errY = ey; } else { this.errX = 0; this.errY = 0; }
          }
          this.lastMode = mode;
          if (p.warp) { this.errX = 0; this.errY = 0; }
          p.x = rx + this.errX; p.y = ry + this.errY; p.prevX = p.x; p.prevY = p.y;
          if (b2) { p.vx = b2.vx; p.vy = b2.vy; p.facing = b2.facing; p.onGround = b2.onGround; p.dashT = b2.dashT; p.w = b2.w; p.h = b2.h; p.squash = this.squashT > 0 ? 1 : 0; if (this.ghostT > 0) p.fx.ghost = this.ghostT; }
          this.lastShown = { x: p.x, y: p.y };
        }
        return p;
      });
      this.items = b.it.map((r) => ({ id: r[0], kind: r[1], x: r[2], y: r[3], t: r[4] }));
      this.portals = b.po.map((r) => ({ id: r[0], a: { x: r[1], y: r[2] }, b: { x: r[3], y: r[4] }, t: r[5], open: !!r[6], closeT: r[7], hue: r[8] }));
      this.traps = b.tr.map((r) => ({ id: r[0], x: r[1], y: r[2], t: r[3] }));
    }
  }
  TR.RemoteView = RemoteView;
})();
