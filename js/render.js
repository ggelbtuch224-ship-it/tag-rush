// ===== Tag Rush — renderer: maps, characters, effects, split screen, HUD =====
// Solo: fixed zoom, smooth follow. Same-device multiplayer: ONE shared screen whose camera
// smoothly zooms out as players spread apart (and back in as they come together).
(function () {
  const TR = window.TR;
  const T = TR.T;

  TR.THEMES = {
    meadow: { sky: ['#4aa8ec', '#bfe6ff'], solid: 'soil', plat: 'wood', top: '#62c43c', top2: '#3f9a27', body: '#8a5a33', body2: '#6b4224', mini: '#6b4a2a', minip: '#d6a060', fog: 'rgba(255,255,255,0)', sun: '#fff7c2' },
    frost: { sky: ['#7fa9d6', '#eaf4ff'], solid: 'snow', plat: 'ice', top: '#ffffff', top2: '#d7ebfa', body: '#7fb6dc', body2: '#5f97c4', mini: '#9cc9e8', minip: '#e6f7ff', weather: 'snow', sun: '#ffffff' },
    city: { sky: ['#070a24', '#35245e'], solid: 'building', plat: 'grate', top: '#717a99', top2: '#4c5370', body: '#262a40', body2: '#1d2033', mini: '#3a3f5c', minip: '#9aa3c4', night: true, moon: true },
    forge: { sky: ['#140705', '#5a1a0b'], solid: 'metal', plat: 'girder', top: '#8a9099', top2: '#5d636c', body: '#3a3e45', body2: '#2c2f35', mini: '#4a4e56', minip: '#ff8a3d', weather: 'embers', glow: '#ff5a1a', night: true },
    cove: { sky: ['#2f9be8', '#ffe1ad'], solid: 'plank', plat: 'wood', top: '#c9935a', top2: '#9c6a3a', body: '#7a4f2c', body2: '#62401f', mini: '#7a4f2c', minip: '#e2b27a', sun: '#fff4c8' },
    jungle: { sky: ['#2f7d5d', '#cdebc4'], solid: 'stone', plat: 'log', top: '#5fb03c', top2: '#3d7f26', body: '#7b7a5e', body2: '#5f5e46', mini: '#6b6a50', minip: '#8bd15a', weather: 'leaves', sun: '#fffbe0' },
    desert: { sky: ['#ef9a4a', '#ffe8b4'], solid: 'sand', plat: 'slab', top: '#f6d58f', top2: '#e5bd6c', body: '#d6a259', body2: '#bf8a44', mini: '#c99a55', minip: '#f3d79c', weather: 'sand', sun: '#fff1c4' },
    space: { sky: ['#02030a', '#1a1142'], solid: 'hull', plat: 'energy', top: '#c2ccdc', top2: '#8e9bb2', body: '#525d77', body2: '#434c63', mini: '#5d6884', minip: '#4ff0ff', night: true, stars: true },
  };

  function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  const rr = (...a) => TR.rr(...a);

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas; this.ctx = canvas.getContext('2d');
      this.parts = []; this.feed = []; this.banner = null; this.cams = {}; this.time = 0;
      this.bolts = []; this.rings = []; this.padAnim = {}; this.flash = {};
      this.resize();
    }
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.dpr = dpr;
      this.canvas.width = Math.floor(window.innerWidth * dpr);
      this.canvas.height = Math.floor(window.innerHeight * dpr);
      this.ui = TR.clamp(Math.min(this.canvas.width / 1400, this.canvas.height / 800), 0.55, 2.4);
    }
    // ---------------------------------------------------------------- map
    setMap(map) {
      this.map = map; this.th = TR.THEMES[map.theme];
      this.parts = []; this.feed = []; this.banner = null; this.cams = {}; this.bolts = []; this.rings = []; this.padAnim = {};
      this.tiles = this.buildTiles(map, this.th);
      this.mini = this.buildMini(map, this.th);
      this.bg = this.buildBackground(map.theme, this.th);
      this.pads = [];
      for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (map.tiles[y * map.w + x] === TR.PAD && map.tiles[y * map.w + x - 1] !== TR.PAD) this.pads.push({ x: x * T, y: y * T, key: x + ',' + y });
      this.weather = [];
    }
    buildTiles(map, th) {
      const W = map.w, H = map.h;
      const c = mkCanvas(W * T, H * T), g = c.getContext('2d');
      const rng = TR.rng(TR.hash(map.id + 'tiles'));
      const tile = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 1 : map.tiles[y * W + x]);
      const solid = (x, y) => { const t = tile(x, y); return t === 1 || t === 3; };
      // ---- solids
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (tile(x, y) !== 1) continue;
        let depth = 0; for (let k = 1; k <= 8 && solid(x, y - k); k++) depth++;
        this.drawSolid(g, th, x, y, depth, !solid(x, y - 1), !solid(x - 1, y), !solid(x + 1, y), !solid(x, y + 1), rng);
      }
      // ---- one-way platforms (drawn per run)
      for (let y = 0; y < H; y++) {
        let x = 0;
        while (x < W) {
          if (tile(x, y) !== 2) { x++; continue; }
          let e = x; while (tile(e + 1, y) === 2) e++;
          this.drawPlat(g, th, x, e, y, rng);
          x = e + 1;
        }
      }
      // ---- decorations on top of surfaces
      for (let y = 1; y < H; y++) for (let x = 1; x < W - 1; x++) {
        const t = tile(x, y);
        if ((t === 1 || t === 2) && tile(x, y - 1) === 0) this.drawDeco(g, th, x, y, t, rng, y >= H - 4);
        if (t === 1 && tile(x, y + 1) === 0 && y < H - 1) this.drawUnder(g, th, x, y, rng);
      }
      return c;
    }
    drawSolid(g, th, x, y, depth, top, left, right, bottom, rng) {
      const px = x * T, py = y * T;
      const st = th.solid;
      g.fillStyle = th.body; g.fillRect(px, py, T, T);
      if (st === 'soil' || st === 'stone') {
        for (let i = 0; i < 5; i++) { g.fillStyle = rng() < 0.5 ? th.body2 : TR.shade(th.body, 14); const r = 1.5 + rng() * 3; g.beginPath(); g.arc(px + rng() * T, py + rng() * T, r, 0, 6.3); g.fill(); }
        if (st === 'stone') { g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1.5; g.strokeRect(px + 1, py + 1, T - 2, T - 2); }
      } else if (st === 'snow') {
        const gr = g.createLinearGradient(px, py, px + T, py + T); gr.addColorStop(0, th.body); gr.addColorStop(1, th.body2); g.fillStyle = gr; g.fillRect(px, py, T, T);
        if (rng() < 0.4) { g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(px + rng() * T, py + rng() * T); g.lineTo(px + rng() * T, py + rng() * T); g.stroke(); }
      } else if (st === 'building') {
        g.fillStyle = (x + y) % 2 ? th.body : th.body2; g.fillRect(px, py, T, T);
        for (let i = 0; i < 2; i++) {
          const lit = rng() < 0.45;
          g.fillStyle = lit ? (rng() < 0.7 ? '#ffd86b' : '#7ef9ff') : '#11142a';
          if (lit) { g.shadowColor = g.fillStyle; g.shadowBlur = 6; }
          g.fillRect(px + 5 + i * 14, py + 8, 8, 12); g.shadowBlur = 0;
        }
      } else if (st === 'metal' || st === 'hull') {
        const gr = g.createLinearGradient(px, py, px, py + T); gr.addColorStop(0, TR.shade(th.body, 10)); gr.addColorStop(1, th.body2); g.fillStyle = gr; g.fillRect(px, py, T, T);
        g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1; g.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
        g.strokeStyle = 'rgba(255,255,255,0.08)'; g.strokeRect(px + 2.5, py + 2.5, T - 5, T - 5);
        g.fillStyle = 'rgba(0,0,0,0.45)'; for (const [a, b] of [[5, 5], [T - 5, 5], [5, T - 5], [T - 5, T - 5]]) { g.beginPath(); g.arc(px + a, py + b, 1.6, 0, 6.3); g.fill(); }
        if (st === 'hull' && rng() < 0.08) { g.fillStyle = rng() < 0.5 ? '#4ff0ff' : '#ff4fd8'; g.shadowColor = g.fillStyle; g.shadowBlur = 8; g.fillRect(px + 12, py + 14, 8, 4); g.shadowBlur = 0; }
      } else if (st === 'plank') {
        g.fillStyle = (y % 2) ? th.body : th.body2; g.fillRect(px, py, T, T);
        g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(px, py + 15, T, 2); g.fillRect(px, py + T - 2, T, 2);
        g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(px, py + 1, T, 2); g.fillRect(px, py + 17, T, 2);
        if ((x + y * 3) % 4 === 0) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(px + 20, py, 2, 15); }
        g.fillStyle = 'rgba(30,20,10,0.6)'; for (const [a, c] of [[4, 8], [27, 24]]) { g.beginPath(); g.arc(px + a, py + c, 1.4, 0, 6.3); g.fill(); }
      } else if (st === 'sand') {
        g.strokeStyle = 'rgba(120,70,20,0.35)'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(px, py + 16); g.lineTo(px + T, py + 16); const off = (y % 2) * 16; g.moveTo(px + off + 0.5, py); g.lineTo(px + off + 0.5, py + 16); g.moveTo(px + ((off + 16) % 32) + 0.5, py + 16); g.lineTo(px + ((off + 16) % 32) + 0.5, py + T); g.stroke();
        for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(255,240,200,0.25)'; g.fillRect(px + rng() * T, py + rng() * T, 2, 2); }
      }
      // depth darkening = more realistic ground
      if (depth > 0 && st !== 'building') { g.fillStyle = `rgba(0,0,0,${Math.min(depth, 7) * 0.045})`; g.fillRect(px, py, T, T); }
      if (left) { const gr = g.createLinearGradient(px, 0, px + 6, 0); gr.addColorStop(0, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(px, py, 6, T); }
      if (right) { const gr = g.createLinearGradient(px + T, 0, px + T - 6, 0); gr.addColorStop(0, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(px + T - 6, py, 6, T); }
      if (bottom) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(px, py + T - 4, T, 4); }
      if (top) {
        if (st === 'soil' || st === 'stone') {
          g.fillStyle = th.top2; g.fillRect(px, py, T, 10);
          g.fillStyle = th.top; g.fillRect(px, py, T, 7);
          g.fillStyle = th.top2; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(px + 4 + i * 8, py + 9, 3.2, 0, Math.PI); g.fill(); }
          g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(px, py, T, 2);
        } else if (st === 'snow') {
          g.fillStyle = '#e8f4ff'; g.fillRect(px, py, T, 9);
          g.fillStyle = '#fff'; g.fillRect(px, py, T, 6);
          for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(px + 5 + i * 11, py + 7, 4.5, 0, Math.PI); g.fillStyle = '#f4faff'; g.fill(); }
        } else if (st === 'building') {
          g.fillStyle = th.top; g.fillRect(px - (left ? 2 : 0), py, T + (left ? 2 : 0) + (right ? 2 : 0), 6);
          g.fillStyle = (x % 6 < 3) ? '#ff3df2' : '#3df5ff'; g.shadowColor = g.fillStyle; g.shadowBlur = 10; g.fillRect(px, py + 6, T, 2); g.shadowBlur = 0;
        } else if (st === 'metal' || st === 'hull') {
          g.fillStyle = th.top; g.fillRect(px, py, T, 6); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(px, py, T, 1.5);
          if (st === 'metal' && y < this.map.h - 4) { g.fillStyle = '#ffcf33'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(px + i * 8, py + 6); g.lineTo(px + i * 8 + 4, py + 6); g.lineTo(px + i * 8 + 1, py + 10); g.lineTo(px + i * 8 - 3, py + 10); g.fill(); } }
        } else if (st === 'plank') {
          g.fillStyle = th.top2; g.fillRect(px, py, T, 8); g.fillStyle = th.top; g.fillRect(px, py, T, 5);
          g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(px, py, T, 1.5);
          g.fillStyle = 'rgba(60,35,15,0.5)'; g.fillRect(px + 15, py, 1.5, 5);
        } else if (st === 'sand') {
          g.fillStyle = th.top; g.fillRect(px, py, T, 6); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(px, py, T, 2);
        }
      }
    }
    drawPlat(g, th, x0, x1, y, rng) {
      const px = x0 * T, py = y * T, w = (x1 - x0 + 1) * T;
      const k = th.plat;
      g.save();
      if (k === 'wood' || k === 'log') {
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(px + 4, py + 14, w - 8, 3);
        const gr = g.createLinearGradient(0, py, 0, py + 13); gr.addColorStop(0, k === 'log' ? '#9a6b3e' : '#d79a57'); gr.addColorStop(1, k === 'log' ? '#5a3a1e' : '#8a5428');
        g.fillStyle = gr; rr(g, px, py, w, 13, 5); g.fill();
        g.strokeStyle = 'rgba(60,30,10,0.45)'; g.lineWidth = 1;
        for (let i = 1; i < x1 - x0 + 1; i++) { g.beginPath(); g.moveTo(px + i * T + 0.5, py + 1); g.lineTo(px + i * T + 0.5, py + 12); g.stroke(); }
        g.beginPath(); g.moveTo(px + 6, py + 6.5); g.lineTo(px + w - 6, py + 6.5); g.stroke();
        if (k === 'log') { g.fillStyle = '#6cbf3a'; for (let i = 0; i < w; i += 6) { g.beginPath(); g.arc(px + i + 3, py + 1, 3 + rng() * 2, Math.PI, 0); g.fill(); } }
        g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(px + 3, py + 1, w - 6, 2);
        // supports
        g.fillStyle = k === 'log' ? '#4a2f17' : '#7a4a22';
        for (const sx of [px + 8, px + w - 12]) { g.beginPath(); g.moveTo(sx, py + 12); g.lineTo(sx + 4, py + 12); g.lineTo(sx + 2, py + 22); g.fill(); }
      } else if (k === 'ice') {
        const gr = g.createLinearGradient(0, py, 0, py + 14); gr.addColorStop(0, 'rgba(240,252,255,0.95)'); gr.addColorStop(1, 'rgba(120,200,240,0.85)');
        g.fillStyle = gr; rr(g, px, py, w, 14, 6); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(px + 6, py + 3); g.lineTo(px + w - 6, py + 3); g.stroke();
        g.fillStyle = 'rgba(180,230,255,0.9)';
        for (let i = 6; i < w - 6; i += 9 + rng() * 10) { const l = 5 + rng() * 10; g.beginPath(); g.moveTo(px + i - 3, py + 13); g.lineTo(px + i + 3, py + 13); g.lineTo(px + i, py + 13 + l); g.fill(); }
      } else if (k === 'grate') {
        g.fillStyle = '#5d6587'; rr(g, px, py, w, 10, 2); g.fill();
        g.fillStyle = '#2a2f48'; for (let i = 4; i < w - 4; i += 6) g.fillRect(px + i, py + 3, 3, 5);
        g.fillStyle = '#a7b0d4'; g.fillRect(px, py, w, 2);
        g.strokeStyle = '#3df5ff'; g.shadowColor = '#3df5ff'; g.shadowBlur = 8; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px + 2, py + 10.5); g.lineTo(px + w - 2, py + 10.5); g.stroke(); g.shadowBlur = 0;
      } else if (k === 'girder') {
        g.fillStyle = '#c2571d'; g.fillRect(px, py, w, 4); g.fillRect(px, py + 12, w, 4);
        g.strokeStyle = '#e06a26'; g.lineWidth = 3; g.beginPath();
        for (let i = 0; i < w; i += 16) { g.moveTo(px + i, py + 14); g.lineTo(px + i + 8, py + 2); g.lineTo(px + i + 16, py + 14); }
        g.stroke(); g.fillStyle = '#ffb070'; g.fillRect(px, py, w, 1.5);
      } else if (k === 'slab') {
        g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(px + 3, py + 14, w - 6, 3);
        g.fillStyle = '#e8c486'; rr(g, px, py, w, 14, 2); g.fill();
        g.fillStyle = '#c99a5a'; g.fillRect(px, py + 10, w, 4);
        g.strokeStyle = 'rgba(120,70,20,0.35)'; g.lineWidth = 1; for (let i = 1; i < x1 - x0 + 1; i++) { g.beginPath(); g.moveTo(px + i * T + 0.5, py); g.lineTo(px + i * T + 0.5, py + 14); g.stroke(); }
        g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(px, py, w, 2);
      } else if (k === 'energy') {
        g.fillStyle = 'rgba(20,90,120,0.55)'; rr(g, px, py, w, 10, 5); g.fill();
        g.strokeStyle = '#4ff0ff'; g.shadowColor = '#4ff0ff'; g.shadowBlur = 12; g.lineWidth = 2.5;
        g.beginPath(); g.moveTo(px + 3, py + 2); g.lineTo(px + w - 3, py + 2); g.stroke(); g.shadowBlur = 0;
        g.fillStyle = '#9ffaff'; g.fillRect(px + 2, py, 6, 10); g.fillRect(px + w - 8, py, 6, 10);
      }
      g.restore();
    }
    drawDeco(g, th, x, y, t, rng, floor) {
      const px = x * T, py = y * T;
      const r = rng();
      const st = th.solid;
      if (st === 'soil' || (st === 'stone' && t === 1)) {
        g.fillStyle = TR.shade(th.top, 15);
        for (let i = 0; i < 3; i++) { const bx = px + rng() * T; g.beginPath(); g.moveTo(bx - 2, py + 1); g.lineTo(bx, py - 5 - rng() * 5); g.lineTo(bx + 2, py + 1); g.fill(); }
        if (r < 0.1) { const c = ['#ff5d8f', '#ffd23f', '#ffffff', '#b28dff'][Math.floor(rng() * 4)]; const fx = px + rng() * T; g.strokeStyle = '#2f7d1f'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(fx, py); g.lineTo(fx, py - 9); g.stroke(); g.fillStyle = c; for (let a = 0; a < 5; a++) { g.beginPath(); g.arc(fx + Math.cos(a * 1.26) * 3, py - 9 + Math.sin(a * 1.26) * 3, 2.2, 0, 6.3); g.fill(); } g.fillStyle = '#ffde59'; g.beginPath(); g.arc(fx, py - 9, 1.6, 0, 6.3); g.fill(); }
        else if (r < 0.14 && floor) { g.fillStyle = '#8d99ae'; g.beginPath(); g.ellipse(px + 16, py, 9, 6, 0, Math.PI, 0); g.fill(); g.fillStyle = 'rgba(255,255,255,0.3)'; g.beginPath(); g.ellipse(px + 13, py - 3, 3, 2, 0, 0, 6.3); g.fill(); }
        else if (r < 0.2 && st === 'stone') { g.fillStyle = '#3e8f2a'; for (let a = -2; a <= 2; a++) { g.beginPath(); g.ellipse(px + 16 + a * 4, py - 6, 2.5, 8, a * 0.35, 0, 6.3); g.fill(); } }
        else if (r < 0.23 && st === 'stone') { g.fillStyle = '#e74c3c'; g.beginPath(); g.arc(px + 16, py - 6, 6, Math.PI, 0); g.fill(); g.fillStyle = '#fff'; g.fillRect(px + 14, py - 6, 4, 6); g.beginPath(); g.arc(px + 14, py - 9, 1.2, 0, 6.3); g.arc(px + 18, py - 8, 1.2, 0, 6.3); g.fill(); }
      } else if (st === 'snow') {
        if (r < 0.06 && floor) { // little pine tree
          g.fillStyle = '#5a3a1e'; g.fillRect(px + 14, py - 8, 4, 8);
          for (let i = 0; i < 3; i++) { g.fillStyle = i % 2 ? '#2f6b4f' : '#3a805e'; g.beginPath(); g.moveTo(px + 16, py - 40 + i * 9); g.lineTo(px + 4 + i * -1, py - 18 + i * 7); g.lineTo(px + 28 + i, py - 18 + i * 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(px + 16, py - 40 + i * 9); g.lineTo(px + 11, py - 30 + i * 8); g.lineTo(px + 21, py - 30 + i * 8); g.fill(); }
        } else if (r < 0.25) { g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(px + rng() * T, py, 6 + rng() * 6, 3, 0, Math.PI, 0); g.fill(); }
      } else if (st === 'building' && t === 1 && !floor) {
        if (r < 0.06) { g.strokeStyle = '#8890b0'; g.lineWidth = 2; g.beginPath(); g.moveTo(px + 16, py); g.lineTo(px + 16, py - 26); g.stroke(); g.fillStyle = '#ff3355'; g.shadowColor = '#ff3355'; g.shadowBlur = 8; g.beginPath(); g.arc(px + 16, py - 27, 2.5, 0, 6.3); g.fill(); g.shadowBlur = 0; }
        else if (r < 0.12) { g.fillStyle = '#5b6380'; g.fillRect(px + 6, py - 12, 20, 12); g.fillStyle = '#3b4160'; g.beginPath(); g.arc(px + 16, py - 6, 4, 0, 6.3); g.fill(); }
      } else if (st === 'metal' && floor && t === 1) {
        if (r < 0.05) { g.fillStyle = '#b8401a'; rr(g, px + 6, py - 22, 20, 22, 3); g.fill(); g.fillStyle = '#ffcf33'; g.fillRect(px + 6, py - 14, 20, 3); g.fillRect(px + 6, py - 7, 20, 3); }
      } else if (st === 'sand' && t === 1) {
        if (r < 0.05 && floor) { // cactus
          g.fillStyle = '#4f9a3c'; rr(g, px + 12, py - 34, 9, 34, 4); g.fill(); rr(g, px + 4, py - 24, 6, 12, 3); g.fill(); rr(g, px + 4, py - 16, 10, 5, 2); g.fill(); rr(g, px + 22, py - 28, 6, 10, 3); g.fill(); rr(g, px + 19, py - 22, 9, 5, 2); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(px + 14, py - 32, 2, 30);
        } else if (r < 0.12) { g.fillStyle = '#c4935a'; g.beginPath(); g.ellipse(px + rng() * T, py, 5, 3, 0, Math.PI, 0); g.fill(); }
      } else if (st === 'hull' && t === 1 && r < 0.08) {
        g.fillStyle = '#272d3e'; g.fillRect(px + 13, py - 10, 6, 10); g.fillStyle = '#4ff0ff'; g.shadowColor = '#4ff0ff'; g.shadowBlur = 10; g.beginPath(); g.arc(px + 16, py - 12, 3, 0, 6.3); g.fill(); g.shadowBlur = 0;
      }
    }
    drawUnder(g, th, x, y, rng) {
      const px = x * T, py = (y + 1) * T;
      const r = rng();
      if (th.solid === 'snow' && r < 0.5) { g.fillStyle = 'rgba(200,240,255,0.9)'; const l = 6 + rng() * 14; const ix = px + 4 + rng() * 24; g.beginPath(); g.moveTo(ix - 3, py); g.lineTo(ix + 3, py); g.lineTo(ix, py + l); g.fill(); }
      else if (th.solid === 'stone' && r < 0.35) { g.strokeStyle = '#3f8a2a'; g.lineWidth = 2; const ix = px + rng() * T, l = 14 + rng() * 40; g.beginPath(); g.moveTo(ix, py); g.quadraticCurveTo(ix + 6, py + l / 2, ix, py + l); g.stroke(); g.fillStyle = '#5fb03c'; for (let k = 8; k < l; k += 9) { g.beginPath(); g.ellipse(ix + 3, py + k, 3, 1.6, 0.5, 0, 6.3); g.fill(); } }
      else if (th.solid === 'building' && r < 0.04) { g.strokeStyle = '#555'; g.lineWidth = 1; g.beginPath(); g.moveTo(px + 16, py); g.lineTo(px + 16, py + 10); g.stroke(); g.fillStyle = '#ffd86b'; g.shadowColor = '#ffd86b'; g.shadowBlur = 12; g.beginPath(); g.arc(px + 16, py + 12, 3, 0, 6.3); g.fill(); g.shadowBlur = 0; }
    }
    buildMini(map, th) {
      const s = 2, c = mkCanvas(map.w * s, map.h * s), g = c.getContext('2d');
      g.fillStyle = 'rgba(10,15,30,0.55)'; g.fillRect(0, 0, c.width, c.height);
      for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
        const t = map.tiles[y * map.w + x];
        if (t === 1) { g.fillStyle = th.mini; g.fillRect(x * s, y * s, s, s); }
        else if (t === 2) { g.fillStyle = th.minip; g.fillRect(x * s, y * s, s, 1); }
        else if (t === 3) { g.fillStyle = '#ff2fb0'; g.fillRect(x * s, y * s, s, s); }
      }
      return c;
    }
    // ---------------------------------------------------------------- background
    buildBackground(theme, th) {
      const W = 1600, H = 700;
      const far = mkCanvas(W, H), near = mkCanvas(W, H);
      const f = far.getContext('2d'), n = near.getContext('2d');
      const rng = TR.rng(TR.hash(theme + 'bg'));
      const ridge = (g, base, amp, col, step, jag) => {
        g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
        let y = base;
        for (let x = 0; x <= W; x += step) { y = base - amp * (0.5 + 0.5 * Math.sin(x * 0.004 + base) * Math.cos(x * 0.0021)) - (jag ? rng() * jag : 0); g.lineTo(x, y); }
        g.lineTo(W, H); g.closePath(); g.fill();
      };
      const mountains = (g, base, h, col, snow, count) => {
        for (let i = 0; i < count; i++) {
          const cx = (i + 0.5) * (W / count) + (rng() - 0.5) * 80, hh = h * (0.6 + rng() * 0.5), ww = hh * (1.1 + rng() * 0.6);
          g.fillStyle = col; g.beginPath(); g.moveTo(cx - ww, base); g.lineTo(cx, base - hh); g.lineTo(cx + ww, base); g.fill();
          if (cx - ww < 0) { g.beginPath(); g.moveTo(cx - ww + W, base); g.lineTo(cx + W, base - hh); g.lineTo(cx + ww + W, base); g.fill(); }
          if (cx + ww > W) { g.beginPath(); g.moveTo(cx - ww - W, base); g.lineTo(cx - W, base - hh); g.lineTo(cx + ww - W, base); g.fill(); }
          if (snow) { g.fillStyle = snow; g.beginPath(); g.moveTo(cx - hh * 0.28, base - hh * 0.72); g.lineTo(cx, base - hh); g.lineTo(cx + hh * 0.28, base - hh * 0.72); g.lineTo(cx + hh * 0.1, base - hh * 0.66); g.lineTo(cx, base - hh * 0.74); g.lineTo(cx - hh * 0.12, base - hh * 0.65); g.fill(); }
        }
      };
      const trees = (g, base, col, count, size) => {
        for (let i = 0; i < count; i++) {
          const x = rng() * W, s = size * (0.6 + rng() * 0.6);
          g.fillStyle = col; g.fillRect(x - s * 0.08, base - s * 0.5, s * 0.16, s * 0.5);
          g.beginPath(); g.arc(x, base - s * 0.75, s * 0.42, 0, 6.3); g.arc(x - s * 0.3, base - s * 0.55, s * 0.3, 0, 6.3); g.arc(x + s * 0.3, base - s * 0.55, s * 0.3, 0, 6.3); g.fill();
        }
      };
      const pines = (g, base, col, count, size) => {
        for (let i = 0; i < count; i++) { const x = rng() * W, s = size * (0.6 + rng() * 0.6); g.fillStyle = col; g.beginPath(); g.moveTo(x, base - s); g.lineTo(x - s * 0.32, base); g.lineTo(x + s * 0.32, base); g.fill(); }
      };
      const clouds = (g, count, col, y0, y1) => {
        g.fillStyle = col;
        for (let i = 0; i < count; i++) { const x = rng() * W, y = y0 + rng() * (y1 - y0), s = 30 + rng() * 50; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + (k - 2) * s * 0.5, y - Math.sin(k / 4 * Math.PI) * s * 0.4, s * 0.5, s * 0.35, 0, 0, 6.3); g.fill(); } }
      };
      const skyline = (g, base, col, win, count, hmin, hmax) => {
        let x = 0;
        while (x < W) {
          const w = 40 + rng() * 80, h = hmin + rng() * (hmax - hmin);
          g.fillStyle = col; g.fillRect(x, base - h, w, h + 400);
          if (rng() < 0.3) g.fillRect(x + w * 0.4, base - h - 30, 4, 30);
          if (win) for (let wy = base - h + 10; wy < H; wy += 14) for (let wx = x + 6; wx < x + w - 8; wx += 12) if (rng() < 0.3) { g.fillStyle = rng() < 0.8 ? win : '#7ef9ff'; g.fillRect(wx, wy, 5, 7); g.fillStyle = col; }
          x += w + 4 + rng() * 10;
        }
      };
      switch (theme) {
        case 'meadow':
          clouds(f, 10, 'rgba(255,255,255,0.85)', 60, 260);
          mountains(f, 520, 300, '#9cc3e0', '#f4fbff', 6);
          ridge(f, 600, 90, '#86c27a', 10);
          ridge(n, 560, 70, '#6fb35a', 10); trees(n, 600, '#4f9a3f', 22, 80); ridge(n, 640, 30, '#5aa645', 10);
          break;
        case 'frost':
          clouds(f, 6, 'rgba(255,255,255,0.7)', 60, 200);
          mountains(f, 560, 380, '#b6cde6', '#ffffff', 5);
          mountains(n, 640, 260, '#93b4d6', '#f3f9ff', 7); pines(n, 700, '#4f7f8f', 40, 90);
          break;
        case 'city':
          f.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 80; i++) f.fillRect(rng() * W, rng() * 300, 1.5, 1.5);
          skyline(f, 470, '#1a1740', '#4a4380', 0, 120, 320);
          skyline(n, 560, '#110f2c', '#ffd86b', 0, 120, 380);
          break;
        case 'forge':
          skyline(f, 520, '#2a0f0a', null, 0, 120, 300);
          for (let i = 0; i < 6; i++) { const x = rng() * W; f.fillStyle = '#2a0f0a'; f.fillRect(x, 140 + rng() * 120, 24, 500); }
          skyline(n, 620, '#170806', '#ff7a2a', 0, 80, 220);
          break;
        case 'cove': {
          { const sg = f.createRadialGradient(1150, 200, 10, 1150, 200, 120); sg.addColorStop(0, '#fffbe6'); sg.addColorStop(0.4, 'rgba(255,240,190,0.9)'); sg.addColorStop(1, 'rgba(255,230,170,0)'); f.fillStyle = sg; f.fillRect(1000, 60, 300, 300); }
          clouds(f, 7, 'rgba(255,255,255,0.85)', 60, 230);
          for (const [x, s] of [[250, 90], [620, 60], [1380, 110]]) { f.fillStyle = '#4f9a6a'; f.beginPath(); f.ellipse(x, 470, s * 1.6, s * 0.55, 0, Math.PI, 0); f.fill(); }
          { const sea = f.createLinearGradient(0, 460, 0, H); sea.addColorStop(0, '#1f8fd6'); sea.addColorStop(1, '#0b4f8a'); f.fillStyle = sea; f.fillRect(0, 468, W, H - 468); }
          f.fillStyle = 'rgba(255,255,255,0.55)'; for (let i = 0; i < 90; i++) f.fillRect(rng() * W, 480 + rng() * 220, 8 + rng() * 18, 2);
          // palm trees on a near sand bar
          n.fillStyle = '#e8c98a'; n.beginPath(); n.ellipse(800, 700, 900, 70, 0, Math.PI, 0); n.fill();
          for (let i = 0; i < 9; i++) {
            const x = 60 + i * 180 + rng() * 60, h = 110 + rng() * 70, lean = (rng() - 0.5) * 50;
            n.strokeStyle = '#6b4a2a'; n.lineWidth = 9; n.beginPath(); n.moveTo(x, 690); n.quadraticCurveTo(x + lean * 0.3, 690 - h * 0.6, x + lean, 690 - h); n.stroke();
            n.fillStyle = '#2f8a4a';
            for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; n.beginPath(); n.ellipse(x + lean + Math.cos(a) * 26, 690 - h + Math.sin(a) * 10 + 6, 34, 9, a, 0, 6.3); n.fill(); }
          }
          break;
        }
        case 'jungle':
          ridge(f, 480, 140, '#6fae8a', 6, 18); trees(f, 560, '#5a9a77', 30, 140);
          ridge(n, 600, 60, '#3f7f58', 8); trees(n, 650, '#356e4c', 24, 170);
          break;
        case 'desert':
          for (const [x, s] of [[300, 260], [520, 180], [1150, 300]]) { f.fillStyle = '#e6b373'; f.beginPath(); f.moveTo(x - s, 560); f.lineTo(x, 560 - s * 0.8); f.lineTo(x + s, 560); f.fill(); f.fillStyle = '#c99556'; f.beginPath(); f.moveTo(x, 560 - s * 0.8); f.lineTo(x + s, 560); f.lineTo(x + s * 0.2, 560); f.fill(); }
          ridge(f, 600, 50, '#efc584', 8);
          ridge(n, 640, 60, '#e2b06b', 8);
          break;
        case 'space':
          for (let i = 0; i < 220; i++) { f.fillStyle = `rgba(255,255,255,${0.3 + rng() * 0.7})`; const s = rng() < 0.1 ? 2.2 : 1.2; f.fillRect(rng() * W, rng() * H, s, s); }
          { const g2 = f.createRadialGradient(1100, 220, 10, 1100, 220, 150); g2.addColorStop(0, '#ff9ad5'); g2.addColorStop(0.6, '#8a4fff'); g2.addColorStop(1, '#2a1260'); f.fillStyle = g2; f.beginPath(); f.arc(1100, 220, 130, 0, 6.3); f.fill(); f.strokeStyle = 'rgba(255,220,255,0.5)'; f.lineWidth = 6; f.beginPath(); f.ellipse(1100, 220, 220, 40, -0.3, 0, 6.3); f.stroke(); }
          { const g3 = f.createRadialGradient(400, 300, 10, 400, 300, 300); g3.addColorStop(0, 'rgba(120,80,255,0.25)'); g3.addColorStop(1, 'rgba(120,80,255,0)'); f.fillStyle = g3; f.fillRect(0, 0, W, H); }
          clouds(n, 30, 'rgba(220,225,255,0.9)', 600, 690);
          break;
      }
      return { far, near };
    }
    // ---------------------------------------------------------------- events -> effects
    addPart(p) { if (this.parts.length < 1400) this.parts.push(p); }
    burst(x, y, n, col, spd, life, size, opts) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = spd * (0.4 + Math.random() * 0.6);
        this.addPart(Object.assign({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, size: size * (0.6 + Math.random() * 0.6), col, g: 0, drag: 0.9 }, opts || {}));
      }
    }
    onEvents(events, state, localIds) {
      const S = TR.sfx;
      const byId = {}; for (const p of state.players) byId[p.id] = p;
      const near = (x, y) => {
        // volume by distance to the nearest local camera
        let d = 1e9; for (const id in this.cams) { const c = this.cams[id]; d = Math.min(d, Math.hypot(c.x - x, c.y - y)); }
        return d === 1e9 ? 1 : TR.clamp(1.2 - d / 1400, 0.15, 1);
      };
      for (const e of events) {
        const p = byId[e.id];
        switch (e.t) {
          case 'jump': this.burst(e.x, e.y, 6, 'rgba(255,255,255,0.7)', 120, 0.35, 4, { vy: -20 }); if (localIds.includes(e.id)) S.play('jump', 0.8); break;
          case 'djump': this.rings.push({ x: e.x, y: e.y, r: 4, max: 40, life: 0.3, t: 0, col: '#9fd8ff' }); S.play('djump', near(e.x, e.y)); break;
          case 'land': this.burst(e.x, e.y, 5, 'rgba(230,220,200,0.6)', 90, 0.3, 4); if (localIds.includes(e.id)) S.play('land', 0.6); break;
          case 'pad': this.padHit(e.x, e.y); this.burst(e.x, e.y, 14, '#ff6ad5', 260, 0.5, 4); S.play('pad', near(e.x, e.y)); break;
          case 'dash': for (let i = 0; i < (e.big ? 26 : 12); i++) this.addPart({ x: e.x + (Math.random() - 0.5) * 20, y: e.y - Math.random() * 30, vx: (Math.random() - 0.5) * 80, vy: -Math.random() * 40, life: 0.4, max: 0.4, size: 5, col: e.big ? '#ff8a3d' : 'rgba(255,255,255,0.8)', g: 0, drag: 0.92 }); S.play('dash', near(e.x, e.y)); break;
          case 'tag':
            this.rings.push({ x: e.x, y: e.y, r: 6, max: 110, life: 0.45, t: 0, col: '#ff2e4d', w: 6 });
            this.burst(e.x, e.y, 30, '#ff4757', 420, 0.6, 5, { type: 'star' });
            this.addPart({ x: e.x, y: e.y - 30, vx: 0, vy: -70, life: 1, max: 1, size: 22, col: '#fff', text: 'TAG!', g: 0, drag: 0.97 });
            S.play('tag', near(e.x, e.y));
            break;
          case 'power': {
            const def = TR.ABILITIES[e.kind]; if (!def) break;
            this.rings.push({ x: e.x, y: e.y, r: 8, max: 70, life: 0.35, t: 0, col: def.color, w: 5 });
            this.burst(e.x, e.y, 16, def.color, 240, 0.5, 4, { type: 'star' });
            this.addPart({ x: e.x, y: e.y - 34, vx: 0, vy: -55, life: 1.0, max: 1.0, size: 13, col: def.color, text: def.icon + ' ' + def.name, g: 0, drag: 0.97 });
            S.play('pickup', near(e.x, e.y) * 0.8);
            break;
          }
          case 'pickup': {
            const def = TR.POWERUPS[e.kind];
            this.burst(e.x, e.y, 22, def.color, 260, 0.6, 4, { type: 'star' });
            this.addPart({ x: e.x, y: e.y - 34, vx: 0, vy: -55, life: 1.3, max: 1.3, size: 14, col: def.color, text: def.icon + ' ' + def.name, g: 0, drag: 0.97 });
            S.play('pickup', near(e.x, e.y));
            break;
          }
          case 'portalIn':
            // a whirlpool of sparkles spiralling into the portal
            for (let i = 0; i < 40; i++) { const a = Math.random() * 6.3, r = 45 + Math.random() * 45; this.addPart({ x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r, vx: 0, vy: 0, cx: e.x, cy: e.y, ang: a, rad: r, spin: 9 + Math.random() * 5, life: 0.38, max: 0.38, size: 3 + Math.random() * 3, col: i % 3 ? `hsl(${e.color},100%,72%)` : '#ffffff', type: i % 4 ? null : 'star', orbit: 1 }); }
            this.rings.push({ x: e.x, y: e.y, r: 60, max: 4, life: 0.32, t: 0, col: `hsl(${e.color},100%,80%)`, w: 5 });
            if (e.tx != null) this.bolts.push({ x1: e.x, y1: e.y, x2: e.tx, y2: e.ty, life: 0.9, col: `hsl(${e.color},100%,75%)` });
            if (localIds.includes(e.id)) { this.addPart({ x: e.x, y: e.y - 44, vx: 0, vy: -40, life: 1.2, max: 1.2, size: 16, col: `hsl(${e.color},100%,80%)`, text: '🌀 TELEPORT!', g: 0, drag: 0.97 }); if (e.tx != null) this.addPart({ x: e.tx, y: e.ty - 44, vx: 0, vy: -30, life: 1.4, max: 1.4, size: 14, col: '#fff', text: '⬇ here', g: 0, drag: 0.97 }); }
            this.rings.push({ x: e.x, y: e.y, r: 85, max: 10, life: 0.32, t: 0, col: 'rgba(255,255,255,0.6)', w: 2 });
            S.play('portal', near(e.x, e.y));
            break;
          case 'portalTravel':
            this.rings.push({ x: e.x, y: e.y, r: 4, max: 46, life: 0.22, t: 0, col: '#ffffff', w: 6 });
            this.burst(e.x, e.y, 10, '#ffffff', 200, 0.3, 3, { type: 'star' });
            break;
          case 'portalOut':
            this.rings.push({ x: e.x, y: e.y, r: 4, max: 95, life: 0.42, t: 0, col: `hsl(${e.color},100%,75%)`, w: 6, fill: `hsla(${e.color},100%,75%,0.18)` });
            this.rings.push({ x: e.x, y: e.y, r: 2, max: 55, life: 0.3, t: 0, col: '#ffffff', w: 4 });
            this.burst(e.x, e.y, 30, `hsl(${e.color},100%,70%)`, 360, 0.5, 4, { type: 'star' });
            this.burst(e.x, e.y, 12, '#ffffff', 220, 0.35, 3);
            if (localIds.includes(e.id)) this.flash[e.id] = 0.12;
            S.play('portalOut', near(e.x, e.y));
            break;
          case 'freeze': this.burst(e.x, e.y, 22, '#bff4ff', 260, 0.6, 4, { type: 'shard' }); S.play('freeze', near(e.x, e.y)); break;
          case 'unfreeze': this.burst(e.x, e.y, 26, '#dffbff', 300, 0.6, 4, { type: 'shard', g: 900 }); S.play('unfreeze', near(e.x, e.y)); break;
          case 'ice': this.rings.push({ x: e.x, y: e.y, r: 10, max: e.r, life: 0.5, t: 0, col: '#aef3ff', w: 10, fill: 'rgba(174,243,255,0.12)' }); S.play('ice'); break;
          case 'iced': if (p) this.burst(p.x + p.w / 2, p.y + p.h / 2, 10, '#dffbff', 150, 0.5, 3, { type: 'shard' }); break;
          case 'bolt': this.bolts.push({ x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2, life: 0.35 }); this.burst(e.x2, e.y2, 18, '#fff27a', 300, 0.4, 3, { type: 'star' }); S.play('bolt'); break;
          case 'swap': this.bolts.push({ x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2, life: 0.9, col: '#ff9de2' }); this.rings.push({ x: e.x1, y: e.y1, r: 6, max: 80, life: 0.5, t: 0, col: '#ff9de2', w: 5 }, { x: e.x2, y: e.y2, r: 6, max: 80, life: 0.5, t: 0, col: '#ff9de2', w: 5 }); this.addPart({ x: e.x1, y: e.y1 - 40, vx: 0, vy: -45, life: 1.6, max: 1.6, size: 16, col: '#ff9de2', text: '🔄 SWAPPED!', g: 0, drag: 0.97 }); this.addPart({ x: e.x2, y: e.y2 - 40, vx: 0, vy: -45, life: 1.6, max: 1.6, size: 16, col: '#ff9de2', text: '🔄 SWAPPED!', g: 0, drag: 0.97 }); if (localIds.includes(e.b) && TR.ui && TR.ui.toast) TR.ui.toast(`🔄 ${e.an || 'Someone'} swapped places with ${e.bn || 'you'}!`, 2200); this.burst(e.x1, e.y1, 14, '#ff9de2', 200, 0.4, 4); this.burst(e.x2, e.y2, 14, '#ff9de2', 200, 0.4, 4); S.play('swap'); break;
          case 'blink': this.burst(e.x, e.y, 20, '#ffffff', 250, 0.45, 3, { type: 'star' }); this.rings.push({ x: e.x, y: e.y, r: 4, max: 50, life: 0.3, t: 0, col: '#fff' }); if (localIds.includes(e.id)) this.snapCam(e.id, e.x, e.y); S.play('blink', near(e.x, e.y)); break;
          case 'shieldBreak': this.burst(e.x, e.y, 22, '#58c7ff', 320, 0.5, 4, { type: 'shard', g: 600 }); S.play('shield', near(e.x, e.y)); break;
          case 'slimed': this.burst(e.x, e.y, 18, '#6dff6d', 220, 0.5, 5, { g: 700 }); S.play('slime', near(e.x, e.y)); break;
          case 'explode': this.explode(e.x, e.y); S.play('explode'); break;
          case 'count': this.banner = { text: String(e.n), t: 0, life: 0.9, col: '#fff', big: true }; S.play('count'); break;
          case 'go': this.banner = { text: 'GO!', t: 0, life: 0.9, col: '#7dff9a', big: true }; S.play('go'); break;
          case 'round': this.banner = { text: 'Round ' + e.n, t: 0, life: 1.4, col: '#ffd23f', big: true }; S.play('go'); break;
          case 'msg': this.banner = { text: e.text, t: 0, life: 2.2, col: e.color || '#fff' }; break;
          case 'feed': this.feed.unshift({ text: e.text, col: e.color, t: 0 }); this.feed.length = Math.min(this.feed.length, 5); break;
          case 'door':
            this.feed.unshift({ text: e.open ? '🔓 A trapdoor opened! Treasure in the hold!' : '🔒 The trapdoors closed', col: e.open ? '#ffd23f' : '#c9b18a', t: 0 }); this.feed.length = Math.min(this.feed.length, 5);
            if (e.open) { this.burst(e.x, e.y, 22, '#ffd23f', 240, 0.6, 4, { type: 'star' }); S.play('pad', near(e.x, e.y)); }
            break;
          case 'over': this.banner = { text: e.text, t: 0, life: 3.5, col: '#ffd23f' }; break;
        }
      }
    }
    padHit(x, y) {
      for (const pd of this.pads) if (x >= pd.x - 8 && x <= pd.x + 2 * T + 8 && Math.abs(y - pd.y) < 12) this.padAnim[pd.key] = 0.3;
    }
    explode(x, y) {
      this.rings.push({ x, y, r: 10, max: 170, life: 0.5, t: 0, col: '#fff2a8', w: 12, fill: 'rgba(255,200,80,0.25)' });
      this.burst(x, y, 50, '#ff7a1a', 520, 0.9, 7, { g: 200 });
      this.burst(x, y, 30, '#ffd23f', 380, 0.7, 5, { type: 'star' });
      this.burst(x, y, 24, 'rgba(60,60,60,0.7)', 160, 1.6, 12, { g: -60, smoke: 1 });
    }
    snapCam(id, x, y) { const c = this.cams[id]; if (c) { c.x = x; c.y = y; } }
    update(dt, state) {
      this.time += dt;
      for (const p of this.parts) {
        p.life -= dt;
        if (p.orbit) { const k = 1 - p.life / p.max; p.ang += p.spin * dt * (1 + k * 2); const r = p.rad * (1 - k * k); p.x = p.cx + Math.cos(p.ang) * r; p.y = p.cy + Math.sin(p.ang) * r * 0.8; continue; }
        if (p.suck) { p.x += (p.tx - p.x) * Math.min(1, dt * 14); p.y += (p.ty - p.y) * Math.min(1, dt * 14); continue; }
        p.vy += (p.g || 0) * dt; p.vx *= Math.pow(p.drag || 1, dt * 60); p.vy *= Math.pow(p.drag || 1, dt * 60);
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
      this.parts = this.parts.filter((p) => p.life > 0);
      for (const r of this.rings) r.t += dt;
      this.rings = this.rings.filter((r) => r.t < r.life);
      for (const b of this.bolts) b.life -= dt;
      this.bolts = this.bolts.filter((b) => b.life > 0);
      for (const k in this.padAnim) { this.padAnim[k] -= dt; if (this.padAnim[k] <= 0) delete this.padAnim[k]; }
      for (const k in this.flash) { this.flash[k] -= dt; if (this.flash[k] <= 0) delete this.flash[k]; }
      for (const f of this.feed) f.t += dt;
      this.feed = this.feed.filter((f) => f.t < 5);
      if (this.banner) { this.banner.t += dt; if (this.banner.t > this.banner.life) this.banner = null; }
      // comet sparkle trail while flying between portals
      if (state) for (const p of state.players) {
        if (!p.warp || p.warp.phase !== 'travel') continue;
        const cx = p.x + p.w / 2, cy = p.y + p.h / 2, col = `hsl(${p.warp.color},100%,72%)`;
        for (let i = 0; i < 3; i++) this.addPart({ x: cx + (Math.random() - 0.5) * 12, y: cy + (Math.random() - 0.5) * 12, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, life: 0.35, max: 0.35, size: 3 + Math.random() * 3, col: i ? col : '#fff', type: i === 2 ? 'star' : null, g: 0, drag: 0.9 });
      }
      // trails
      if (state) for (const p of state.players) {
        if (!p.alive || p.warp || (p.fx && p.fx.invis)) continue;
        const speed = Math.abs(p.vx) + Math.abs(p.vy);
        if (speed < 120) continue;
        const tr = p.trail || 'dust';
        const cx = p.x + p.w / 2, by = p.y + p.h;
        if (Math.random() > dt * (tr === 'dust' ? 14 : 26)) continue;
        const base = { x: cx - (p.facing || 1) * p.w * 0.4 + (Math.random() - 0.5) * 6, y: by - p.h * (0.2 + Math.random() * 0.6), vx: -p.vx * 0.1, vy: -20, g: 0, drag: 0.94 };
        if (p.fx && p.fx.speed) this.addPart(Object.assign({}, base, { life: 0.35, max: 0.35, size: 6, col: 'rgba(255,210,63,0.8)', type: 'streak', vx: 0 }));
        switch (tr) {
          case 'none': break;
          case 'dust': if (p.onGround) this.addPart(Object.assign(base, { y: by - 2, life: 0.4, max: 0.4, size: 4, col: 'rgba(220,210,190,0.5)' })); break;
          case 'sparkle': this.addPart(Object.assign(base, { life: 0.6, max: 0.6, size: 3, col: '#fff7a8', type: 'star' })); break;
          case 'bubbles': this.addPart(Object.assign(base, { life: 0.8, max: 0.8, size: 4, col: 'rgba(160,220,255,0.8)', type: 'bubble', vy: -40 })); break;
          case 'hearts': this.addPart(Object.assign(base, { life: 0.8, max: 0.8, size: 11, col: '#ff5d8f', text: '♥', vy: -40 })); break;
          case 'notes': this.addPart(Object.assign(base, { life: 0.9, max: 0.9, size: 12, col: '#c77dff', text: Math.random() < 0.5 ? '♪' : '♫', vy: -40 })); break;
          case 'fire': this.addPart(Object.assign(base, { life: 0.45, max: 0.45, size: 6, col: Math.random() < 0.5 ? '#ff7a1a' : '#ffd23f', vy: -80 })); break;
          case 'stars': this.addPart(Object.assign(base, { life: 0.7, max: 0.7, size: 5, col: '#ffe066', type: 'star' })); break;
          case 'lightning': this.addPart(Object.assign(base, { life: 0.25, max: 0.25, size: 3, col: '#9fe8ff', type: 'zap' })); break;
          case 'rainbow': this.addPart(Object.assign(base, { life: 0.6, max: 0.6, size: 6, col: `hsl(${(this.time * 300) % 360},100%,65%)`, vx: 0, vy: 0 })); break;
          case 'snow': this.addPart(Object.assign(base, { life: 1.0, max: 1.0, size: 11, col: '#e6f7ff', text: '❄', vy: 25 })); break;
          case 'petals': this.addPart(Object.assign(base, { life: 1.0, max: 1.0, size: 11, col: Math.random() < 0.5 ? '#ffb7d5' : '#ffffff', text: '✿', vy: 20, vx: (Math.random() - 0.5) * 40 })); break;
          case 'slime': this.addPart(Object.assign(base, { life: 0.6, max: 0.6, size: 4 + Math.random() * 3, col: Math.random() < 0.5 ? '#7dff3a' : '#3ccf00', vy: 0, g: 600 })); break;
          case 'cash': this.addPart(Object.assign(base, { life: 0.9, max: 0.9, size: 12, col: Math.random() < 0.5 ? '#ffd84a' : '#5be37d', text: Math.random() < 0.5 ? '$' : '●', vy: -60 })); break;
          case 'cosmic': this.addPart(Object.assign(base, { life: 0.8, max: 0.8, size: 4 + Math.random() * 3, col: `hsl(${250 + Math.random() * 80},100%,${65 + Math.random() * 20}%)`, type: 'star', vx: (Math.random() - 0.5) * 50, vy: (Math.random() - 0.5) * 50 })); break;
        }
      }
      // weather
      const wt = this.th && this.th.weather;
      if (wt && this.weather.length < 90) {
        const kind = wt;
        this.weather.push({ x: Math.random(), y: -0.05, vx: kind === 'sand' ? 0.25 : (Math.random() - 0.5) * 0.03, vy: kind === 'embers' ? -0.08 : kind === 'sand' ? 0.02 : 0.06 + Math.random() * 0.05, s: Math.random(), kind });
        if (kind === 'embers') this.weather[this.weather.length - 1].y = 1.05;
        if (kind === 'sand') { const w = this.weather[this.weather.length - 1]; w.x = -0.05; w.y = Math.random(); }
      }
      for (const w of this.weather) { w.x += w.vx * dt + Math.sin(this.time + w.s * 10) * 0.0004; w.y += w.vy * dt; }
      this.weather = this.weather.filter((w) => w.y < 1.1 && w.y > -0.1 && w.x < 1.1 && w.x > -0.1);
    }
    // ---------------------------------------------------------------- main draw
    // views: [{pid, x, y, w, h}] in canvas pixels. state: game-like object.
    render(state, views, alpha, opts) {
      const ctx = this.ctx, cw = this.canvas.width, ch = this.canvas.height;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cw, ch);
      const ip = (p) => ({ x: p.prevX != null ? p.prevX + (p.x - p.prevX) * alpha : p.x, y: p.prevY != null ? p.prevY + (p.y - p.prevY) * alpha : p.y });
      for (const v of views) this.renderView(state, v, ip, opts);
      // overview cell (when 3 local players)
      if (opts.overview) this.drawOverview(state, opts.overview, ip);
      // view borders
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (views.length > 1 || opts.overview) {
        ctx.fillStyle = '#0d1020';
        for (const v of views) { ctx.fillRect(v.x + v.w - 2, v.y, 4, v.h); ctx.fillRect(v.x, v.y + v.h - 2, v.w, 4); }
      }
      if (!opts.noHud) this.drawHUD(state, views, opts, ip);
    }
    viewZoom(v) {
      const zh = v.h / (18 * T), zw = v.w / (32 * T);
      return TR.clamp(Math.sqrt(zh * zw) * (v.w < v.h ? 1.15 : 1), 0.5, 2.6);
    }
    renderView(state, v, ip, opts) {
      const ctx = this.ctx, map = this.map, th = this.th;
      const me = state.players.find((p) => p.id === v.pid);
      let target = me;
      if (!target || !target.alive) target = state.players.find((p) => p.alive && p.it) || state.players.find((p) => p.alive) || me;
      const WW = map.w * T, HH = map.h * T;
      const shared = v.pids && v.pids.length > 1;
      const hudPx = 0; // player cards float see-through over the board, nothing is reserved
      const vh = v.h - hudPx;
      let z = this.viewZoom(v), tx, ty;
      let cam = this.cams[v.pid];
      if (shared) {
        // frame every local player at once; zoom out when they spread, in when they regroup
        let group = state.players.filter((p) => v.pids.includes(p.id) && p.alive);
        if (!group.length) group = state.players.filter((p) => p.alive && p.it);
        if (!group.length) group = state.players.filter((p) => p.alive);
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const p of group) { const q = ip(p); x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x + p.w); y1 = Math.max(y1, q.y + p.h); }
        if (!group.length) { x0 = x1 = WW / 2; y0 = y1 = HH / 2; }
        const mx = 7 * T, my = 6 * T; // room around the group so nobody is right at the edge
        // zMin must fit the WHOLE map (height and width) so nobody can end up off-screen or under the player bar
        const zMax = z, zMin = Math.min(v.w / WW, vh / HH);
        const zWant = TR.clamp(Math.min(v.w / (x1 - x0 + mx * 2), vh / (y1 - y0 + my * 2)), zMin, zMax);
        tx = (x0 + x1) / 2; ty = (y0 + y1) / 2 - 20 + hudPx / 2 / zWant;
        if (!cam) cam = this.cams[v.pid] = { x: tx, y: ty, z: zWant };
        if (!cam.z) cam.z = zWant;
        // zoom out quickly (so players never leave the screen), zoom in gently
        const rate = zWant < cam.z ? 4 : 1.6;
        cam.z = Math.exp(Math.log(cam.z) + (Math.log(zWant) - Math.log(cam.z)) * (1 - Math.exp(-opts.dt * rate)));
        z = cam.z;
        const k = 1 - Math.exp(-opts.dt * 6);
        cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
      } else {
        const tp = target ? ip(target) : { x: WW / 2, y: HH / 2 };
        tx = tp.x + (target ? target.w / 2 : 0) + (target ? TR.clamp(target.vx * 0.12, -60, 60) : 0); ty = tp.y + (target ? target.h / 2 : 0) - 30;
        if (!cam) cam = this.cams[v.pid] = { x: tx, y: ty };
        const flying = target && target.warp && target.warp.phase !== 'in';
        if (!flying && Math.hypot(cam.x - tx, cam.y - ty) > 900) { cam.x = tx; cam.y = ty; }
        const k = 1 - Math.exp(-opts.dt * (flying ? 22 : 7));
        cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
      }
      const halfW = v.w / 2 / z, halfH = v.h / 2 / z;
      // keep the camera inside the map; if the view is bigger than the map, centre it sideways and sit the floor on the bottom bar
      const cx = halfW * 2 >= WW ? WW / 2 : TR.clamp(cam.x, halfW, WW - halfW);
      const cy = halfH * 2 >= HH + hudPx / z ? (HH + hudPx / z) / 2 : TR.clamp(cam.y, halfH, HH - halfH + hudPx / z);
      v.cam = { x: cx, y: cy, z, halfW, halfH };

      ctx.save();
      ctx.beginPath(); ctx.rect(v.x, v.y, v.w, v.h); ctx.clip();
      // sky
      const sg = ctx.createLinearGradient(0, v.y, 0, v.y + v.h);
      sg.addColorStop(0, th.sky[0]); sg.addColorStop(1, th.sky[1]);
      ctx.fillStyle = sg; ctx.fillRect(v.x, v.y, v.w, v.h);
      // sun / moon
      if (th.sun || th.moon) {
        const sx = v.x + v.w * 0.78 - cx * z * 0.02, sy = v.y + v.h * 0.18 + (cy - HH / 2) * z * -0.02;
        const r = 40 * this.ui;
        const gl = ctx.createRadialGradient(sx, sy, r * 0.3, sx, sy, r * 3);
        gl.addColorStop(0, th.moon ? 'rgba(220,230,255,0.5)' : 'rgba(255,250,210,0.8)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gl; ctx.fillRect(sx - r * 3, sy - r * 3, r * 6, r * 6);
        ctx.fillStyle = th.moon ? '#e8eeff' : th.sun; ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.3); ctx.fill();
        if (th.moon) { ctx.fillStyle = 'rgba(160,170,210,0.5)'; ctx.beginPath(); ctx.arc(sx - r * 0.3, sy - r * 0.2, r * 0.2, 0, 6.3); ctx.arc(sx + r * 0.3, sy + r * 0.3, r * 0.14, 0, 6.3); ctx.fill(); }
      }
      // parallax layers (screen space, no zoom change)
      this.drawLayer(this.bg.far, v, cx, cy, 0.12, 0.85, z);
      this.drawLayer(this.bg.near, v, cx, cy, 0.3, 0.7, z);
      if (th.glow) { const lg = ctx.createLinearGradient(0, v.y + v.h, 0, v.y + v.h * 0.4); lg.addColorStop(0, 'rgba(255,90,26,0.45)'); lg.addColorStop(1, 'rgba(255,90,26,0)'); ctx.fillStyle = lg; ctx.fillRect(v.x, v.y, v.w, v.h); }

      // world
      ctx.translate(v.x + v.w / 2, v.y + v.h / 2); ctx.scale(z, z); ctx.translate(-cx, -cy);
      const sx0 = Math.max(0, cx - halfW - 2), sy0 = Math.max(0, cy - halfH - 2);
      const sw = Math.min(WW - sx0, halfW * 2 + 4), sh = Math.min(HH - sy0, halfH * 2 + 4);
      // soft shadow of the level onto the background
      ctx.globalAlpha = 0.18; ctx.drawImage(this.tiles, sx0, sy0, sw, sh, sx0 + 8, sy0 + 10, sw, sh); ctx.globalAlpha = 1;
      ctx.drawImage(this.tiles, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
      const view = { x0: cx - halfW - 64, x1: cx + halfW + 64, y0: cy - halfH - 64, y1: cy + halfH + 64 };
      const inView = (x, y) => x > view.x0 && x < view.x1 && y > view.y0 && y < view.y1;
      // pressure plates + trapdoors
      if (state.doors) for (const d of state.doors) this.drawDoor(ctx, d);
      // pads
      // (each one drawn on its own: if one ever fails to draw, it can't stop the players being drawn)
      const safe = (f) => { const tm = ctx.getTransform(); try { f(); } catch (e) { ctx.setTransform(tm); ctx.globalAlpha = 1; if (!this.warned) { this.warned = true; console.warn('draw error', e); } } };
      for (const pd of this.pads) if (inView(pd.x + T, pd.y)) safe(() => this.drawPad(ctx, pd));
      // traps
      for (const t of state.traps) if (inView(t.x, t.y)) safe(() => this.drawTrap(ctx, t));
      // portals
      for (const pr of state.portals) for (const end of [pr.a, pr.b]) if (inView(end.x, end.y)) safe(() => this.drawPortal(ctx, end.x, end.y, pr));
      // items
      for (const it of state.items) if (inView(it.x, it.y)) safe(() => this.drawItem(ctx, it));
      // ground shadows + players (viewer last so they're on top)
      const mine = (id) => (v.pids ? v.pids.includes(id) : id === v.pid);
      const ordered = state.players.slice().sort((a, b) => mine(a.id) - mine(b.id));
      for (const p of ordered) { if (!p.alive) continue; const q = ip(p); if (inView(q.x, q.y)) safe(() => this.drawShadow(ctx, p, q)); }
      for (const p of ordered) { if (!p.alive) continue; const q = ip(p); if (inView(q.x, q.y)) safe(() => this.drawPlayer(ctx, p, q, mine(p.id) ? p.id : v.pid, state)); }
      // effects
      this.drawEffects(ctx, view);
      ctx.restore();

      // screen-space overlays for this view
      ctx.save(); ctx.beginPath(); ctx.rect(v.x, v.y, v.w, v.h); ctx.clip();
      this.drawWeather(ctx, v);
      // vignette
      const vg = ctx.createRadialGradient(v.x + v.w / 2, v.y + v.h / 2, Math.min(v.w, v.h) * 0.45, v.x + v.w / 2, v.y + v.h / 2, Math.max(v.w, v.h) * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, th.night ? 'rgba(0,0,10,0.45)' : 'rgba(0,0,0,0.28)');
      ctx.fillStyle = vg; ctx.fillRect(v.x, v.y, v.w, v.h);
      const toScreen = (wx, wy) => ({ x: v.x + v.w / 2 + (wx - cx) * z, y: v.y + v.h / 2 + (wy - cy) * z });
      // name tags
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      for (const p of state.players) {
        if (!p.alive || p.warp) continue;
        if (p.fx && p.fx.invis && !mine(p.id)) continue;
        const q = ip(p); const s = toScreen(q.x + p.w / 2, q.y);
        if (s.x < v.x - 50 || s.x > v.x + v.w + 50 || s.y < v.y - 50 || s.y > v.y + v.h + 50) continue;
        const fs = Math.round(12 * this.ui);
        const lift = (p.it ? 46 : 12) * z + (p.hat && p.hat !== 'none' ? 10 * z : 0);
        ctx.font = `700 ${fs}px Fredoka, system-ui, sans-serif`;
        const col = p.team === 'red' ? '#ff6b6b' : p.team === 'blue' ? '#74b9ff' : mine(p.id) ? '#ffe066' : '#fff';
        ctx.lineWidth = 3 * this.ui; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(p.name, s.x, s.y - lift); ctx.fillStyle = col; ctx.fillText(p.name, s.x, s.y - lift);
      }
      // off-screen arrows
      if (shared) { if (!opts.noHud) this.drawSharedPointers(ctx, state, v, toScreen, ip, cx, cy); }
      else if (me && me.alive && !opts.noHud) this.drawPointers(ctx, state, v, me, toScreen, ip);
      // portal flash
      if (!shared && this.flash[v.pid]) { ctx.fillStyle = `rgba(255,255,255,${this.flash[v.pid] * 2})`; ctx.fillRect(v.x, v.y, v.w, v.h); }
      // per-view HUD: effects, YOU ARE IT
      if (shared) { if (!opts.noHud) this.drawSharedHUD(ctx, state, v); }
      else if (me && !opts.noHud) this.drawViewHUD(ctx, state, v, me);
      ctx.restore();
    }
    drawLayer(img, v, cx, cy, f, hFrac, z) {
      const ctx = this.ctx;
      const lh = v.h * hFrac * 1.15, lw = img.width * (lh / img.height);
      const HH = this.map.h * T;
      const yoff = (HH * 0.55 - cy) * z * f * 0.6;
      const y = v.y + v.h - lh + yoff + v.h * 0.12;
      let x = -((cx * z * f) % lw); if (x > 0) x -= lw;
      for (let xx = v.x + x; xx < v.x + v.w; xx += lw) ctx.drawImage(img, xx, y, lw + 1, lh);
      // fill below the layer so no gaps show
      if (y + lh < v.y + v.h) { ctx.fillStyle = 'rgba(0,0,0,0)'; }
    }
    drawWeather(ctx, v) {
      for (const w of this.weather) {
        const x = v.x + w.x * v.w, y = v.y + w.y * v.h;
        if (w.kind === 'snow') { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(x, y, (1.5 + w.s * 2.5) * this.ui, 0, 6.3); ctx.fill(); }
        else if (w.kind === 'embers') { ctx.fillStyle = `rgba(255,${120 + w.s * 100},40,${0.5 + w.s * 0.5})`; ctx.fillRect(x, y, 2.5 * this.ui, 2.5 * this.ui); }
        else if (w.kind === 'leaves') { ctx.fillStyle = w.s < 0.5 ? 'rgba(90,170,60,0.8)' : 'rgba(200,170,60,0.8)'; ctx.beginPath(); ctx.ellipse(x, y, 4 * this.ui, 2 * this.ui, this.time * 2 + w.s * 6, 0, 6.3); ctx.fill(); }
        else if (w.kind === 'sand') { ctx.fillStyle = 'rgba(255,230,180,0.45)'; ctx.fillRect(x, y, 6 * this.ui, 1.2 * this.ui); }
      }
    }
    drawPad(ctx, pd) {
      const a = this.padAnim[pd.key] || 0;
      const comp = a > 0 ? Math.sin((0.3 - a) / 0.3 * Math.PI) * 8 : 0;
      const x = pd.x, y = pd.y, w = 2 * T;
      ctx.fillStyle = '#3a3f4a'; rr(ctx, x + 2, y + 4, w - 4, T - 4, 4); ctx.fill();
      ctx.fillStyle = '#596070'; ctx.fillRect(x + 4, y + 6, w - 8, 4);
      // spring
      ctx.strokeStyle = '#d9dde5'; ctx.lineWidth = 3; ctx.beginPath();
      for (let i = 0; i <= 4; i++) { const yy = y + 4 - comp * (1 - i / 4) - i * 2; ctx.lineTo(x + w / 2 + (i % 2 ? 10 : -10), yy); }
      ctx.stroke();
      const top = y - 6 - comp + (a > 0 ? -6 : 0);
      const g = ctx.createLinearGradient(0, top, 0, top + 8); g.addColorStop(0, '#ff7ad9'); g.addColorStop(1, '#d6249f');
      ctx.fillStyle = g; rr(ctx, x + 3, top, w - 6, 8, 4); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(x + 8, top + 1, w - 16, 2);
      // up arrows glow
      const pulse = 0.4 + 0.4 * Math.sin(this.time * 6 + x);
      ctx.fillStyle = `rgba(255,120,220,${pulse})`;
      for (let i = 0; i < 2; i++) { const ay = top - 10 - i * 9 - (this.time * 20) % 9; ctx.beginPath(); ctx.moveTo(x + w / 2 - 7, ay + 6); ctx.lineTo(x + w / 2, ay); ctx.lineTo(x + w / 2 + 7, ay + 6); ctx.lineTo(x + w / 2 + 4, ay + 6); ctx.lineTo(x + w / 2, ay + 3); ctx.lineTo(x + w / 2 - 4, ay + 6); ctx.fill(); }
    }
    drawTrap(ctx, t) {
      const a = t.t < 0.6 ? t.t / 0.6 : 1;
      ctx.fillStyle = `rgba(80,230,80,${0.85 * a})`;
      ctx.beginPath(); ctx.ellipse(t.x, t.y - 2, 22 * a, 6, 0, 0, 6.3); ctx.fill();
      ctx.fillStyle = `rgba(170,255,170,${0.7 * a})`;
      for (let i = 0; i < 3; i++) { const bx = t.x - 12 + i * 12, by = t.y - 6 - Math.abs(Math.sin(this.time * 3 + i)) * 5; ctx.beginPath(); ctx.arc(bx, by, 3, 0, 6.3); ctx.fill(); }
    }
    drawPortal(ctx, x, y, pr) {
      let s = 1;
      if (pr.t < 0.5) s = TR.clamp(pr.t / 0.5, 0, 1); // opening
      if (!pr.open) s = Math.max(0, 1 - pr.closeT / 0.5); // collapsing
      if (s <= 0.01) return;
      const t = this.time, R = 26 * s, hue = pr.hue;
      ctx.save(); ctx.translate(x, y);
      const gl = ctx.createRadialGradient(0, 0, 2, 0, 0, R * 2.2);
      gl.addColorStop(0, `hsla(${hue},100%,75%,0.55)`); gl.addColorStop(1, `hsla(${hue},100%,50%,0)`);
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, R * 2.2, 0, 6.3); ctx.fill();
      ctx.scale(0.78, 1);
      for (let i = 0; i < 4; i++) {
        ctx.strokeStyle = `hsla(${hue + i * 15},100%,${70 - i * 8}%,0.9)`; ctx.lineWidth = 4 - i * 0.6;
        if (R - i * 5 <= 1) continue; ctx.beginPath(); ctx.arc(0, 0, R - i * 5, t * (4 + i) + i, t * (4 + i) + i + 4.2); ctx.stroke();
      }
      const core = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.7);
      core.addColorStop(0, '#fff'); core.addColorStop(0.4, `hsl(${hue},100%,70%)`); core.addColorStop(1, `hsla(${hue},100%,30%,0.2)`);
      ctx.fillStyle = core; ctx.beginPath(); ctx.arc(0, 0, R * 0.7, 0, 6.3); ctx.fill();
      ctx.restore();
      // orbiting sparks
      for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + Math.cos(a) * R * 0.95, y + Math.sin(a) * R * 1.15, 2, 0, 6.3); ctx.fill(); }
    }
    drawItem(ctx, it) {
      const def = TR.POWERUPS[it.kind]; if (!def) return;
      const bob = Math.sin(this.time * 3 + it.id) * 4;
      const s = it.t < 0.3 ? it.t / 0.3 : it.t > 22 ? (Math.sin(this.time * 20) > 0 ? 1 : 0.3) : 1;
      const x = it.x, y = it.y + bob;
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      const gl = ctx.createRadialGradient(0, 0, 2, 0, 0, 30); const c6 = /^#[0-9a-f]{3}$/i.test(def.color) ? '#' + def.color.slice(1).split('').map((h) => h + h).join('') : def.color;
      gl.addColorStop(0, c6 + 'aa'); gl.addColorStop(1, c6 + '00');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 30, 0, 6.3); ctx.fill();
      ctx.rotate(Math.sin(this.time * 2 + it.id) * 0.15);
      const g = ctx.createLinearGradient(0, -15, 0, 15); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d9dff0');
      ctx.fillStyle = g; rr(ctx, -15, -15, 30, 30, 8); ctx.fill();
      ctx.strokeStyle = def.color; ctx.lineWidth = 3; ctx.stroke();
      ctx.font = '18px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(def.icon, 0, 1);
      ctx.restore();
    }
    drawDoor(ctx, d) {
      // the dark inside of the secret room (so you don't see the sky through the ship)
      ctx.fillStyle = '#2a1a0e';
      if (d.room) ctx.fillRect(d.room[0] * T, d.room[1] * T, (d.room[2] - d.room[0] + 1) * T, (d.room[3] - d.room[1] + 1) * T);
      for (const [tx, ty] of d.shafts || []) ctx.fillRect(tx * T, ty * T, T, T);
      ctx.fillStyle = 'rgba(255,200,90,0.10)'; if (d.room) for (let x = d.room[0]; x <= d.room[2]; x += 6) ctx.fillRect(x * T + 10, d.room[1] * T, 3, (d.room[3] - d.room[1] + 1) * T); // ribs
      // trapdoors (pairs of tiles)
      for (let i = 0; i < d.tiles.length; i += 2) {
        const [tx, ty] = d.tiles[i], x = tx * T, y = ty * T;
        if (d.isOpen) {
          ctx.fillStyle = '#2a1a0e'; ctx.fillRect(x, y, T * 2, T);
          ctx.fillStyle = '#9c6a3a'; ctx.fillRect(x - 6, y - 26, 6, 26); // the lid flipped up
          const blink = 0.5 + 0.5 * Math.sin(this.time * 6);
          ctx.strokeStyle = `rgba(255,215,90,${0.5 + 0.5 * blink})`; ctx.lineWidth = 3; ctx.strokeRect(x + 1.5, y + 1.5, T * 2 - 3, T - 3);
        } else {
          ctx.fillStyle = '#8a5a30'; ctx.fillRect(x, y, T * 2, 10);
          ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x, y, T * 2, 2); ctx.fillRect(x + T - 1, y, 2, 10);
          ctx.strokeStyle = '#d7c27a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + T, y + 6, 4, 0, 6.3); ctx.stroke(); // iron ring
        }
      }
      // plates: a brass button on the deck, with a ring that fills up while someone stands on it
      const k = d.isOpen ? 1 : TR.clamp(d.held / d.hold, 0, 1);
      for (const pl of d.plates) {
        const x = pl.x0 * T + 3, w = (pl.x1 - pl.x0 + 1) * T - 6, y = pl.y * T, cx = x + w / 2;
        const press = k > 0 && !d.isOpen ? 2 : 0;
        ctx.fillStyle = '#5a4a2a'; ctx.fillRect(x - 2, y - 5, w + 4, 5);
        ctx.fillStyle = d.isOpen ? '#7dff9a' : k > 0 ? '#ffd23f' : '#d8b04a'; ctx.fillRect(x, y - 7 + press, w, 5);
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x + 2, y - 7 + press, w - 4, 1.5);
        if (k > 0 || d.isOpen) {
          ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(cx, y - 70, 16, 0, 6.3); ctx.stroke();
          ctx.strokeStyle = d.isOpen ? '#7dff9a' : '#ffd23f'; ctx.beginPath(); ctx.arc(cx, y - 70, 16, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(d.isOpen ? Math.ceil(d.openT) : Math.max(1, Math.ceil(d.hold - d.held)), cx, y - 69);
        }
      }
    }
    drawShadow(ctx, p, q) {
      if (p.warp && p.warp.phase === 'travel') return;
      // find the ground under the player
      const map = this.map, tx = Math.floor((q.x + p.w / 2) / T);
      let gy = null;
      for (let ty = Math.floor((q.y + p.h) / T); ty < map.h && ty < Math.floor((q.y + p.h) / T) + 8; ty++) { const t = map.tiles[ty * map.w + tx]; if (t) { gy = ty * T; break; } }
      if (gy == null) return;
      const d = gy - (q.y + p.h); const a = TR.clamp(1 - d / 220, 0, 1) * 0.35;
      if (a <= 0.02) return;
      ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.beginPath(); ctx.ellipse(q.x + p.w / 2, gy, p.w * 0.6 * (0.6 + a), 4, 0, 0, 6.3); ctx.fill();
    }
    drawPlayer(ctx, p, q, viewerId, state) {
      const fx = p.fx || {};
      let alpha = 1;
      if (fx.invis) alpha = p.id === viewerId ? 0.4 : 0.07 + 0.05 * Math.sin(this.time * 20);
      if (fx.ghost) alpha = 0.42 + 0.1 * Math.sin(this.time * 6); // Ghost: faded, but everyone can still see you
      if (p.immune && !p.warp) alpha *= 0.55 + 0.45 * Math.abs(Math.sin(this.time * 18));
      ctx.save(); ctx.globalAlpha = alpha;
      let x = q.x, y = q.y;
      // portal animation: spin + shrink into the portal, pop out the other side
      if (p.warp) {
        const w = p.warp, W = TR.WARP, cx = x + p.w / 2, cy = y + p.h / 2, col = `hsl(${w.color},100%,70%)`;
        if (w.phase === 'travel') {
          // you are a glowing comet flying to the other portal
          const pulse = 1 + 0.15 * Math.sin(this.time * 40);
          const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, 26 * pulse);
          g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, col); g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 26 * pulse, 0, 6.3); ctx.fill();
        }
        let sx, sy, rot, glow;
        if (w.phase === 'travel') {
          // keep the player visible inside the comet so they never "vanish"
          sx = sy = 0.75; rot = this.time * 10; glow = 0;
        } else if (w.phase === 'in') {
          // spin faster and faster, stretch thin and tall, shrink into the portal
          const k = TR.clamp(w.t / W.in, 0, 1), e = k * k;
          const sh = 1 - 0.25 * e; sx = sh * (1 - 0.3 * k); sy = sh * (1 + 0.3 * k); rot = e * 12; glow = k; // shrinks only to 75%: you stay visible
        } else {
          // pop out: grow past full size, bounce back, spin the other way
          const k = TR.clamp(w.t / W.out, 0, 1);
          const s = k < 0.45 ? (k / 0.45) * 1.35 : 1 + 0.35 * Math.cos((k - 0.45) / 0.55 * Math.PI * 1.5) * (1 - (k - 0.45) / 0.55);
          sx = s * (k < 0.45 ? 0.85 : 1); sy = s * (k < 0.45 ? 1.15 : 1); rot = -Math.pow(1 - k, 2) * 12; glow = 1 - k;
        }
        if (glow > 0) {
          const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, p.w * 1.8);
          g.addColorStop(0, `hsla(${w.color},100%,80%,${0.8 * glow})`); g.addColorStop(1, `hsla(${w.color},100%,70%,0)`);
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, p.w * 1.8, 0, 6.3); ctx.fill();
        }
        ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(Math.max(0.01, sx), Math.max(0.01, sy)); ctx.translate(-cx, -cy);
      }
      // IT aura
      if (p.it) {
        const gl = ctx.createRadialGradient(x + p.w / 2, y + p.h / 2, 4, x + p.w / 2, y + p.h / 2, p.w * 1.6);
        gl.addColorStop(0, 'rgba(255,40,70,0.55)'); gl.addColorStop(1, 'rgba(255,40,70,0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x + p.w / 2, y + p.h / 2, p.w * 1.6, 0, 6.3); ctx.fill();
      }
      if (p.team && !p.it) {
        ctx.fillStyle = p.team === 'red' ? 'rgba(255,71,87,0.9)' : 'rgba(84,160,255,0.9)';
        ctx.beginPath(); ctx.ellipse(x + p.w / 2, y + p.h + 1, p.w * 0.7, 3.5, 0, 0, 6.3); ctx.fill();
      }
      TR.drawCharacter(ctx, {
        w: p.w, h: p.h, skin: p.skin, hat: p.hat, facing: p.facing, vx: p.vx, vy: p.vy, onGround: p.onGround,
        squash: p.squash, dizzy: p.dizzy, stun: p.stun, it: p.it || p.team === 'red', time: this.time, lookX: p.vx / 60, lookY: p.vy, run: q.x,
      }, x, y);
      // shield bubble
      if (fx.shield) {
        ctx.strokeStyle = 'rgba(120,210,255,0.9)'; ctx.lineWidth = 2.5; ctx.fillStyle = 'rgba(120,210,255,0.15)';
        ctx.beginPath(); ctx.arc(x + p.w / 2, y + p.h / 2, p.h * 0.85, 0, 6.3); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(x + p.w / 2, y + p.h / 2, p.h * 0.7, -2.4, -1.6); ctx.stroke();
      }
      // frozen block
      if (p.frozen) {
        const g = ctx.createLinearGradient(x, y - 6, x + p.w, y + p.h);
        g.addColorStop(0, 'rgba(225,250,255,0.85)'); g.addColorStop(1, 'rgba(120,200,240,0.7)');
        ctx.fillStyle = g; rr(ctx, x - 6, y - 8, p.w + 12, p.h + 8, 4); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 2; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - 2, y + 2); ctx.lineTo(x + 6, y - 4); ctx.moveTo(x + p.w - 6, y + p.h - 4); ctx.lineTo(x + p.w + 2, y + p.h - 10); ctx.stroke();
      }
      // stunned stars
      if (p.stun || p.dizzy) {
        for (let i = 0; i < 3; i++) { const a = this.time * 6 + i * 2.1; ctx.fillStyle = p.stun ? '#fff27a' : '#ffb3c6'; this.star(ctx, x + p.w / 2 + Math.cos(a) * p.w * 0.7, y - 6 + Math.sin(a) * 4, 4); }
      }
      if (fx.speed) { ctx.strokeStyle = 'rgba(255,210,63,0.7)'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { const yy = y + 6 + i * 8; ctx.beginPath(); ctx.moveTo(x - (p.facing || 1) * (6 + i * 3) + (p.facing < 0 ? p.w : 0), yy); ctx.lineTo(x - (p.facing || 1) * (18 + i * 5) + (p.facing < 0 ? p.w : 0), yy); ctx.stroke(); } }
      ctx.restore();
      // the big IT arrow
      if (p.it && !p.warp) {
        const ax = x + p.w / 2, ay = y - 18 - Math.abs(Math.sin(this.time * 5)) * 8 - (p.hat && p.hat !== 'none' ? 10 : 0);
        ctx.save();
        ctx.shadowColor = '#ff2e4d'; ctx.shadowBlur = 12;
        ctx.fillStyle = '#ff2e4d'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(ax, ay + 10); ctx.lineTo(ax - 12, ay - 4); ctx.lineTo(ax - 5, ay - 4); ctx.lineTo(ax - 5, ay - 16); ctx.lineTo(ax + 5, ay - 16); ctx.lineTo(ax + 5, ay - 4); ctx.lineTo(ax + 12, ay - 4); ctx.closePath();
        ctx.stroke(); ctx.fill();
        ctx.shadowBlur = 0; ctx.fillStyle = '#fff'; ctx.font = '900 11px Fredoka, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('IT', ax, ay - 25);
        ctx.restore();
      }
    }
    star(ctx, x, y, r) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr2 = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); }
      ctx.closePath(); ctx.fill();
    }
    drawEffects(ctx, view) {
      for (const r of this.rings) {
        const k = r.t / r.life, rad = Math.max(0.5, r.r + (r.max - r.r) * (1 - Math.pow(1 - k, 2)));
        ctx.globalAlpha = 1 - k;
        if (r.fill) { ctx.fillStyle = r.fill; ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, 6.3); ctx.fill(); }
        ctx.strokeStyle = r.col; ctx.lineWidth = (r.w || 3) * (1 - k * 0.6); ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, 6.3); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (const b of this.bolts) {
        ctx.strokeStyle = b.col || '#fff27a'; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 14; ctx.lineWidth = 3;
        ctx.globalAlpha = Math.min(1, b.life * 4);
        ctx.beginPath(); ctx.moveTo(b.x1, b.y1);
        const n = 8; for (let i = 1; i < n; i++) { const k = i / n; ctx.lineTo(b.x1 + (b.x2 - b.x1) * k + (Math.random() - 0.5) * 24, b.y1 + (b.y2 - b.y1) * k + (Math.random() - 0.5) * 24); }
        ctx.lineTo(b.x2, b.y2); ctx.stroke(); ctx.shadowBlur = 0;
      }
      ctx.globalAlpha = 1;
      for (const p of this.parts) {
        if (p.x < view.x0 || p.x > view.x1 || p.y < view.y0 || p.y > view.y1) continue;
        const k = p.life / p.max;
        ctx.globalAlpha = Math.min(1, k * 1.5);
        ctx.fillStyle = p.col;
        if (p.text) { ctx.font = `800 ${p.size}px Fredoka, "Segoe UI Emoji", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); }
        else if (p.type === 'star') this.star(ctx, p.x, p.y, p.size * (0.5 + k * 0.5));
        else if (p.type === 'shard') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.life * 10); ctx.fillRect(-p.size / 2, -p.size, p.size, p.size * 2); ctx.restore(); }
        else if (p.type === 'bubble') { ctx.strokeStyle = p.col; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.3); ctx.stroke(); }
        else if (p.type === 'zap') { ctx.strokeStyle = p.col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 4, p.y + 5); ctx.lineTo(p.x - 2, p.y + 7); ctx.lineTo(p.x + 3, p.y + 13); ctx.stroke(); }
        else if (p.type === 'streak') { ctx.fillRect(p.x - 8, p.y, 16, 2); }
        else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (p.smoke ? 2 - k : 0.4 + k * 0.6), 0, 6.3); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    }
    drawPointers(ctx, state, v, me, toScreen, ip) {
      const chaser = state.isChaser(me);
      const targets = [];
      for (const o of state.players) {
        if (o === me || !o.alive) continue;
        if (o.fx && o.fx.invis) continue;
        if (chaser && !state.isChaser(o) && !o.frozen) targets.push({ o, col: '#ffffff' });
        else if (!chaser && state.isChaser(o)) targets.push({ o, col: '#ff3b55' });
        else if (!chaser && o.frozen && o.team === me.team) targets.push({ o, col: '#7fe3ff' });
      }
      const pad = 26 * this.ui;
      for (const t of targets) {
        const q = ip(t.o); const s = toScreen(q.x + t.o.w / 2, q.y + t.o.h / 2);
        if (s.x > v.x && s.x < v.x + v.w && s.y > v.y && s.y < v.y + v.h) continue;
        const cx = v.x + v.w / 2, cy = v.y + v.h / 2;
        const a = Math.atan2(s.y - cy, s.x - cx);
        const ex = TR.clamp(s.x, v.x + pad, v.x + v.w - pad), ey = TR.clamp(s.y, v.y + pad, v.y + v.h - pad);
        const dist = Math.round(Math.hypot(q.x - me.x, q.y - me.y) / T);
        ctx.save(); ctx.translate(ex, ey);
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.arc(0, 0, 17 * this.ui, 0, 6.3); ctx.fill();
        ctx.rotate(a); ctx.fillStyle = t.col;
        ctx.beginPath(); ctx.moveTo(14 * this.ui, 0); ctx.lineTo(-6 * this.ui, -9 * this.ui); ctx.lineTo(-2 * this.ui, 0); ctx.lineTo(-6 * this.ui, 9 * this.ui); ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#fff'; ctx.font = `700 ${Math.round(10 * this.ui)}px Fredoka, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.fillText(dist + 'm', ex, ey + 18 * this.ui);
      }
    }
    // shared screen: arrows at the screen edge for anyone off-camera (red = a chaser)
    drawSharedPointers(ctx, state, v, toScreen, ip, wcx, wcy) {
      const pad = 26 * this.ui;
      for (const o of state.players) {
        if (!o.alive || (o.fx && o.fx.invis) || v.pids.includes(o.id)) continue;
        const q = ip(o); const s = toScreen(q.x + o.w / 2, q.y + o.h / 2);
        if (s.x > v.x && s.x < v.x + v.w && s.y > v.y && s.y < v.y + v.h) continue;
        const col = state.isChaser(o) ? '#ff3b55' : o.frozen ? '#7fe3ff' : '#ffffff';
        const cx = v.x + v.w / 2, cy = v.y + v.h / 2;
        const a = Math.atan2(s.y - cy, s.x - cx);
        const ex = TR.clamp(s.x, v.x + pad, v.x + v.w - pad), ey = TR.clamp(s.y, v.y + pad, v.y + v.h - pad);
        ctx.save(); ctx.translate(ex, ey);
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.arc(0, 0, 15 * this.ui, 0, 6.3); ctx.fill();
        ctx.rotate(a); ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(12 * this.ui, 0); ctx.lineTo(-5 * this.ui, -8 * this.ui); ctx.lineTo(-2 * this.ui, 0); ctx.lineTo(-5 * this.ui, 8 * this.ui); ctx.fill();
        ctx.restore();
      }
    }
    // shared screen: one small panel per local player along the bottom
    drawSharedHUD(ctx, state, v) {
      // small see-through cards stacked in the bottom-left corner, drawn over the board (no bar)
      const u = this.ui, ids = v.pids;
      const pw = 196 * u, ph = 46 * u, gap = 6 * u;
      let y = v.y + v.h - ph - 10 * u; const x = v.x + 10 * u;
      ctx.save();
      for (let n = ids.length - 1; n >= 0; n--) {
        const me = state.players.find((p) => p.id === ids[n]); if (!me) continue;
        let status = 'RUN!', col = 'rgba(10,14,30,0.32)', scol = '#9fffb0';
        if (!me.alive) { status = 'OUT'; scol = '#bbb'; }
        else if (me.frozen) { status = '❄ FROZEN'; scol = '#7fe3ff'; }
        else if (me.it) { status = state.mode === 'freeze' ? 'TAGGER' : 'YOU ARE IT!'; col = `rgba(220,30,60,${0.4 + 0.15 * Math.sin(this.time * 8)})`; scol = '#fff'; }
        else if (state.mode === 'freeze' && me.team) { status = me.team === 'red' ? 'RED — freeze!' : 'BLUE — run!'; scol = me.team === 'red' ? '#ff8a8a' : '#9ccfff'; }
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = col; rr(ctx, x, y, pw, ph, 12 * u); ctx.fill();
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 3 * u;
        ctx.font = `800 ${Math.round(12 * u)}px Fredoka, system-ui, sans-serif`; ctx.fillStyle = '#ffe066';
        ctx.fillText(me.name, x + 10 * u, y + 6 * u);
        ctx.font = `800 ${Math.round(13 * u)}px Fredoka, system-ui, sans-serif`; ctx.fillStyle = scol;
        ctx.fillText(status, x + 10 * u, y + 24 * u);
        ctx.shadowBlur = 0;
        // dash bar
        const ready = !(me.dashCd > 0), bw = 46 * u, bx = x + pw - bw - 8 * u, by = y + 8 * u;
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, bx, by, bw, 14 * u, 7 * u); ctx.fill();
        ctx.fillStyle = ready ? '#7dff9a' : '#ffffff55';
        rr(ctx, bx + 2 * u, by + 2 * u, (bw - 4 * u) * (ready ? 1 : 1 - TR.clamp(me.dashCd / TR.PHYS.DASH_CD, 0, 1)), 10 * u, 5 * u); ctx.fill();
        ctx.fillStyle = ready ? '#0b3d1a' : '#fff'; ctx.font = `800 ${Math.round(8 * u)}px Fredoka, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('DASH', bx + bw / 2, by + 7.5 * u);
        if (!state.noPowers) this.drawPowerBadge(ctx, me, x + pw - 82 * u, y + ph / 2, 16 * u, state.localKeys && state.localKeys[me.id]);
        // power-ups
        let i = 0;
        for (const k in me.fx || {}) {
          const def = TR.POWERUPS[k]; if (!def || !def.dur) continue;
          const ix = x + pw - 18 * u - i * 22 * u, iy = y + 33 * u;
          ctx.strokeStyle = def.color; ctx.lineWidth = 2.5 * u; ctx.beginPath(); ctx.arc(ix, iy, 8 * u, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * TR.clamp(me.fx[k] / def.dur, 0, 1)); ctx.stroke();
          ctx.font = `${Math.round(9 * u)}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`; ctx.fillStyle = '#fff';
          ctx.fillText(def.icon, ix, iy + 1 * u);
          i++;
        }
        y -= ph + gap;
      }
      ctx.restore();
    }
    // round power icon; a dark wedge shrinks as it recharges, glows when ready
    drawPowerBadge(ctx, me, x, y, r, keyLabel) {
      const def = TR.ABILITIES[me.power]; if (!def) return;
      const u = this.ui, cd = Math.max(0, me.powerCd || 0), ready = cd <= 0;
      ctx.save();
      if (ready) { ctx.shadowColor = def.color; ctx.shadowBlur = 12 * u * (0.7 + 0.3 * Math.sin(this.time * 6)); }
      ctx.fillStyle = 'rgba(10,14,30,0.8)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 3 * u; ctx.strokeStyle = ready ? def.color : 'rgba(255,255,255,0.25)'; ctx.stroke();
      ctx.font = `${Math.round(r * 0.95)}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.globalAlpha = ready ? 1 : 0.45; ctx.fillStyle = '#fff'; ctx.fillText(def.icon, x, y + 1 * u); ctx.globalAlpha = 1;
      if (!ready && def.once) {
        // one use per game: show a cross once it's spent (or the seconds left while it's active)
        const left = me.fx && me.fx.ghost;
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.arc(x, y, r - 2 * u, 0, 6.3); ctx.fill();
        ctx.font = `800 ${Math.round(r * 0.75)}px Fredoka, system-ui, sans-serif`; ctx.fillStyle = left ? def.color : '#ff8a8a';
        ctx.lineWidth = 3 * u; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; const t = left ? Math.ceil(left) : '✖'; ctx.strokeText(t, x, y); ctx.fillText(t, x, y);
      } else if (!ready) {
        const k = TR.clamp(cd / def.cd, 0, 1);
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r - 2 * u, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.closePath(); ctx.fill();
        ctx.font = `800 ${Math.round(r * 0.75)}px Fredoka, system-ui, sans-serif`; ctx.fillStyle = '#fff';
        ctx.lineWidth = 3 * u; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.strokeText(Math.ceil(cd), x, y); ctx.fillText(Math.ceil(cd), x, y);
      }
      if (keyLabel) {
        ctx.font = `800 ${Math.round(10 * u)}px Fredoka, system-ui, sans-serif`;
        const w = Math.max(16 * u, ctx.measureText(keyLabel).width + 8 * u);
        ctx.fillStyle = ready ? def.color : '#556'; rr(ctx, x - w / 2, y - r - 9 * u, w, 15 * u, 6 * u); ctx.fill();
        ctx.fillStyle = ready ? '#111' : '#fff'; ctx.fillText(keyLabel, x, y - r - 1.5 * u);
      }
      ctx.restore();
    }
    drawViewHUD(ctx, state, v, me) {
      const u = this.ui;
      // active power-ups
      const fx = me.fx || {};
      let i = 0;
      for (const k in fx) {
        const def = TR.POWERUPS[k]; if (!def || !def.dur) continue;
        const x = v.x + 16 * u + i * 52 * u, y = v.y + v.h - 62 * u;
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, x, y, 46 * u, 46 * u, 10 * u); ctx.fill();
        ctx.strokeStyle = def.color; ctx.lineWidth = 4 * u; ctx.beginPath(); ctx.arc(x + 23 * u, y + 23 * u, 19 * u, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * TR.clamp(fx[k] / def.dur, 0, 1)); ctx.stroke();
        ctx.font = `${Math.round(20 * u)}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
        ctx.fillText(def.icon, x + 23 * u, y + 24 * u);
        i++;
      }
      // power (chosen before the match) with its cooldown
      if (!state.noPowers) this.drawPowerBadge(ctx, me, v.x + v.w - 110 * u, v.y + v.h - 38 * u, 26 * u, state.localKeys && state.localKeys[me.id]);
      // dash meter
      const dx = v.x + v.w - 70 * u, dy = v.y + v.h - 40 * u;
      const ready = !(me.dashCd > 0);
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, dx, dy, 58 * u, 24 * u, 12 * u); ctx.fill();
      ctx.fillStyle = ready ? '#7dff9a' : '#ffffff55';
      rr(ctx, dx + 3 * u, dy + 3 * u, 52 * u * (ready ? 1 : 1 - TR.clamp(me.dashCd / TR.PHYS.DASH_CD, 0, 1)), 18 * u, 9 * u); ctx.fill();
      ctx.fillStyle = ready ? '#0b3d1a' : '#fff'; ctx.font = `800 ${Math.round(11 * u)}px Fredoka, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('DASH', dx + 29 * u, dy + 12.5 * u);
      // status banner
      let msg = null, col = '#ff2e4d';
      if (!me.alive) { msg = 'KNOCKED OUT — spectating'; col = '#888'; }
      else if (me.frozen) { msg = '❄ FROZEN — wait for a teammate!'; col = '#3fb7ff'; }
      else if (me.it && state.phase === 'play') msg = 'YOU ARE IT!';
      else if (state.mode === 'freeze' && state.phase === 'play' && me.team) { msg = me.team === 'red' ? 'RED TEAM — freeze them all!' : 'BLUE TEAM — run & rescue!'; col = me.team === 'red' ? '#ff4757' : '#2e86de'; }
      if (msg) {
        const fs = Math.round(18 * u);
        ctx.font = `800 ${fs}px Fredoka, system-ui, sans-serif`;
        const w = ctx.measureText(msg).width + 30 * u;
        const pulse = me.it ? 0.85 + 0.15 * Math.sin(this.time * 8) : 1;
        ctx.globalAlpha = pulse;
        ctx.fillStyle = col; rr(ctx, v.x + v.w / 2 - w / 2, v.y + v.h - 44 * u, w, 32 * u, 16 * u); ctx.fill();
        ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(msg, v.x + v.w / 2, v.y + v.h - 27 * u);
      }
      // player label for split screen
      if (state.splitLabels) {
        ctx.font = `800 ${Math.round(13 * u)}px Fredoka, system-ui, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; const t = me.name; const w = ctx.measureText(t).width + 16 * u;
        rr(ctx, v.x + 10 * u, v.y + 10 * u, w, 24 * u, 8 * u); ctx.fill(); ctx.fillStyle = '#ffe066'; ctx.fillText(t, v.x + 18 * u, v.y + 15 * u);
      }
    }
    drawOverview(state, cell, ip) {
      const ctx = this.ctx;
      ctx.save();
      ctx.fillStyle = '#0e1326'; ctx.fillRect(cell.x, cell.y, cell.w, cell.h);
      const s = Math.min(cell.w / this.mini.width, cell.h / this.mini.height) * 0.95;
      const ox = cell.x + (cell.w - this.mini.width * s) / 2, oy = cell.y + (cell.h - this.mini.height * s) / 2;
      ctx.imageSmoothingEnabled = false; ctx.drawImage(this.mini, ox, oy, this.mini.width * s, this.mini.height * s); ctx.imageSmoothingEnabled = true;
      this.drawMiniDots(ctx, state, ox, oy, s * 2 / T, ip, 7 * this.ui);
      ctx.restore();
    }
    drawMiniDots(ctx, state, ox, oy, k, ip, r) {
      for (const pr of state.portals) for (const e of [pr.a, pr.b]) { ctx.fillStyle = `hsl(${pr.hue},100%,70%)`; ctx.beginPath(); ctx.arc(ox + e.x * k, oy + e.y * k, r * 0.6, 0, 6.3); ctx.fill(); }
      for (const it of state.items) { ctx.fillStyle = '#ffe066'; ctx.fillRect(ox + it.x * k - r * 0.35, oy + it.y * k - r * 0.35, r * 0.7, r * 0.7); }
      for (const p of state.players) {
        if (!p.alive) continue;
        if (p.fx && p.fx.invis && !(state.localIds || []).includes(p.id)) continue;
        const q = ip(p); const x = ox + (q.x + p.w / 2) * k, y = oy + (q.y + p.h / 2) * k;
        const skin = TR.skinById(p.skin);
        ctx.fillStyle = p.team ? (p.team === 'red' ? '#ff4757' : '#54a0ff') : skin.c[0] || '#fff';
        ctx.beginPath(); ctx.arc(x, y, r * (p.it ? 1.3 : 1), 0, 6.3); ctx.fill();
        ctx.lineWidth = Math.max(1.5, r * 0.35); ctx.strokeStyle = p.it ? '#ff1f3d' : (state.localIds || []).includes(p.id) ? '#ffe066' : '#fff'; ctx.stroke();
        if (p.frozen) { ctx.fillStyle = '#bff4ff'; ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0, 6.3); ctx.fill(); }
      }
    }
    drawHUD(state, views, opts, ip) {
      const ctx = this.ctx, u = this.ui, cw = this.canvas.width, ch = this.canvas.height;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      // timer
      const tl = state.timeLeft;
      const label = state.mode === 'knockout' ? `ROUND ${state.round}` : TR.MODES[state.mode].name.toUpperCase();
      const tw = 170 * u, th2 = 62 * u, tx = cw / 2 - tw / 2, ty = 10 * u;
      ctx.fillStyle = 'rgba(10,14,30,0.72)'; rr(ctx, tx, ty, tw, th2, 18 * u); ctx.fill();
      const low = tl <= 10 && state.phase === 'play';
      ctx.strokeStyle = low ? '#ff2e4d' : 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2 * u; ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#aab3d6'; ctx.font = `700 ${Math.round(11 * u)}px Fredoka, system-ui, sans-serif`; ctx.fillText(label, cw / 2, ty + 14 * u);
      ctx.fillStyle = low ? (Math.sin(this.time * 10) > 0 ? '#ff2e4d' : '#fff') : '#fff';
      ctx.font = `800 ${Math.round(30 * u)}px Fredoka, system-ui, sans-serif`;
      ctx.fillText(state.phase === 'countdown' ? TR.fmtTime(state.mode === 'knockout' ? state.timeLeft : state.timeLeft) : TR.fmtTime(tl), cw / 2, ty + 40 * u);
      if (low && opts.tick) opts.tick(Math.ceil(tl));
      // freeze tag team status
      if (state.mode === 'freeze') {
        const blues = state.players.filter((p) => p.team === 'blue');
        const free = blues.filter((p) => !p.frozen).length;
        ctx.font = `800 ${Math.round(13 * u)}px Fredoka, system-ui, sans-serif`;
        const t1 = `🔴 Red ${state.players.filter((p) => p.team === 'red').length}`, t2 = `🔵 Blue ${free}/${blues.length} free`;
        ctx.fillStyle = 'rgba(10,14,30,0.72)'; rr(ctx, cw / 2 - 150 * u, ty + th2 + 6 * u, 300 * u, 26 * u, 13 * u); ctx.fill();
        ctx.fillStyle = '#ff8a8a'; ctx.fillText(t1, cw / 2 - 72 * u, ty + th2 + 19 * u); ctx.fillStyle = '#9ccfff'; ctx.fillText(t2, cw / 2 + 62 * u, ty + th2 + 19 * u);
      } else if (state.mode === 'knockout') {
        const alive = state.players.filter((p) => p.alive).length;
        ctx.fillStyle = 'rgba(10,14,30,0.72)'; rr(ctx, cw / 2 - 80 * u, ty + th2 + 6 * u, 160 * u, 24 * u, 12 * u); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = `800 ${Math.round(12 * u)}px Fredoka, system-ui, sans-serif`; ctx.fillText(`${alive} players left`, cw / 2, ty + th2 + 18 * u);
      }
      // minimap (top-right) unless the overview cell shows it
      if (!opts.overview) {
        const s = TR.clamp(cw * 0.12 / this.mini.width, 0.6, 2.2) ;
        const mw = this.mini.width * s, mh = this.mini.height * s;
        const mx = cw - mw - 12 * u, my = 12 * u;
        ctx.globalAlpha = 0.92;
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, mx - 4 * u, my - 4 * u, mw + 8 * u, mh + 8 * u, 8 * u); ctx.fill();
        ctx.imageSmoothingEnabled = false; ctx.drawImage(this.mini, mx, my, mw, mh); ctx.imageSmoothingEnabled = true;
        ctx.globalAlpha = 1;
        this.drawMiniDots(ctx, state, mx, my, s * 2 / T, ip, 3.6 * u);
      }
      // kill feed
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      let fy = 12 * u;
      for (const f of this.feed) {
        ctx.globalAlpha = TR.clamp(5 - f.t, 0, 1);
        ctx.font = `700 ${Math.round(13 * u)}px Fredoka, system-ui, sans-serif`;
        const w = ctx.measureText(f.text).width + 20 * u;
        ctx.fillStyle = 'rgba(10,14,30,0.7)'; rr(ctx, 12 * u, fy, w, 26 * u, 10 * u); ctx.fill();
        ctx.fillStyle = f.col || '#fff'; ctx.fillText(f.text, 22 * u, fy + 6 * u);
        fy += 30 * u;
      }
      ctx.globalAlpha = 1;
      // center banner
      if (this.banner) {
        const b = this.banner, k = b.t / b.life;
        const pop = b.t < 0.15 ? b.t / 0.15 : 1;
        const fs = Math.round((b.big ? 96 : 34) * u * (b.big ? (1.4 - k * 0.4) : 1));
        ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
        ctx.save(); ctx.translate(cw / 2, ch * (b.big ? 0.42 : 0.28)); ctx.scale(pop, pop);
        ctx.font = `900 ${fs}px Fredoka, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = fs * 0.14; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineJoin = 'round'; ctx.strokeText(b.text, 0, 0);
        ctx.fillStyle = b.col; ctx.fillText(b.text, 0, 0);
        ctx.restore(); ctx.globalAlpha = 1;
      }
    }
  }
  TR.Renderer = Renderer;
})();
