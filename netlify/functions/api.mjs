// Tag Rush accounts + leaderboard API (Netlify Function + Netlify Blobs)
// Routes: GET /api/health, POST /api/register, POST /api/login, POST /api/logout,
//         GET /api/me, POST /api/save, GET /api/leaderboard
import { getStore } from '@netlify/blobs';
import crypto from 'node:crypto';

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const hashPw = (pw, salt) => crypto.pbkdf2Sync(pw, salt, 60000, 32, 'sha256').toString('hex');
const validName = (u) => typeof u === 'string' && /^[A-Za-z0-9_]{3,16}$/.test(u);
// The admin account. Only a hash of its password is kept here (never the password itself).
const ADMIN = 'ggelbtuch224';
const ADMIN_SALT = 'tagrush-admin-7f3c';
const ADMIN_HASH = 'c223bf5b03be35e5535d3dd89f57a54951b383e666e4e10ca62cf6f026009d56';
const isAdminName = (u) => typeof u === 'string' && u.toLowerCase() === ADMIN;
const safeEq = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

function cleanProfile(p, username) {
  p = p && typeof p === 'object' ? p : {};
  const num = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
  const ids = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' && x.length < 30).slice(0, 200) : []);
  const s = p.stats || {};
  return {
    username,
    coins: num(p.coins, 1e8), xp: num(p.xp, 1e9),
    skin: String(p.skin || 'red').slice(0, 30), hat: String(p.hat || 'none').slice(0, 30), trail: String(p.trail || 'dust').slice(0, 30), power: String(p.power || 'double').slice(0, 20),
    owned: { skins: ids(p.owned && p.owned.skins), hats: ids(p.owned && p.owned.hats), trails: ids(p.owned && p.owned.trails) },
    stats: {
      games: num(s.games, 1e7), wins: num(s.wins, 1e7), tags: num(s.tags, 1e8), freezes: num(s.freezes, 1e8), rescues: num(s.rescues, 1e8),
      itTime: num(s.itTime, 1e9), coinsEarned: num(s.coinsEarned, 1e9), bestStreak: num(s.bestStreak, 1e6), streak: num(s.streak, 1e6),
    },
    lastDaily: String(p.lastDaily || '').slice(0, 10), created: num(p.created, 1e15),
  };
}
const summary = (p) => ({ username: p.username, wins: p.stats.wins, games: p.stats.games, coins: p.stats.coinsEarned, tags: p.stats.tags, xp: p.xp, level: Math.floor(Math.sqrt(p.xp / 40)) + 1, skin: p.skin, hat: p.hat });

const ids = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' && x.length < 30).slice(0, 200) : []);
const adminRow = (p) => ({ username: p.username, coins: p.coins, xp: p.xp, level: Math.floor(Math.sqrt(p.xp / 40)) + 1, wins: p.stats.wins, games: p.stats.games, items: p.owned.skins.length + p.owned.hats.length + p.owned.trails.length, skin: p.skin, hat: p.hat });
// Apply an admin change to a profile (coins/xp can go up or down; never below 0)
function applyPending(p, ch) {
  p = JSON.parse(JSON.stringify(p));
  if (ch.reset) {
    p.coins = 150; p.xp = 0; p.skin = 'red'; p.hat = 'none'; p.trail = 'dust';
    p.owned = { skins: [], hats: ['none'], trails: ['none', 'dust'] };
    for (const k in p.stats) p.stats[k] = 0;
  }
  if (ch.coins) p.coins = Math.max(0, Math.min(1e8, p.coins + ch.coins));
  if (ch.xp) p.xp = Math.max(0, Math.min(1e9, p.xp + ch.xp));
  if (ch.items) for (const k of ['skins', 'hats', 'trails']) for (const id of ch.items[k] || []) if (!p.owned[k].includes(id)) p.owned[k].push(id);
  return p;
}
// Change the saved account now, and remember the change so a game that is open right now adds it too when it saves
function editUser(u, ch) {
  u.profile = applyPending(u.profile, ch);
  const pd = u.pending || {};
  if (ch.reset) { for (const k of Object.keys(pd)) delete pd[k]; pd.reset = true; }
  if (ch.coins) pd.coins = (pd.coins || 0) + ch.coins;
  if (ch.xp) pd.xp = (pd.xp || 0) + ch.xp;
  if (ch.items) { pd.items = pd.items || { skins: [], hats: [], trails: [] }; for (const k of ['skins', 'hats', 'trails']) pd.items[k] = Array.from(new Set(pd.items[k].concat(ch.items[k] || []))); }
  u.pending = pd;
}

