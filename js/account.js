// ===== Tag Rush — accounts, progress, shop, leaderboard =====
// Cloud mode: uses the Netlify Function at /api (accounts work on every device).
// Local mode: if /api isn't there, accounts are saved in this browser only.
(function () {
  const TR = window.TR;

  const freeSkins = TR.SKINS.filter((s) => s.price === 0).map((s) => s.id);
  function newProfile(username) {
    return {
      username, coins: 150, xp: 0, skin: 'red', hat: 'none', trail: 'dust', power: 'double',
      owned: { skins: freeSkins.slice(), hats: ['none'], trails: ['none', 'dust'] },
      stats: { games: 0, wins: 0, tags: 0, freezes: 0, rescues: 0, itTime: 0, coinsEarned: 0, bestStreak: 0, streak: 0 },
      lastDaily: '', created: Date.now(),
    };
  }
  TR.levelOf = (xp) => Math.floor(Math.sqrt(xp / 40)) + 1;
  TR.levelXp = (lv) => (lv - 1) * (lv - 1) * 40;

  async function sha(text) {
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch (e) { return String(TR.hash(text)) + String(TR.hash(text + '#')); }
  }

  // The admin account (it can't play; it manages players). Only a hash of the password is kept here.
  const ADMIN = 'ggelbtuch224';
  const ADMIN_LOCAL = 'a922f68fa0548d165834f50e3a6536eb231569ce9ba06ac1ba29aa4e0f4a0535';
  const isAdminName = (u) => String(u || '').trim().toLowerCase() === ADMIN;
  TR.isAdminName = isAdminName;

  const Acc = (TR.account = {
    admin: false,
    gift: null,
    mode: 'checking', // 'cloud' | 'local'
    token: TR.store.get('token', null),
    profile: null,
    guest: true,
    listeners: [],
    onChange(fn) { this.listeners.push(fn); },
    changed() { for (const f of this.listeners) try { f(this.profile); } catch (e) { console.error(e); } },

    async init() {
      try {
        const r = await fetch('/api/health', { cache: 'no-store' });
        const j = await r.json();
        this.mode = j && j.ok ? 'cloud' : 'local';
      } catch (e) { this.mode = 'local'; }
      // restore session
      if (this.mode === 'cloud' && this.token) {
        try {
          const p = await this.api('me');
          if (p.admin) this.admin = true;
          else { this.profile = fix(p.profile); this.guest = false; this.gift = p.gift || null; }
        } catch (e) { this.token = null; TR.store.del('token'); }
      } else if (this.mode === 'local') {
        const who = TR.store.get('session', null);
        if (who === '#admin') this.admin = true;
        const db = TR.store.get('accounts', {});
        if (who && db[who]) { this.profile = fix(db[who].profile); this.guest = false; }
      }
      if (!this.profile) { this.profile = fix(TR.store.get('guest', null) || newProfile('Guest' + Math.floor(Math.random() * 9000 + 1000))); this.guest = true; }
      if (this.admin) { this.profile = fix(newProfile('Admin')); this.guest = false; this.changed(); return; }
      this.daily();
      this.changed();
    },
    async api(path, body) {
      const r = await fetch('/api/' + path, {
        method: body ? 'POST' : 'GET',
        headers: Object.assign({ 'Content-Type': 'application/json' }, this.token ? { Authorization: 'Bearer ' + this.token } : {}),
        body: body ? JSON.stringify(body) : undefined,
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Server error (' + r.status + ')');
      return j;
    },
    validName(u) { return /^[A-Za-z0-9_]{3,16}$/.test(u); },
    async register(username, password) {
      username = (username || '').trim();
      if (!this.validName(username)) throw new Error('Username: 3-16 letters, numbers or _');
      if (isAdminName(username)) throw new Error('That username is taken');
      if (!password || password.length < 4) throw new Error('Password must be at least 4 characters');
      // carry guest progress into the new account
      const start = this.guest ? Object.assign(newProfile(username), this.profile, { username }) : newProfile(username);
      if (this.mode === 'cloud') {
        const j = await this.api('register', { username, password, profile: start });
        this.token = j.token; TR.store.set('token', j.token); this.profile = fix(j.profile);
      } else {
        const db = TR.store.get('accounts', {});
        if (Object.keys(db).some((k) => k.toLowerCase() === username.toLowerCase())) throw new Error('That username is taken');
        const salt = TR.uid();
        db[username] = { salt, hash: await sha(salt + password), profile: start };
        TR.store.set('accounts', db); TR.store.set('session', username);
        this.profile = fix(start);
      }
      this.guest = false; TR.store.del('guest');
      this.changed();
    },
    async login(username, password) {
      username = (username || '').trim();
      if (isAdminName(username)) {
        if (this.mode === 'cloud') { const j = await this.api('login', { username, password }); this.token = j.token; TR.store.set('token', j.token); }
        else { if ((await sha('tagrush-admin-7f3c:' + password)) !== ADMIN_LOCAL) throw new Error('Wrong password'); TR.store.set('session', '#admin'); }
        if (this.guest) TR.store.set('guest', this.profile);
        this.admin = true; this.guest = false; this.profile = fix(newProfile('Admin'));
        this.changed(); return;
      }
      if (this.mode === 'cloud') {
        const j = await this.api('login', { username, password });
        this.token = j.token; TR.store.set('token', j.token); this.profile = fix(j.profile);
      } else {
        const db = TR.store.get('accounts', {});
        const key = Object.keys(db).find((k) => k.toLowerCase() === username.toLowerCase());
        if (!key) throw new Error('No account with that username on this device');
        if ((await sha(db[key].salt + password)) !== db[key].hash) throw new Error('Wrong password');
        TR.store.set('session', key); this.profile = fix(db[key].profile);
      }
      this.guest = false; this.daily(); this.changed();
    },
    logout() {
      if (this.mode === 'cloud' && this.token) this.api('logout', {}).catch(() => {});
      this.token = null; TR.store.del('token'); TR.store.del('session'); this.admin = false;
      this.profile = fix(TR.store.get('guest', null) || newProfile('Guest' + Math.floor(Math.random() * 9000 + 1000)));
      this.guest = true; this.changed();
    },
    async save() {
      const p = this.profile;
      if (this.admin) return;
      if (this.guest) { TR.store.set('guest', p); return; }
      if (this.mode === 'cloud') {
        try {
          const j = await this.api('save', { profile: p });
          if (j && j.profile) { Object.assign(this.profile, fix(j.profile)); this.gift = j.gift; this.changed(); }
        } catch (e) { console.warn('save failed', e); }
      }
      else { const db = TR.store.get('accounts', {}); if (db[p.username]) { db[p.username].profile = p; TR.store.set('accounts', db); } }
    },
    // ask the server for the latest copy of my account (an admin may have given me coins)
    async refresh() {
      if (this.admin || this.guest || this.mode !== 'cloud') return;
      try { const j = await this.api('me'); if (j.profile) { Object.assign(this.profile, fix(j.profile)); if (j.gift) this.gift = j.gift; this.changed(); } } catch (e) { /* offline */ }
    },
    async announcement() {
      if (this.mode === 'cloud') { try { return (await this.api('announce')).text || ''; } catch (e) { return ''; } }
      return TR.store.get('announce', '');
    },
    daily() {
      const today = new Date().toISOString().slice(0, 10);
      if (this.profile.lastDaily !== today) {
        const first = !this.profile.lastDaily;
        this.profile.lastDaily = today;
        if (!first) { this.profile.coins += 100; this.dailyGift = true; }
        this.save();
      }
    },
    level() { return TR.levelOf(this.profile.xp); },
    // After a match
    applyResult(r, mode) {
      const p = this.profile, s = p.stats;
      const lvBefore = this.level();
      p.coins += r.coins; p.xp += r.xp;
      s.games++; s.coinsEarned += r.coins; s.tags += r.tags || 0; s.freezes += r.freezes || 0; s.rescues += r.rescues || 0; s.itTime += r.itTime || 0;
      if (r.won) { s.wins++; s.streak = (s.streak || 0) + 1; s.bestStreak = Math.max(s.bestStreak || 0, s.streak); } else s.streak = 0;
      const lvAfter = this.level();
      let bonus = 0;
      if (lvAfter > lvBefore) { bonus = 50 * (lvAfter - lvBefore); p.coins += bonus; }
      this.save(); this.changed();
      return { levelUp: lvAfter > lvBefore ? lvAfter : 0, bonus };
    },
    owns(kind, id) { return this.profile.owned[kind].includes(id); },
    buy(kind, item) {
      const p = this.profile;
      if (this.owns(kind, item.id)) return true;
      if (p.coins < item.price) return false;
      p.coins -= item.price; p.owned[kind].push(item.id);
      this.save(); this.changed(); return true;
    },
    equip(kind, id) {
      const key = { skins: 'skin', hats: 'hat', trails: 'trail' }[kind];
      if (!this.owns(kind, id)) return;
      this.profile[key] = id; this.save(); this.changed();
    },
    setPower(id) { if (!TR.ABILITIES[id]) return; this.profile.power = id; this.save(); this.changed(); },
    async leaderboard() {
      if (this.mode === 'cloud') { const j = await this.api('leaderboard'); return j.players || []; }
      const db = TR.store.get('accounts', {});
      const list = Object.values(db).map((a) => a.profile);
      if (this.guest) list.push(this.profile);
      return list.map(summary);
    },
  });

  // ---------- admin commands ----------
  // Cloud (Netlify): changes every player's account on the server.
  // This device only (GitHub Pages / no server): changes the accounts saved in this browser.
  const allItems = () => ({ skins: TR.SKINS.map((x) => x.id), hats: TR.HATS.map((x) => x.id), trails: TR.TRAILS.map((x) => x.id) });
  function localEdit(p, ch) {
    if (ch.reset) { const n = newProfile(p.username); n.created = p.created; n.lastDaily = p.lastDaily; p = n; }
    if (ch.coins) p.coins = Math.max(0, p.coins + ch.coins);
    if (ch.xp) p.xp = Math.max(0, p.xp + ch.xp);
    if (ch.items) for (const k of ['skins', 'hats', 'trails']) for (const id of ch.items[k]) if (!p.owned[k].includes(id)) p.owned[k].push(id);
    return fix(p);
  }
  const row = (p) => ({ username: p.username, coins: p.coins, xp: p.xp, level: TR.levelOf(p.xp), wins: p.stats.wins, games: p.stats.games, items: p.owned.skins.length + p.owned.hats.length + p.owned.trails.length, skin: p.skin, hat: p.hat });
  TR.admin = {
    async players() {
      if (Acc.mode === 'cloud') return (await Acc.api('admin/players')).players || [];
      const db = TR.store.get('accounts', {});
      return Object.values(db).map((a) => row(fix(a.profile)));
    },
    // action: 'coins' | 'xp' (amount can be negative), 'unlock', 'reset', 'delete'
    async edit(username, action, amount) {
      const body = { username, action, amount };
      if (action === 'unlock') body.items = allItems();
      if (Acc.mode === 'cloud') return Acc.api('admin/edit', body);
      const db = TR.store.get('accounts', {});
      const key = Object.keys(db).find((k) => k.toLowerCase() === String(username).toLowerCase());
      if (!key) throw new Error('No such player');
      if (action === 'delete') { delete db[key]; TR.store.set('accounts', db); return { ok: true, deleted: true }; }
      const ch = action === 'coins' ? { coins: amount | 0 } : action === 'xp' ? { xp: amount | 0 } : action === 'unlock' ? { items: body.items } : action === 'reset' ? { reset: true } : null;
      if (!ch) throw new Error('Unknown command');
      db[key].profile = localEdit(fix(db[key].profile), ch); TR.store.set('accounts', db);
      return { ok: true, player: row(db[key].profile) };
    },
    async giveAll(coins) {
      if (Acc.mode === 'cloud') return Acc.api('admin/giveall', { coins });
      const db = TR.store.get('accounts', {});
      for (const k in db) db[k].profile = localEdit(fix(db[k].profile), { coins });
      TR.store.set('accounts', db);
      return { ok: true, count: Object.keys(db).length };
    },
    async announce(text) {
      text = String(text || '').slice(0, 200);
      if (Acc.mode === 'cloud') return Acc.api('admin/announce', { text });
      TR.store.set('announce', text); return { ok: true, text };
    },
  };
  function summary(p) { return { username: p.username, wins: p.stats.wins, games: p.stats.games, coins: p.stats.coinsEarned, tags: p.stats.tags, xp: p.xp, level: TR.levelOf(p.xp), skin: p.skin, hat: p.hat }; }
  function fix(p) {
    const base = newProfile(p && p.username ? p.username : 'Guest');
    p = Object.assign(base, p || {});
    p.stats = Object.assign(newProfile('x').stats, p.stats || {});
    p.owned = Object.assign({ skins: [], hats: [], trails: [] }, p.owned || {});
    for (const id of freeSkins) if (!p.owned.skins.includes(id)) p.owned.skins.push(id);
    if (!p.owned.hats.includes('none')) p.owned.hats.push('none');
    for (const id of ['none', 'dust']) if (!p.owned.trails.includes(id)) p.owned.trails.push(id);
    return p;
  }
})();
