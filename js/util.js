// ===== Tag Rush — shared helpers =====
(function () {
  const TR = (window.TR = window.TR || {});
  TR.VERSION = '1.0.0';
  TR.T = 32; // tile size in pixels
  TR.DT = 1 / 60; // fixed simulation step

  TR.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  TR.lerp = (a, b, t) => a + (b - a) * t;
  TR.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  TR.approach = (v, target, amt) => (v < target ? Math.min(v + amt, target) : Math.max(v - amt, target));

  // xorshift32 seeded random
  TR.rng = function (seed) {
    let s = seed >>> 0 || 0x9e3779b9;
    const r = () => {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
    r.int = (a, b) => a + Math.floor(r() * (b - a + 1));
    r.pick = (arr) => arr[Math.floor(r() * arr.length)];
    r.shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
    return r;
  };

  TR.hash = function (str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };

  TR.store = {
    get(k, d) { try { const v = localStorage.getItem('tagrush:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('tagrush:' + k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem('tagrush:' + k); } catch (e) {} },
  };

  TR.uid = () => Math.random().toString(36).slice(2, 10);

  TR.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  TR.fmtTime = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  TR.BOT_NAMES = ['Zippy', 'Blaze', 'Nova', 'Turbo', 'Pixel', 'Echo', 'Rocket', 'Comet', 'Bolt', 'Ziggy', 'Mango', 'Frost', 'Ninja', 'Jinx', 'Rex', 'Luna', 'Dash', 'Sparky', 'Bubbles', 'Ace'];
})();
