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
    // ---- new cool skins ----
    { id: 'watermelon', name: 'Watermelon', price: 400, c: ['#ff4d5e', '#2fa84f'], pat: 'melon' },
    { id: 'cow', name: 'Moo Cow', price: 400, c: ['#fbfbfb', '#1c1c1c'], pat: 'cow' },
    { id: 'tiger', name: 'Tiger', price: 550, c: ['#ff9a1f', '#1a1206'], pat: 'tiger' },
    { id: 'sakura', name: 'Cherry Blossom', price: 700, c: ['#ffd1e3', '#ff8fbd'], pat: 'sakura' },
    { id: 'toxic', name: 'Toxic Slime', price: 750, c: ['#7dff3a', '#2a9d00'], pat: 'toxic' },
    { id: 'ninja', name: 'Ninja', price: 900, c: ['#1d1f2b', '#e0263a'], pat: 'ninja' },
    { id: 'pixel', name: '8-Bit', price: 1000, c: ['#2b2d5c', '#ffffff'], pat: 'pixel' },
    { id: 'matrix', name: 'Hacker', price: 1100, c: ['#020a02', '#39ff5a'], pat: 'matrix' },
    { id: 'inferno', name: 'Inferno', price: 1400, c: ['#3a0500', '#ff6a00'], pat: 'flame' },
    { id: 'aurora', name: 'Aurora', price: 1600, c: ['#06122e', '#3dffb5'], pat: 'aurora' },
    { id: 'chrome', name: 'Chrome', price: 1800, c: ['#f4f7fb', '#7b8494'], pat: 'chrome', shine: 1 },
    { id: 'holo', name: 'Hologram', price: 2200, c: ['#a6fff2', '#d9a6ff'], pat: 'holo' },
    { id: 'thunder', name: 'Thunder', price: 2500, c: ['#0b1440', '#7fe3ff'], pat: 'thunder' },
    { id: 'cyber', name: 'Cyber Circuit', price: 2800, c: ['#070b1c', '#22e6ff'], pat: 'cyber' },
    { id: 'disco', name: 'Disco Ball', price: 3200, c: ['#c9ced8', '#6c7380'], pat: 'disco' },
    { id: 'blackhole', name: 'Black Hole', price: 3800, c: ['#000000', '#a64dff'], pat: 'blackhole' },
    { id: 'phoenix', name: 'Phoenix', price: 5000, c: ['#ffe14d', '#ff2a00'], pat: 'phoenix', shine: 1 },
  ];
  // how rare an item is (shown in the shop)
  TR.rarity = (price) => price >= 4500 ? { name: 'Mythic', col: '#ff4dd2' } : price >= 2000 ? { name: 'Legendary', col: '#ffb000' } : price >= 800 ? { name: 'Epic', col: '#b46bff' } : price >= 300 ? { name: 'Rare', col: '#4aa3ff' } : { name: 'Common', col: '#9aa3c7' };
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
    { id: 'antenna', name: 'Alien Antennas', price: 350 },
    { id: 'santa', name: 'Santa Hat', price: 400 },
    { id: 'pirate', name: 'Pirate Hat', price: 650 },
    { id: 'unicorn', name: 'Unicorn Horn', price: 850 },
    { id: 'firecrown', name: 'Fire Crown', price: 2500 },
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
    { id: 'snow', name: 'Snowflakes', price: 500 },
    { id: 'petals', name: 'Petals', price: 550 },
    { id: 'slime', name: 'Slime', price: 650 },
    { id: 'cash', name: 'Money', price: 1000 },
    { id: 'cosmic', name: 'Cosmic', price: 1500 },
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
    } else if (pat === 'melon') {
      ctx.fillStyle = c[0]; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y + h * 0.78, w, h * 0.05);
      ctx.fillStyle = c[1]; ctx.fillRect(x, y + h * 0.83, w, h * 0.17);
      ctx.fillStyle = '#1a1a1a';
      for (const [a, b] of [[0.2, 0.25], [0.5, 0.18], [0.78, 0.3], [0.32, 0.5], [0.68, 0.55], [0.15, 0.65], [0.85, 0.7]]) { ctx.beginPath(); ctx.ellipse(x + a * w, y + b * h, w * 0.035 + 0.5, w * 0.06 + 0.5, 0, 0, 6.3); ctx.fill(); }
    } else if (pat === 'cow') {
      ctx.fillStyle = c[0]; ctx.fillRect(x, y, w, h); ctx.fillStyle = c[1];
      for (const [a, b, r, q] of [[0.15, 0.2, 0.22, 1.3], [0.8, 0.35, 0.2, 0.9], [0.4, 0.75, 0.25, 1.1], [0.95, 0.85, 0.15, 1]]) { ctx.beginPath(); ctx.ellipse(x + a * w, y + b * h, r * w, r * w * q * 0.8, a * 2, 0, 6.3); ctx.fill(); }
      ctx.fillStyle = '#ffb3c6'; ctx.beginPath(); ctx.ellipse(x + w * 0.5, y + h * 0.86, w * 0.3, h * 0.1, 0, 0, 6.3); ctx.fill();
    } else if (pat === 'tiger') {
      const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, '#ffb347'); g.addColorStop(1, c[0]); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#fff3e0'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h * 0.95, w * 0.35, h * 0.25, 0, 0, 6.3); ctx.fill();
      ctx.fillStyle = c[1];
      for (const [b, side] of [[0.15, -1], [0.3, 1], [0.45, -1], [0.6, 1], [0.75, -1], [0.18, 1], [0.5, 1], [0.38, -1], [0.68, -1]]) {
        const sx = side < 0 ? x : x + w, d = side < 0 ? 1 : -1;
        ctx.beginPath(); ctx.moveTo(sx, y + b * h - h * 0.04); ctx.quadraticCurveTo(sx + d * w * 0.25, y + b * h, sx + d * w * 0.38, y + b * h + h * 0.02); ctx.quadraticCurveTo(sx + d * w * 0.22, y + b * h + h * 0.06, sx, y + b * h + h * 0.05); ctx.fill();
      }
    } else if (pat === 'sakura') {
      const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, c[0]); g.addColorStop(1, c[1]); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      for (let i = 0; i < 6; i++) {
        const px = x + (((i * 41) % 100) / 100) * w, py = y + ((((i * 67) % 100) / 100 + time * 0.15) % 1) * h, r = w * 0.07, rot = time + i;
        ctx.fillStyle = i % 2 ? '#ffffff' : '#ff5c9d';
        for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.ellipse(px + Math.cos(rot + k * 1.256) * r, py + Math.sin(rot + k * 1.256) * r, r * 0.8, r * 0.5, rot + k * 1.256, 0, 6.3); ctx.fill(); }
        ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(px, py, r * 0.4, 0, 6.3); ctx.fill();
      }
    } else if (pat === 'toxic') {
      const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, c[0]); g.addColorStop(1, c[1]); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(210,255,170,0.75)';
      for (let i = 0; i < 6; i++) { const ph = (time * 0.5 + i * 0.37) % 1; ctx.beginPath(); ctx.arc(x + (((i * 29) % 100) / 100) * w, y + h * (1 - ph), w * (0.04 + 0.04 * ph), 0, 6.3); ctx.fill(); }
      ctx.fillStyle = c[1];
      for (let i = 0; i < 4; i++) { const dx = x + (i + 0.5) * w / 4, len = h * (0.08 + 0.08 * (0.5 + 0.5 * Math.sin(time * 2 + i * 1.7))); ctx.beginPath(); ctx.moveTo(dx - w * 0.07, y); ctx.lineTo(dx + w * 0.07, y); ctx.lineTo(dx + w * 0.04, y + len); ctx.arc(dx, y + len, w * 0.04, 0, Math.PI); ctx.fill(); }
    } else if (pat === 'ninja') {
      ctx.fillStyle = c[0]; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#e8c9a0'; ctx.fillRect(x, y + h * 0.26, w, h * 0.2); // eye slit
      ctx.fillStyle = c[1]; ctx.fillRect(x, y + h * 0.16, w, h * 0.1);
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x, y + h * 0.6, w, h * 0.04);
    } else if (pat === 'pixel') {
      const cols = ['#ff4757', '#ffa502', '#ffd23f', '#2ed573', '#2e86de', '#a55eea', '#ff6bcb', '#1dd1a1'];
      const n = 5, sw = w / n, sh = h / 6;
      for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) { ctx.fillStyle = cols[(i * 7 + j * 3 + ((i * j) % 5)) % cols.length]; ctx.fillRect(x + i * sw, y + j * sh, sw + 0.6, sh + 0.6); }
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let i = 1; i < n; i++) ctx.fillRect(x + i * sw, y, 0.8, h); for (let j = 1; j < 6; j++) ctx.fillRect(x, y + j * sh, w, 0.8);
    } else if (pat === 'matrix') {
      ctx.fillStyle = c[0]; ctx.fillRect(x, y, w, h);
      const cols = 5, cs = w / cols;
      ctx.font = `bold ${Math.max(4, cs * 1.1)}px monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let i = 0; i < cols; i++) {
        const head = ((time * (1.2 + (i % 3) * 0.35) + i * 0.29) % 1.4) * h;
        for (let k = 0; k < 6; k++) {
          const yy = head - k * cs * 1.05; if (yy < -cs || yy > h + cs) continue;
          ctx.fillStyle = k === 0 ? '#d8ffe0' : `rgba(57,255,90,${1 - k / 6})`;
          ctx.fillText(String.fromCharCode(0x30a0 + ((i * 7 + k * 13 + Math.floor(time * 8)) % 90)), x + (i + 0.5) * cs, y + yy);
        }
      }
    } else if (pat === 'flame') {
      ctx.fillStyle = c[0]; ctx.fillRect(x, y, w, h);
      for (const [col, k] of [['#ff2a00', 1], ['#ff8c00', 0.72], ['#ffe14d', 0.42]]) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y + h);
        for (let i = 0; i <= 8; i++) { const fx = x + (i / 8) * w; const fh = h * k * (0.55 + 0.45 * Math.sin(time * 9 + i * 1.9 + k * 4)); ctx.lineTo(fx, y + h - fh); }
        ctx.lineTo(x + w, y + h); ctx.fill();
      }
    } else if (pat === 'aurora') {
      ctx.fillStyle = c[0]; ctx.fillRect(x, y, w, h);
      for (const [hue, o] of [[150, 0], [280, 1.7], [190, 3.1]]) {
        const g = ctx.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, `hsla(${hue},100%,65%,0)`); g.addColorStop(0.5, `hsla(${hue},100%,65%,0.75)`); g.addColorStop(1, `hsla(${hue},100%,65%,0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y + h);
        for (let i = 0; i <= 10; i++) ctx.lineTo(x + (i / 10) * w, y + h * (0.35 + 0.25 * Math.sin(time * 1.6 + i * 0.8 + o)));
        ctx.lineTo(x + w, y + h); ctx.fill();
      }
      ctx.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(time * 2 + i)); ctx.fillRect(x + ((i * 31) % 100) / 100 * w, y + ((i * 17) % 40) / 100 * h, 1.4, 1.4); } ctx.globalAlpha = 1;
    } else if (pat === 'chrome') {
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, c[1]); g.addColorStop(0.48, '#2c313c'); g.addColorStop(0.52, '#dfe5ee'); g.addColorStop(0.8, c[0]); g.addColorStop(1, '#9aa3b2');
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    } else if (pat === 'holo') {
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      for (let i = 0; i <= 5; i++) g.addColorStop(i / 5, `hsl(${(i * 70 + time * 90) % 360},90%,78%)`);
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; for (let yy = (time * 20) % 4; yy < h; yy += 4) ctx.fillRect(x, y + yy, w, 1);
    } else if (pat === 'thunder') {
      const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, '#1a2a7a'); g.addColorStop(1, c[0]); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      const flick = Math.floor(time * 6);
      ctx.strokeStyle = c[1]; ctx.lineWidth = Math.max(1.2, w / 16); ctx.shadowColor = c[1]; ctx.shadowBlur = 8;
      for (let b = 0; b < 2; b++) {
        if ((flick + b) % 3 === 0) continue;
        let bx = x + w * (0.3 + 0.4 * (((flick * 7 + b * 13) % 10) / 10)), by = y;
        ctx.beginPath(); ctx.moveTo(bx, by);
        for (let k = 0; k < 5; k++) { bx += (((flick * 3 + k * 5 + b) % 7) - 3) * w * 0.06; by += h / 5; ctx.lineTo(bx, by); }
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
    } else if (pat === 'cyber') {
      ctx.fillStyle = c[0]; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = c[1]; ctx.lineWidth = Math.max(1, w / 22); ctx.shadowColor = c[1]; ctx.shadowBlur = 5;
      const lines = [[[0.1, 0], [0.1, 0.3], [0.35, 0.45], [0.35, 1]], [[0.9, 0], [0.9, 0.2], [0.65, 0.35], [0.65, 0.7], [0.85, 0.85]], [[0, 0.6], [0.2, 0.6], [0.2, 0.85]], [[1, 0.55], [0.8, 0.55]]];
      for (const ln of lines) { ctx.beginPath(); ln.forEach(([a, b], i) => (i ? ctx.lineTo(x + a * w, y + b * h) : ctx.moveTo(x + a * w, y + b * h))); ctx.stroke(); }
      ctx.fillStyle = c[1];
      for (const [a, b, ph] of [[0.35, 0.45, 0], [0.65, 0.7, 1.5], [0.2, 0.85, 3], [0.8, 0.55, 4.5], [0.85, 0.85, 2]]) { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 5 + ph); ctx.beginPath(); ctx.arc(x + a * w, y + b * h, w * 0.05 + 0.6, 0, 6.3); ctx.fill(); }
      ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    } else if (pat === 'disco') {
      const n = 5, sw = w / n, sh = h / 6;
      for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) {
        const tw = Math.sin(time * 4 + i * 1.3 + j * 2.1);
        ctx.fillStyle = tw > 0.75 ? `hsl(${(i * 60 + j * 40 + time * 100) % 360},100%,75%)` : `rgb(${150 + ((i + j) % 3) * 30},${155 + ((i + j) % 3) * 30},${170 + ((i + j) % 3) * 25})`;
        ctx.fillRect(x + i * sw, y + j * sh, sw - 0.7, sh - 0.7);
      }
    } else if (pat === 'blackhole') {
      ctx.fillStyle = c[0]; ctx.fillRect(x, y, w, h);
      const cx = x + w / 2, cy = y + h * 0.55;
      for (let k = 0; k < 3; k++) {
        ctx.strokeStyle = k === 1 ? '#ff7ae6' : c[1]; ctx.lineWidth = Math.max(1, w / 14 - k * 0.4); ctx.shadowColor = c[1]; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.ellipse(cx, cy, w * (0.42 - k * 0.09), h * (0.13 - k * 0.025), time * (1.2 + k * 0.6) * 0.3 + k, 0, Math.PI * 1.6); ctx.stroke();
      }
      ctx.shadowBlur = 0; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(cx, cy, w * 0.13, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { const a = time * 0.8 + i * 1.25, r = w * (0.25 + ((i * 13) % 10) / 40); ctx.globalAlpha = 0.6; ctx.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.5, 1.3, 1.3); } ctx.globalAlpha = 1;
    } else if (pat === 'phoenix') {
      const g = ctx.createLinearGradient(x, y + h, x, y); g.addColorStop(0, c[1]); g.addColorStop(0.55, '#ff8c00'); g.addColorStop(1, c[0]); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      // feathers
      ctx.fillStyle = 'rgba(255,240,170,0.55)';
      for (let i = 0; i < 4; i++) { const fx = x + (i + 0.5) * w / 4, fy = y + h * 0.62 + Math.sin(time * 3 + i) * h * 0.03; ctx.beginPath(); ctx.moveTo(fx, fy - h * 0.2); ctx.quadraticCurveTo(fx + w * 0.12, fy, fx, fy + h * 0.16); ctx.quadraticCurveTo(fx - w * 0.12, fy, fx, fy - h * 0.2); ctx.fill(); }
      // rising embers
      for (let i = 0; i < 7; i++) { const ph = (time * 0.7 + i * 0.143) % 1; ctx.globalAlpha = 1 - ph; ctx.fillStyle = i % 2 ? '#fff3a0' : '#ffb000'; ctx.fillRect(x + (((i * 37) % 100) / 100) * w, y + h * (1 - ph), 1.6, 1.6); }
      ctx.globalAlpha = 1;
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
      case 'antenna':
        ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 1.6;
        for (const d of [-1, 1]) { const wob = Math.sin(time * 6 + d) * 2; ctx.beginPath(); ctx.moveTo(d * 4, 2); ctx.quadraticCurveTo(d * 6, -6, d * 8 + wob, -13); ctx.stroke(); ctx.fillStyle = '#7dff3a'; ctx.shadowColor = '#7dff3a'; ctx.shadowBlur = 6; ctx.beginPath(); ctx.arc(d * 8 + wob, -13, 2.8, 0, 6.3); ctx.fill(); ctx.shadowBlur = 0; } break;
      case 'santa':
        ctx.fillStyle = '#e0263a'; ctx.beginPath(); ctx.moveTo(-11, 1); ctx.quadraticCurveTo(-2, -22, facing * 14, -10); ctx.lineTo(11, 1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff'; rr(ctx, -12, -2, 24, 5, 2.5); ctx.fill(); ctx.beginPath(); ctx.arc(facing * 14, -10, 3.2, 0, 6.3); ctx.fill(); break;
      case 'pirate':
        ctx.fillStyle = '#1b1b1b'; ctx.beginPath(); ctx.moveTo(-15, 1); ctx.quadraticCurveTo(-10, -4, -8, -12); ctx.quadraticCurveTo(0, -17, 8, -12); ctx.quadraticCurveTo(10, -4, 15, 1); ctx.quadraticCurveTo(0, -3, -15, 1); ctx.fill();
        ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -8, 2.6, 0, 6.3); ctx.fill(); ctx.fillRect(-1.6, -6.2, 3.2, 1.8);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-3.5, -3.5); ctx.lineTo(3.5, -1); ctx.moveTo(3.5, -3.5); ctx.lineTo(-3.5, -1); ctx.stroke(); break;
      case 'unicorn': {
        const g = ctx.createLinearGradient(0, 0, 0, -20); g.addColorStop(0, '#ffd1f0'); g.addColorStop(0.5, '#c6b5ff'); g.addColorStop(1, '#fff6a8');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-4, 1); ctx.lineTo(facing * 3, -21); ctx.lineTo(4, 1); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 0.8; for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(-4 + k * 0.9, 1 - k * 5); ctx.lineTo(4 - k * 0.9 + facing * k * 0.4, -2 - k * 5); ctx.stroke(); }
        ctx.fillStyle = '#ff8fd8'; for (const d of [-1, 1]) { ctx.beginPath(); ctx.ellipse(d * 9, 0, 3, 5, d * 0.4, 0, 6.3); ctx.fill(); } break; }
      case 'firecrown':
        ctx.shadowColor = '#ff6a00'; ctx.shadowBlur = 10;
        for (const [col, k] of [['#ff2a00', 1], ['#ff9500', 0.7], ['#ffe14d', 0.4]]) {
          ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-11, 2);
          for (let i = 0; i <= 6; i++) { const fx = -11 + i * (22 / 6); const fh = (i % 2 ? 6 : 14) * k * (0.7 + 0.3 * Math.sin(time * 12 + i * 2)); ctx.lineTo(fx, 1 - fh); }
          ctx.lineTo(11, 2); ctx.closePath(); ctx.fill();
        }
        ctx.shadowBlur = 0; ctx.fillStyle = '#ffd60a'; ctx.fillRect(-11, -1, 22, 3); break;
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
