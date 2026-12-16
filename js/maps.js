// ===== Tag Rush — the 7 arenas =====
// Every map is 112 x 60 tiles (3584 x 1920 px). Each map is drawn on the left half
// and mirrored, so both sides are fair. Surfaces sit on rows 4 apart, so every
// ledge can be reached with a normal jump; jump pads launch about 14 tiles.
(function () {
  const TR = window.TR;
  const W = 112, H = 60, FLOOR = 56;

  function makeBuilder() {
    const t = new Uint8Array(W * H);
    const b = {
      W, H, FLOOR, t,
      set(x, y, v) { if (x < 0 || y < 0 || x >= W || y >= H) return; t[y * W + x] = v; },
      get(x, y) { if (x < 0 || y < 0 || x >= W || y >= H) return 1; return t[y * W + x]; },
      solid(x, y, w, h) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) b.set(x + i, y + j, 1); },
      clear(x, y, w, h) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) b.set(x + i, y + j, 0); },
      plat(x, y, w) { for (let i = 0; i < w; i++) if (b.get(x + i, y) === 0) b.set(x + i, y, 2); },
      pad(x, y) { b.set(x, y, 3); b.set(x + 1, y, 3); },
      // column rising from the floor up to row `top`
      tower(x, w, top) { b.solid(x, top, w, FLOOR - top); },
      // free = no tiles in rows y-1..y+h-1 within x0-1..x1+1
      free(x0, x1, y, h) { for (let j = y - 1; j < y + h; j++) for (let i = x0 - 1; i <= x1 + 1; i++) if (b.get(i, j) !== 0) return false; return true; },
      // tidy grid of ledges, 4 rows apart, alternating two column sets so each ledge is reachable from the one below
      lattice(rows, A, B, solidFn) {
        rows.forEach((row, i) => {
          (i % 2 ? B : A).forEach(([x0, x1], j) => {
            const solid = solidFn ? solidFn(row, i, j) : false;
            if (!b.free(x0, x1, row, solid ? 2 : 1)) return;
            if (solid) b.solid(x0, row, x1 - x0 + 1, 2); else b.plat(x0, row, x1 - x0 + 1);
          });
        });
      },
      // stepped pyramid: base on row `base` (exclusive), steps `sw` wide and `sh` tall
      pyramid(x0, x1, base, sw, sh, levels) {
        for (let k = 0; k < levels; k++) {
          const a = x0 + k * sw, z = x1 - k * sw;
          if (z < a) break;
          b.solid(a, base - (k + 1) * sh, z - a + 1, sh);
        }
      },
    };
    // frame
    b.solid(0, 0, W, 1);
    b.solid(0, 0, 1, H);
    b.solid(W - 1, 0, 1, H);
    b.solid(0, FLOOR, W, H - FLOOR);
    return b;
  }

  function finish(def, b) {
    // mirror left half onto right half
    for (let y = 0; y < H; y++) for (let x = 0; x < W / 2; x++) b.t[y * W + (W - 1 - x)] = b.t[y * W + x];
    return { id: def.id, name: def.name, theme: def.theme, desc: def.desc, w: W, h: H, tiles: b.t };
  }

  const DEFS = [
    {
      id: 'meadow', name: 'Sunny Meadows', theme: 'meadow', desc: 'Rolling hills and floating islands.',
      build(b) {
        b.solid(5, 54, 14, 2); b.solid(8, 52, 8, 2);
        b.pad(40, 56);
        b.plat(25, 52, 7); b.plat(41, 52, 6);
        b.solid(1, 48, 6, 2); b.plat(14, 48, 7); b.plat(32, 48, 5); b.plat(48, 48, 16);
        b.plat(7, 44, 6); b.solid(20, 44, 8, 2); b.plat(37, 44, 7);
        b.plat(12, 40, 6); b.plat(28, 40, 6); b.solid(44, 40, 7, 2);
        b.solid(1, 36, 7, 2); b.plat(18, 36, 6); b.plat(34, 36, 6); b.plat(50, 36, 12);
        b.plat(9, 32, 6); b.solid(23, 32, 8, 2); b.plat(42, 32, 6);
        b.plat(2, 28, 6); b.plat(15, 28, 6); b.plat(33, 28, 7); b.plat(48, 28, 16);
        b.solid(7, 24, 7, 2); b.plat(22, 24, 6); b.plat(40, 24, 6);
        b.plat(14, 20, 6); b.plat(30, 20, 7); b.solid(49, 20, 14, 2);
        b.plat(3, 16, 7); b.plat(22, 16, 6); b.plat(40, 16, 7);
        b.plat(11, 12, 8); b.plat(30, 12, 8); b.plat(47, 12, 18);
        b.pad(3, 48); // ledge pad
      },
    },
    {
      id: 'frost', name: 'Frost Peak', theme: 'frost', desc: 'A snowy mountain with an ice cave. No sliding!',
      build(b) {
        b.pyramid(36, 75, FLOOR, 3, 2, 7);
        b.clear(39, 50, 34, 3); // ice cave through the mountain
        b.pad(30, 56); b.pad(1, 56);
        b.lattice([52, 48, 44, 40, 36, 32, 28, 24, 20, 16, 12],
          [[3, 8], [14, 20], [27, 32], [39, 45], [50, 61]],
          [[9, 13], [21, 26], [33, 38], [46, 49]],
          (row, i, j) => j === 1 && i % 4 === 2);
      },
    },
    {
      id: 'city', name: 'Neon City', theme: 'city', desc: 'Leap across glowing rooftops at night.',
      build(b) {
        b.tower(4, 8, 44); b.tower(19, 7, 36); b.tower(33, 6, 44); b.tower(46, 20, 32);
        b.plat(1, 52, 2); b.plat(2, 48, 2); // left wall ladder
        // zig-zag fire escapes in the alleys
        [52, 44].forEach((r) => { b.plat(12, r, 4); b.plat(26, r, 4); b.plat(39, r, 4); });
        [48, 40].forEach((r) => { b.plat(15, r, 4); b.plat(29, r, 4); b.plat(42, r, 4); });
        b.plat(26, 36, 4); b.plat(29, 32, 3); b.plat(39, 36, 4);
        b.plat(5, 40, 6); b.plat(1, 36, 5);
        b.pad(29, 56);
        b.lattice([32, 28, 24, 20, 16, 12],
          [[2, 8], [14, 20], [27, 33], [40, 45], [51, 60]],
          [[9, 13], [21, 26], [34, 39], [46, 50]],
          (row, i, j) => (j === 0 || j === 2) && i === 2);
      },
    },
    {
      id: 'forge', name: 'Lava Forge', theme: 'forge', desc: 'Steel girders over a glowing factory.',
      build(b) {
        b.solid(8, 52, 6, 4); b.solid(30, 52, 8, 4); b.solid(50, 48, 12, 8);
        b.pad(21, 56); b.pad(44, 56);
        b.lattice([52, 48, 44, 40, 36, 32, 28, 24, 20, 16, 12],
          [[1, 6], [15, 21], [26, 33], [41, 46], [50, 61]],
          [[7, 13], [22, 25], [34, 40], [47, 49]],
          (row, i, j) => (i % 3 === 1 && j === 2) || (i === 6 && j === 4));
      },
    },
    {
      id: 'jungle', name: 'Jungle Temple', theme: 'jungle', desc: 'Ancient temple steps and giant trees.',
      build(b) {
        b.pyramid(40, 71, FLOOR, 3, 4, 5); // temple, steps 4 tall
        b.clear(43, 49, 26, 3); // inner chamber
        b.pad(41, 52);
        b.tower(10, 2, 28); b.tower(26, 2, 32); // tree trunks
        b.pad(1, 56);
        b.lattice([52, 48, 44, 40, 36, 32, 28, 24, 20, 16, 12],
          [[2, 7], [16, 23], [30, 36], [50, 61]],
          [[3, 8], [13, 16], [28, 33], [37, 45]],
          (row, i, j) => i === 8 && j === 0);
      },
    },
    {
      id: 'desert', name: 'Desert Ruins', theme: 'desert', desc: 'A giant pyramid, pillars and an old bridge.',
      build(b) {
        b.pyramid(6, 35, FLOOR, 2, 4, 7); // the great pyramid
        b.tower(44, 2, 36); b.plat(46, 36, 7); // pillars + broken bridge
        b.pad(52, 56); b.pad(1, 56);
        b.lattice([52, 48, 44, 40, 36, 32, 28, 24, 20, 16, 12],
          [[1, 4], [37, 42], [50, 61], [13, 19], [26, 31]],
          [[38, 42], [47, 50], [7, 12], [20, 25], [1, 4]],
          (row, i, j) => i === 8 && (j === 3 || j === 0));
      },
    },
    {
      id: 'space', name: 'Sky Station', theme: 'space', desc: 'A space station floating above the clouds.',
      build(b) {
        b.solid(1, 52, 9, 4); b.solid(20, 52, 5, 4); b.solid(36, 52, 6, 4);
        b.pad(14, 56); b.pad(30, 56); b.pad(47, 56);
        b.lattice([48, 44, 40, 36, 32, 28, 24, 20, 16, 12],
          [[3, 9], [16, 22], [30, 35], [43, 48], [52, 59]],
          [[10, 15], [23, 29], [36, 42], [49, 51]],
          (row, i, j) => (i % 4 === 1 && j === 1) || (i === 4 && j === 4));
        b.plat(50, 52, 12);
      },
    },
  ];

  TR.MAPS = DEFS.map((d) => { const b = makeBuilder(); d.build(b); return finish(d, b); });
  TR.mapById = (id) => TR.MAPS.find((m) => m.id === id) || TR.MAPS[0];
})();