export default async (req) => {
  const url = new URL(req.url);
  const route = url.pathname.replace(/^\/api\/?/, '').replace(/\/$/, '');
  const users = getStore('tagrush-users');
  const sessions = getStore('tagrush-sessions');
  const meta = getStore('tagrush-meta');
  let body = {};
  if (req.method === 'POST') { try { body = await req.json(); } catch (e) { body = {}; } }

  async function whoAmI() {
    const auth = req.headers.get('authorization') || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token || token.length > 100) return null;
    const s = await sessions.get(token, { type: 'json' });
    if (!s) return null;
    if (s.admin) return { admin: true, token };
    const u = await users.get(s.key, { type: 'json' });
    return u ? { u, key: s.key, token } : null;
  }
  async function updateBoard(profile) {
    const board = (await meta.get('board', { type: 'json' })) || {};
    board[profile.username.toLowerCase()] = summary(profile);
    await meta.setJSON('board', board);
  }

  try {
    if (route === 'health') return json({ ok: true });

    if (route === 'register' && req.method === 'POST') {
      const { username, password } = body;
      if (!validName(username)) return json({ error: 'Username: 3-16 letters, numbers or _' }, 400);
      if (typeof password !== 'string' || password.length < 4 || password.length > 100) return json({ error: 'Password must be at least 4 characters' }, 400);
      const key = username.toLowerCase();
      if (isAdminName(username) || (await users.get(key))) return json({ error: 'That username is taken' }, 409);
      const salt = crypto.randomBytes(16).toString('hex');
      const profile = cleanProfile(body.profile, username);
      await users.setJSON(key, { username, salt, hash: hashPw(password, salt), profile });
      const token = crypto.randomBytes(24).toString('hex');
      await sessions.setJSON(token, { key, t: Date.now() });
      await updateBoard(profile);
      return json({ token, profile });
    }

    if (route === 'login' && req.method === 'POST') {
      const { username, password } = body;
      if (!validName(username) || typeof password !== 'string') return json({ error: 'Wrong username or password' }, 401);
      if (isAdminName(username)) {
        if (!safeEq(hashPw(password, ADMIN_SALT), ADMIN_HASH)) return json({ error: 'Wrong username or password' }, 401);
        const token = crypto.randomBytes(24).toString('hex');
        await sessions.setJSON(token, { admin: true, t: Date.now() });
        return json({ token, admin: true });
      }
      const key = username.toLowerCase();
      const u = await users.get(key, { type: 'json' });
      if (!u || hashPw(password, u.salt) !== u.hash) return json({ error: 'Wrong username or password' }, 401);
      const token = crypto.randomBytes(24).toString('hex');
      await sessions.setJSON(token, { key, t: Date.now() });
      return json({ token, profile: u.profile });
    }

    if (route === 'logout' && req.method === 'POST') {
      const me = await whoAmI();
      if (me) await sessions.delete(me.token);
      return json({ ok: true });
    }

    if (route === 'me') {
      const me = await whoAmI();
      if (!me) return json({ error: 'Not logged in' }, 401);
      if (me.admin) return json({ admin: true });
      // the stored profile already has any admin changes in it; tell the player about them once
      const gift = me.u.pending || null;
      if (gift) { delete me.u.pending; await users.setJSON(me.key, me.u); }
      return json({ profile: me.u.profile, gift });
    }

    if (route === 'save' && req.method === 'POST') {
      const me = await whoAmI();
      if (!me || me.admin) return json({ error: 'Not logged in' }, 401);
      let profile = cleanProfile(body.profile, me.u.username);
      // an admin changed this account since the game loaded it: add those changes on top
      const gift = me.u.pending || null;
      if (gift) { profile = applyPending(profile, gift); delete me.u.pending; }
      me.u.profile = profile;
      await users.setJSON(me.key, me.u);
      await updateBoard(profile);
      return json(gift ? { ok: true, profile, gift } : { ok: true });
    }

    if (route === 'announce') {
      const a = await meta.get('announce', { type: 'json' });
      return json({ text: (a && a.text) || '' });
    }

    if (route.startsWith('admin/')) {
      const me = await whoAmI();
      if (!me || !me.admin) return json({ error: 'Admins only' }, 403);
      const cmd = route.slice(6);
      const num = (v) => Math.max(-1e7, Math.min(1e7, Math.floor(Number(v) || 0)));
      if (cmd === 'players') {
        const { blobs } = await users.list();
        const out = [];
        for (const b of blobs) { const u = await users.get(b.key, { type: 'json' }); if (u && u.profile) out.push(adminRow(u.profile)); }
        return json({ players: out });
      }
      if (cmd === 'announce' && req.method === 'POST') {
        const text = String(body.text || '').slice(0, 200);
        await meta.setJSON('announce', { text, t: Date.now() });
        return json({ ok: true, text });
      }
      if (cmd === 'giveall' && req.method === 'POST') {
        const coins = num(body.coins);
        const { blobs } = await users.list();
        let n = 0;
        for (const b of blobs) { const u = await users.get(b.key, { type: 'json' }); if (!u || !u.profile) continue; editUser(u, { coins }); await users.setJSON(b.key, u); n++; }
        return json({ ok: true, count: n });
      }
      if (cmd === 'edit' && req.method === 'POST') {
        if (!validName(body.username)) return json({ error: 'No such player' }, 404);
        const key = body.username.toLowerCase();
        const u = await users.get(key, { type: 'json' });
        if (!u) return json({ error: 'No such player' }, 404);
        if (body.action === 'delete') {
          await users.delete(key);
          const board = (await meta.get('board', { type: 'json' })) || {};
          delete board[key]; await meta.setJSON('board', board);
          return json({ ok: true, deleted: true });
        }
        const ch = {};
        if (body.action === 'coins') ch.coins = num(body.amount);
        else if (body.action === 'xp') ch.xp = num(body.amount);
        else if (body.action === 'unlock') ch.items = { skins: ids(body.items && body.items.skins), hats: ids(body.items && body.items.hats), trails: ids(body.items && body.items.trails) };
        else if (body.action === 'reset') ch.reset = true;
        else return json({ error: 'Unknown command' }, 400);
        editUser(u, ch);
        await users.setJSON(key, u);
        await updateBoard(u.profile);
        return json({ ok: true, player: adminRow(u.profile) });
      }
      return json({ error: 'Unknown command' }, 404);
    }

    if (route === 'leaderboard') {
      const board = (await meta.get('board', { type: 'json' })) || {};
      const players = Object.values(board).sort((a, b) => b.wins - a.wins || b.xp - a.xp).slice(0, 200);
      return json({ players });
    }

    return json({ error: 'Not found' }, 404);
  } catch (e) {
    return json({ error: 'Server error: ' + e.message }, 500);
  }
};

export const config = { path: '/api/*' };
