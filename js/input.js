// ===== Tag Rush — controls (customisable keys, double-tap dash, touch buttons) =====
(function () {
  const TR = window.TR;
  const DEFAULTS = [
    { up: 'KeyW', left: 'KeyA', right: 'KeyD', dash: 'KeyS', power: 'KeyE' },
    { up: 'KeyI', left: 'KeyJ', right: 'KeyL', dash: 'KeyK', power: 'KeyO' },
    { up: 'ArrowUp', left: 'ArrowLeft', right: 'ArrowRight', dash: 'ArrowDown', power: 'ShiftRight' },
    { up: 'KeyT', left: 'KeyF', right: 'KeyH', dash: 'KeyG', power: 'KeyY' },
  ];
  // ready-made key sets a player can switch to in one click (Settings or the pause menu)
  const PRESETS = [
    { id: 'wasd', name: 'W A D', keys: DEFAULTS[0] },
    { id: 'ijkl', name: 'I J L', keys: DEFAULTS[1] },
    { id: 'arrows', name: 'Arrows', keys: DEFAULTS[2] },
    { id: 'tfgh', name: 'T F H', keys: DEFAULTS[3] },
  ];
  const keys = new Set();
  const slots = [0, 1, 2, 3].map(() => ({ lastTap: { dir: 0, t: 0 }, dash: 0, pw: 0, lastDir: 1 }));
  const touch = { l: false, r: false, j: false, dash: 0, pw: 0 };

  const Input = (TR.input = {
    bindings: DEFAULTS.map((d, i) => Object.assign({}, d, (TR.store.get('bindings', null) || [])[i] || {})),
    PRESETS,
    capturing: null,
    soloArrows: true,
    save() { TR.store.set('bindings', this.bindings); },
    reset() { this.bindings = DEFAULTS.map((b) => Object.assign({}, b)); this.save(); },
    // which preset a player's keys match (or null if custom)
    presetOf(slot) { const b = this.bindings[slot]; const p = PRESETS.find((x) => ['up', 'left', 'right', 'dash', 'power'].every((k) => x.keys[k] === b[k])); return p ? p.id : null; },
    // give a player a preset; if someone else already uses those keys, they swap
    usePreset(slot, id) {
      const pr = PRESETS.find((x) => x.id === id); if (!pr) return;
      const mine = Object.assign({}, this.bindings[slot]);
      const other = this.bindings.findIndex((b, i) => i !== slot && ['up', 'left', 'right'].some((k) => Object.values(pr.keys).includes(b[k])));
      if (other >= 0) this.bindings[other] = mine;
      this.bindings[slot] = Object.assign({}, pr.keys);
      this.save();
      return other;
    },
    keyName(code) {
      if (!code) return '—';
      if (code.startsWith('Key')) return code.slice(3);
      if (code.startsWith('Digit')) return code.slice(5);
      const m = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Space', ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift', ControlLeft: 'L-Ctrl', ControlRight: 'R-Ctrl', Enter: 'Enter', Semicolon: ';', Comma: ',', Period: '.', Slash: '/', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', AltLeft: 'L-Alt', AltRight: 'R-Alt', Tab: 'Tab' };
      return m[code] || code.replace('Numpad', 'Num ');
    },
    // Ask for the next key press (used by "Change" in settings)
    capture(cb) { this.capturing = cb; },
    isDown(code) { return keys.has(code); },
    read(slot, solo) {
      const b = this.bindings[slot];
      const s = slots[slot];
      let l = keys.has(b.left), r = keys.has(b.right), j = keys.has(b.up);
      if (solo && this.soloArrows && slot === 0) { l = l || keys.has('ArrowLeft'); r = r || keys.has('ArrowRight'); j = j || keys.has('ArrowUp') || keys.has('Space'); }
      if (slot === 0) { l = l || touch.l; r = r || touch.r; j = j || touch.j; }
      if (l && !r) s.lastDir = -1; else if (r && !l) s.lastDir = 1;
      let dash = 0;
      if (s.dash) { dash = s.dash; s.dash = 0; }
      if (slot === 0 && touch.dash) { dash = l ? -1 : r ? 1 : s.lastDir; touch.dash = 0; }
      let pw = 0;
      if (s.pw) { pw = 1; s.pw = 0; }
      if (slot === 0 && touch.pw) { pw = 1; touch.pw = 0; }
      // secret combo: hold LEFT + RIGHT + DASH together, then jump = 6 jumps in a row
      const c = l && r && (keys.has(b.dash) || (solo && this.soloArrows && slot === 0 && keys.has('ArrowDown')));
      if (c) dash = 0; // holding the combo never dashes
      return { l, r, j, dash, pw, c };
    },
    clear() { keys.clear(); },
  });

  function slotOf(code, solo) {
    const out = [];
    Input.bindings.forEach((b, i) => { for (const k of ['up', 'left', 'right', 'dash', 'power']) if (b[k] === code) out.push([i, k]); });
    if (solo && Input.soloArrows) { const m = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'dash', Space: 'up', ShiftRight: 'power', ShiftLeft: 'power' }; if (m[code]) out.push([0, m[code]]); }
    return out;
  }

  window.addEventListener('keydown', (e) => {
    if (Input.capturing) {
      e.preventDefault(); e.stopImmediatePropagation(); // the key is being picked: it must not also pause/unpause
      if (e.code === 'Escape') { const cb = Input.capturing; Input.capturing = null; cb(null); return; }
      const cb = Input.capturing; Input.capturing = null; cb(e.code); return;
    }
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    const now = performance.now();
    for (const [slot, act] of slotOf(e.code, Input.solo)) {
      const s = slots[slot];
      if (act === 'left' || act === 'right') {
        const dir = act === 'left' ? -1 : 1;
        if (s.lastTap.dir === dir && now - s.lastTap.t < 260) { s.dash = dir; s.lastTap.t = 0; }
        else s.lastTap = { dir, t: now };
      } else if (act === 'power') { s.pw = 1;
      } else if (act === 'dash') {
        const b = Input.bindings[slot];
        const l = keys.has(b.left), r = keys.has(b.right);
        s.dash = l && !r ? -1 : r && !l ? 1 : s.lastDir;
      }
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  // ---- touch buttons (phones & tablets)
  Input.setupTouch = function (root) {
    const bind = (el, key) => {
      const on = (ev) => { ev.preventDefault(); if (key === 'dash' || key === 'pw') touch[key] = 1; else touch[key] = true; el.classList.add('on'); TR.sfx.unlock(); };
      const off = (ev) => { ev.preventDefault(); if (key !== 'dash' && key !== 'pw') touch[key] = false; el.classList.remove('on'); };
      el.addEventListener('touchstart', on, { passive: false }); el.addEventListener('touchend', off, { passive: false }); el.addEventListener('touchcancel', off, { passive: false });
      el.addEventListener('mousedown', on); el.addEventListener('mouseup', off); el.addEventListener('mouseleave', off);
    };
    root.querySelectorAll('[data-touch]').forEach((el) => bind(el, el.dataset.touch));
  };
  Input.isTouch = () => 'ontouchstart' in window || navigator.maxTouchPoints > 0;
})();
