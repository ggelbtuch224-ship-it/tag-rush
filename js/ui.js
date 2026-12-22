// ===== Tag Rush — menus & screens =====
(function () {
  const TR = window.TR;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const A = () => TR.account;
  const P = () => TR.account.profile;

  const UI = (TR.ui = {
    screen: 'home',
    setup: Object.assign({ mode: 'classic', map: 'meadow', locals: 1, bots: 3, diff: 'medium', time: 120, round: 30, powers: 'on', boxes: 'on', team: '', p2: { name: 'Player 2', skin: 'blue' }, p3: { name: 'Player 3', skin: 'green' }, p4: { name: 'Player 4', skin: 'orange' } }, TR.store.get('setup', {})),
    lobby: Object.assign({ mode: 'classic', map: 'random', bots: 2, diff: 'medium', time: 120, round: 30, powers: 'on', boxes: 'on' }, TR.store.get('lobby', {})),
  });

  if (!UI.setup.p4) UI.setup.p4 = { name: 'Player 4', skin: 'orange' };
  const localPs = (i) => [null, UI.setup.p2, UI.setup.p3, UI.setup.p4][i];

  UI.toast = function (msg, ms) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(UI.toastT); UI.toastT = setTimeout(() => t.classList.remove('show'), ms || 2600);
  };
  UI.go = function (name) {
    TR.sfx.play('click');
    if (UI.screen === 'online' && name !== 'online' && TR.app.party && !TR.app.session) { /* stay in party while browsing */ }
    if (A().admin && name !== 'admin') name = 'admin'; // the admin account can't play
    if (!A().admin && name === 'admin') name = 'home';
    UI.screen = name;
    document.body.classList.toggle('admin-mode', !!A().admin);
    $$('.screen').forEach((s) => s.classList.add('hidden'));
    const el = $('#screen-' + name); if (el) el.classList.remove('hidden');
    $('#topbar').classList.remove('hidden');
    if (name === 'setup') UI.renderSetup();
    if (name === 'shop') UI.renderShop();
    if (name === 'profile') UI.renderProfile();
    if (name === 'leaderboard') UI.renderLeaderboard();
    if (name === 'settings') UI.renderSettings();
    if (name === 'online') UI.renderOnline();
    if (name === 'home') UI.renderHome();
    if (name === 'admin') UI.renderAdmin();
  };
  UI.hideAll = function () { $$('.screen').forEach((s) => s.classList.add('hidden')); $('#topbar').classList.add('hidden'); };

  // ---------- top bar ----------
  UI.refreshTop = function () {
    const p = P(); if (!p) return;
    $('#tb-coins').textContent = p.coins.toLocaleString();
    $('#tb-level').textContent = A().level();
    $('#tb-name').textContent = A().admin ? '🛡️ Admin' : A().guest ? 'Log in' : p.username;
    TR.drawPreview($('#tb-avatar'), p.skin, p.hat);
    $('#tb-sound').textContent = TR.sfx.muted ? '🔇' : '🔊';
  };
  UI.renderHome = function () {
    const p = P();
    const hint = A().guest ? `Playing as a guest. <a href="#" id="home-login">Log in or create an account</a> to keep your progress.` : `Welcome back, <b>${TR.esc(p.username)}</b>! Level ${A().level()} · ${p.stats.wins} wins`;
    const storage = A().mode === 'local' ? '<br><small>Accounts are saved on this device (cloud accounts turn on when the site runs on Netlify with its API).</small>' : '';
    $('#home-hint').innerHTML = hint + storage;
    const l = $('#home-login'); if (l) l.onclick = (e) => { e.preventDefault(); UI.openAuth('login'); };
    A().announcement().then((t) => { const el = $('#home-announce'); el.textContent = t ? '📢 ' + t : ''; el.classList.toggle('hidden', !t); });
  };
  // an admin changed my account: say so once
  UI.showGift = function () {
    const g = A().gift; if (!g || A().admin) return;
    A().gift = null;
    const bits = [];
    if (g.reset) bits.push('your progress was reset');
    if (g.coins > 0) bits.push(`+${g.coins.toLocaleString()} coins`); else if (g.coins < 0) bits.push(`${g.coins.toLocaleString()} coins`);
    if (g.xp > 0) bits.push(`+${g.xp.toLocaleString()} XP`); else if (g.xp < 0) bits.push(`${g.xp.toLocaleString()} XP`);
    if (g.items) bits.push('new items unlocked');
    if (bits.length) { UI.toast('🎁 From the admin: ' + bits.join(' · '), 4500); TR.sfx.play('buy'); }
  };

  // ---------- map thumbnails ----------
  const thumbCache = {};
  UI.mapThumb = function (map) {
    if (thumbCache[map.id]) return thumbCache[map.id];
    const th = TR.THEMES[map.theme];
    const c = document.createElement('canvas'); c.width = map.w * 2; c.height = map.h * 2;
    const g = c.getContext('2d');
    const sg = g.createLinearGradient(0, 0, 0, c.height); sg.addColorStop(0, th.sky[0]); sg.addColorStop(1, th.sky[1]); g.fillStyle = sg; g.fillRect(0, 0, c.width, c.height);
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      const t = map.tiles[y * map.w + x];
      if (t === 1) { g.fillStyle = (y > 0 && map.tiles[(y - 1) * map.w + x] === 0) ? th.top : th.body; g.fillRect(x * 2, y * 2, 2, 2); }
      else if (t === 2) { g.fillStyle = th.minip; g.fillRect(x * 2, y * 2, 2, 1.5); }
      else if (t === 3) { g.fillStyle = '#ff2fb0'; g.fillRect(x * 2, y * 2, 2, 2); }
    }
    return (thumbCache[map.id] = c);
  };
  function thumbCanvas(map) { const src = UI.mapThumb(map); const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return c; }

  // ---------- local setup ----------
  const MODE_ICONS = { classic: '🏃', knockout: '💥', freeze: '❄️' };
  function segBind(sel, value, cb) {
    $$(sel + ' button').forEach((b) => { b.classList.toggle('on', b.dataset.v === String(value)); b.onclick = () => { TR.sfx.play('click'); cb(b.dataset.v); }; });
  }
  UI.renderSetup = function () {
    const s = UI.setup;
    const modes = $('#setup-modes'); modes.innerHTML = '';
    for (const k in TR.MODES) {
      const b = document.createElement('button'); b.className = 'mode-card' + (s.mode === k ? ' on' : '');
      b.innerHTML = `<span class="ico">${MODE_ICONS[k]}</span><b>${TR.MODES[k].name}</b><small>${TR.MODES[k].desc}</small>`;
      b.onclick = () => { s.mode = k; UI.renderSetup(); TR.sfx.play('click'); };
      modes.appendChild(b);
    }
    const maps = $('#setup-maps'); maps.innerHTML = '';
    for (const m of TR.MAPS.concat([{ id: 'random', name: 'Random', random: true }])) {
      const b = document.createElement('button'); b.className = 'map-card' + (s.map === m.id ? ' on' : '') + (m.random ? ' random' : '');
      b.appendChild(thumbCanvas(m.random ? TR.MAPS[0] : m));
      const sp = document.createElement('span'); sp.textContent = m.small ? '⚔️ ' + m.name + ' (small)' : m.name; b.appendChild(sp);
      b.title = m.desc || 'A surprise map';
      b.onclick = () => { s.map = m.id; UI.renderSetup(); TR.sfx.play('click'); };
      maps.appendChild(b);
    }
    segBind('#setup-locals', s.locals, (v) => { s.locals = +v; UI.renderSetup(); });
    segBind('#setup-diff', s.diff, (v) => { s.diff = v; UI.renderSetup(); });
    segBind('#setup-time', s.time, (v) => { s.time = +v; UI.renderSetup(); });
    segBind('#setup-round', s.round || 30, (v) => { s.round = +v; UI.renderSetup(); }); // Knockout: how long each round is
    $('#setup-round-wrap').classList.toggle('hidden', s.mode !== 'knockout');
    $('#setup-time-wrap').classList.toggle('hidden', s.mode === 'knockout');
    segBind('#setup-powers', s.powers || 'on', (v) => { s.powers = v; UI.renderSetup(); });
    segBind('#setup-boxes', s.boxes || 'on', (v) => { s.boxes = v; UI.renderSetup(); });
    segBind('#setup-team', s.team, (v) => { s.team = v; UI.renderSetup(); });
    $('#setup-team-wrap').classList.toggle('hidden', s.mode !== 'freeze');
    $('#bots-count').textContent = s.bots;
    $('#bots-minus').onclick = () => { s.bots = Math.max(0, s.bots - 1); UI.renderSetup(); };
    $('#bots-plus').onclick = () => { s.bots = Math.min(11, s.bots + 1); UI.renderSetup(); };
    // local player rows
    const list = $('#setup-local-list'); list.innerHTML = '';
    const B = TR.input.bindings;
    for (let i = 0; i < s.locals; i++) {
      const row = document.createElement('div'); row.className = 'local-row';
      const cv = document.createElement('canvas'); cv.width = 80; cv.height = 80;
      const keys = `${TR.input.keyName(B[i].up)} ${TR.input.keyName(B[i].left)} ${TR.input.keyName(B[i].right)}`;
      if (i === 0) {
        TR.drawPreview(cv, P().skin, P().hat);
        row.appendChild(cv);
        const n = document.createElement('div'); n.style.flex = '1'; n.innerHTML = `<b>${TR.esc(P().username)}</b> <small style="color:var(--muted)">(you)</small>`; row.appendChild(n);
      } else {
        const ps = localPs(i);
        TR.drawPreview(cv, ps.skin, 'none');
        cv.title = 'Click to change colour'; cv.style.cursor = 'pointer';
        cv.onclick = () => { const free = TR.SKINS.filter((k) => k.price === 0); const idx = free.findIndex((k) => k.id === ps.skin); ps.skin = free[(idx + 1) % free.length].id; UI.renderSetup(); };
        row.appendChild(cv);
        const inp = document.createElement('input'); inp.value = ps.name; inp.maxLength = 14; inp.oninput = () => { ps.name = inp.value.replace(/[^\w \-]/g, '') || 'Player ' + (i + 1); };
        row.appendChild(inp);
      }
      const k = document.createElement('span'); k.className = 'keys'; k.textContent = keys + (i === 0 && s.locals === 1 ? ' / arrows' : '') + ` · power: ${TR.input.keyName(B[i].power)}`;
      row.appendChild(k);
      if (i === 0) row.appendChild(UI.powerButton(P().power, (id) => { TR.account.setPower(id); UI.renderSetup(); }, 'You'));
      else { const ps = localPs(i); row.appendChild(UI.powerButton(ps.power || 'double', (id) => { ps.power = id; TR.store.set('setup', s); UI.renderSetup(); }, ps.name)); }
      list.appendChild(row);
    }
    const total = s.locals + s.bots;
    let note = '';
    if (s.mode === 'freeze') {
      const need = Math.max(7, total), reds = TR.freezeReds(need);
      note = `Freeze Tag: Red tags Blue to freeze them; a Blue teammate's touch unfreezes. Red wins by freezing everyone, Blue wins when time runs out. ${need > total ? `${need - total} extra bot${need - total > 1 ? 's' : ''} will join. ` : ''}Teams: ${reds} Red taggers vs ${need - reds} Blue runners.`;
    } else if (total < 2) note = 'You need at least 2 players — 1 bot will join.';
    else note = `${total} players. ${s.locals > 1 ? 'Everyone shares one big screen — the camera zooms out as you spread apart.' : ''}`;
    if (s.diff === 'impossible' && s.bots > 0) note += ' 💀 Impossible bots are faster than you, team up against you and dodge tags with a lightning reflex. Almost nobody wins!';
    $('#setup-note').textContent = note;
    $('#setup-start').onclick = () => { TR.store.set('setup', s); TR.app.startLocal(s); };
  };

  // ---------- shop ----------
  let shopTab = 'skins', shopSel = null;
  UI.renderShop = function () {
    const p = P();
    $('#shop-coins').textContent = p.coins.toLocaleString();
    $$('#shop-tabs button').forEach((b) => { b.classList.toggle('on', b.dataset.v === shopTab); b.onclick = () => { shopTab = b.dataset.v; shopSel = null; UI.renderShop(); TR.sfx.play('click'); }; });
    const list = { skins: TR.SKINS, hats: TR.HATS, trails: TR.TRAILS }[shopTab];
    const key = { skins: 'skin', hats: 'hat', trails: 'trail' }[shopTab];
    if (!shopSel) shopSel = list.find((i) => i.id === p[key]) || list[0];
    const grid = $('#shop-grid'); grid.innerHTML = '';
    for (const item of list) {
      const owned = A().owns(shopTab, item.id), eq = p[key] === item.id;
      const b = document.createElement('button');
      b.className = 'item' + (owned ? ' owned' : ' locked') + (eq ? ' eq' : '') + (shopSel.id === item.id ? ' sel' : '');
      const cv = document.createElement('canvas'); cv.width = 160; cv.height = 160;
      if (shopTab === 'skins') TR.drawPreview(cv, item.id, 'none');
      else if (shopTab === 'hats') TR.drawPreview(cv, p.skin, item.id);
      else drawTrailIcon(cv, item.id);
      b.appendChild(cv);
      const rar = TR.rarity(item.price);
      if (item.price > 0) b.insertAdjacentHTML('beforeend', `<span class="rar" style="background:${rar.col}">${rar.name}</span>`);
      if (item.price >= 4500) b.classList.add('mythic'); else if (item.price >= 2000) b.classList.add('legend');
      b.insertAdjacentHTML('beforeend', `<div class="nm">${TR.esc(item.name)}</div><div class="pr">${owned ? 'Owned' : `<span class="coin-icon"></span>${item.price.toLocaleString()}`}</div>`);
      b.onclick = () => { shopSel = item; UI.renderShop(); TR.sfx.play('click'); };
      grid.appendChild(b);
    }
    // preview + action
    const prev = $('#shop-preview');
    const sk = shopTab === 'skins' ? shopSel.id : p.skin, ht = shopTab === 'hats' ? shopSel.id : p.hat;
    TR.drawPreview(prev, sk, ht);
    $('#shop-sel-name').textContent = shopSel.name;
    const btn = $('#shop-action');
    const owned = A().owns(shopTab, shopSel.id), eq = p[key] === shopSel.id;
    btn.className = 'btn big ' + (owned ? (eq ? '' : 'play') : 'gold');
    btn.disabled = eq || (!owned && p.coins < shopSel.price);
    btn.innerHTML = eq ? 'Equipped ✓' : owned ? 'Equip' : (p.coins < shopSel.price ? `Need ${shopSel.price.toLocaleString()}` : `Buy for ${shopSel.price.toLocaleString()}`);
    btn.onclick = () => {
      if (!owned) { if (A().buy(shopTab, shopSel)) { TR.sfx.play('buy'); UI.toast(`Unlocked ${shopSel.name}!`); A().equip(shopTab, shopSel.id); } }
      else A().equip(shopTab, shopSel.id);
      UI.renderShop();
    };
  };
  // keep the moving skins and hats moving in the shop grid
  function animateShopGrid() {
    if (shopTab === 'trails') return;
    const list = shopTab === 'skins' ? TR.SKINS : TR.HATS;
    $$('#shop-grid .item canvas').forEach((cv, i) => { const it = list[i]; if (!it) return; if (shopTab === 'skins') TR.drawPreview(cv, it.id, 'none'); else TR.drawPreview(cv, P().skin, it.id); });
  }
  function drawTrailIcon(cv, id) {
    const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
    const cols = { none: ['#555'], dust: ['#d8cbb0'], sparkle: ['#fff7a8'], bubbles: ['#a0dcff'], hearts: ['#ff5d8f'], notes: ['#c77dff'], fire: ['#ff7a1a', '#ffd23f'], stars: ['#ffe066'], lightning: ['#9fe8ff'], rainbow: ['#ff4757', '#ffa502', '#ffd23f', '#2ed573', '#2e86de', '#a55eea'], snow: ['#e6f7ff'], petals: ['#ffb7d5', '#ffffff'], slime: ['#7dff3a', '#3ccf00'], cash: ['#ffd84a', '#5be37d'], cosmic: ['#9b6bff', '#5f8bff', '#ff7ae6'] }[id] || ['#fff'];
    const sym = { hearts: '♥', notes: '♪', stars: '★', sparkle: '✦', lightning: '⚡', bubbles: '○', snow: '❄', petals: '✿', cash: '$', cosmic: '✦' }[id];
    if (id === 'none') { g.strokeStyle = '#888'; g.lineWidth = 8; g.beginPath(); g.arc(80, 80, 40, 0, 6.3); g.moveTo(52, 108); g.lineTo(108, 52); g.stroke(); return; }
    for (let i = 0; i < 9; i++) {
      const x = 20 + i * 14, y = 80 + Math.sin(i * 0.9) * 22, s = 4 + i * 2;
      g.fillStyle = cols[i % cols.length]; g.globalAlpha = 0.3 + i * 0.08;
      if (sym) { g.font = `${s * 2.4}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sym, x, y); }
      else { g.beginPath(); g.arc(x, y, s, 0, 6.3); g.fill(); }
    }
    g.globalAlpha = 1;
  }

  // ---------- profile ----------
  UI.renderProfile = function () {
    const p = P(), lv = A().level();
    TR.drawPreview($('#profile-avatar'), p.skin, p.hat);
    $('#profile-name').textContent = p.username;
    $('#profile-sub').textContent = A().guest ? 'Guest — progress is saved on this device only' : `Level ${lv} · ${A().mode === 'cloud' ? 'Cloud account' : 'Saved on this device'}`;
    const a = TR.levelXp(lv), b = TR.levelXp(lv + 1);
    $('#profile-xp').style.width = Math.round(((p.xp - a) / (b - a)) * 100) + '%';
    $('#profile-xptext').textContent = `${p.xp - a} / ${b - a} XP to level ${lv + 1}`;
    const s = p.stats;
    const st = [['Games', s.games], ['Wins', s.wins], ['Win rate', s.games ? Math.round((s.wins / s.games) * 100) + '%' : '—'], ['Tags', s.tags], ['Freezes', s.freezes], ['Rescues', s.rescues], ['Best win streak', s.bestStreak], ['Time as IT', TR.fmtTime(s.itTime)], ['Coins earned', s.coinsEarned], ['Items owned', p.owned.skins.length + p.owned.hats.length + p.owned.trails.length]];
    $('#profile-stats').innerHTML = st.map(([k, v]) => `<div class="stat"><b>${v}</b><span>${k}</span></div>`).join('');
    const act = $('#profile-actions'); act.innerHTML = '';
    const mk = (txt, cls, fn) => { const b = document.createElement('button'); b.className = 'btn ' + cls; b.textContent = txt; b.onclick = fn; act.appendChild(b); };
    if (A().guest) { mk('Log in', 'online', () => UI.openAuth('login')); mk('Create account', 'play', () => UI.openAuth('register')); }
    else mk('Log out', 'danger', () => { A().logout(); UI.toast('Logged out'); UI.renderProfile(); });
    mk('Customize in Shop', '', () => UI.go('shop'));
  };

  // ---------- leaderboard ----------
  let lbTab = 'wins';
  UI.renderLeaderboard = async function () {
    $$('#lb-tabs button').forEach((b) => { b.classList.toggle('on', b.dataset.v === lbTab); b.onclick = () => { lbTab = b.dataset.v; UI.renderLeaderboard(); }; });
    $('#lb-note').textContent = A().mode === 'cloud' ? 'Top players everywhere.' : 'Players with accounts on this device. (Online leaderboard turns on when the site runs on Netlify with its API.)';
    const box = $('#lb-list'); box.innerHTML = '<p class="note">Loading…</p>';
    let rows = [];
    try { rows = await A().leaderboard(); } catch (e) { box.innerHTML = `<p class="error">${TR.esc(e.message)}</p>`; return; }
    rows.sort((a, b) => (b[lbTab] || 0) - (a[lbTab] || 0) || b.xp - a.xp);
    box.innerHTML = '';
    if (!rows.length) { box.innerHTML = '<p class="note">No players yet — play a match!</p>'; return; }
    rows.slice(0, 100).forEach((r, i) => {
      const row = document.createElement('div'); row.className = 'lb-row' + (r.username === P().username ? ' me' : '');
      const medal = ['🥇', '🥈', '🥉'][i] || '#' + (i + 1);
      const cv = document.createElement('canvas'); cv.width = 72; cv.height = 72; TR.drawPreview(cv, r.skin, r.hat);
      row.innerHTML = `<div class="rk">${medal}</div>`;
      row.appendChild(cv);
      row.insertAdjacentHTML('beforeend', `<div>${TR.esc(r.username)} <small>Lv ${r.level} · ${r.games} games</small></div><div class="val">${(r[lbTab] || 0).toLocaleString()}</div>`);
      box.appendChild(row);
    });
  };

  // ---------- power picker ----------
  UI.pickPower = function (current, who, cb) {
    const modal = $('#modal-power'), grid = $('#power-grid'); grid.innerHTML = '';
    $('#power-title').textContent = who ? `${who}: choose a power` : 'Choose your power';
    for (const id of TR.ABILITY_IDS) {
      const a = TR.ABILITIES[id];
      const b = document.createElement('button'); b.className = 'power-card' + (id === current ? ' on' : '');
      b.innerHTML = `<span class="pi">${a.icon}</span><b>${a.name}</b><small>${a.desc}</small><span class="cd">${a.once ? '☝ once per game' : `⏱ recharges in ${a.cd}s`}</span>`;
      b.onclick = () => { modal.classList.add('hidden'); TR.sfx.play('click'); cb(id); };
      grid.appendChild(b);
    }
    $('#power-close').onclick = () => modal.classList.add('hidden');
    modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
    modal.classList.remove('hidden');
  };
  UI.powerButton = function (id, onPick, who) {
    const a = TR.ABILITIES[id] || TR.ABILITIES.double;
    const b = document.createElement('button'); b.className = 'power-btn'; b.title = 'Change power';
    b.innerHTML = `<span class="pi">${a.icon}</span>${a.name} ▾`;
    b.onclick = () => UI.pickPower(id, who, onPick);
    return b;
  };

  // ---------- settings / controls ----------
  // the controls table (used on the Controls screen and in the pause menu)
  UI.renderControls = function (tbl, onChange) {
    tbl.innerHTML = '';
    const I = TR.input, B = I.bindings;
    tbl.insertAdjacentHTML('beforeend', '<div></div><div class="hd">Jump / Up</div><div class="hd">Left</div><div class="hd">Right</div><div class="hd">Dash</div><div class="hd">Power</div><div></div>');
    B.forEach((b, i) => {
      tbl.insertAdjacentHTML('beforeend', `<div class="pl">Player ${i + 1}</div>` + ['up', 'left', 'right', 'dash', 'power'].map((k) => `<div class="key">${I.keyName(b[k])}</div>`).join(''));
      const btn = document.createElement('button'); btn.className = 'btn small chg'; btn.textContent = 'Change';
      btn.onclick = () => UI.rebind(i, onChange);
      tbl.appendChild(btn);
      // one-click key sets: W A D, I J L, Arrows, T F H (if another player has them, you swap)
      const pr = document.createElement('div'); pr.className = 'presets';
      pr.insertAdjacentHTML('beforeend', '<span>Switch to:</span>');
      const cur = I.presetOf(i);
      for (const p of I.PRESETS) {
        const pb = document.createElement('button'); pb.className = 'preset' + (cur === p.id ? ' on' : ''); pb.textContent = p.name;
        pb.onclick = () => {
          if (cur === p.id) return;
          const other = I.usePreset(i, p.id); TR.sfx.play('click');
          UI.toast(other >= 0 ? `Player ${i + 1} now uses ${p.name} (swapped with Player ${other + 1})` : `Player ${i + 1} now uses ${p.name}`);
          onChange();
        };
        pr.appendChild(pb);
      }
      tbl.appendChild(pr);
    });
  };
  UI.renderSettings = function () {
    UI.renderControls($('#controls-table'), UI.renderSettings);
    $('#controls-reset').onclick = () => { TR.input.reset(); UI.renderSettings(); UI.toast('Controls reset'); };
    const vol = $('#set-volume'); vol.value = TR.sfx.volume; vol.oninput = () => TR.sfx.setVolume(+vol.value);
    const mus = $('#set-music'); mus.checked = !TR.sfx.musicMuted; mus.onchange = () => TR.sfx.setMusicMuted(!mus.checked);
  };
  // Settings inside the pause menu (during a match)
  UI.renderPauseSettings = function () {
    const redo = () => { UI.renderPauseSettings(); if (TR.app.refreshKeys) TR.app.refreshKeys(); };
    UI.renderControls($('#pause-controls'), redo);
    const vol = $('#pause-volume'); vol.value = TR.sfx.volume; vol.oninput = () => TR.sfx.setVolume(+vol.value);
    const mus = $('#pause-music'); mus.checked = !TR.sfx.musicMuted; mus.onchange = () => TR.sfx.setMusicMuted(!mus.checked);
  };
  UI.rebind = function (slot, onDone) {
    const steps = [['up', 'JUMP / UP'], ['left', 'LEFT'], ['right', 'RIGHT'], ['dash', 'DASH (optional — Esc to keep)'], ['power', 'POWER (Esc to keep)']];
    const nb = Object.assign({}, TR.input.bindings[slot]);
    let i = 0;
    const modal = $('#modal-key');
    const ask = () => {
      if (i >= steps.length) {
        TR.input.bindings[slot] = nb; TR.input.save(); modal.classList.add('hidden'); (onDone || UI.renderSettings)(); UI.toast(`Player ${slot + 1} controls saved`); return;
      }
      $('#key-title').textContent = `Player ${slot + 1}: press a key for ${steps[i][1]}`;
      $('#key-sub').textContent = `Step ${i + 1} of ${steps.length}`;
      modal.classList.remove('hidden');
      TR.input.capture((code) => {
        if (code === null) { if (steps[i][0] === 'dash' || steps[i][0] === 'power') { i++; ask(); return; } modal.classList.add('hidden'); UI.toast('Cancelled'); return; }
        // don't allow one key twice for the same player
        for (const k in nb) if (nb[k] === code && k !== steps[i][0]) nb[k] = '';
        nb[steps[i][0]] = code; TR.sfx.play('click'); i++; ask();
      });
    };
    ask();
  };

  // ---------- admin ----------
  let adminRows = [];
  UI.renderAdmin = async function () {
    const cloud = A().mode === 'cloud';
    $('#admin-where').textContent = cloud ? 'You are changing the real accounts of every player on this site.' : 'This copy of the game has no account server, so you can only change accounts saved on this device.';
    $('#admin-logout').onclick = () => { A().logout(); UI.toast('Logged out of admin'); UI.go('home'); };
    $('#admin-reload').onclick = () => UI.renderAdmin();
    $('#admin-find').oninput = () => drawAdminList();
    $('#admin-all-go').onclick = async () => {
      const n = Math.floor(+$('#admin-all-amt').value || 0); if (!n) return;
      if (!confirm(`Give ${n.toLocaleString()} coins to EVERY player?`)) return;
      try { const r = await TR.admin.giveAll(n); UI.toast(`Gave ${n.toLocaleString()} coins to ${r.count} players`); UI.renderAdmin(); } catch (e) { UI.toast('⚠️ ' + e.message); }
    };
    A().announcement().then((t) => { $('#admin-ann').value = t; });
    $('#admin-ann-go').onclick = async () => { try { await TR.admin.announce($('#admin-ann').value); UI.toast('Announcement posted'); } catch (e) { UI.toast('⚠️ ' + e.message); } };
    $('#admin-ann-clear').onclick = async () => { $('#admin-ann').value = ''; try { await TR.admin.announce(''); UI.toast('Announcement removed'); } catch (e) { UI.toast('⚠️ ' + e.message); } };
    $('#admin-list').innerHTML = '<p class="note">Loading players…</p>';
    try { adminRows = await TR.admin.players(); } catch (e) { $('#admin-list').innerHTML = `<p class="error">${TR.esc(e.message)}</p>`; return; }
    drawAdminList();
  };
  function drawAdminList() {
    const box = $('#admin-list'); box.innerHTML = '';
    const q = $('#admin-find').value.trim().toLowerCase();
    const rows = adminRows.filter((r) => !q || r.username.toLowerCase().includes(q)).sort((a, b) => a.username.localeCompare(b.username));
    if (!rows.length) { box.innerHTML = `<p class="note">${adminRows.length ? 'No player matches that name.' : 'No player accounts yet.'}</p>`; return; }
    for (const r of rows) {
      const d = document.createElement('div'); d.className = 'admin-row';
      const cv = document.createElement('canvas'); cv.width = 72; cv.height = 72; TR.drawPreview(cv, r.skin, r.hat);
      d.appendChild(cv);
      d.insertAdjacentHTML('beforeend', `<div class="who"><b>${TR.esc(r.username)}</b><small>Lv ${r.level} · ${r.wins} wins · ${r.games} games · ${r.items} items</small></div><div class="bal"><span class="coin-icon"></span>${(r.coins || 0).toLocaleString()}</div>`);
      const acts = document.createElement('div'); acts.className = 'acts';
      const amt = document.createElement('input'); amt.type = 'number'; amt.value = 500; amt.step = 50; amt.title = 'Amount';
      acts.appendChild(amt);
      const run = async (action, amount, msg, ask) => {
        if (ask && !confirm(ask)) return;
        try {
          const res = await TR.admin.edit(r.username, action, amount);
          if (res.deleted) adminRows = adminRows.filter((x) => x !== r); else if (res.player) Object.assign(r, res.player);
          UI.toast(msg); drawAdminList();
        } catch (e) { UI.toast('⚠️ ' + e.message); }
      };
      const mk = (txt, cls, fn, title) => { const b = document.createElement('button'); b.className = 'btn small ' + cls; b.textContent = txt; b.title = title || ''; b.onclick = fn; acts.appendChild(b); };
      const n = () => Math.abs(Math.floor(+amt.value || 0));
      mk('+ Coins', 'gold', () => n() && run('coins', n(), `Gave ${n().toLocaleString()} coins to ${r.username}`), 'Give this many coins');
      mk('− Coins', '', () => n() && run('coins', -n(), `Took ${n().toLocaleString()} coins from ${r.username}`), 'Take this many coins away');
      mk('+ XP', 'online', () => n() && run('xp', n(), `Gave ${n().toLocaleString()} XP to ${r.username}`), 'Give this much XP (levels them up)');
      mk('🔓 Unlock all', 'play', () => run('unlock', 0, `Unlocked every item for ${r.username}`), 'Give them every skin, hat and trail');
      mk('↺ Reset', '', () => run('reset', 0, `Reset ${r.username}`, `Reset ${r.username}? Their coins, items, level and stats go back to the start.`), 'Start their progress over');
      mk('🗑 Delete', 'danger', () => run('delete', 0, `Deleted ${r.username}`, `Delete the account ${r.username}? This can't be undone.`), 'Delete this account');
      d.appendChild(acts);
      box.appendChild(d);
    }
  }

  // ---------- auth ----------
  let authMode = 'login';
  UI.openAuth = function (mode) {
    authMode = mode || 'login';
    $('#modal-auth').classList.remove('hidden');
    $('#auth-error').textContent = '';
    UI.renderAuth();
    setTimeout(() => $('#auth-user').focus(), 50);
  };
  UI.renderAuth = function () {
    $$('#auth-tabs button').forEach((b) => { b.classList.toggle('on', b.dataset.v === authMode); b.onclick = () => { authMode = b.dataset.v; UI.renderAuth(); }; });
    $('#auth-title').textContent = authMode === 'login' ? 'Log in' : 'Create account';
    $('#auth-submit').textContent = authMode === 'login' ? 'Log in' : 'Create account';
    $('#auth-pass').autocomplete = authMode === 'login' ? 'current-password' : 'new-password';
    $('#auth-note').innerHTML = authMode === 'register'
      ? 'Just a username and password — no email needed.' + (A().guest && P().stats.games ? '<br>Your guest progress (coins, items, stats) moves into the new account.' : '')
      : (A().mode === 'local' ? 'Accounts on this site are saved on this device.' : '');
  };
  function wireAuth() {
    $('#auth-close').onclick = () => $('#modal-auth').classList.add('hidden');
    $('#auth-form').onsubmit = async (e) => {
      e.preventDefault();
      const u = $('#auth-user').value, pw = $('#auth-pass').value;
      $('#auth-error').textContent = ''; $('#auth-submit').disabled = true;
      try {
        if (authMode === 'login') await A().login(u, pw); else await A().register(u, pw);
        $('#modal-auth').classList.add('hidden'); $('#auth-pass').value = '';
        if (A().admin) { UI.toast('🛡️ Logged in as admin'); UI.go('admin'); }
        else { UI.toast(authMode === 'login' ? `Welcome back, ${P().username}!` : `Account created — welcome, ${P().username}!`); UI.showGift(); if (UI.screen) UI.go(UI.screen); }
      } catch (err) { $('#auth-error').textContent = err.message; }
      $('#auth-submit').disabled = false;
    };
  }

  // ---------- online ----------
  UI.renderOnline = function () {
    const app = TR.app, party = app.party;
    $('#online-start').classList.toggle('hidden', !!(party && party.code));
    $('#online-lobby').classList.toggle('hidden', !(party && party.code));
    if (!party || !party.code) {
      $('#party-create').onclick = () => app.createParty();
      $('#party-join').onclick = () => app.joinParty($('#party-code').value);
      $('#party-code').onkeydown = (e) => { if (e.key === 'Enter') app.joinParty($('#party-code').value); };
      return;
    }
    UI.renderLobby();
  };
  UI.renderLobby = function () {
    const app = TR.app, party = app.party; if (!party) return;
    $('#lobby-code').textContent = party.code;
    $('#lobby-copy').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(party.code).then(() => UI.toast('Code copied!')); };
    const mem = $('#lobby-members'); mem.innerHTML = '';
    for (const m of party.members) {
      const d = document.createElement('div'); d.className = 'member';
      const cv = document.createElement('canvas'); cv.width = 72; cv.height = 72; TR.drawPreview(cv, m.skin, m.hat);
      d.appendChild(cv); d.insertAdjacentHTML('beforeend', `<span>${TR.esc(m.name)}${m.id === party.myId ? ' (you)' : ''}</span>${m.host ? '<small>HOST</small>' : ''}${m.guest ? '<small class="guest-tag">GUEST</small>' : ''}`);
      if (party.isHost && m.guest) { // the host can name players who aren't logged in
        const b = document.createElement('button'); b.className = 'btn small rename-btn'; b.textContent = '✏️ Name'; b.title = 'Give this guest a name';
        b.onclick = () => {
          const inp = document.createElement('input'); inp.className = 'rename-input'; inp.maxLength = 16; inp.value = m.name; inp.placeholder = 'New name';
          let done = false;
          const save = (ok) => { if (done) return; done = true; const v = inp.value.trim(); if (ok && v && v !== m.name) { party.rename(m.id, v); UI.toast('Renamed to ' + m.name); } UI.renderLobby(); };
          inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') save(true); else if (e.key === 'Escape') save(false); };
          inp.onblur = () => save(true);
          b.replaceWith(inp); inp.focus(); inp.select();
        };
        d.appendChild(b);
      }
      mem.appendChild(d);
    }
    $('#lobby-count').textContent = `(${party.members.length})`;
    const lp = $('#lobby-power'); lp.innerHTML = '';
    lp.appendChild(UI.powerButton(P().power, (id) => {
      TR.account.setPower(id);
      if (party.isHost) { const m = party.members.find((x) => x.id === 'h'); if (m) m.power = id; party.broadcastLobby && party.broadcastLobby(); }
      else party.sendUpdate({ name: P().username, skin: P().skin, hat: P().hat, trail: P().trail, power: id });
      UI.renderLobby();
    }));
    const host = party.isHost;
    $('#lobby-host-settings').classList.toggle('hidden', !host);
    $('#lobby-wait').classList.toggle('hidden', host);
    $('#lobby-leave').onclick = () => app.leaveParty();
    const L = UI.lobby;
    if (host) {
      const ms = $('#lobby-mode'); ms.innerHTML = '';
      for (const k in TR.MODES) { const b = document.createElement('button'); b.dataset.v = k; b.textContent = MODE_ICONS[k] + ' ' + TR.MODES[k].name; ms.appendChild(b); }
      const mp = $('#lobby-map'); mp.innerHTML = '';
      for (const m of TR.MAPS.concat([{ id: 'random', name: '🎲 Random' }])) { const b = document.createElement('button'); b.dataset.v = m.id; b.textContent = m.small ? '⚔️ ' + m.name : m.name; mp.appendChild(b); }
      const upd = () => { TR.store.set('lobby', L); party.setSettings(L); UI.renderLobby(); };
      segBind('#lobby-mode', L.mode, (v) => { L.mode = v; upd(); });
      segBind('#lobby-map', L.map, (v) => { L.map = v; upd(); });
      segBind('#lobby-diff', L.diff, (v) => { L.diff = v; upd(); });
      segBind('#lobby-time', L.time, (v) => { L.time = +v; upd(); });
      segBind('#lobby-round', L.round || 30, (v) => { L.round = +v; upd(); });
      $('#lobby-round-wrap').classList.toggle('hidden', L.mode !== 'knockout');
      $('#lobby-time-wrap').classList.toggle('hidden', L.mode === 'knockout');
      segBind('#lobby-powers', L.powers || 'on', (v) => { L.powers = v; upd(); });
      segBind('#lobby-boxes', L.boxes || 'on', (v) => { L.boxes = v; upd(); });
      $('#lbots-count').textContent = L.bots;
      $('#lbots-minus').onclick = () => { L.bots = Math.max(0, L.bots - 1); upd(); };
      $('#lbots-plus').onclick = () => { L.bots = Math.min(10, L.bots + 1); upd(); };
      $('#lobby-start').onclick = () => app.hostStart();
    } else {
      const s = party.settings;
      $('#lobby-wait').textContent = s ? `Waiting for the host to start… (${TR.MODES[s.mode] ? TR.MODES[s.mode].name : ''} · ${s.map === 'random' ? 'Random map' : TR.mapById(s.map).name} · ${s.bots} bots${s.mode === 'knockout' ? ' · ' + (s.round || 30) + 's rounds' : ''}${s.powers === 'off' ? ' · no powers' : ''}${s.boxes === 'off' ? ' · no boxes' : ''})` : 'Waiting for the host to start…';
    }
  };

  // ---------- results ----------
  UI.showResults = function (res, info) {
    const modal = $('#modal-results');
    modal.classList.remove('hidden');
    $('#res-title').textContent = info.title;
    $('#res-sub').textContent = info.sub || '';
    const pod = $('#res-podium'); pod.innerHTML = '';
    const winners = res.filter((r) => r.won).slice(0, 3);
    const order = winners.length >= 3 ? [winners[1], winners[0], winners[2]] : winners.length === 2 ? [winners[1], winners[0]] : winners;
    for (const r of order) {
      const place = winners.indexOf(r) + 1;
      const d = document.createElement('div'); d.className = 'pod p' + place;
      const cv = document.createElement('canvas'); cv.width = 180; cv.height = 180; TR.drawPreview(cv, r.skin, r.hat);
      d.appendChild(cv); d.insertAdjacentHTML('beforeend', `<div class="nm">${TR.esc(r.name)}</div><div class="bar">${place}</div>`);
      pod.appendChild(d);
    }
    const tbl = $('#res-table'); tbl.innerHTML = '';
    for (const r of res) {
      const d = document.createElement('div'); d.className = 'res-row' + (info.mine.includes(r.id) ? ' me' : '') + (r.won ? '' : ' lost');
      const extra = info.mode === 'freeze' ? (r.team === 'red' ? `${r.freezes} freezes` : `${r.rescues} rescues`) : `${r.tags} tags · ${r.itTime}s IT`;
      const team = r.team ? (r.team === 'red' ? '🔴 ' : '🔵 ') : '';
      d.innerHTML = `<b>${r.won ? '🏆' : '💀'}</b><span>${team}${TR.esc(r.name)}${r.kind === 'bot' ? ' <small style="color:var(--muted)">BOT</small>' : ''}</span><span>${extra}</span><span class="c">+${r.coins}</span>`;
      tbl.appendChild(d);
    }
    $('#res-reward').innerHTML = info.reward || '';
    $('#res-again').textContent = info.againText || 'Play again';
    $('#res-again').classList.toggle('hidden', !info.onAgain);
    $('#res-again').onclick = () => { modal.classList.add('hidden'); info.onAgain(); };
    $('#res-menu').textContent = info.menuText || 'Menu';
    $('#res-menu').onclick = () => { modal.classList.add('hidden'); info.onMenu(); };
  };

  UI.init = function () {
    $$('[data-go]').forEach((b) => (b.onclick = () => UI.go(b.dataset.go)));
    $('#tb-user').onclick = () => (A().admin ? UI.go('admin') : A().guest ? UI.openAuth('login') : UI.go('profile'));
    $('#tb-sound').onclick = () => { TR.sfx.setMuted(!TR.sfx.muted); UI.refreshTop(); };
    wireAuth();
    A().onChange(() => { UI.refreshTop(); if (UI.screen === 'home') UI.renderHome(); if (A().gift && !document.body.classList.contains('in-game')) UI.showGift(); });
    // check now and then for coins an admin sent (while on the menus)
    setInterval(() => { if (!document.body.classList.contains('in-game') && !A().admin) A().refresh(); }, 60 * 1000);
    // keep the little avatars animated
    setInterval(() => { if (!document.body.classList.contains('in-game')) { UI.refreshTop(); if (UI.screen === 'shop') { TR.drawPreview($('#shop-preview'), shopTab === 'skins' && shopSel ? shopSel.id : P().skin, shopTab === 'hats' && shopSel ? shopSel.id : P().hat); animateShopGrid(); } } }, 120);
  };
})();
