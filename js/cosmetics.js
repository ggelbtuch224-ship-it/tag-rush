// ===== Tag Rush — skins, hats, trails + how to draw a character =====
(function () {
  const TR = window.TR;

  TR.SKINS = [
    { id: 'red', name: 'Cherry', price: 0, c: ['#ff4757', '#c0392b'] },
    { id: 'blue', name: 'Ocean', price: 0, c: ['#2e86de', '#1b5fa8'] },
    { id: 'green', name: 'Lime', price: 0, c: ['#2ed573', '#1e9e52'] },
    { id: 'orange', name: 'Tangerine', price: 0, c: ['#ffa502', '#d17f00'] },
    { id: 'purple', name: 'Grape', price: 0, c: ['#a55eea', '#7d3cc2'] },
    { id: 'pink', name: 'Bubblegum', price: 0, c: ['#ff6bcb', '#d1439f'] },
    { id: 'teal', name: 'Mint', price: 120, c: ['#1dd1a1', '#10a37d'] },
    { id: 'yellow', name: 'Sunny', price: 120, c: ['#feca57', '#e0a92c'] },
    { id: 'stripes', name: 'Candy Stripes', price: 250, c: ['#ff4757', '#ffffff'], pat: 'stripes' },
    { id: 'spots', name: 'Ladybug', price: 250, c: ['#e8262f', '#1a1a1a'], pat: 'spots' },
    { id: 'zebra', name: 'Zebra', price: 350, c: ['#f5f5f5', '#1e1e1e'], pat: 'stripesV' },
    { id: 'checker', name: 'Racer', price: 350, c: ['#1e1e1e', '#f5f5f5'], pat: 'checker' },
    { id: 'camo', name: 'Camo', price: 400, c: ['#5b6b3a', '#3c4a24', '#8a8450'], pat: 'camo' },
    { id: 'sunset', name: 'Sunset', price: 450, c: ['#ff5e62', '#ff9966'], pat: 'grad' },
    { id: 'ice', name: 'Glacier', price: 500, c: ['#bdf3ff', '#5cc8f0'], pat: 'grad', shine: 1 },
    { id: 'lava', name: 'Magma', price: 650, c: ['#2b0d05', '#ff5a1a'], pat: 'lava' },
    { id: 'robot', name: 'Robo', price: 700, c: ['#a8b3c4', '#66748a'], pat: 'robot' },
    { id: 'ghost', name: 'Ghosty', price: 800, c: ['#ffffff', '#cfd8ff'], pat: 'ghost' },
    { id: 'neon', name: 'Neon', price: 900, c: ['#111', '#39ff14'], pat: 'neon' },
    { id: 'galaxy', name: 'Galaxy', price: 1200, c: ['#1b0b3a', '#5f2c9e'], pat: 'galaxy' },
    { id: 'gold', name: 'Solid Gold', price: 1500, c: ['#ffd84a', '#c99a10'], pat: 'grad', shine: 1 },
    { id: 'rainbow', name: 'Rainbow', price: 2000, c: [], pat: 'rainbow' },
    { id: 'diamond', name: 'Diamond', price: 3000, c: ['#e6fbff', '#8ee6ff'], pat: 'diamond', shine: 1 },
  ];
  TR.HATS = [
    { id: 'none', name: 'No Hat', price: 0 },
    { id: 'cap', name: 'Cap', price: 100 },
    { id: 'beanie', name: 'Beanie', price: 150 },
    { id: 'party', name: 'Party Hat', price: 200 },
    { id: 'headphones', name: 'Headphones', price: 300 },
    { id: 'catears', name: 'Cat Ears', price: 300 },
    { id: 'flower', name: 'Flower', price: 250 },
    { id: 'propeller', name: 'Propeller', price: 450 },
    { id: 'tophat', name: 'Top Hat', price: 500 },
    { id: 'horns', name: 'Devil Horns', price: 600 },
    { id: 'viking', name: 'Viking', price: 700 },
    { id: 'chef', name: 'Chef', price: 500 },
    { id: 'wizard', name: 'Wizard', price: 900 },
    { id: 'halo', name: 'Halo', price: 1000 },
    { id: 'crown', name: 'Crown', price: 1800 },
  ];
  TR.TRAILS = [
    { id: 'none', name: 'No Trail', price: 0 },
    { id: 'dust', name: 'Dust', price: 0 },
    { id: 'sparkle', name: 'Sparkles', price: 300 },
    { id: 'bubbles', name: 'Bubbles', price: 300 },
    { id: 'hearts', name: 'Hearts', price: 400 },
    { id: 'notes', name: 'Music', price: 450 },
    { id: 'fire', name: 'Fire', price: 600 },
    { id: 'stars', name: 'Stars', price: 700 },
    { id: 'lightning', name: 'Lightning', price: 900 },
    { id: 'rainbow', name: 'Rainbow', price: 1200 },
  ];
  TR.skinById = (id) => TR.SKINS.find((s) => s.id === id) || TR.SKINS[0];

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  TR.rr = rr;

  // Fill the body area (already clipped) with the skin's look
  function skinFill(ctx, skin, x, y, w, h, time) {
    const c = skin.c;
    const pat = skin.pat;
    if (pat === 'grad' || !pat) {
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, c[0]); g.addColorStop(1, c[1] || c[0]);
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    } else if (pat === 'stripes') {
      ctx.fillStyle = c[0]; ctx.fillRect(x, y, w, h); ctx.fillStyle = c[1];
      for (let i = -h; i < w + h; i += 10) { ctx.beginPath(); ctx.moveTo(x + i, y); ctx.lineTo(x + i + 5, y); ctx.lineTo(x + i + 5 - h, y + h); ctx.lineTo(x + i - h, y + h); ctx.fill(); }
    } else if (pat === 'stripesV') {
      ctx.fillStyle = c[0]; ctx.fillRect(x, y, w, h); ctx.fillStyle = c[1];
      for (let i = 0; i < w; i += 7) ctx.fillRect(x + i, y, 3, h);
    } else if (pat === 'spots') {
      ctx.fillStyle = c[0]; ctx.fillRect(x, y, w, h); ctx.fillStyle = c[1];
      for (const [a, b, r] of [[0.25, 0.3, 0.12], [0.7, 0.25, 0.1], [0.5, 0.65, 0.13], [0.15, 0.8, 0.09], [0.85, 0.7, 0.1]]) { ctx.beginPath(); ctx.arc(x + a * w, y + b * h, r * w + 1, 0, 6.3); ctx.fill(); }
    } else if (pat === 'checker') {
      const s = Math.max(4, w / 4);
      for (let i = 0; i * s < w; i++) for (let j = 0; j * s < h; j++) { ctx.fillStyle = (i + j) % 2 ? c[0] : c[1]; ctx.fillRect(x + i * s, y + j * s, s + 0.5, s + 0.5); }
    } else if (pat === 'camo') {
      ctx.fillStyle = c[0]; ctx.fillRect(x, y, w, h);
      for (const [a, b, r, k] of [[0.2, 0.2, 0.25, 1], [0.75, 0.35, 0.22, 2], [0.4, 0.7, 0.28, 1], [0.85, 0.85, 0.2, 2], [0.1, 0.65, 0.15, 2]]) { ctx.fillStyle = c[k]; ctx.beginPath(); ctx.ellipse(x + a * w, y + b * h, r * w, r * w * 0.7, a * 3, 0, 6.3); ctx.fill(); }
    } else if (pat === 'lava') {
      ctx.fillStyle = c[0]; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = c[1]; ctx.lineWidth = Math.max(1.5, w / 12); ctx.shadowColor = c[1]; ctx.shadowBlur = 6;
      ctx.beginPath(); ctx.moveTo(x, y + h * 0.3); ctx.lineTo(x + w * 0.4, y + h * 0.45); ctx.lineTo(x + w * 0.6, y + h * 0.2); ctx.lineTo(x + w, y + h * 0.35);
      ctx.moveTo(x + w * 0.4, y + h * 0.45); ctx.lineTo(x + w * 0.3, y + h * 0.85); ctx.moveTo(x + w * 0.7, y + h); ctx.lineTo(x + w * 0.75, y + h * 0.6); ctx.lineTo(x + w, y + h * 0.7); ctx.stroke();
      ctx.shadowBlur = 0;
    } else if (pat === 'robot') {
      const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, c[0]); g.addColorStop(1, c[1]); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, y + h * 0.62, w, 2);
      ctx.fillStyle = '#ffde59'; for (const a of [0.2, 0.8]) { ctx.beginPath(); ctx.arc(x + a * w, y + h * 0.82, 1.6, 0, 6.3); ctx.fill(); }
    } else if (pat === 'ghost') {
      ctx.fillStyle = c[0]; ctx.globalAlpha *= 0.85; ctx.fillRect(x, y, w, h); ctx.globalAlpha /= 0.85;
      ctx.fillStyle = c[1]; ctx.fillRect(x, y + h * 0.7, w, h * 0.3);
    } else if (pat === 'neon') {
      ctx.fillStyle = c[0]; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = c[1]; ctx.lineWidth = 2; ctx.shadowColor = c[1]; ctx.shadowBlur = 8;
      rr(ctx, x + 2, y + 2, w - 4, h - 4, w / 3); ctx.stroke(); ctx.shadowBlur = 0;
    } else if (pat === 'galaxy') {
      const g = ctx.createRadialGradient(x + w * 0.3, y + h * 0.3, 1, x + w / 2, y + h / 2, w);
      g.addColorStop(0, '#8a4fff'); g.addColorStop(0.5, c[1]); g.addColorStop(1, c[0]); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 7; i++) { const tw = 0.5 + 0.5 * Math.sin(time * 3 + i * 2); ctx.globalAlpha = tw; ctx.fillRect(x + ((i * 37) % 100) / 100 * w, y + ((i * 61) % 100) / 100 * h, 1.5, 1.5); }
      ctx.globalAlpha = 1;
    } else if (pat === 'rainbow') {
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsl(${(i * 60 + time * 120) % 360},90%,60%)`);
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    } else if (pat === 'diamond') {
      ctx.fillStyle = c[1]; ctx.fillRect(x, y, w, h);
      const s = w / 3;
      for (let i = -1; i < 4; i++) for (let j = -1; j < 5; j++) {
        ctx.fillStyle = (i + j) % 2 ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.15)';
        ctx.beginPath(); const cx = x + i * s + (j % 2) * s / 2, cy = y + j * s * 0.8;
        ctx.moveTo(cx, cy - s / 2); ctx.lineTo(cx + s / 2, cy); ctx.lineTo(cx, cy + s / 2); ctx.lineTo(cx - s / 2, cy); ctx.fill();
      }
    }
    if (skin.shine) {
      const t = (time * 0.6) % 2;
      const g = ctx.createLinearGradient(x + (t - 0.5) * w * 2, y, x + (t - 0.2) * w * 2, y + h);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    }
  }

  function drawHat(ctx, hat, cx, top, w, time, facing) {
    const s = w / 24;
    ctx.save(); ctx.translate(cx, top); ctx.scale(s, s);
    ctx.lineJoin = 'round';
    switch (hat) {
      case 'cap':
        ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.ellipse(0, 1, 11, 8, 0, Math.PI, 0); ctx.fill();
        ctx.fillRect(facing > 0 ? 3 : -17, -1, 14, 3.5); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -6, 1.6, 0, 6.3); ctx.fill(); break;
      case 'beanie':
        ctx.fillStyle = '#3a86ff'; ctx.beginPath(); ctx.ellipse(0, 1, 11.5, 10, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#2667cc'; ctx.fillRect(-12, -2, 24, 4); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -10, 3.5, 0, 6.3); ctx.fill(); break;
      case 'party':
        ctx.fillStyle = '#ff006e'; ctx.beginPath(); ctx.moveTo(-8, 1); ctx.lineTo(0, -20); ctx.lineTo(8, 1); ctx.fill();
        ctx.fillStyle = '#ffbe0b'; for (const [a, b] of [[-3, -4], [2, -9], [-1, -14]]) { ctx.beginPath(); ctx.arc(a, b, 1.6, 0, 6.3); ctx.fill(); }
        ctx.beginPath(); ctx.arc(0, -21, 2.6, 0, 6.3); ctx.fill(); break;
      case 'headphones':
        ctx.strokeStyle = '#222'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 6, 12, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
        ctx.fillStyle = '#ff4d6d'; rr(ctx, -15, 2, 6, 10, 2); ctx.fill(); rr(ctx, 9, 2, 6, 10, 2); ctx.fill(); break;
      case 'catears':
        ctx.fillStyle = '#333'; for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(d * 11, 2); ctx.lineTo(d * 8, -10); ctx.lineTo(d * 2, 1); ctx.fill(); }
        ctx.fillStyle = '#ff8fab'; for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(d * 9, 0); ctx.lineTo(d * 7.5, -6); ctx.lineTo(d * 4, 0); ctx.fill(); } break;
      case 'flower':
        ctx.save(); ctx.translate(6, -1);
        ctx.fillStyle = '#ff70a6'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(Math.cos(i * 1.256) * 4, Math.sin(i * 1.256) * 4, 3, 0, 6.3); ctx.fill(); }
        ctx.fillStyle = '#ffd60a'; ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, 6.3); ctx.fill(); ctx.restore(); break;
      case 'propeller':
        ctx.fillStyle = '#ffbe0b'; ctx.beginPath(); ctx.ellipse(0, 1, 10, 7, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#3a86ff'; ctx.fillRect(-1, -12, 2, 7);
        { const a = Math.cos(time * 25); ctx.fillStyle = '#ff006e'; ctx.beginPath(); ctx.ellipse(0, -12, 11 * Math.abs(a) + 1, 2, 0, 0, 6.3); ctx.fill(); } break;
      case 'tophat':
        ctx.fillStyle = '#1b1b1b'; ctx.fillRect(-12, -2, 24, 3); ctx.fillRect(-8, -18, 16, 17); ctx.fillStyle = '#c1121f'; ctx.fillRect(-8, -6, 16, 3); break;
      case 'horns':
        ctx.fillStyle = '#d00000'; for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(d * 9, 3); ctx.quadraticCurveTo(d * 14, -6, d * 9, -12); ctx.quadraticCurveTo(d * 8, -4, d * 3, 2); ctx.fill(); } break;
      case 'viking':
        ctx.fillStyle = '#9aa5b1'; ctx.beginPath(); ctx.ellipse(0, 2, 12, 10, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#6c757d'; ctx.fillRect(-12, -1, 24, 3);
        ctx.fillStyle = '#f1e4c3'; for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(d * 10, -2); ctx.quadraticCurveTo(d * 19, -6, d * 17, -16); ctx.quadraticCurveTo(d * 14, -8, d * 7, -6); ctx.fill(); } break;
      case 'chef':
        ctx.fillStyle = '#fff'; ctx.strokeStyle = '#ddd'; ctx.lineWidth = 1; ctx.fillRect(-8, -6, 16, 8);
        for (const [a, b] of [[-6, -10], [0, -13], [6, -10]]) { ctx.beginPath(); ctx.arc(a, b, 6, 0, 6.3); ctx.fill(); } break;
      case 'wizard':
        ctx.fillStyle = '#5a189a'; ctx.beginPath(); ctx.moveTo(-13, 2); ctx.lineTo(13, 2); ctx.lineTo(4, -10); ctx.lineTo(-2, -24); ctx.lineTo(-5, -8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffd60a'; ctx.font = 'bold 7px sans-serif'; ctx.fillText('★', -4, -6); break;
      case 'halo':
        ctx.strokeStyle = '#ffe566'; ctx.lineWidth = 2.5; ctx.shadowColor = '#fff2a8'; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.ellipse(0, -8 + Math.sin(time * 3) * 1.5, 10, 3, 0, 0, 6.3); ctx.stroke(); ctx.shadowBlur = 0; break;
      case 'crown':
        ctx.fillStyle = '#ffd60a'; ctx.strokeStyle = '#c99700'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(-10, 2); ctx.lineTo(-11, -9); ctx.lineTo(-5, -3); ctx.lineTo(0, -12); ctx.lineTo(5, -3); ctx.lineTo(11, -9); ctx.lineTo(10, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.arc(0, -3, 1.8, 0, 6.3); ctx.fill(); ctx.fillStyle = '#3a86ff'; ctx.beginPath(); ctx.arc(-6, -1, 1.4, 0, 6.3); ctx.arc(6, -1, 1.4, 0, 6.3); ctx.fill(); break;
    }
    ctx.restore();
  }

  // Draw a character. o: {w,h,skin,hat,facing,vx,vy,onGround,squash,dizzy,stun,it,time,lookX,lookY,run}
  TR.drawCharacter = function (ctx, o, x, y) {
    const skin = TR.skinById(o.skin);
    const w = o.w, h = o.h, t = o.time || 0;
    let sx = 1, sy = 1;
    if (o.squash) { sx = 1.22; sy = 0.8; }
    else if (!o.onGround) { const k = Math.min(Math.abs(o.vy || 0) / 2600, 0.16); sy = 1 + k; sx = 1 - k * 0.8; }
    const bw = w * sx, bh = h * sy;
    const bx = x + (w - bw) / 2, by = y + h - bh;
    // feet
    const run = o.onGround && Math.abs(o.vx || 0) > 30;
    const ph = (o.run || 0) * 0.07;
    ctx.fillStyle = shade(skin.c[1] || '#333', -40);
    for (const d of [-1, 1]) {
      const off = run ? Math.sin(ph + (d > 0 ? Math.PI : 0)) * w * 0.18 : 0;
      const lift = run ? Math.max(0, Math.cos(ph + (d > 0 ? Math.PI : 0))) * 3 : 0;
      ctx.beginPath(); ctx.ellipse(x + w / 2 + d * w * 0.22 + off, y + h - 1 - lift, w * 0.2, w * 0.13, 0, 0, 6.3); ctx.fill();
    }
    // body
    ctx.save();
    rr(ctx, bx, by, bw, bh - 2, Math.min(bw, bh) * 0.42);
    ctx.save(); ctx.clip();
    skinFill(ctx, skin, bx, by, bw, bh, t);
    // soft shading
    const g = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
    g.addColorStop(0, 'rgba(255,255,255,0.28)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = g; ctx.fillRect(bx, by, bw, bh);
    ctx.restore();
    ctx.lineWidth = Math.max(1.5, w / 14); ctx.strokeStyle = o.it ? '#ff1f3d' : 'rgba(0,0,0,0.45)';
    ctx.stroke();
    ctx.restore();
    // eyes
    const f = o.facing || 1;
    const ex = x + w / 2 + f * w * 0.12, ey = by + bh * 0.36;
    const er = w * 0.15;
    const lx = TR.clamp((o.lookX || f * 3) / 3, -1, 1) * er * 0.45, ly = TR.clamp((o.lookY || 0) / 300, -1, 1) * er * 0.4;
    for (const d of [-1, 1]) {
      const cx = ex + d * w * 0.17;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(cx, ey, er, er * 1.15, 0, 0, 6.3); ctx.fill();
      if (o.dizzy || o.stun) {
        ctx.strokeStyle = '#222'; ctx.lineWidth = 1.2; ctx.beginPath();
        for (let a = 0; a < 9; a += 0.5) { const r = a / 9 * er * 0.9; ctx.lineTo(cx + Math.cos(a + t * 10) * r, ey + Math.sin(a + t * 10) * r); }
        ctx.stroke();
      } else {
        ctx.fillStyle = '#161616'; ctx.beginPath(); ctx.arc(cx + lx, ey + ly, er * 0.55, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx + lx - er * 0.2, ey + ly - er * 0.25, er * 0.18, 0, 6.3); ctx.fill();
      }
    }
    // angry brows when IT
    if (o.it) {
      ctx.strokeStyle = '#222'; ctx.lineWidth = Math.max(1.5, w / 14);
      for (const d of [-1, 1]) { const cx = ex + d * w * 0.17; ctx.beginPath(); ctx.moveTo(cx - d * er * 1.1, ey - er * 1.6); ctx.lineTo(cx + d * er * 0.9, ey - er * 1.1); ctx.stroke(); }
    }
    // mouth
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = Math.max(1, w / 18);
    ctx.beginPath();
    const my = by + bh * 0.62, mx = x + w / 2 + f * w * 0.1;
    if (o.it) { ctx.arc(mx, my + 3, w * 0.1, Math.PI * 1.15, Math.PI * 1.85); }
    else if (!o.onGround) { ctx.ellipse(mx, my, w * 0.06, w * 0.08, 0, 0, 6.3); }
    else ctx.arc(mx, my - 1, w * 0.1, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    if (o.hat && o.hat !== 'none') drawHat(ctx, o.hat, x + w / 2, by + 1, bw, t, f);
  };

  function shade(hex, amt) {
    if (!hex || hex[0] !== '#') return hex;
    let n = parseInt(hex.slice(1), 16);
    if (hex.length === 4) n = parseInt(hex.slice(1).split('').map((c) => c + c).join(''), 16);
    const r = TR.clamp((n >> 16) + amt, 0, 255), g = TR.clamp(((n >> 8) & 255) + amt, 0, 255), b = TR.clamp((n & 255) + amt, 0, 255);
    return `rgb(${r},${g},${b})`;
  }
  TR.shade = shade;

  // Small preview canvas for menus
  TR.drawPreview = function (canvas, skin, hat, opts) {
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    const s = Math.min(W / 44, H / 46);
    ctx.save(); ctx.translate(W / 2 - 12 * s, H / 2 - 9 * s); ctx.scale(s, s);
    TR.drawCharacter(ctx, { w: 24, h: 30, skin, hat, facing: 1, onGround: true, time: performance.now() / 1000, it: opts && opts.it }, 0, 0);
    ctx.restore();
  };
})();
