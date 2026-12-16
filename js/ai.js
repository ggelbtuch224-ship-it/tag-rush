// ===== Tag Rush — bot navigation + brains =====
// The planner simulates real jumps with the same physics the players use, so bots
// know exactly which ledge each jump lands on. Then they path-find over that graph.
(function () {
  const TR = window.TR;
  const T = TR.T, DT = TR.DT;
  const NOMODS = { speed: 1, jump: 1, grav: 1, doubleJump: false };

  // Input patterns: j = frames jump held, d0..d1 = frames direction held, still = start standing still
  const PATS = [
    { j: 999, d0: 0, d1: 999 },          // 0 full jump
    { j: 6, d0: 0, d1: 999 },            // 1 short hop
    { j: 13, d0: 0, d1: 999 },           // 2 medium hop
    { j: 999, d0: 0, d1: 12 },           // 3 jump then let go
    { j: 999, d0: 0, d1: 0, still: 1 },  // 4 straight up
    { j: 0, d0: 0, d1: 999 },            // 5 walk / fall off the edge
    { j: 999, d0: 0, d1: 24 },           // 6 jump, steer a bit
  ];
  const PAD_PATS = [
    { j: 0, d0: 0, d1: 0 }, { j: 0, d0: 0, d1: 999 }, { j: 0, d0: 14, d1: 999 },
    { j: 0, d0: 28, d1: 999 }, { j: 0, d0: 42, d1: 999 }, { j: 0, d0: 0, d1: 16 }, { j: 0, d0: 0, d1: 30 },
  ];
  TR.patInput = function (pat, dir, f) {
    const on = f >= pat.d0 && f < pat.d1;
    return { l: on && dir < 0, r: on && dir > 0, j: f < pat.j, dash: 0 };
  };

  class Nav {
    constructor(map) {
      this.map = map;
      this.world = new TR.World(map);
      this.W = map.w; this.H = map.h;
      this.buildSegments();
      this.buildEdges();
    }
    static get(map) {
      Nav.cache = Nav.cache || {};
      if (!Nav.cache[map.id]) Nav.cache[map.id] = new Nav(map);
      return Nav.cache[map.id];
    }
    standable(tx, ty) {
      const w = this.world, t = w.tile(tx, ty);
      if (t === TR.AIR) return false;
      if (ty <= 0 || tx <= 0 || tx >= this.W - 1) return false;
      return !w.solidAt(tx, ty - 1);
    }
    buildSegments() {
      const { W, H } = this, w = this.world;
      this.segAt = new Int32Array(W * H).fill(-1);
      this.segs = [];
      for (let ty = 1; ty < H; ty++) {
        let tx = 1;
        while (tx < W - 1) {
          if (!this.standable(tx, ty)) { tx++; continue; }
          const pad = w.tile(tx, ty) === TR.PAD;
          let ex = tx;
          while (ex + 1 < W - 1 && this.standable(ex + 1, ty) && (w.tile(ex + 1, ty) === TR.PAD) === pad) ex++;
          const s = { id: this.segs.length, y: ty, x0: tx, x1: ex, pad, edges: [], top: ty * T };
          s.cx = ((tx + ex + 1) / 2) * T;
          this.segs.push(s);
          for (let i = tx; i <= ex; i++) this.segAt[ty * W + i] = s.id;
          tx = ex + 1;
        }
      }
    }
    segAtTile(tx, ty) { if (tx < 0 || ty < 0 || tx >= this.W || ty >= this.H) return -1; return this.segAt[ty * this.W + tx]; }
    segOfBody(b) {
      const ty = Math.floor((b.y + b.h + 1) / T);
      const cx = b.x + b.w / 2;
      let s = this.segAtTile(Math.floor(cx / T), ty);
      if (s < 0) s = this.segAtTile(Math.floor((b.x + 2) / T), ty);
      if (s < 0) s = this.segAtTile(Math.floor((b.x + b.w - 2) / T), ty);
      return s;
    }
    // segment below a point (for players in the air)
    segBelow(x, y) {
      const tx = Math.floor(x / T);
      for (let ty = Math.max(1, Math.floor(y / T)); ty < this.H; ty++) {
        const s = this.segAtTile(tx, ty);
        if (s >= 0) return s;
        if (this.world.solidAt(tx, ty)) return -1;
      }
      return -1;
    }
    simulate(seg, sx, dir, pat, pad) {
      const P = TR.PHYS;
      const b = TR.newBody(sx - P.PW / 2, seg.top - P.PH);
      b.onGround = true; b.coyote = P.COYOTE; b.groundType = pad ? TR.PAD : TR.SOLID;
      b.vx = pat.still || pad ? 0 : dir * P.RUN;
      for (let f = 0; f < 200; f++) {
        const inp = TR.patInput(pat, dir, f);
        const ev = TR.stepActor(this.world, b, inp, DT, NOMODS);
        if (b.y > this.H * T) return null;
        if (f === 0 && pad) continue; // pad fires on the first frame
        if (b.onGround || ev === 'pad') {
          const to = this.segOfBody(b);
          if (to < 0) return null;
          if (to === seg.id) { if (pat.j === 0 && !pad && f < 120) continue; return null; }
          return { to, frames: f + 1, lx: b.x + b.w / 2 };
        }
      }
      return null;
    }
    buildEdges() {
      const P = TR.PHYS;
      for (const s of this.segs) {
        const found = [];
        if (s.pad) {
          const sx = s.cx;
          for (const dir of [-1, 1]) for (let pi = 0; pi < PAD_PATS.length; pi++) {
            if (dir === 1 && PAD_PATS[pi].d1 === 0) continue;
            const r = this.simulate(s, sx, dir, PAD_PATS[pi], true);
            if (r) found.push({ from: s.id, to: r.to, sx, dir, pat: PAD_PATS[pi], frames: r.frames, lx: r.lx, pad: true });
          }
        } else {
          for (let tx = s.x0; tx <= s.x1; tx++) {
            const sx = tx * T + T / 2;
            for (const dir of [-1, 1]) {
              for (let pi = 0; pi < PATS.length; pi++) {
                const pat = PATS[pi];
                if (pat.still && dir === 1) continue;
                const endTile = dir > 0 ? s.x1 : s.x0;
                if (pat.j === 0 && tx !== endTile) continue; // walk-offs only from the edge
                if (!pat.still && pat.j !== 0) {
                  // need a short run-up behind the take-off point
                  const back = Math.floor((sx - dir * 40) / T);
                  if (back < s.x0 || back > s.x1) continue;
                }
                const r = this.simulate(s, sx, dir, pat, false);
                if (r) found.push({ from: s.id, to: r.to, sx, dir, pat, frames: r.frames, lx: r.lx });
              }
            }
          }
        }
        // keep the best few edges per destination, spread out along the segment
        const byTo = {};
        for (const e of found) (byTo[e.to] = byTo[e.to] || []).push(e);
        for (const k in byTo) {
          const list = byTo[k].sort((a, b) => a.frames - b.frames);
          const keep = [];
          for (const e of list) {
            if (keep.length >= 4) break;
            if (keep.some((q) => Math.abs(q.sx - e.sx) < 56 && q.dir === e.dir)) continue;
            keep.push(e);
          }
          s.edges.push(...keep);
        }
      }
      this.edgeCount = this.segs.reduce((a, s) => a + s.edges.length, 0);
      for (const s of this.segs) s.deg = new Set(s.edges.map((e) => e.to)).size;
    }
    // Dijkstra over segments. extra = temporary edges (portals). Returns best[] per seg.
    search(srcSeg, srcX, extra) {
      const n = this.segs.length, P = TR.PHYS;
      const t = new Float64Array(n).fill(Infinity), ax = new Float64Array(n), first = new Array(n).fill(null);
      const done = new Uint8Array(n);
      t[srcSeg] = 0; ax[srcSeg] = srcX;
      const heap = [[0, srcSeg]];
      const push = (it) => { heap.push(it); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
      const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
      while (heap.length) {
        const [d, s] = pop();
        if (done[s]) continue; done[s] = 1;
        const seg = this.segs[s], x = ax[s];
        const list = extra && extra[s] ? seg.edges.concat(extra[s]) : seg.edges;
        for (const e of list) {
          const walk = Math.abs(x - e.sx) / P.RUN;
          const turn = e.dir && (e.sx - x) * e.dir < -4 && !e.pat?.still ? 0.3 : 0;
          const nd = d + (seg.pad ? 0 : walk + turn) + e.frames * DT;
          if (nd < t[e.to]) { t[e.to] = nd; ax[e.to] = e.lx; first[e.to] = s === srcSeg ? e : first[s]; push([nd, e.to]); }
        }
      }
      return { t, ax, first };
    }
  }
  TR.Nav = Nav;

  // ---------------- Bot brain ----------------
  TR.BOT_LEVELS = {
    easy: { react: 0.5, replan: 0.8, dash: 0.0, items: 0.25, portals: false, err: 0.35, predict: 0, hesitate: 0.25 },
    medium: { react: 0.26, replan: 0.45, dash: 0.25, items: 0.55, portals: true, err: 0.15, predict: 0, hesitate: 0.08 },
    hard: { react: 0.13, replan: 0.25, dash: 0.75, items: 0.85, portals: true, err: 0.04, predict: 0.2, hesitate: 0 },
    extreme: { react: 0.03, replan: 0.12, dash: 1, items: 1, portals: true, err: 0, predict: 0.38, hesitate: 0 },
  };

  class Bot {
    constructor(player, level) {
      this.p = player; this.lv = TR.BOT_LEVELS[level] || TR.BOT_LEVELS.medium;
      this.mode = 'idle'; this.edge = null; this.frame = 0; this.replanT = 0; this.goal = null;
      this.perceived = {}; this.perceiveT = 0; this.back = false; this.stuckT = 0; this.lastX = 0; this.hes = 0;
      this.time = 0; this.hops = []; this.noHopT = 0; // stops a bot hopping up and down in one spot
      this.rng = TR.rng(TR.hash(player.id + 'bot'));
    }
    see(game) {
      // update perceived positions of others after a reaction delay
      this.perceiveT -= DT;
      if (this.perceiveT <= 0) {
        this.perceiveT = this.lv.react;
        for (const o of game.players) {
          if (o === this.p) continue;
          this.perceived[o.id] = { x: o.x + o.w / 2, y: o.y + o.h / 2, vx: o.vx, vy: o.vy, onGround: o.onGround, seen: !o.fx.invis };
        }
      }
    }
    // may I jump here? If I've already hopped 3 times in about the same spot in under 2 seconds, it isn't working:
    // stop jumping for a moment and pick a new route instead of bouncing up and down.
    hop(cx) {
      if (this.noHopT > 0) return false;
      this.hops = this.hops.filter((h) => this.time - h.t < 1.8);
      this.hops.push({ t: this.time, x: cx });
      if (this.hops.length >= 3) {
        let lo = 1e9, hi = -1e9; for (const h of this.hops) { lo = Math.min(lo, h.x); hi = Math.max(hi, h.x); }
        if (hi - lo < 56) { this.noHopT = 1.4; this.hops = []; this.replanT = 0; this.goal = null; return false; }
      }
      return true;
    }
    pos(o) { const q = this.perceived[o.id]; return q && q.seen ? q : null; }
    think(game) {
      const p = this.p, nav = game.nav, lv = this.lv;
      this.see(game);
      this.time += DT; if (this.noHopT > 0) this.noHopT -= DT;
      const out = { l: false, r: false, j: false, dash: 0 };
      if (!p.canAct) { this.mode = 'idle'; return out; }
      const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
      const chasing = game.isChaser(p);
      const foes = game.enemiesOf(p).filter((o) => this.pos(o));

      // ---- execute a jump that is in progress
      if (this.mode === 'exec') {
        const inp = TR.patInput(this.edge.pat, this.edge.dir, this.frame++);
        if ((p.onGround && this.frame > 2 && !(p.dashT > 0)) || this.frame > 220) { this.mode = 'idle'; this.replanT = 0; }
        else return inp;
      }

      // ---- close range reactions (always smart, no path needed)
      let threat = null, prey = null, preyD = 1e9, threatD = 1e9;
      for (const o of foes) {
        const q = this.pos(o); const d = Math.hypot(q.x - cx, q.y - cy);
        if (chasing && d < preyD) { preyD = d; prey = { o, q }; }
        if (!chasing && d < threatD) { threatD = d; threat = { o, q }; }
      }

      if (chasing && prey && preyD < 110 && Math.abs(prey.q.y - cy) < 70) {
        const dir = Math.sign(prey.q.x + prey.q.vx * lv.predict * 0.5 - cx) || 1;
        out.l = dir < 0; out.r = dir > 0;
        if (prey.q.y < cy - 20 && p.onGround && prey.q.onGround && Math.abs(prey.q.x - cx) < 90) out.j = this.hop(cx);
        if (lv.dash > 0.5 && preyD > 50 && Math.abs(prey.q.y - cy) < 24 && this.rng() < 0.08) out.dash = dir;
        return out;
      }
      // evade: a chaser is right next to me
      if (!chasing && threat && threatD < 150 + lv.dash * 40 && p.onGround && this.rng() > lv.err) {
        const q = threat.q;
        let away = Math.sign(cx - q.x) || (this.rng() < 0.5 ? 1 : -1);
        const wallAhead = !game.world.boxFree(p.x + away * 20, p.y, p.w, p.h - 4);
        const ledge = game.nav.segOfBody({ x: p.x + away * 40, y: p.y, w: p.w, h: p.h });
        if (wallAhead) away = -away; // cornered: run at them and jump over
        out.l = away < 0; out.r = away > 0;
        if (wallAhead || (Math.abs(q.y - cy) < 40 && threatD < 90 && Math.sign(q.x - cx) === away) || (ledge < 0 && this.rng() < 0.5)) out.j = this.hop(cx);
        if (this.rng() < lv.dash * 0.1) out.dash = away;
        this.replanT = Math.min(this.replanT, 0.1);
        return out;
      }

      // ---- in the air without a plan: steer to goal
      if (!p.onGround) {
        if (this.goal) { const dx = this.goal.x - cx; out.l = dx < -8; out.r = dx > 8; }
        out.j = p.vy < 0;
        return out;
      }

      const mySeg = nav.segOfBody(p);
      if (mySeg < 0) { out.r = this.rng() < 0.5; out.l = !out.r; return out; }

      // ---- replan
      this.replanT -= DT;
      if (this.replanT <= 0 || !this.goal) {
        this.replanT = lv.replan * (0.8 + this.rng() * 0.4);
        this.plan(game, mySeg, cx, chasing, foes);
        if (this.hes <= 0 && this.rng() < lv.hesitate) this.hes = 0.2 + this.rng() * 0.4;
      }
      if (this.hes > 0) { this.hes -= DT; return out; }

      // stuck detection
      if (Math.abs(cx - this.lastX) < 0.5) this.stuckT += DT; else this.stuckT = 0;
      this.lastX = cx;
      if (this.stuckT > 0.9) { this.stuckT = 0; out.j = this.hop(cx); this.replanT = 0; this.goal = null; return out; }

      const plan = this.planned;
      if (!plan || !plan.edge) {
        // already on goal segment: walk to goal x
        if (this.goal) {
          const dx = this.goal.x - cx;
          if (Math.abs(dx) > 6) { out.l = dx < 0; out.r = dx > 0; }
          if (chasing && this.goal.above && Math.abs(dx) < 60) out.j = this.hop(cx);
        }
        return out;
      }
      const e = plan.edge;
      if (this.noHopT > 0 && e.pat.j !== 0 && !e.portal) {
        const gx = this.goal ? this.goal.x : cx;
        if (Math.abs(gx - cx) > 6) { out.l = gx < cx; out.r = gx > cx; }
        return out;
      }
      if (e.portal) { out.l = e.sx < cx; out.r = e.sx > cx; return out; }
      if (e.from !== mySeg) { this.replanT = 0; return out; }
      // ---- approach the take-off point
      const s = (cx - e.sx) * e.dir;
      if (e.pat.still) {
        if (Math.abs(cx - e.sx) > 5) { out.l = e.sx < cx; out.r = e.sx > cx; return out; }
        if (Math.abs(p.vx) > 40) return out;
        if (!this.hop(cx)) return out;
        this.startEdge(e); return TR.patInput(e.pat, e.dir, this.frame++);
      }
      if (this.back) {
        if (s < -34) this.back = false;
        else { out.l = e.dir > 0; out.r = e.dir < 0; return out; }
      }
      if (s < -6) { out.l = e.dir < 0; out.r = e.dir > 0; return out; }
      if (s <= 7 && p.vx * e.dir > TR.PHYS.RUN * 0.8 && (e.pat.j === 0 || this.hop(cx))) { this.startEdge(e); return TR.patInput(e.pat, e.dir, this.frame++); }
      if (e.pat.j === 0) { out.l = e.dir < 0; out.r = e.dir > 0; return out; } // walk-off: just keep going
      this.back = true; out.l = e.dir > 0; out.r = e.dir < 0; return out;
    }
    startEdge(e) { this.mode = 'exec'; this.edge = e; this.frame = 0; this.back = false; }
    portalEdges(game) {
      if (!this.lv.portals) return null;
      const nav = game.nav, extra = {};
      for (const pr of game.portals) {
        if (!pr.open) continue;
        for (const [a, b] of [[pr.a, pr.b], [pr.b, pr.a]]) {
          const sa = nav.segBelow(a.x, a.y), sb = nav.segBelow(b.x, b.y);
          if (sa < 0 || sb < 0) continue;
          (extra[sa] = extra[sa] || []).push({ from: sa, to: sb, sx: a.x, lx: b.x, dir: 0, frames: 30, portal: true, pat: PATS[5] });
        }
      }
      return extra;
    }
    plan(game, mySeg, cx, chasing, foes) {
      const nav = game.nav, lv = this.lv;
      const extra = this.portalEdges(game);
      const me = nav.search(mySeg, cx, extra);
      let goalSeg = -1, goalX = cx, above = false;
      if (chasing) {
        let best = 1e9;
        for (const o of foes) {
          const q = this.pos(o); if (!q) continue;
          let px = q.x + q.vx * lv.predict, py = q.y;
          let sg = q.onGround ? nav.segBelow(q.x, q.y) : nav.segBelow(px, py);
          if (sg < 0) sg = nav.segBelow(q.x, q.y);
          if (sg < 0) continue;
          let claimed = 0;
          for (const c of game.players) if (c !== this.p && c.brain && c.brain.targetId === o.id && game.isChaser(c)) claimed++;
          const tt = me.t[sg] + Math.abs(me.ax[sg] - px) / TR.PHYS.RUN + (o.fx.shield ? 3 : 0) + claimed * 1.8 + (o.id === this.targetId ? -0.4 : 0);
          if (tt < best) { best = tt; goalSeg = sg; goalX = px; above = q.y < game.nav.segs[sg].top - 40; this.targetId = o.id; }
        }
        if (this.rng() < lv.err) goalX += (this.rng() - 0.5) * 300;
      } else {
        // runner: find the place the chasers take longest to reach (but that I can reach first)
        const threats = game.enemiesOf(this.p).filter((o) => this.pos(o));
        const maps = [];
        for (const o of threats) {
          const q = this.pos(o);
          let sg = nav.segBelow(q.x, q.y); if (sg < 0) continue;
          maps.push(game.searchCached(o.id, sg, q.x, extra));
        }
        // freeze tag: rescue frozen teammates when it's safe enough
        const frozen = game.mode === 'freeze' ? game.players.filter((o) => o.team === this.p.team && o.frozen && o !== this.p) : [];
        let bestScore = -1e9;
        for (let s = 0; s < nav.segs.length; s++) {
          const myT = me.t[s]; if (!isFinite(myT)) continue;
          let theirT = 99;
          for (const m of maps) theirT = Math.min(theirT, m.t[s]);
          const seg = nav.segs[s];
          const margin = theirT - myT;
          let score = Math.min(margin, 4) + Math.min(theirT, 10) * 0.35 - myT * 0.12 + Math.min(seg.deg, 6) * 0.35
            + Math.min(seg.x1 - seg.x0, 10) * 0.05 + (seg.pad ? -3 : 0) + (this.goal && this.goal.seg === s ? 0.6 : 0);
          if (margin < 0.35 && maps.length) score -= 6; // they'd get there first
          if (maps.length && theirT < 2.5 && myT < 0.7) score -= 3; // don't just wait around for them
          for (const it of game.items) if (nav.segBelow(it.x, it.y) === s) score += 1.5 * lv.items;
          for (const f of frozen) if (nav.segBelow(f.x + f.w / 2, f.y + f.h / 2) === s) score += 5;
          score += this.rng() * lv.err * 4;
          if (score > bestScore) { bestScore = score; goalSeg = s; }
        }
        if (goalSeg >= 0) {
          goalX = nav.segs[goalSeg].cx;
          for (const f of frozen) if (nav.segBelow(f.x + f.w / 2, f.y + f.h / 2) === goalSeg) goalX = f.x + f.w / 2;
          for (const it of game.items) if (nav.segBelow(it.x, it.y) === goalSeg) goalX = it.x;
        }
      }
      if (goalSeg < 0) { this.goal = null; this.planned = null; return; }
      this.goal = { seg: goalSeg, x: goalX, above };
      this.planned = { edge: goalSeg === mySeg ? null : me.first[goalSeg] };
      if (goalSeg !== mySeg && !me.first[goalSeg]) this.planned = null;
    }
  }
  TR.Bot = Bot;
})();
