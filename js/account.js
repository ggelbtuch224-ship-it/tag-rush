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

  const Acc = (TR.account = {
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
        try { const p = await this.api('me'); this.profile = fix(p.profile); this.guest = false; } catch (e) { this.token = null; TR.store.del('token'); }
      } else if (this.mode === 'local') {
        const who = TR.store.get('session', null);
        const db = TR.store.get('accounts', {});
        if (who && db[who]) { this.profile = fix(db[who].profile); this.guest = false; }
      }
      if (!this.profile) { this.profile = fix(TR.store.get('guest', null) || newProfile('Guest' + Math.floor(Math.random() * 9000 + 1000))); this.guest = true; }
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
      this.token = null; TR.store.del('token'); TR.store.del('session');
      this.profile = fix(TR.store.get('guest', null) || newProfile('Guest' + Math.floor(Math.random() * 9000 + 1000)));
      this.guest = true; this.changed();
    },
    async save() {
      const p = this.profile;
      if (this.guest) { TR.store.set('guest', p); return; }
      if (this.mode === 'cloud') { try { await this.api('save', { profile: p }); } catch (e) { console.warn('save failed', e); } }
      else { const db = TR.store.get('accounts', {}); if (db[p.username]) { db[p.username].profile = p; TR.store.set('accounts', db); } }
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
