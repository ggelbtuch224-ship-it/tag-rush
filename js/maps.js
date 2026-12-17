// ===== Tag Rush — the arenas =====
// The 7 big maps are 80 x 44 tiles (2560 x 1408 px). The 4 small maps are 48 x 28 tiles: made for 1v1 and 2v2.
// Each map is drawn on the left half
// and mirrored, so both sides are fair. Surfaces sit on rows 4 apart, so every
// ledge can be reached with a normal jump; jump pads launch about 14 tiles.
(function () {
  const TR = window.TR;
  const FLOOR = 40; // big maps; small maps use b.FLOOR

  function makeBuilder(W = 80, H = 44) {
    const FLOOR = H - 4;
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
    const W = b.W, H = b.H, FLOOR = b.FLOOR;
    // landings closer together: grow every ledge 1 tile each way, but only where there's still a
    // wide gap left to fall through (so no floor gets sealed off) and no wall right next to it
    const g = (x, y) => b.get(x >= W / 2 ? W - 1 - x : x, y); // the right half is mirrored later
    const grow = [];
    for (let y = 2; y < FLOOR; y++) for (let x = 1; x < W / 2; x++) {
      if (b.get(x, y) !== 2) continue;
      for (const d of [-1, 1]) {
        const nx = x + d;
        if (nx < 1 || nx >= W / 2) continue;
        let ok = true;
        for (let k = 0; k <= 3 && ok; k++) if (g(nx + d * k, y) !== 0) ok = false; // a gap of 3+ stays open
        for (let yy = y - 2; yy <= y + 2 && ok; yy++) for (let xx = nx - 2; xx <= nx + 2; xx++) { const t = g(xx, yy); if (t === 1 || t === 3) { ok = false; break; } }
        if (ok && g(nx, y - 1) === 0 && g(nx, y + 1) === 0) grow.push([nx, y]);
      }
    }
    if (!def.noGrow) for (const [x, y] of grow) b.set(x, y, 2);
    // mirror left half onto right half
    for (let y = 0; y < H; y++) for (let x = 0; x < W / 2; x++) b.t[y * W + (W - 1 - x)] = b.t[y * W + x];
    return { id: def.id, name: def.name, theme: def.theme, desc: def.desc, w: W, h: H, tiles: b.t, doors: def.doors || null, small: !!def.small };
  }

  const DEFS = [
    {
      id: 'meadow', name: 'Sunny Meadows', theme: 'meadow', desc: 'Rolling hills and floating islands.',
      build(b) {
        b.solid(3, 38, 10, 2); b.solid(5, 36, 6, 2); // grassy hill
        b.pad(24, FLOOR);
        b.plat(16, 36, 6); b.plat(31, 36, 9);
        b.solid(1, 32, 4, 2); b.plat(9, 32, 6); b.plat(23, 32, 6);
        b.plat(3, 28, 6); b.solid(15, 28, 6, 2); b.plat(30, 28, 10);
        b.plat(10, 24, 6); b.plat(23, 24, 6);
        b.solid(1, 20, 5, 2); b.plat(15, 20, 6); b.plat(30, 20, 10);
        b.plat(8, 16, 6); b.solid(22, 16, 6, 2);
        b.plat(2, 12, 6); b.plat(14, 12, 6); b.plat(30, 12, 10);
        b.pad(2, 32);
      },
    },
    {
      id: 'frost', name: 'Frost Peak', theme: 'frost', desc: 'A snowy mountain with an ice cave. No sliding!',
      build(b) {
        b.pyramid(26, 53, FLOOR, 3, 2, 5); // the mountain, peak in the middle
        b.clear(28, 38, 24, 2); // ice cave straight through it
        b.pad(21, FLOOR); b.pad(1, FLOOR);
        b.plat(5, 36, 6); b.plat(16, 34, 5);
        b.plat(10, 32, 5); b.plat(1, 30, 4);
        b.plat(5, 26, 6); b.solid(16, 28, 6, 2); b.plat(26, 26, 7);
        b.plat(11, 22, 5); b.plat(22, 22, 5); b.plat(33, 24, 7);
        b.plat(2, 18, 6); b.solid(16, 18, 5, 2); b.plat(28, 18, 6);
        b.plat(9, 14, 6); b.plat(22, 14, 6); b.plat(33, 14, 7);
        b.plat(15, 10, 6); b.plat(3, 10, 5);
      },
    },
    {
      id: 'city', name: 'Neon City', theme: 'city', desc: 'Leap across glowing rooftops at night.',
      build(b) {
        b.tower(4, 6, 32); b.tower(15, 5, 26); b.tower(26, 5, 32); b.tower(36, 4, 24);
        b.plat(1, 36, 2); // wall ladder
        // zig-zag fire escapes in the alleys
        b.plat(10, 36, 3); b.plat(12, 32, 3); b.plat(10, 28, 3);
        b.plat(21, 36, 3); b.plat(23, 32, 3); b.plat(21, 28, 3);
        b.plat(31, 36, 3); b.plat(33, 32, 3); b.plat(31, 28, 3);
        b.pad(22, FLOOR);
        b.plat(3, 24, 7); b.plat(22, 22, 6);
        b.plat(9, 20, 6); b.plat(31, 18, 9);
        b.plat(2, 16, 6); b.plat(17, 16, 6);
        b.plat(9, 12, 7); b.plat(24, 12, 6);
      },
    },
    {
      id: 'cove', name: 'Pirate Cove', theme: 'cove', desc: 'A pirate ship in a sunny bay. Climb the mast to the crow\'s nest!',
      build(b) {
        // the ship: deck on row 32, hull narrowing down, a tunnel under the keel
        b.solid(24, 32, 16, 2); b.solid(27, 34, 13, 2); b.solid(30, 36, 10, 2);
        b.solid(39, 12, 1, 20); // the mast
        b.plat(32, 12, 7); // crow's nest (cross over the mast up here)
        b.plat(28, 28, 10); b.plat(30, 20, 8); // sails / yards to climb
        b.solid(24, 30, 2, 2); // the ship's railing at the back
        // the shore: a rocky cliff with docks. Every level is 4 rows up, ledges close together
        b.solid(1, 30, 5, 10); b.solid(6, 36, 3, 4);
        b.plat(10, 36, 6); b.plat(17, 36, 6);
        b.plat(12, 32, 8);
        b.plat(8, 28, 6); b.plat(17, 28, 7);
        b.plat(1, 24, 6); b.plat(11, 24, 8); b.plat(23, 24, 7);
        b.plat(5, 20, 7); b.plat(16, 20, 7);
        b.plat(1, 16, 5); b.plat(10, 16, 8); b.plat(22, 16, 7);
        b.plat(5, 12, 7); b.plat(17, 12, 7);
        b.pad(15, FLOOR); b.pad(2, 30);
        // secret cargo hold inside the hull, under a trapdoor in the deck
        b.clear(31, 34, 9, 2); b.clear(35, 33, 2, 1);
        b.set(35, 32, 2); b.set(36, 32, 2); // closed trapdoor: you can stand on it, and jump up through it from below
      },
      // stand on a pressure plate for 1 second: the trapdoors open for 10 seconds
      doors: [{
        plates: [{ x0: 31, x1: 32, y: 32 }, { x0: 47, x1: 48, y: 32 }],
        tiles: [[35, 32], [36, 32], [43, 32], [44, 32]],
        room: [31, 34, 48, 35], shafts: [[35, 33], [36, 33], [43, 33], [44, 33]],
        prize: [40, 36], hold: 1, open: 10,
      }],
    },
    {
      id: 'jungle', name: 'Jungle Temple', theme: 'jungle', desc: 'Ancient temple steps and giant trees.',
      build(b) {
        b.pyramid(28, 51, FLOOR, 3, 4, 4); // temple, steps 4 tall
        b.clear(28, 37, 24, 2); // secret passage through the temple
        b.tower(9, 2, 20); b.tower(20, 2, 26); // tree trunks
        b.pad(1, FLOOR); b.pad(24, FLOOR);
        b.plat(3, 36, 5); b.plat(12, 36, 6); b.plat(15, 32, 4);
        b.plat(4, 32, 4); b.plat(22, 30, 5);
        b.plat(2, 28, 6); b.plat(12, 28, 7);
        b.plat(5, 24, 4); b.plat(14, 22, 5); b.plat(23, 22, 5); b.plat(32, 20, 8);
        b.plat(2, 18, 6); b.plat(11, 16, 8);
        b.plat(25, 16, 6); b.plat(5, 12, 7); b.plat(18, 11, 6); b.plat(31, 13, 9);
      },
    },
    {
      id: 'desert', name: 'Desert Ruins', theme: 'desert', desc: 'A giant pyramid, pillars and an old bridge.',
      build(b) {
        for (let k = 0; k < 5; k++) b.solid(1, FLOOR - (k + 1) * 4, 22 - 2 * k, 4); // the great pyramid, built against the wall (steps face the middle)
        b.tower(29, 2, 28); b.clear(29, 37, 2, 3); b.plat(31, 28, 9); // pillars (with an arch to run under) + broken bridge
        b.pad(34, FLOOR);
        b.plat(25, 36, 3); b.plat(24, 32, 4);
        b.plat(33, 24, 7); b.plat(17, 20, 6);
        b.plat(26, 18, 6); b.plat(4, 16, 6);
        b.plat(13, 14, 6); b.plat(31, 14, 9);
        b.plat(21, 11, 6); b.plat(2, 11, 6);
        b.pad(12, 20);
      },
    },
    {
      id: 'space', name: 'Sky Station', theme: 'space', desc: 'A space station floating above the clouds.',
      build(b) {
        b.solid(1, 36, 6, 4); b.solid(14, 36, 4, 4); b.solid(26, 36, 4, 4);
        b.pad(9, FLOOR); b.pad(20, FLOOR); b.pad(33, FLOOR);
        b.plat(34, 36, 6);
        b.lattice([32, 28, 24, 20, 16, 12],
          [[2, 7], [12, 17], [23, 28], [34, 39]],
          [[8, 11], [18, 22], [29, 33]],
          (row, i, j) => (i % 3 === 1 && j === 1));
      },
    },
    // ---------------- small maps (48 x 28) for 1v1 and 2v2 ----------------
    {
      id: 'fort', name: 'Snow Fort', theme: 'frost', small: true, desc: 'Small: two snow forts and a hill. Made for 1v1 and 2v2.',
      build(b) {
        const F = b.FLOOR;
        b.solid(1, 20, 5, 4); b.plat(6, 20, 2); // left fort
        b.pyramid(19, 28, F, 2, 2, 3); // snowy hill in the middle
        b.clear(19, 22, 10, 2); // a tunnel through the hill
        b.pad(10, F);
        b.plat(11, 20, 5);
        b.plat(3, 16, 6); b.plat(15, 16, 5);
        b.plat(9, 12, 6); b.plat(20, 12, 8);
        b.plat(2, 8, 5); b.plat(14, 8, 5);
        b.plat(21, 5, 6);
      },
    },
    {
      id: 'rooftop', name: 'Rooftop Duel', theme: 'city', small: true, desc: 'Small: two rooftops and a neon sign to fight over.',
      build(b) {
        const F = b.FLOOR;
        b.tower(1, 7, 16); // a building against the wall
        b.plat(8, 20, 3); // a fire escape up its side
        b.solid(20, 20, 8, 1); // a billboard frame to hide under
        b.pad(15, F);
        b.plat(13, 16, 5);
        b.plat(4, 12, 5); b.plat(19, 12, 10); // the neon sign in the middle
        b.plat(11, 8, 6);
        b.plat(2, 6, 5); b.plat(20, 5, 8);
      },
    },
    {
      id: 'garden', name: 'Bouncy Garden', theme: 'meadow', small: true, desc: 'Small: hedges, jump pads and floating flower beds.',
      build(b) {
        const F = b.FLOOR;
        b.solid(5, 22, 6, 2); // a hedge
        b.pad(1, F); b.pad(13, F); // jump pads
        b.plat(16, 20, 5);
        b.plat(6, 18, 6);
        b.plat(13, 15, 5); b.plat(21, 15, 6);
        b.plat(2, 13, 6);
        b.plat(9, 10, 6); b.solid(19, 10, 3, 1);
        b.plat(2, 6, 5); b.plat(15, 6, 6);
      },
    },
    {
      id: 'docks', name: 'Duel Docks', theme: 'cove', small: true, desc: 'Small: a little harbour with a rowing boat in the middle.',
      build(b) {
        const F = b.FLOOR;
        b.solid(1, 18, 4, 6); b.plat(5, 20, 3); // a rocky cliff with a step
        b.solid(19, 22, 10, 2); b.solid(18, 21, 2, 1); // the rowing boat (and its bow)
        b.pad(11, F);
        b.plat(9, 18, 6);
        b.plat(2, 14, 6); b.plat(15, 15, 6);
        b.plat(9, 10, 6); b.plat(21, 11, 6);
        b.plat(1, 7, 5); b.plat(15, 6, 6);
      },
    },
  ];

  TR.MAPS = DEFS.map((d) => { const b = d.small ? makeBuilder(48, 28) : makeBuilder(); d.build(b); return finish(d, b); });
  TR.mapById = (id) => TR.MAPS.find((m) => m.id === id) || TR.MAPS[0];
})();
