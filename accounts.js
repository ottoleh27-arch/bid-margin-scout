'use strict';
// Accounts: email + password, one saved copy of each person's bids and business info.
// Stored as small JSON files in DATA_DIR (a Render disk in production). No other database.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SESSION_DAYS = 90;
const RESET_MINUTES = 60;
const MAX_DATA_BYTES = 2 * 1024 * 1024;

function sha(s) { return crypto.createHash('sha256').update(String(s)).digest('hex'); }
function token() { return crypto.randomBytes(32).toString('base64url'); }
function cleanEmail(e) {
  const s = String(e || '').trim().toLowerCase();
  return /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[a-z]{2,}$/i.test(s) && s.length <= 254 ? s : '';
}
function hashPassword(pw, salt) {
  return crypto.scryptSync(String(pw), salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
}

function createStore(dir) {
  fs.mkdirSync(path.join(dir, 'users'), { recursive: true });
  const file = n => path.join(dir, n);
  function readJson(p, d) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return d; } }
  function writeJson(p, v) {
    const tmp = p + '.' + process.pid + '.' + Date.now() + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(v));
    fs.renameSync(tmp, p);   // all or nothing
  }
  const index = readJson(file('index.json'), {});        // email -> user id
  const sessions = readJson(file('sessions.json'), {});  // sha(token) -> {uid, exp}
  const resets = {};                                      // sha(token) -> {uid, exp}; kept in memory only
  const userPath = id => path.join(dir, 'users', id.replace(/[^a-f0-9]/g, '') + '.json');
  function saveIndex() { writeJson(file('index.json'), index); }
  function saveSessions() {
    const now = Date.now();
    for (const k of Object.keys(sessions)) if (sessions[k].exp < now) delete sessions[k];
    writeJson(file('sessions.json'), sessions);
  }
  function getUser(id) { return id ? readJson(userPath(id), null) : null; }
  function putUser(u) { writeJson(userPath(u.id), u); }

  return {
    signUp(email, password) {
      email = cleanEmail(email);
      if (!email) return { error: 'Please type a real email address.' };
      if (String(password || '').length < 8) return { error: 'Your password needs at least 8 characters.' };
      if (String(password).length > 200) return { error: 'That password is too long.' };
      if (index[email]) return { error: 'There is already an account with that email. Press Sign in instead.' };
      const id = crypto.randomBytes(12).toString('hex'), salt = crypto.randomBytes(16).toString('hex');
      putUser({ id, email, salt, hash: hashPassword(password, salt), createdAt: Date.now(), data: null });
      index[email] = id; saveIndex();
      return { id, email };
    },
    signIn(email, password) {
      email = cleanEmail(email);
      const id = email && index[email];
      const u = id ? getUser(id) : null;
      // work out a hash even for an unknown email, so the answer takes as long either way
      const salt = u ? u.salt : 'no-such-user-salt';
      const h = Buffer.from(hashPassword(password || '', salt), 'hex');
      const ok = u && crypto.timingSafeEqual(h, Buffer.from(u.hash, 'hex'));
      return ok ? { id: u.id, email: u.email } : null;
    },
    newSession(uid) {
      const t = token(); sessions[sha(t)] = { uid, exp: Date.now() + SESSION_DAYS * 864e5 }; saveSessions(); return t;
    },
    session(t) {
      const s = t && sessions[sha(t)];
      if (!s || s.exp < Date.now()) return null;
      const u = getUser(s.uid);
      return u ? { id: u.id, email: u.email } : null;
    },
    endSession(t) { if (t && sessions[sha(t)]) { delete sessions[sha(t)]; saveSessions(); } },
    endAllSessions(uid) { for (const k of Object.keys(sessions)) if (sessions[k].uid === uid) delete sessions[k]; saveSessions(); },
    // online payments: the person's own Stripe account (Stripe keeps the bank details, not us)
    getPay(uid) { const u = getUser(uid); return u ? (u.pay || null) : null; },
    setPay(uid, pay) { const u = getUser(uid); if (!u) return false; u.pay = Object.assign({}, u.pay || {}, pay); putUser(u); return true; },
    getData(uid) { const u = getUser(uid); return u ? (u.data || null) : null; },
    putData(uid, data) {
      const u = getUser(uid); if (!u) return { error: 'Not signed in.' };
      const json = JSON.stringify(data);
      if (Buffer.byteLength(json) > MAX_DATA_BYTES) return { error: 'That is too much to save at once.' };
      u.data = { bids: Array.isArray(data.bids) ? data.bids : [], biz: (data.biz && typeof data.biz === 'object') ? data.biz : null, updatedAt: Date.now() };
      putUser(u); return { updatedAt: u.data.updatedAt };
    },
    resetFor(email) {
      email = cleanEmail(email); const id = email && index[email];
      if (!id) return null;
      const t = token(); resets[sha(t)] = { uid: id, exp: Date.now() + RESET_MINUTES * 6e4 };
      return { token: t, email };
    },
    useReset(t, password) {
      const r = t && resets[sha(t)];
      if (!r || r.exp < Date.now()) return { error: 'This reset link has expired. Ask for a new one.' };
      if (String(password || '').length < 8) return { error: 'Your password needs at least 8 characters.' };
      const u = getUser(r.uid); if (!u) return { error: 'This reset link has expired. Ask for a new one.' };
      u.salt = crypto.randomBytes(16).toString('hex'); u.hash = hashPassword(password, u.salt); putUser(u);
      delete resets[sha(t)];
      this.endAllSessions(u.id);
      return { id: u.id, email: u.email };
    },
    deleteUser(uid) {
      const u = getUser(uid); if (!u) return false;
      delete index[u.email]; saveIndex();
      this.endAllSessions(uid);
      try { fs.unlinkSync(userPath(uid)); } catch (e) { /* already gone */ }
      return true;
    }
  };
}

module.exports = { createStore, cleanEmail, SESSION_DAYS };
