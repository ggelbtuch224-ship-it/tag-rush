// ===== Tag Rush — physics (shared by game, bots and bot path planner) =====
(function () {
  const TR = window.TR;
  const T = TR.T;

  // Tile ids
  TR.AIR = 0; TR.SOLID = 1; TR.ONEWAY = 2; TR.PAD = 3;

  TR.PHYS = {
    G: 2200,        // gravity px/s^2
    MAXFALL: 1100,
    RUN: 330,       // run speed px/s
    ACC_G: 3800,    // ground acceleration
    ACC_A: 2600,    // air acceleration
    FRIC: 4200,     // ground braking (same on every map: no sliding)
    JUMP: 845,      // jump velocity (~5.1 tiles high)
    JUMP_CUT: 0.45, // release jump early = short hop
    PAD: 1400,      // jump pad launch (~14 tiles high)
    COYOTE: 0.08,
    BUFFER: 0.12,
    DASH: 820, DASH_TIME: 0.16, DASH_CD: 2.2,
    PW: 24, PH: 30,
  };

  TR.World = class {
    constructor(map) {
      this.map = map; this.W = map.w; this.H = map.h; this.tiles = map.tiles.slice(); // own copy: doors open and close
    }
    tile(tx, ty) {
      if (tx < 0 || ty < 0 || tx >= this.W || ty >= this.H) return TR.SOLID;
      return this.tiles[ty * this.W + tx];
    }
    solidAt(tx, ty) { const t = this.tile(tx, ty); return t === TR.SOLID || t === TR.PAD; }
    // Is a w x h box at (x,y) free of solid tiles?
    boxFree(x, y, w, h) {
      const x0 = Math.floor(x / T), x1 = Math.floor((x + w - 0.001) / T);
      const y0 = Math.floor(y / T), y1 = Math.floor((y + h - 0.001) / T);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (this.solidAt(tx, ty)) return false;
      return true;
    }
  };

  // Move a body {x,y,w,h,vx,vy} through the tile world. Sets onGround / groundType / hitWall.
  TR.moveBody = function (world, b, dt) {
    b.hitWall = 0;
    // a ghost (b.phase) passes through walls and ceilings; it only lands on floors it was above, and never leaves the map
    const solid = b.phase ? (tx, ty) => tx < 0 || tx >= world.W || ty < 0 : (tx, ty) => world.solidAt(tx, ty);
    // ---- X axis
    if (b.vx !== 0) {
      b.x += b.vx * dt;
      const y0 = Math.floor(b.y / T), y1 = Math.floor((b.y + b.h - 0.001) / T);
      if (b.vx > 0) {
        const tx = Math.floor((b.x + b.w - 0.001) / T);
        for (let ty = y0; ty <= y1; ty++) if (solid(tx, ty)) { b.x = tx * T - b.w; b.vx = 0; b.hitWall = 1; break; }
      } else {
        const tx = Math.floor(b.x / T);
        for (let ty = y0; ty <= y1; ty++) if (solid(tx, ty)) { b.x = (tx + 1) * T; b.vx = 0; b.hitWall = -1; break; }
      }
    }
    // ---- Y axis
    const prevBottom = b.y + b.h;
    b.y += b.vy * dt;
    b.onGround = false; b.groundType = 0;
    const x0 = Math.floor(b.x / T), x1 = Math.floor((b.x + b.w - 0.001) / T);
    if (b.vy >= 0) {
      const ty = Math.floor((b.y + b.h - 0.001) / T);
      let hit = 0, pad = false;
      for (let tx = x0; tx <= x1; tx++) {
        const t = world.tile(tx, ty);
        if (t === TR.SOLID || t === TR.PAD) { if (!b.phase || prevBottom <= ty * T + 0.5) { hit = 1; if (t === TR.PAD) pad = true; } }
        else if (t === TR.ONEWAY && prevBottom <= ty * T + 0.5 && !b.dropThrough) hit = 1;
      }
      if (hit) {
        b.y = ty * T - b.h; b.vy = 0; b.onGround = true;
        b.groundType = pad ? TR.PAD : TR.SOLID;
        // A pad only fires when the body's centre is over it (feels like "standing on it")
        if (pad) {
          const cx = Math.floor((b.x + b.w / 2) / T);
          if (world.tile(cx, ty) !== TR.PAD) b.groundType = TR.SOLID;
        }
      }
    } else {
      const ty = Math.floor(b.y / T);
      for (let tx = x0; tx <= x1; tx++) if (solid(tx, ty)) { b.y = (ty + 1) * T; b.vy = 0; b.bonk = true; break; }
    }
  };

  // One physics step for a player-like body driven by input {l,r,j,dash}.
  // mods: {speed, jump, grav, doubleJump}
  // Returns an event string ('jump','djump','pad','land','dash') or null.
  TR.GAME_VERSION = '2026-12-21e'; // host and joiner must match
  // Double Jump power: a fresh jump press while in the air (and no free air-jump left) fires it
  TR.airJumpPress = (b, inp) => !!inp.j && !b.jHeld && !b.onGround && b.coyote <= 0 && !(b.airJumps > 0) && !(b.dashT > 0) && !(inp.c && b.comboJumps > 0);
  TR.stepActor = function (world, b, inp, dt, mods) {
    const P = TR.PHYS;
    const sm = mods ? mods.speed : 1, jm = mods ? mods.jump : 1, gm = mods ? mods.grav : 1;
    let ev = null;
    const dir = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
    if (dir !== 0) b.facing = dir;

    // dash
    if (b.dashCd > 0) b.dashCd -= dt;
    if (inp.dash && b.dashCd <= 0 && b.dashT <= 0) {
      b.dashT = P.DASH_TIME; b.dashDir = inp.dash; b.dashCd = P.DASH_CD; b.facing = inp.dash; ev = 'dash';
    }
    if (b.dashT > 0) {
      b.dashT = Math.max(0, b.dashT - dt);
      b.vx = b.dashDir * P.DASH * Math.max(1, sm * 0.9);
      b.vy = Math.min(b.vy, 0) * 0.5;
      TR.moveBody(world, b, dt);
      if (b.onGround) b.coyote = P.COYOTE;
      return ev;
    }

    // horizontal
    const target = dir * P.RUN * sm;
    let acc;
    if (b.onGround) acc = dir === 0 ? P.FRIC : (Math.sign(b.vx) !== dir && b.vx !== 0 ? P.FRIC + P.ACC_G : P.ACC_G);
    else acc = P.ACC_A;
    b.vx = TR.approach(b.vx, target, acc * (mods && mods.acc || 1) * dt); // acc: Impossible bots get up to speed as quickly as anyone

    // jump buffer / coyote
    if (inp.j && !b.jHeld) b.buffer = P.BUFFER;
    else if (b.buffer > 0) b.buffer -= dt;
    if (b.coyote > 0) b.coyote -= dt;

    if (b.buffer > 0 && b.coyote > 0) {
      b.vy = -P.JUMP * jm; b.coyote = 0; b.buffer = 0; b.jumping = true; b.padLaunch = false; ev = 'jump';
    } else if (inp.j && !b.jHeld && !b.onGround && b.coyote <= 0 && b.airJumps > 0) {
      b.vy = -P.JUMP * 0.92 * jm; b.airJumps--; b.buffer = 0; b.jumping = true; b.padLaunch = false; ev = 'djump';
    } else if (inp.c && inp.j && (!b.jHeld || b.vy > -260) && !b.onGround && b.coyote <= 0 && b.comboJumps > 0) {
      // secret combo (hold LEFT + RIGHT + DASH): 5 extra jumps in the air = 6 jumps in a row
      b.vy = -P.JUMP * 0.92 * jm; b.comboJumps--; b.buffer = 0; b.jumping = true; b.padLaunch = false; ev = 'djump';
    }
    // variable jump height
    if (!inp.j && b.jumping && b.vy < -P.JUMP * P.JUMP_CUT * jm) b.vy = -P.JUMP * P.JUMP_CUT * jm;
    if (b.vy >= 0) b.jumping = false;
    b.jHeld = !!inp.j;

    // gravity
    b.vy = Math.min(b.vy + P.G * gm * dt, P.MAXFALL * (gm < 1 ? 0.6 : 1));

    const wasGround = b.onGround;
    b.bonk = false;
    TR.moveBody(world, b, dt);
    if (b.onGround) {
      b.coyote = P.COYOTE;
      b.airJumps = mods && mods.doubleJump ? 1 : 0;
      b.comboJumps = 5;
      if (!wasGround) ev = ev || 'land';
      if (b.groundType === TR.PAD) {
        b.vy = -P.PAD * (jm > 1 ? 1.1 : 1); b.onGround = false; b.coyote = 0; b.jumping = false; b.padLaunch = true; ev = 'pad';
      }
    }
    return ev;
  };

  TR.newBody = function (x, y, w, h) {
    return { x, y, w: w || TR.PHYS.PW, h: h || TR.PHYS.PH, vx: 0, vy: 0, onGround: false, groundType: 0, coyote: 0, buffer: 0, jHeld: false, jumping: false, airJumps: 0, comboJumps: 0, facing: 1, dashT: 0, dashCd: 0, dashDir: 1, padLaunch: false };
  };
})();
