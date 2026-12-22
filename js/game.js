// ===== Tag Rush — game rules (runs on the host / single device) =====
(function () {
  const TR = window.TR;
  const T = TR.T, DT = TR.DT;

  // ---- Power-ups: all fire the moment you grab them (no extra button needed)
  TR.POWERUPS = {
    speed:  { name: 'Speed Rush',  icon: '⚡', color: '#ffd23f', dur: 6, w: 10 },
    jump:   { name: 'Moon Boots',  icon: '🥾', color: '#7cf29c', dur: 7, w: 9 },
    double: { name: 'Double Jump', icon: '🪽', color: '#9fd8ff', dur: 9, w: 9 },
    feather:{ name: 'Feather Fall',icon: '🪶', color: '#e6d3ff', dur: 7, w: 6 },
    shield: { name: 'Shield',      icon: '🛡️', color: '#58c7ff', dur: 7, w: 8 },
    ice:    { name: 'Ice Blast',   icon: '❄️', color: '#aef3ff', dur: 0, w: 7 },
    bolt:   { name: 'Lightning',   icon: '🌩️', color: '#fff27a', dur: 0, w: 7 },
    tiny:   { name: 'Tiny',        icon: '🐜', color: '#ffb37a', dur: 7, w: 6 },
    giant:  { name: 'Giant',       icon: '🦍', color: '#ff7a7a', dur: 6, w: 5 },
    rocket: { name: 'Rocket',      icon: '🚀', color: '#ff8a3d', dur: 0, w: 8 },
    slime:  { name: 'Slime Trap',  icon: '🟢', color: '#6dff6d', dur: 0, w: 7 },
    blink:  { name: 'Blink',       icon: '✨', color: '#ffffff', dur: 0, w: 6 },
  };
  // Powers: each player picks ONE before the match and uses it with their POWER key. It recharges on a cooldown.
  TR.ABILITIES = {
    double: { name: 'Double Jump', icon: '🪽', color: '#9fd8ff', cd: 8,  desc: 'Jump again in mid-air.' },
    rocket: { name: 'Rocket Leap', icon: '🚀', color: '#ff8a3d', cd: 14, desc: 'Blast straight up — reach the top floors.' },
    dash:   { name: 'Turbo Dash',  icon: '💨', color: '#7dff9a', cd: 10, desc: 'A huge burst forward.' },
    speed:  { name: 'Speed Rush',  icon: '⚡', color: '#ffd23f', cd: 16, dur: 4, desc: 'Run super fast for 4 seconds.' },
    invis:  { name: 'Ghost',       icon: '👻', color: '#c7c7ff', cd: 0, dur: 5, once: true, desc: 'Fade out for 5 seconds: walk through walls and nobody can tag you. Only once per game!' },
    shield: { name: 'Shield',      icon: '🛡️', color: '#58c7ff', cd: 20, dur: 5, desc: 'Blocks one tag for 5 seconds (a speed boost when you are IT).' },
    ice:    { name: 'Freeze Blast',icon: '❄️', color: '#aef3ff', cd: 20, desc: 'Freezes rivals near you for a moment.' },
    slime:  { name: 'Slime Trap',  icon: '🟢', color: '#6dff6d', cd: 12, desc: 'Drop a sticky trap behind you.' },
    tiny:   { name: 'Shrink',      icon: '🐜', color: '#ffb37a', cd: 16, dur: 5, desc: 'Get tiny and slip through gaps for 5 seconds.' },
    blink:  { name: 'Blink',       icon: '✨', color: '#ffffff', cd: 22, desc: 'Teleport — next to a target when you are IT, far away when you run.' },
  };
  TR.ABILITY_IDS = Object.keys(TR.ABILITIES);
  TR.WARP = { in: 0.32, travel: 0.24, out: 0.36 }; // teleport animation timing (seconds)
  TR.freezeReds = (n) => Math.max(1, Math.round(n * 3 / 7));
  TR.MODES = {
    classic: { name: 'Classic Tag', desc: 'One player is IT. Tag someone to pass it on. Whoever is IT when the clock hits 0 loses!' },
    knockout: { name: 'Knockout', desc: 'Short rounds. Whoever is IT when a round ends is knocked out. Last one standing wins!' },
    freeze: { name: 'Freeze Tag', desc: 'Red team is IT: tag Blue players to freeze them. A frozen player stays frozen until a Blue teammate touches them. Red wins by freezing everyone; Blue wins if time runs out. At least 3 Red vs 4 Blue (bots fill in).' },
  };

  const PCOLORS = ['#ff4757', '#2e86de', '#2ed573', '#ffa502', '#a55eea', '#1dd1a1', '#ff6b81', '#feca57', '#54a0ff', '#5f27cd', '#00d2d3', '#ff9f43'];

  class Game {
    constructor(cfg) {
      this.cfg = cfg;
      this.map = TR.mapById(cfg.mapId);
      this.world = new TR.World(this.map);
      this.nav = TR.Nav.get(this.map);
      if ((cfg.roster || []).some((r) => r.kind === 'bot')) TR.Nav.get(this.map, { speed: cfg.mode === 'freeze' ? 1.08 : 1.07, jump: 1, grav: 1 });
      if ((cfg.roster || []).some((r) => r.kind === 'bot' && r.level === 'impossible')) for (const k of [1, 1.07, 1.08]) { const sp = k * TR.BOT_LEVELS.impossible.boost; TR.Nav.get(this.map, { speed: sp, jump: TR.BOT_LEVELS.impossible.jboost, grav: 1, acc: sp * sp }); }
      this.mode = cfg.mode || 'classic';
      this.rng = TR.rng(cfg.seed || 12345);
      this.tick = 0;
      this.events = [];
      this.items = []; this.portals = []; this.traps = [];
      this.nextId = 1;
      this.itemT = 2; this.portalT = 5;
      this.phase = 'countdown'; this.phaseT = 3.2; this.lastCount = 4;
      this.round = 1;
      this.roundLen = TR.clamp(+cfg.roundTime || 30, 10, 120);
      this.timeLeft = this.mode === 'knockout' ? this.roundLen : cfg.time || 120;
      this.searchCache = {};
      this.noPowers = !!cfg.noPowers; // players chose 'No powers' before the game
      this.noBoxes = !!cfg.noBoxes;   // players chose 'No boxes' before the game
      this.doors = (this.map.doors || []).map((d) => Object.assign({}, d, { held: 0, openT: 0, isOpen: false }));
      // secret rooms (behind doors) never get spawns, boxes or teleporters on their own
      const inRoom = (s) => (this.map.doors || []).some((d) => d.room && s.x0 >= d.room[0] && s.x1 <= d.room[2] && s.y >= d.room[1] && s.y <= d.room[3] + 1);
      this.spots = this.nav.segs.filter((s) => !s.pad && s.x1 - s.x0 >= 2 && !inRoom(s));
      this.players = cfg.roster.map((r, i) => this.makePlayer(r, i));
      this.setupTeams();
      this.placePlayers();
      if (this.mode !== 'freeze') this.pickIt();
      for (const p of this.players) if (p.kind === 'bot') p.brain = new TR.Bot(p, p.level);
      // online joiners move themselves; 'epoch' counts each time the host takes over (unique per match)
      const base = ((cfg.seed || 1) % 9973 + 1) * 1000;
      for (const p of this.players) { p.epoch = base; p.owned = false; p.netPc = 0; p.lagT = 0; }
      this.past = []; // where everyone was over the last ~0.6s (fair tags for online chasers)
    }
    makePlayer(r, i) {
      const P = TR.PHYS;
      const b = TR.newBody(0, 0, P.PW, P.PH);
      return Object.assign(b, {
        id: r.id, name: r.name, kind: r.kind, slot: r.slot, level: r.level || 'medium', isHuman: r.kind !== 'bot',
        skin: r.skin || 'red', hat: r.hat || 'none', trail: r.trail || 'none', color: PCOLORS[i % PCOLORS.length],
        team: r.team || null, it: false, frozen: false, alive: true,
        fx: {}, stunT: 0, dizzyT: 0, immuneT: 0, noTag: {}, warp: null, warpCd: 0, size: 'normal',
        power: TR.ABILITIES[r.power] ? r.power : 'double', powerCd: 0, powerUses: 0,
        itTime: 0, freeTime: 0, tags: 0, freezes: 0, rescues: 0, roundsSurvived: 0, place: 0,
        input: { l: false, r: false, j: false, dash: 0 }, prevX: 0, prevY: 0, squash: 0,
      });
    }
    setupTeams() {
      if (this.mode !== 'freeze') return;
      // humans first decide, then bots fill: half red (taggers), half blue (runners)
      const n = this.players.length, reds = TR.freezeReds(n); // taggers are ~3/7 of everyone (3 vs 4 at minimum) so both sides have a fair chance
      const order = this.rng.shuffle(this.players.slice());
      const wantRed = order.filter((p) => p.team === 'red'), wantBlue = order.filter((p) => p.team === 'blue'), any = order.filter((p) => !p.team);
      let red = wantRed.slice(0, reds);
      const rest = wantRed.slice(reds).concat(any);
      for (const p of rest) if (red.length < reds && !wantBlue.includes(p)) red.push(p);
      for (const p of this.players) p.team = red.includes(p) ? 'red' : 'blue';
    }
    get canStart() { return true; }
    placePlayers() {
      const chosen = [];
      const cands = this.rng.shuffle(this.spots.slice());
      for (const p of this.players) {
        let best = null, bestD = -1;
        for (let k = 0; k < Math.min(60, cands.length); k++) {
          const s = cands[(k * 7 + chosen.length * 13) % cands.length];
          const x = s.cx, y = s.top;
          let d = 1e9;
          for (const c of chosen) d = Math.min(d, Math.hypot(c.x - x, (c.y - y) * 1.5));
          if (this.mode === 'freeze') for (const c of chosen) if (c.team !== p.team) d = Math.min(d, Math.hypot(c.x - x, c.y - y) * 0.7);
          if (d > bestD) { bestD = d; best = { x, y, team: p.team }; }
        }
        chosen.push(best);
        p.x = best.x - p.w / 2; p.y = best.y - p.h; p.prevX = p.x; p.prevY = p.y;
      }
    }
    pickIt() {
      const alive = this.players.filter((p) => p.alive);
      for (const p of alive) p.it = false;
      const it = alive[Math.floor(this.rng() * alive.length)];
      it.it = true;
      this.emit({ t: 'msg', text: `${it.name} is IT!`, color: '#ff4757' });
    }
    emit(e) { this.events.push(e); }
    isChaser(p) { return this.mode === 'freeze' ? p.team === 'red' : p.it; }
    enemiesOf(p) {
      const ps = this.players.filter((o) => o !== p && o.alive);
      if (this.mode === 'freeze') return p.team === 'red' ? ps.filter((o) => o.team === 'blue' && !o.frozen) : ps.filter((o) => o.team === 'red');
      return p.it ? ps.filter((o) => !o.it) : ps.filter((o) => o.it);
    }
    searchCached(id, seg, x, extra) {
      const key = id + ':' + seg;
      const c = this.searchCache[key];
      if (c && this.tick - c.tick < 8) return c.r;
      const r = this.nav.search(seg, x, extra);
      this.searchCache[key] = { tick: this.tick, r };
      return r;
    }
    mods(p) {
      const m = { speed: (p.kind === 'bot' && p.level === 'impossible' ? TR.BOT_LEVELS.impossible.boost : 1) * (p.fx.speed ? 1.4 : 1) * (this.mode !== 'freeze' ? (p.it ? 1.07 : 1) : p.team === 'blue' ? 1.08 : 1), jump: (p.kind === 'bot' && p.level === 'impossible' ? TR.BOT_LEVELS.impossible.jboost : 1) * (p.fx.jump ? 1.28 : 1), grav: p.fx.feather ? 0.55 : 1, doubleJump: !!p.fx.double };
      if (p.kind === 'bot' && p.level === 'impossible') m.acc = Math.max(1, m.speed * m.speed); // short run-ups even when super fast
      return m;
    }

    // ---------------- main tick ----------------
    step(inputs) {
      this.tick++;
      if (this.tick % 600 === 0) this.searchCache = {};
      for (const p of this.players) { p.prevX = p.x; p.prevY = p.y; }
      if (this.phase === 'countdown') {
        this.phaseT -= DT;
        const n = Math.ceil(this.phaseT);
        if (n < this.lastCount && n > 0) { this.lastCount = n; this.emit({ t: 'count', n }); }
        if (this.phaseT <= 0) {
          this.phase = 'play'; this.emit({ t: 'go' });
          if (this.mode === 'freeze') { for (const p of this.players) if (p.team === 'red') p.dizzyT = 3; this.emit({ t: 'msg', text: 'Blue team gets a 3 second head start!', color: '#54a0ff' }); }
        }
      } else if (this.phase === 'roundEnd') {
        this.phaseT -= DT;
        if (this.phaseT <= 0) this.startRound();
      } else if (this.phase === 'over') {
        this.phaseT -= DT;
      }
      const playing = this.phase === 'play';

      for (const p of this.players) {
        p.canAct = playing && p.alive && !p.frozen && p.stunT <= 0 && p.dizzyT <= 0 && !p.warp;
        let inp = { l: false, r: false, j: false, dash: 0 };
        let list = null;
        if (p.kind === 'bot') { if (p.brain) inp = p.brain.think(this); }
        else if (inputs && inputs[p.id] && inputs[p.id].net) { this.stepRemote(p, inputs[p.id].net); continue; } // online joiner
        else if (inputs && Array.isArray(inputs[p.id])) list = inputs[p.id];
        else if (inputs && inputs[p.id]) inp = inputs[p.id];
        if (list) {
          if (!list.length) { this.updatePlayer(p, null); continue; } // lag hiccup: wait, don't guess
          for (let i = 0; i < list.length; i++) {
            let li = list[i];
            if (!p.canAct) li = { l: false, r: false, j: false, dash: 0 };
            if (this.noPowers) li.pw = false;
            // (W-twice double jump is decided on the joiner's own screen and arrives here as pw, so both sides always agree)
            p.input = li;
            if (li.pw && p.canAct && p.powerCd <= 0.12) this.usePower(p); // the joiner saw it ready: a rounding hair early is fine
            this.updatePlayer(p, li, i > 0);
            p.canAct = playing && p.alive && !p.frozen && p.stunT <= 0 && p.dizzyT <= 0 && !p.warp;
          }
          continue;
        }
        if (!p.canAct) inp = { l: false, r: false, j: false, dash: 0 };
        if (this.noPowers) inp.pw = false;
        else if (p.kind === 'bot' && p.canAct) inp.pw = this.botWantsPower(p);
        else if (p.kind !== 'bot' && p.power === 'double' && p.canAct && p.powerCd <= 0 && TR.airJumpPress(p, inp)) inp = Object.assign({}, inp, { pw: 1 }); // W again in the air = double jump
        p.input = inp;
        if (inp.pw && p.canAct && p.powerCd <= 0) this.usePower(p);
        this.updatePlayer(p, inp);
      }
      for (const p of this.players) { p.stun = p.stunT > 0; p.dizzy = p.dizzyT > 0; p.immune = p.immuneT > 0; }
      if (playing) {
        this.updateTimers();
        this.checkTags();
        this.updateItems();
        this.updatePortals();
        this.updateDoors();
        this.updateTraps();
      }
      // did the game itself just move an online joiner (teleporter, Blink, stun, knock-back, size change...)?
      // then the host takes over their player until their screen has caught up with the new spot
      for (const p of this.players) {
        if (!p.owned) continue;
        const o = p.own;
        if (!o || !p.alive || p.frozen || p.stunT > 0 || p.dizzyT > 0 || p.warp || p.x !== o[0] || p.y !== o[1] || p.vx !== o[2] || p.vy !== o[3] || p.w !== o[4] || p.h !== o[5] || p.dashT !== o[6] ||
          (!p.fx.ghost && !this.world.boxFree(p.x, p.y, p.w, p.h))) { p.owned = false; p.epoch++; } // (stuck in a wall after Ghost ran out: the host pops them out)
      }
      const snap = {}; for (const p of this.players) snap[p.id] = { x: p.x, y: p.y, w: p.w, h: p.h };
      this.past.push(snap); this.pastN = (this.pastN || 0) + 1; if (this.past.length > 36) this.past.shift();
    }
    // An online joiner: their own screen moves them and sends where they are; the host copies it.
    stepRemote(p, take) {
      if (!p.alive) return;
      const still = { l: false, r: false, j: false, dash: 0 };
      if (!p.canAct) { if (p.owned) { p.owned = false; p.epoch++; } this.updatePlayer(p, still); return; } // stunned / frozen / teleporting / not started: the host moves them
      const got = take(p.epoch);
      if (!got) {
        if (p.owned) this.updatePlayerTimers(p); // their next move hasn't arrived yet: stay put (never guess)
        else this.updatePlayer(p, still); // waiting for their screen to take over from the host
        return;
      }
      p.owned = true;
      if (this.updatePlayerTimers(p)) return;
      const s = got.s;
      p.x = s[1]; p.y = s[2]; p.vx = s[3]; p.vy = s[4]; p.facing = s[5] || 1; p.onGround = !!s[6]; p.dashT = s[7]; p.dashCd = s[8];
      p.input = { l: !!(s[9] & 1), r: !!(s[9] & 2), j: !!(s[9] & 4), dash: 0 };
      p.lagT = got.vt ? TR.clamp(this.tick - got.vt, 0, 30) : 0;
      for (const e of got.ev) { if (e === 'land') p.squash = 0.12; this.emit({ t: e, id: p.id, x: p.x + p.w / 2, y: p.y + p.h }); }
      p.own = [p.x, p.y, p.vx, p.vy, p.w, p.h, p.dashT];
      // their power: pressed on their screen (counted, so a lost packet can't lose it)
      if (got.pc > p.netPc) {
        p.netPc = got.pc;
        if (!this.noPowers && p.powerCd <= 0.2) {
          const keep = TR.PRED_POWERS && TR.PRED_POWERS[p.power] ? [p.x, p.y, p.vx, p.vy, p.dashT, p.dashDir, p.onGround] : null;
          this.usePower(p);
          if (keep) { [p.x, p.y, p.vx, p.vy, p.dashT, p.dashDir, p.onGround] = keep; p.own = [p.x, p.y, p.vx, p.vy, p.w, p.h, p.dashT]; } // the jump / dash already happened on their screen
        }
      }
    }
    // touching, and for an online chaser also what they SAW on their screen a moment ago (fair tags with lag)
    // Impossible bots: a lightning reflex dashes them out of reach of a tag, then it needs to recharge
    dodge(b, a) {
      let dir = Math.sign(b.x - a.x) || (b.facing || 1);
      if (!this.world.boxFree(b.x + dir * 48, b.y, b.w, b.h - 4)) dir = -dir;
      b.dashT = TR.PHYS.DASH_TIME * 1.6; b.dashDir = dir; b.facing = dir; b.dashCd = 0;
      if (!b.onGround) b.vy = Math.min(b.vy, -320);
      b.immuneT = Math.max(b.immuneT, 0.35);
      b.dodgeCd = TR.BOT_LEVELS.impossible.reflex;
      this.emit({ t: 'dash', id: b.id, x: b.x + b.w / 2, y: b.y + b.h, big: true });
      this.emit({ t: 'feed', text: `${b.name} dodged! (reflex recharging)`, color: '#ff4d6d' });
    }
    touch(a, b, m) {
      if (this.overlap(a, b, m)) return true;
      if (a.owned && a.lagT > 0 && this.past.length) {
        const i = Math.max(0, this.past.length - 1 - Math.round(a.lagT));
        // never look back to before `a` became IT: that old spot is where the tag itself happened
        const n = (this.pastN || 0) - (this.past.length - i);
        const q = n >= (a.itAt || 0) ? this.past[i][b.id] : null;
        if (q && this.overlap(a, q, m)) return true;
      }
      return false;
    }
    // inp = null: the player waits this tick (online lag hiccup). moveOnly: an extra catch-up move, timers already ran.
    updatePlayer(p, inp, moveOnly) {
      if (!p.alive) return;
      if (!moveOnly && this.updatePlayerTimers(p)) return;
      if (!inp || p.warp) return;
      this.movePlayer(p, inp);
    }
    updatePlayerTimers(p) {
      // timers
      if (p.fx.ghost) { p.fx.ghost -= DT; if (p.fx.ghost <= 0) { delete p.fx.ghost; this.ejectFromWall(p); } }
      for (const k in p.fx) { if (TR.POWERUPS[k] && TR.POWERUPS[k].dur) { p.fx[k] -= DT; if (p.fx[k] <= 0) { delete p.fx[k]; if (k === 'tiny' || k === 'giant') this.resize(p, 'normal'); } } }
      if (p.stunT > 0) p.stunT -= DT;
      if (p.dizzyT > 0) p.dizzyT -= DT;
      if (p.immuneT > 0) p.immuneT -= DT;
      if (p.dodgeCd > 0) p.dodgeCd -= DT;
      if (p.warpCd > 0) p.warpCd -= DT;
      if (p.powerCd > 0 && this.phase === 'play') p.powerCd -= DT;
      // tag-backs: you have to wait 1 second before you can tag the person who tagged you
      for (const k in p.noTag) { p.noTag[k] -= DT; if (p.noTag[k] <= 0 || !this.players.some((q) => q.id === k)) delete p.noTag[k]; }
      if (p.squash > 0) p.squash -= DT;

      if (p.warp) {
        // teleport animation, 3 steps: get sucked into the portal -> fly as a comet -> pop out the other side
        const w = p.warp; w.t += DT;
        const W = TR.WARP;
        if (w.phase === 'in') {
          const k = TR.clamp(w.t / W.in, 0, 1), e = k * k;
          p.x = w.sx + (w.from.x - p.w / 2 - w.sx) * e; p.y = w.sy + (w.from.y - p.h / 2 - w.sy) * e;
          if (w.t >= W.in) { w.phase = 'travel'; w.t = 0; this.emit({ t: 'portalTravel', id: p.id, x: w.from.x, y: w.from.y, color: w.color }); }
        } else if (w.phase === 'travel') {
          const k = TR.clamp(w.t / W.travel, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          // a little arc so it looks like flying, not sliding
          const arc = -Math.sin(k * Math.PI) * Math.min(220, Math.hypot(w.to.x - w.from.x, w.to.y - w.from.y) * 0.15);
          p.x = w.from.x + (w.to.x - w.from.x) * e - p.w / 2; p.y = w.from.y + (w.to.y - w.from.y) * e + arc - p.h / 2;
          if (w.t >= W.travel) {
            p.x = w.to.x - p.w / 2; p.y = w.to.y - p.h / 2; p.vx = 0; p.vy = 0;
            w.phase = 'out'; w.t = 0;
            this.emit({ t: 'portalOut', id: p.id, x: w.to.x, y: w.to.y, color: w.color });
          }
        } else if (w.phase === 'out' && w.t >= W.out) { p.warp = null; p.warpCd = 1.2; p.vy = -260; p.immuneT = Math.max(p.immuneT, 0.25); }
        return true; // warping: no walking this tick
      }
      return false;
    }
    movePlayer(p, inp) {
      if (p.frozen) {
        p.vx = 0; inp = { l: false, r: false, j: false, dash: 0 };
        p.frozenT = (p.frozenT || 0) + DT;
        // no melting: you stay frozen until a teammate touches you
      } else p.frozenT = 0;
      p.phase = !!p.fx.ghost; // ghost: walk through walls
      const ev = TR.stepActor(this.world, p, inp, DT, this.mods(p));
      if (p.kind === 'bot' && p.level === 'impossible' && p.dashCd > TR.BOT_LEVELS.impossible.dashCd) p.dashCd = TR.BOT_LEVELS.impossible.dashCd; // recharges its dash much faster
      if (ev) {
        const cx = p.x + p.w / 2, by = p.y + p.h;
        if (ev === 'land') { p.squash = 0.12; this.emit({ t: 'land', id: p.id, x: cx, y: by }); }
        else this.emit({ t: ev, id: p.id, x: cx, y: by });
      }
      // safety: never get stuck inside a wall / out of the map
      if (p.y > this.map.h * T || (!p.fx.ghost && !this.world.boxFree(p.x, p.y, p.w, p.h))) this.unstick(p);
    }
    // when Ghost ends inside a wall, pop out to the closest open space
    ejectFromWall(p) {
      if (this.world.boxFree(p.x, p.y, p.w, p.h)) return;
      for (let r = 1; r <= 16; r++) {
        for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [1, -1]]) {
          const nx = p.x + dx * r * T, ny = p.y + dy * r * T;
          if (nx < 0 || ny < 0 || nx + p.w > this.map.w * T || ny + p.h > this.map.h * T) continue;
          if (this.world.boxFree(nx, ny, p.w, p.h)) { p.x = nx; p.y = ny; p.prevX = nx; p.prevY = ny; p.vx = 0; p.vy = 0; this.emit({ t: 'blink', id: p.id, x: nx + p.w / 2, y: ny + p.h / 2 }); return; }
        }
      }
      this.unstick(p);
    }
    unstick(p) {
      const s = this.nav.segs[this.nav.segBelow(p.x + p.w / 2, Math.max(0, p.y - 64))] || this.spots[0];
      p.x = TR.clamp(p.x, s.x0 * T, (s.x1 + 1) * T - p.w); p.y = s.top - p.h; p.vx = 0; p.vy = 0;
      if (!this.world.boxFree(p.x, p.y, p.w, p.h)) { p.x = s.cx - p.w / 2; }
    }
    resize(p, size) {
      const dims = { normal: [24, 30], tiny: [16, 20], giant: [34, 44] }[size];
      const bx = p.x + p.w / 2, by = p.y + p.h;
      const nx = bx - dims[0] / 2, ny = by - dims[1];
      if (!this.world.boxFree(nx, ny, dims[0], dims[1])) return false;
      p.x = nx; p.y = ny; p.w = dims[0]; p.h = dims[1]; p.size = size; p.prevX = p.x; p.prevY = p.y;
      return true;
    }
    updateTimers() {
      for (const p of this.players) {
        if (!p.alive) continue;
        if (this.mode === 'freeze') { if (p.team === 'blue' && !p.frozen) p.freeTime += DT; }
        else if (p.it) p.itTime += DT; else p.freeTime += DT;
      }
      this.timeLeft -= DT;
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        if (this.mode === 'knockout') this.endRound(); else this.finish();
      }
    }
    overlap(a, b, m) {
      return a.x - m < b.x + b.w && a.x + a.w + m > b.x && a.y - m < b.y + b.h && a.y + a.h + m > b.y;
    }
    checkTags() {
      const ps = this.players;
      if (this.mode === 'freeze') {
        for (const a of ps) {
          if (!a.alive || a.warp || a.stunT > 0) continue;
          for (const b of ps) {
            if (a === b || !b.alive || b.warp) continue;
            if (a.team === 'red' && b.team === 'blue' && !b.frozen && b.immuneT <= 0 && !a.frozen && !a.fx.ghost && !b.fx.ghost && this.touch(a, b, 3)) {
              if (b.fx.shield) { this.breakShield(b, a); continue; }
              if (b.kind === 'bot' && b.level === 'impossible' && !(b.dodgeCd > 0)) { this.dodge(b, a); continue; }
              b.frozen = true; b.vx = 0; a.freezes++;
              this.emit({ t: 'freeze', id: b.id, by: a.id, x: b.x + b.w / 2, y: b.y + b.h / 2 });
              this.emit({ t: 'feed', text: `${a.name} froze ${b.name}`, color: '#7fd7ff' });
            } else if (a.team === 'blue' && b.team === 'blue' && !a.frozen && b.frozen && this.touch(a, b, 6)) {
              b.frozen = false; b.immuneT = 1.5; a.rescues++;
              this.emit({ t: 'unfreeze', id: b.id, by: a.id, x: b.x + b.w / 2, y: b.y + b.h / 2 });
              this.emit({ t: 'feed', text: `${a.name} saved ${b.name}!`, color: '#7dff9a' });
            }
          }
        }
        const blues = ps.filter((p) => p.team === 'blue');
        if (blues.length && blues.every((p) => p.frozen)) this.finish('red');
        return;
      }
      for (const a of ps) {
        if (!a.it || !a.alive || a.dizzyT > 0 || a.stunT > 0 || a.warp || a.fx.ghost) continue;
        for (const b of ps) {
          if (b === a || b.it || !b.alive || b.warp || b.immuneT > 0 || b.fx.ghost || a.noTag[b.id]) continue;
          if (a.level === 'impossible' && b.level === 'impossible' && a.kind === 'bot' && b.kind === 'bot' && this.mode !== 'freeze' && ps.some((h) => h.isHuman && h.alive)) continue; // Impossible bots are a team
          if (!this.touch(a, b, a.kind === 'bot' && a.level === 'impossible' ? TR.BOT_LEVELS.impossible.reach : 3)) continue;
          if (b.fx.shield) { this.breakShield(b, a); continue; }
          if (b.kind === 'bot' && b.level === 'impossible' && !(b.dodgeCd > 0)) { this.dodge(b, a); continue; }
          a.it = false; b.it = true; a.tags++;
          b.noTag[a.id] = b.kind === 'bot' && b.level === 'impossible' ? 0.4 : 1; // 1s before you can tag back the person who tagged you
          b.itAt = this.pastN || 0;
          if (a.kind === 'bot' && a.level === 'impossible') a.immuneT = Math.max(a.immuneT, TR.BOT_LEVELS.impossible.noBack); // no tag-backs: it gets away
          this.emit({ t: 'tag', a: a.id, b: b.id, x: (a.x + b.x) / 2 + b.w / 2, y: (a.y + b.y) / 2 + b.h / 2 });
          this.emit({ t: 'feed', text: `${a.name} tagged ${b.name}!`, color: '#ff6b6b' });
          return;
        }
      }
    }
    breakShield(b, a) {
      delete b.fx.shield; b.immuneT = 0.8;
      a.stunT = 0.6; a.vx = Math.sign(a.x - b.x || 1) * 500; a.vy = -420;
      this.emit({ t: 'shieldBreak', id: b.id, x: b.x + b.w / 2, y: b.y + b.h / 2 });
    }
    endRound() {
      // knockout: whoever is IT is out
      const out = this.players.filter((p) => p.it && p.alive);
      for (const p of out) {
        p.alive = false; p.it = false; p.place = this.players.filter((q) => q.alive).length + 1;
        this.emit({ t: 'explode', id: p.id, x: p.x + p.w / 2, y: p.y + p.h / 2 });
        this.emit({ t: 'msg', text: `${p.name} is knocked out!`, color: '#ff4757' });
      }
      const alive = this.players.filter((p) => p.alive);
      for (const p of alive) p.roundsSurvived++;
      if (alive.length <= 1) { this.finish(); return; }
      this.phase = 'roundEnd'; this.phaseT = 2.2;
    }
    startRound() {
      this.round++;
      this.timeLeft = this.roundLen;
      this.phase = 'play';
      this.pickIt();
      for (const p of this.players) if (p.it) p.dizzyT = 1.2;
      this.emit({ t: 'round', n: this.round });
    }
    finish(winTeam) {
      if (this.phase === 'over') return;
      this.phase = 'over'; this.phaseT = 3.5;
      const ps = this.players;
      if (this.mode === 'classic') {
        const losers = ps.filter((p) => p.it);
        for (const p of losers) this.emit({ t: 'explode', id: p.id, x: p.x + p.w / 2, y: p.y + p.h / 2 });
        const ranked = ps.slice().sort((a, b) => (a.it - b.it) || (a.itTime - b.itTime));
        ranked.forEach((p, i) => { p.place = i + 1; p.won = !p.it; });
        this.winText = losers.length ? `${losers.map((p) => p.name).join(', ')} was IT — everyone else wins!` : 'Time!';
      } else if (this.mode === 'knockout') {
        const alive = ps.filter((p) => p.alive);
        for (const p of alive) { p.place = 1; p.won = true; }
        for (const p of ps) if (!p.alive) p.won = false;
        this.winText = alive.length ? `${alive[0].name} is the last one standing!` : 'Nobody survived!';
      } else {
        const team = winTeam || 'blue';
        this.winTeam = team;
        for (const p of ps) { p.won = p.team === team; p.place = p.won ? 1 : 2; }
        this.winText = team === 'red' ? 'Red team froze everyone!' : 'Blue team survived!';
        if (team === 'blue') for (const p of ps) if (p.team === 'red') this.emit({ t: 'explode', id: p.id, x: p.x + p.w / 2, y: p.y + p.h / 2 });
      }
      this.emit({ t: 'over', text: this.winText });
    }
    results() {
      return this.players.map((p) => {
        let coins = 0;
        if (this.mode === 'freeze') {
          coins += Math.floor(p.freeTime / 2) + p.freezes * 4 + p.rescues * 8 + (p.won ? 30 : 5);
        } else {
          coins += Math.floor(p.freeTime / 2) + p.tags * 5 + (p.won ? 25 : 3) + p.roundsSurvived * 5;
          if (this.mode === 'knockout' && p.won) coins += 20;
        }
        return { id: p.id, name: p.name, kind: p.kind, won: !!p.won, place: p.place, tags: p.tags, freezes: p.freezes, rescues: p.rescues, itTime: Math.round(p.itTime), coins, xp: coins + 10, team: p.team, skin: p.skin, hat: p.hat };
      }).sort((a, b) => a.place - b.place);
    }

    // ---------------- items ----------------
    randomSpot(minDist) {
      for (let k = 0; k < 40; k++) {
        const s = this.spots[Math.floor(this.rng() * this.spots.length)];
        const x = (s.x0 + 1 + this.rng() * Math.max(1, s.x1 - s.x0 - 1)) * T;
        const y = s.top;
        if (this.players.some((p) => Math.hypot(p.x - x, p.y - y) < (minDist || 160))) continue;
        if (this.items.some((i) => Math.hypot(i.x - x, i.y - y) < 300)) continue;
        if (this.portals.some((pr) => Math.hypot(pr.a.x - x, pr.a.y - y) < 120 || Math.hypot(pr.b.x - x, pr.b.y - y) < 120)) continue;
        return { x, y, seg: s };
      }
      return null;
    }
    updateItems() {
      if (this.noBoxes) return; // 'No boxes' chosen before the game
      this.itemT -= DT;
      const max = 4 + Math.floor(this.players.length / 2);
      if (this.itemT <= 0 && this.items.length < max) {
        this.itemT = 3 + this.rng() * 3;
        const sp = this.randomSpot(200);
        if (sp) {
          const keys = Object.keys(TR.POWERUPS); let tot = 0; for (const k of keys) tot += TR.POWERUPS[k].w;
          let r = this.rng() * tot, kind = keys[0];
          for (const k of keys) { r -= TR.POWERUPS[k].w; if (r <= 0) { kind = k; break; } }
          this.items.push({ id: this.nextId++, kind, x: sp.x, y: sp.y - 22, t: 0 });
        }
      }
      for (const it of this.items) it.t += DT;
      for (let i = this.items.length - 1; i >= 0; i--) {
        const it = this.items[i];
        if (it.t > 25) { this.items.splice(i, 1); continue; }
        for (const p of this.players) {
          if (!p.alive || p.frozen || p.warp) continue;
          if (Math.abs(p.x + p.w / 2 - it.x) < p.w / 2 + 14 && Math.abs(p.y + p.h / 2 - it.y) < p.h / 2 + 14) {
            this.items.splice(i, 1);
            this.applyPower(p, it.kind);
            break;
          }
        }
      }
    }
    usePower(p) {
      const def = TR.ABILITIES[p.power]; if (!def) return;
      const P = TR.PHYS, cx = p.x + p.w / 2, cy = p.y + p.h;
      if (def.once && p.powerUses > 0) return;
      p.powerCd = def.once ? 999 : def.cd; p.powerUses++;
      this.emit({ t: 'power', id: p.id, kind: p.power, x: cx, y: p.y + p.h / 2 });
      switch (p.power) {
        case 'double': p.vy = -P.JUMP * (p.fx.jump ? 1.28 : 1); p.onGround = false; this.emit({ t: 'djump', id: p.id, x: cx, y: cy }); break;
        case 'rocket': p.vy = -P.PAD * 0.92; p.onGround = false; this.emit({ t: 'pad', id: p.id, x: cx, y: cy, power: true }); break;
        case 'dash': this.applyPower(p, 'rocket', 0, true); break;
        case 'invis': p.fx.ghost = def.dur; break;
        default: this.applyPower(p, p.power, def.dur, true);
      }
    }
    // when a bot fires its power: chasers when a target is close, runners when the chaser is close
    botWantsPower(p) {
      if (p.powerCd > 0) return 0;
      const lv = { easy: 0.25, medium: 0.6, hard: 0.9, extreme: 1, impossible: 3 }[p.level] || 0.6;
      if (this.rng() > lv * DT * 6) return 0; // a little reaction delay
      const foes = this.enemiesOf(p); if (!foes.length) return 0;
      let d = 1e9, o = null; for (const f of foes) { const dd = Math.hypot(f.x - p.x, f.y - p.y); if (dd < d) { d = dd; o = f; } }
      const chaser = this.isChaser(p), k = p.power;
      if (k === 'double' || k === 'rocket') return o.y < p.y - 90 && Math.abs(o.x - p.x) < 260 && (chaser ? d < 420 : d < 200) ? 1 : 0;
      if (k === 'dash') return Math.sign(o.x - p.x) === (p.facing || 1) ? (chaser && d < 320 && Math.abs(o.y - p.y) < 60 ? 1 : 0) : (!chaser && d < 170 ? 1 : 0);
      if (k === 'invis') return !chaser && d < 140 ? 1 : 0; // save the one Ghost for a close call
      if (k === 'blink') return chaser ? (d > 700 ? 1 : 0) : (d < 150 ? 1 : 0);
      if (k === 'slime') return !chaser && d < 260 ? 1 : 0;
      if (k === 'ice') return d < (chaser ? 260 : 200) ? 1 : 0;
      return chaser ? (d < 350 ? 1 : 0) : (d < 190 ? 1 : 0);
    }
    applyPower(p, kind, dur, quiet) {
      const chaser = this.isChaser(p);
      if (kind === 'giant' && !chaser) kind = 'tiny';
      if (kind === 'shield' && chaser) kind = 'speed';
      const def = TR.POWERUPS[kind];
      const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
      if (!quiet) this.emit({ t: 'pickup', id: p.id, kind, x: cx, y: cy });
      const D = dur || def.dur;
      const foes = this.enemiesOf(p);
      switch (kind) {
        case 'tiny': if (p.fx.giant) delete p.fx.giant; if (this.resize(p, 'tiny')) p.fx.tiny = D; break;
        case 'giant': if (p.fx.tiny) delete p.fx.tiny; if (this.resize(p, 'giant')) p.fx.giant = def.dur; else p.fx.speed = 6; break;
        case 'ice': {
          let n = 0;
          for (const o of foes) if (Math.hypot(o.x + o.w / 2 - cx, o.y + o.h / 2 - cy) < 400 && !o.fx.shield && !o.fx.ghost) { o.stunT = Math.max(o.stunT, 1.7); o.vx = 0; n++; this.emit({ t: 'iced', id: o.id }); }
          this.emit({ t: 'ice', x: cx, y: cy, r: 400 });
          break;
        }
        case 'bolt': {
          let best = null, bd = 1e9;
          for (const o of foes) { const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < bd && !o.fx.shield && !o.fx.ghost) { bd = d; best = o; } }
          if (best) { best.stunT = Math.max(best.stunT, 1.4); best.vx = 0; this.emit({ t: 'bolt', x1: cx, y1: cy, x2: best.x + best.w / 2, y2: best.y + best.h / 2, id: best.id }); }
          break;
        }
        case 'rocket': p.dashT = 0.36; p.dashDir = p.facing || 1; p.dashCd = 0; this.emit({ t: 'dash', id: p.id, x: cx, y: cy + p.h / 2, big: true }); break;
        case 'slime': this.traps.push({ id: this.nextId++, x: cx, y: p.y + p.h, owner: p.id, team: chaser, t: 0, armed: 0.6 }); break;
        case 'blink': {
          let sp = null;
          if (chaser && foes.length) {
            const o = foes[Math.floor(this.rng() * foes.length)];
            const s = this.nav.segBelow(o.x + o.w / 2, o.y);
            if (s >= 0) { const seg = this.nav.segs[s]; const off = (this.rng() < 0.5 ? -1 : 1) * 4 * T; sp = { x: TR.clamp(o.x + off, seg.x0 * T + 4, (seg.x1 + 1) * T - 4), y: seg.top }; }
          }
          if (!sp) {
            let best = null, bd = -1;
            for (let k = 0; k < 12; k++) { const r = this.randomSpot(300); if (!r) continue; let d = 1e9; for (const o of foes) d = Math.min(d, Math.hypot(o.x - r.x, o.y - r.y)); if (d > bd) { bd = d; best = r; } }
            sp = best;
          }
          if (sp) {
            this.emit({ t: 'blink', id: p.id, x: cx, y: cy });
            p.x = sp.x - p.w / 2; p.y = sp.y - p.h; p.vx = 0; p.vy = 0; p.prevX = p.x; p.prevY = p.y;
            if (!this.world.boxFree(p.x, p.y, p.w, p.h)) this.unstick(p);
            this.emit({ t: 'blink', id: p.id, x: p.x + p.w / 2, y: p.y + p.h / 2 });
          }
          break;
        }
        default: p.fx[kind] = D;
      }
    }
    updateTraps() {
      for (let i = this.traps.length - 1; i >= 0; i--) {
        const tr = this.traps[i]; tr.t += DT;
        if (tr.t > 18) { this.traps.splice(i, 1); continue; }
        if (tr.t < tr.armed) continue;
        for (const p of this.players) {
          if (!p.alive || p.id === tr.owner || p.warp || p.stunT > 0 || p.fx.ghost) continue;
          if (this.isChaser(p) === tr.team) continue; // only hurts the other side
          if (Math.abs(p.x + p.w / 2 - tr.x) < 22 + p.w / 2 && Math.abs(p.y + p.h - tr.y) < 14) {
            if (p.fx.shield) { delete p.fx.shield; } else { p.stunT = 1.6; p.vx = 0; }
            this.emit({ t: 'slimed', id: p.id, x: tr.x, y: tr.y });
            this.traps.splice(i, 1);
            break;
          }
        }
      }
    }
    // ---------------- portals: appear at random places, close after someone uses them ----------------
    updatePortals() {
      this.portalT -= DT;
      if (this.portalT <= 0 && this.portals.filter((p) => p.open).length < 2) {
        this.portalT = 7 + this.rng() * 6;
        const a = this.randomSpot(360); // never open a portal right next to someone
        let b = null;
        for (let k = 0; k < 10 && a; k++) { const c = this.randomSpot(360); if (c && Math.hypot(c.x - a.x, c.y - a.y) > Math.min(850, this.map.w * T * 0.42)) { b = c; break; } }
        if (a && b) {
          const hues = [190, 285, 130, 35, 330];
          this.portals.push({ id: this.nextId++, a: { x: a.x, y: a.y - 30 }, b: { x: b.x, y: b.y - 30 }, t: 0, life: 14, open: true, hue: hues[this.nextId % hues.length], closeT: 0 });
        } else this.portalT = 1.5; // no good spot right now: try again soon
      }
      for (let i = this.portals.length - 1; i >= 0; i--) {
        const pr = this.portals[i]; pr.t += DT;
        if (pr.open && pr.t > pr.life) { pr.open = false; pr.closeT = 0; }
        if (!pr.open) { pr.closeT += DT; if (pr.closeT > 0.5) this.portals.splice(i, 1); continue; }
        if (pr.t < 0.5) continue; // still opening
        for (const p of this.players) {
          if (!p.alive || p.warp || p.warpCd > 0 || p.frozen) continue;
          const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
          for (const [from, to] of [[pr.a, pr.b], [pr.b, pr.a]]) {
            if (Math.abs(cx - from.x) < 20 && Math.abs(cy - from.y) < 30) {
              p.warp = { phase: 'in', t: 0, sx: p.x, sy: p.y, from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y }, color: pr.hue };
              p.vx = 0; p.vy = 0;
              this.emit({ t: 'portalIn', id: p.id, x: from.x, y: from.y, tx: to.x, ty: to.y, color: pr.hue });
              pr.usedBy = (pr.usedBy || 0) + 1;
              if (pr.life - pr.t > 0.7) pr.life = pr.t + 0.7; // portal collapses right after use
              break;
            }
          }
        }
      }
    }

    // ---------------- network snapshot ----------------
    // ---------------- pressure plates + trapdoors ----------------
    onPlate(p, pl) { const cx = p.x + p.w / 2; return p.onGround && Math.abs(p.y + p.h - pl.y * T) < 2 && cx >= pl.x0 * T && cx <= (pl.x1 + 1) * T; }
    inTile(p, tx, ty) { return p.x < (tx + 1) * T && p.x + p.w > tx * T && p.y < (ty + 1) * T && p.y + p.h > ty * T; }
    updateDoors() {
      for (const d of this.doors) {
        if (d.isOpen) {
          d.openT -= DT;
          // only shut when nobody is standing in the doorway
          if (d.openT <= 0 && !this.players.some((p) => p.alive && d.tiles.some(([tx, ty]) => this.inTile(p, tx, ty)))) this.setDoor(d, false);
          continue;
        }
        const on = this.players.some((p) => p.alive && !p.warp && d.plates.some((pl) => this.onPlate(p, pl)));
        d.held = on ? d.held + DT : Math.max(0, d.held - DT * 2);
        if (d.held >= d.hold) this.setDoor(d, true);
      }
    }
    setDoor(d, open) {
      d.isOpen = open; d.held = 0; d.openT = open ? d.open : 0;
      for (const [tx, ty] of d.tiles) this.world.tiles[ty * this.world.W + tx] = open ? TR.AIR : TR.ONEWAY;
      this.emit({ t: 'door', open, x: (d.tiles[0][0] + 1) * T, y: d.tiles[0][1] * T });
      if (open && d.prize && !this.noBoxes) {
        const x = d.prize[0] * T, y = d.prize[1] * T - 22;
        if (!this.items.some((i) => Math.hypot(i.x - x, i.y - y) < 60)) {
          const keys = Object.keys(TR.POWERUPS);
          this.items.push({ id: this.nextId++, kind: keys[Math.floor(this.rng() * keys.length)], x, y, t: 0 });
        }
      }
    }
    snapshot() {
      const r = (v) => Math.round(v * 10) / 10;
      return {
        tk: this.tick, ph: this.phase, pt: r(this.phaseT), tl: r(this.timeLeft), rd: this.round, wt: this.winText, wteam: this.winTeam,
        pl: this.players.map((p) => [p.id, r(p.x), r(p.y), r(p.vx), r(p.vy), p.w, p.h, p.facing, (p.it ? 1 : 0) | (p.frozen ? 2 : 0) | (p.alive ? 4 : 0) | (p.onGround ? 8 : 0) | (p.stunT > 0 ? 16 : 0) | (p.dizzyT > 0 ? 32 : 0) | (p.immuneT > 0 ? 64 : 0),
          Object.keys(p.fx).map((k) => k + ':' + r(p.fx[k])).join(','), p.warp ? p.warp.phase + ':' + r(p.warp.t) + ':' + p.warp.color : '', r(p.dashT), r(p.dashCd), p.squash > 0 ? 1 : 0, p.power, r(Math.max(0, p.powerCd)), p.epoch,
          p.kind === 'remote' && this.phase === 'play' && p.alive && !p.frozen && p.stunT <= 0 && p.dizzyT <= 0 && !p.warp ? 1 : 0]),
        it: this.items.map((i) => [i.id, i.kind, r(i.x), r(i.y), r(i.t)]),
        po: this.portals.map((p) => [p.id, r(p.a.x), r(p.a.y), r(p.b.x), r(p.b.y), r(p.t), p.open ? 1 : 0, r(p.closeT), p.hue]),
        tr: this.traps.map((t) => [t.id, r(t.x), r(t.y), r(t.t)]),
        dr: this.doors.map((d) => [d.isOpen ? 1 : 0, r(d.held), r(d.openT)]),
      };
    }
  }
  TR.Game = Game;
})();
