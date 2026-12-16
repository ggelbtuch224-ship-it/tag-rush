// ===== Tag Rush — sound effects (made with Web Audio, no files needed) =====
(function () {
  const TR = window.TR;
  let ac = null, master = null, musicGain = null, musicOn = false, musicTimer = null;
  const S = (TR.sfx = {
    muted: TR.store.get('muted', false),
    volume: TR.store.get('volume', 0.6),
    musicMuted: TR.store.get('musicMuted', false),
  });
  function ctx() {
    if (!ac) {
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
      master = ac.createGain(); master.gain.value = S.muted ? 0 : S.volume; master.connect(ac.destination);
      musicGain = ac.createGain(); musicGain.gain.value = S.musicMuted ? 0 : 0.18; musicGain.connect(master);
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  S.unlock = () => ctx();
  S.setMuted = (m) => { S.muted = m; TR.store.set('muted', m); if (master) master.gain.value = m ? 0 : S.volume; };
  S.setVolume = (v) => { S.volume = v; TR.store.set('volume', v); if (master && !S.muted) master.gain.value = v; };
  S.setMusicMuted = (m) => { S.musicMuted = m; TR.store.set('musicMuted', m); if (musicGain) musicGain.gain.value = m ? 0 : 0.18; };

  function tone(freq, dur, type, vol, slide, delay, dest) {
    const a = ctx(); if (!a) return;
    const t = a.currentTime + (delay || 0);
    const o = a.createOscillator(), g = a.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, filt, delay) {
    const a = ctx(); if (!a) return;
    const t = a.currentTime + (delay || 0);
    const len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = a.createBufferSource(); src.buffer = buf;
    const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filt || 1200;
    const g = a.createGain(); g.gain.value = vol || 0.3;
    src.connect(f); f.connect(g); g.connect(master); src.start(t);
  }
  const last = {};
  S.play = function (name, vol) {
    if (S.muted) return;
    const now = performance.now();
    if (last[name] && now - last[name] < 40) return; last[name] = now;
    const v = vol == null ? 1 : vol;
    switch (name) {
      case 'jump': tone(380, 0.12, 'square', 0.06 * v, 720); break;
      case 'djump': tone(520, 0.14, 'triangle', 0.09 * v, 1100); break;
      case 'land': noise(0.05, 0.06 * v, 600); break;
      case 'pad': tone(180, 0.3, 'sine', 0.22 * v, 900); tone(360, 0.2, 'triangle', 0.08 * v, 1400, 0.03); break;
      case 'dash': noise(0.18, 0.16 * v, 2500); tone(300, 0.15, 'sawtooth', 0.04 * v, 120); break;
      case 'tag': tone(880, 0.08, 'square', 0.16 * v); tone(660, 0.12, 'square', 0.14 * v, null, 0.07); tone(440, 0.2, 'square', 0.12 * v, 220, 0.15); break;
      case 'pickup': tone(660, 0.08, 'triangle', 0.14 * v); tone(990, 0.08, 'triangle', 0.14 * v, null, 0.07); tone(1320, 0.14, 'triangle', 0.12 * v, null, 0.14); break;
      case 'portal': tone(200, 0.35, 'sine', 0.2 * v, 1600); tone(400, 0.3, 'triangle', 0.06 * v, 2400, 0.05); break;
      case 'portalOut': tone(1400, 0.25, 'sine', 0.14 * v, 300); break;
      case 'freeze': tone(1800, 0.3, 'sine', 0.12 * v, 900); noise(0.25, 0.1 * v, 5000); break;
      case 'unfreeze': noise(0.2, 0.16 * v, 4000); tone(600, 0.15, 'triangle', 0.1 * v, 1200); break;
      case 'ice': noise(0.5, 0.2 * v, 6000); tone(2000, 0.4, 'sine', 0.08 * v, 500); break;
      case 'bolt': noise(0.35, 0.35 * v, 3000); tone(90, 0.3, 'sawtooth', 0.12 * v, 40); break;
      case 'swap': tone(300, 0.12, 'sine', 0.15 * v, 900); tone(900, 0.12, 'sine', 0.15 * v, 300, 0.12); break;
      case 'blink': tone(1200, 0.15, 'sine', 0.12 * v, 2400); break;
      case 'shield': tone(500, 0.2, 'triangle', 0.15 * v, 250); noise(0.15, 0.1 * v, 3000); break;
      case 'slime': noise(0.25, 0.2 * v, 400); tone(140, 0.25, 'sine', 0.15 * v, 60); break;
      case 'explode': noise(0.9, 0.5 * v, 900); tone(120, 0.6, 'sawtooth', 0.2 * v, 30); break;
      case 'count': tone(520, 0.15, 'square', 0.12 * v); break;
      case 'go': tone(780, 0.1, 'square', 0.14 * v); tone(1040, 0.3, 'square', 0.14 * v, null, 0.1); break;
      case 'click': tone(700, 0.04, 'square', 0.06 * v); break;
      case 'buy': tone(523, 0.1, 'triangle', 0.15); tone(659, 0.1, 'triangle', 0.15, null, 0.09); tone(784, 0.1, 'triangle', 0.15, null, 0.18); tone(1046, 0.25, 'triangle', 0.15, null, 0.27); break;
      case 'win': [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.15, null, i * 0.12)); break;
      case 'lose': [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, 'triangle', 0.15, null, i * 0.18)); break;
      case 'tick': tone(1000, 0.05, 'square', 0.07 * v); break;
    }
  };

  // Simple upbeat background loop
  const MEL = [0, 4, 7, 12, 7, 4, 2, 5, 9, 12, 9, 5, 4, 7, 11, 14, 11, 7, 5, 9, 12, 17, 12, 9];
  const BASS = [0, 0, -3, -3, -5, -5, -7, -7];
  S.startMusic = function () {
    if (musicOn) return; const a = ctx(); if (!a) return; musicOn = true;
    let step = 0;
    const beat = 0.16;
    const sched = () => {
      if (!musicOn) return;
      for (let i = 0; i < 8; i++) {
        const st = step + i, d = i * beat;
        const n = MEL[st % MEL.length];
        if (st % 2 === 0) tone(523.25 * Math.pow(2, n / 12), beat * 0.9, 'triangle', 0.08, null, d, musicGain);
        if (st % 4 === 0) tone(130.8 * Math.pow(2, BASS[Math.floor(st / 4) % BASS.length] / 12), beat * 3.5, 'sine', 0.22, null, d, musicGain);
      }
      step += 8;
      musicTimer = setTimeout(sched, beat * 8 * 1000);
    };
    sched();
  };
  S.stopMusic = function () { musicOn = false; clearTimeout(musicTimer); };
})();
