'use strict';
const crypto = require('crypto');
const path = require('path');
const express = require('express');

const COOKIE = 'bms_session';
const SESSION_DAYS = 35;
const DEFAULT_ADDRESS = 'P.O. Box 19036, Anaheim, California 92817';
const ACTIVE = new Set(['active', 'trialing']);
const IMG_RE = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/;

function sign(payload, secret) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return body + '.' + sig;
}

function verify(token, secret) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const expected = crypto.createHmac('sha256', secret).update(parts[0]).digest('base64url');
  const a = Buffer.from(parts[1]);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(parts[0], 'base64url').toString());
    if (!p.cid || !p.exp || p.exp < Date.now()) return null;
    return p;
  } catch (e) { return null; }
}

function readCookie(req, name) {
  const h = req.headers.cookie || '';
  for (const part of h.split(';')) {
    const i = part.indexOf('=');
    if (i > -1 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

// Turns whatever was typed into BASE_URL into a clean https address, or ''.
// Handles a pasted sentence, quotes, spaces, a missing https:// and trailing slashes.
function cleanBase(v) {
  const raw = String(v || '');
  const m = raw.match(/https?:\/\/[^\s"'<>]+/i);
  if (m) return m[0].replace(/\/+$/, '');
  const bare = raw.trim().replace(/^["']+|["']+$/g, '').replace(/\/+$/, '');
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?$/i.test(bare)) return 'https://' + bare;
  return '';
}

// What kind of device and browser asked for a sign-in link, in words a person recognises.
function describeDevice(ua) {
  ua = String(ua || '');
  const os = /iPhone|iPod/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android device' : /Windows/.test(ua) ? 'Windows computer' : /CrOS/.test(ua) ? 'Chromebook' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux computer' : 'device';
  const br = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  const kind = os === 'iPhone' || (os === 'Android device' && /Mobile/.test(ua)) ? 'phone' : (os === 'iPad' || os === 'Android device') ? 'tablet' : (os === 'device' ? 'device' : 'computer');
  const text = (br || 'A browser') + ' on ' + (/^[aeiou]/i.test(os) ? 'an ' : 'a ') + os;
  return { kind, text };
}

const escHtml = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function signInShell(title, body) {
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + title + ' | Bid Margin Scout</title><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer">' +
    '<link rel="icon" type="image/png" sizes="96x96" href="/favicon.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><meta name="theme-color" content="#0b1220">' +
    '<style>:root{--bg:#f8fafc;--card:#fff;--ink:#0f172a;--muted:#475569;--line:#cbd5e1}@media (prefers-color-scheme:dark){:root{--bg:#0b1220;--card:#111a2e;--ink:#f8fafc;--muted:#cbd5e1;--line:#334155}}' +
    '*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:18px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif;min-height:100vh;display:grid;place-items:center;padding:20px}' +
    'main{width:100%;max-width:460px;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:26px 22px}' +
    'h1{font-size:24px;line-height:1.2;margin:0 0 10px;letter-spacing:-.02em}p{margin:0 0 14px;color:var(--muted)}p b{color:var(--ink)}' +
    '.who{background:rgba(234,88,12,.1);border-radius:10px;padding:12px 14px;margin:0 0 16px;color:var(--ink)}' +
    'form{margin:0 0 10px}button{width:100%;min-height:54px;font:inherit;font-weight:700;border-radius:12px;border:2px solid #ea580c;cursor:pointer;padding:12px 16px}' +
    '.yes{background:#ea580c;color:#0b1220}.alt{background:transparent;color:var(--ink);border-color:var(--line)}button:focus-visible,a:focus-visible{outline:3px solid #ea580c;outline-offset:2px}' +
    '.small{font-size:15px}a{color:var(--ink)}</style></head><body><main>' + body + '</main></body></html>';
}

function signInConfirmPage(token, rec, now) {
  const mins = Math.max(0, Math.round((now - rec.at) / 60000));
  const when = mins < 1 ? 'just now' : mins === 1 ? '1 minute ago' : mins + ' minutes ago';
  const who = rec.who || { kind: 'device', text: 'A browser' };
  const target = who.kind === 'device' ? 'device' : who.kind;
  const t = '<input type="hidden" name="token" value="' + escHtml(token) + '">';
  return signInShell('Confirm sign-in',
    '<h1>Sign in to Bid Margin Scout</h1>' +
    '<p>A sign-in link was requested <b>' + when + '</b> from:</p>' +
    '<p class="who"><b>' + escHtml(who.text) + '</b></p>' +
    '<p>Was that you? <b>Only tap Yes if you just asked for a sign-in link on that device.</b></p>' +
    '<form method="post" action="/api/login/approve">' + t + '<button class="yes" type="submit">Yes, sign in my ' + escHtml(target) + '</button></form>' +
    '<p class="small">It will sign in by itself within a few seconds. Keep its page open, or open bidmarginscout.com there.</p>' +
    '<form method="post" action="/api/login/here">' + t + '<button class="alt" type="submit">Sign in on this device instead</button></form>' +
    '<p class="small">Not you, or not sure? Do not tap anything. Close this page. Nobody can sign in without your approval, and the link stops working after 15 minutes.</p>');
}

function signInDonePage(rec) {
  const who = rec.who || { kind: 'device', text: 'A browser' };
  return signInShell('Signing you in',
    '<h1>Done</h1><p>Your <b>' + escHtml(who.kind) + '</b> is signing in now. This usually takes a few seconds.</p>' +
    '<p class="small">You can close this page. If that device does not sign in, open <a href="/">bidmarginscout.com</a> on it and enter your email again.</p>');
}

// The text of the sign-in email. It says why the person got it and who sent it.
function signInEmailBody(link, address) {
  return 'Hello,\n\nUse the link below to sign in to Bid Margin Scout. It is valid for 15 minutes.\n\n' + link +
    '\n\nYou can open it on any device. If you asked for it on your computer and open it on your phone, tap "Yes" and your computer will sign in.' +
    '\n\nIf you did not request this email, you can safely ignore it. Nobody can sign in without this link.' +
    '\n\n--\nYou received this one-time message because someone asked for a sign-in link for this email address at bidmarginscout.com. We only send it when you ask for it, and we do not send marketing email from this address.' +
    '\nBid Margin Scout, ' + (address || DEFAULT_ADDRESS) + '\nPrivacy: https://bidmarginscout.com/privacy';
}

function createApp({ stripe, extractRows, sendMail, env }) {
  const cfg = {
    secret: String(env.SESSION_SECRET || '').trim(),
    priceId: String(env.STRIPE_PRICE_ID || '').trim().replace(/^["']+|["']+$/g, ''),
    baseUrl: cleanBase(env.BASE_URL) || cleanBase(env.RENDER_EXTERNAL_URL),
    scanLimit: Number(env.SCANS_PER_MONTH || 150),
    dailyCap: Number(env.SCANS_PER_DAY_ALL || 1500),
    mailOn: Boolean(env.RESEND_API_KEY),
    secure: env.NODE_ENV === 'production'
  };
  if (cfg.secret.length < 16) throw new Error('SESSION_SECRET is ' + cfg.secret.length + ' characters long but must be at least 16. Set it to a long random value in your host\'s environment settings.');

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
    if (cfg.secure) res.setHeader('Strict-Transport-Security', 'max-age=15552000');
    next();
  });
  // Only the screenshot reader needs a big body. Everything else is tiny, so a stranger cannot make us parse megabytes.
  app.use('/api/scan', express.json({ limit: '7mb' }));
  app.use(express.json({ limit: '16kb' }));

  const activeCache = new Map();   // customerId -> { ok, t }
  const scanCounts = new Map();    // customerId:YYYY-MM -> count
  const recent = new Map();        // customerId -> [timestamps]

  // Keep in-memory tables from growing without bound.
  function prune(map, max) { if (map.size > max) map.clear(); }
  let dayKey = '', dayScans = 0;

  async function isActive(cid) {
    const hit = activeCache.get(cid);
    if (hit && Date.now() - hit.t < 60000) return hit.ok;
    let subs;
    try { subs = await stripe.subscriptions.list({ customer: cid, status: 'all', limit: 10 }); }
    catch (e) {
      // If Stripe is briefly unreachable, keep a paying customer in for up to a day.
      if (hit && hit.ok && Date.now() - hit.t < 86400000) return true;
      // A customer that no longer exists (for example a test-mode session after going live) is simply not subscribed.
      if (e && (e.code === 'resource_missing' || e.statusCode === 404 || /No such customer/i.test(e.message || ''))) {
        activeCache.set(cid, { ok: false, t: Date.now() });
        return false;
      }
      throw e;
    }
    const ok = subs.data.some(s => ACTIVE.has(s.status));
    prune(activeCache, 5000);
    activeCache.set(cid, { ok, t: Date.now() });
    return ok;
  }

  function setSession(res, cid) {
    const exp = Date.now() + SESSION_DAYS * 86400000;
    const parts = [COOKIE + '=' + encodeURIComponent(sign({ cid, exp, t: 's' }, cfg.secret)),
      'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=' + SESSION_DAYS * 86400];
    if (cfg.secure) parts.push('Secure');
    res.append('Set-Cookie', parts.join('; '));
  }

  function session(req) { const p = verify(readCookie(req, COOKIE), cfg.secret); return p && p.t === 's' ? p : null; }

  // Our own address: the cleaned BASE_URL, or else the address this request came in on.
  const PLACEHOLDER_HOST = /^https?:\/\/([^/]*\.)?(placeholder\.com|example\.(com|org|net)|yourdomain\.com|your-app\.onrender\.com|localhost)(:\d+)?$/i;
  function baseFor(req) {
    if (cfg.baseUrl && !PLACEHOLDER_HOST.test(cfg.baseUrl)) return cfg.baseUrl;
    return req.protocol + '://' + req.get('host');
  }

  // Behind Cloudflare the connecting address is Cloudflare's, so rate limits would be shared by everyone.
  // Cloudflare puts the visitor's address in CF-Connecting-IP. If that header is missing or odd, use Express's own answer.
  function clientIp(req) {
    const h = String(req.get('cf-connecting-ip') || '').trim();
    return /^[0-9a-fA-F:.]{3,45}$/.test(h) ? h : req.ip;
  }

  function needStripe(req, res, next) {
    if (!stripe || !cfg.priceId) {
      const missing = [!stripe && 'STRIPE_SECRET_KEY', !cfg.priceId && 'STRIPE_PRICE_ID'].filter(Boolean);
      return res.status(503).json({ error: 'Billing is not set up. Missing in Render: ' + missing.join(', ') + '.' });
    }
    next();
  }

  const fs = require('fs');
  const wrap = fn => (req, res) => fn(req, res).catch(err => {
    console.error(err.message);
    res.status(500).json({ error: 'Something went wrong. Try again.' });
  });

  // Safe to expose: reports only whether settings are present, never their values.
  app.get('/api/health', (req, res) => {
    const key = String(env.STRIPE_SECRET_KEY || '');
    res.json({
      ok: true,
      stripeKey: (key.startsWith('sk_test_') || key.startsWith('rk_test_')) ? 'test' : (key.startsWith('sk_live_') || key.startsWith('rk_live_')) ? 'live' : key ? 'wrong-type' : 'missing',
      priceId: !cfg.priceId ? 'missing' : /^price_/.test(cfg.priceId) ? 'ok' : /^prod_/.test(cfg.priceId) ? 'product-id (auto-resolving)' : 'wrong-type',
      baseUrl: cfg.baseUrl || 'not set (using the address visitors use)',
      anthropicKey: env.ANTHROPIC_API_KEY ? 'set' : 'missing',
      emailSignIn: env.RESEND_API_KEY ? 'set' : 'missing',
      // The Resend test sender (onboarding@resend.dev) only delivers to the account owner, so customers would never get their link.
      emailFrom: !env.MAIL_FROM ? 'missing (test sender: only emails you, customers get nothing)' : /resend\.dev/i.test(String(env.MAIL_FROM)) ? 'test sender (only emails you, customers get nothing)' : 'ok'
    });
  });

  app.get('/api/me', wrap(async (req, res) => {
    const s = session(req);
    if (!s || !stripe) return res.json({ pro: false, billing: Boolean(stripe && cfg.priceId) });
    const pro = await isActive(s.cid);
    if (pro) setSession(res, s.cid);
    const used = scanCounts.get(s.cid + ':' + new Date().toISOString().slice(0, 7)) || 0;
    res.json({ pro, billing: true, scansLeft: pro ? Math.max(0, cfg.scanLimit - used) : 0 });
  }));

  // If a product id (prod_...) was pasted instead of a price id, use that product's monthly price.
  let resolvedPrice = null;
  async function priceFor() {
    if (!/^prod_/.test(cfg.priceId)) return cfg.priceId;
    if (resolvedPrice) return resolvedPrice;
    const list = await stripe.prices.list({ product: cfg.priceId, active: true, type: 'recurring', limit: 10 });
    const p = list.data.find(x => x.recurring && x.recurring.interval === 'month') || list.data[0];
    if (!p) throw new Error('No active monthly price found on product ' + cfg.priceId);
    resolvedPrice = p.id;
    return resolvedPrice;
  }

  // Which page (and which ad, if the address carried a utm_ tag) a trial came from. Plain text we receive
  // from the page the visitor was on; no cookies, no tracking IDs, nothing about the person. It shows on the
  // customer in your Stripe dashboard so you can see which ad page earns trials.
  const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
  function attribution(body) {
    const b = body && typeof body === 'object' ? body : {};
    const out = {};
    if (/^\/[a-z0-9-]{0,60}$/.test(String(b.from || ''))) out.landing = b.from;
    for (const k of UTM) {
      const v = String(b[k] || '').replace(/[^A-Za-z0-9 _.+-]/g, '').trim().slice(0, 60);
      if (v) out[k] = v;
    }
    return out;
  }

  app.post('/api/checkout', needStripe, wrap(async (req, res) => {
    let out;
    const attr = attribution(req.body);
    const meta = Object.keys(attr).length ? { metadata: attr } : {};
    try {
      out = await stripe.checkout.sessions.create({
        mode: 'subscription',
        line_items: [{ price: await priceFor(), quantity: 1 }],
        allow_promotion_codes: true,
        subscription_data: { trial_period_days: 7, ...meta },
        ...meta,
        success_url: baseFor(req) + '/api/claim?session_id={CHECKOUT_SESSION_ID}',
        cancel_url: baseFor(req) + '/?canceled=1'
      });
    } catch (e) {
      console.error('Stripe checkout failed: ' + e.message + (e.param ? ' (field: ' + e.param + ')' : '') + ' base=' + baseFor(req));
      return res.status(502).json({ error: 'Stripe says: ' + String(e.message).slice(0, 160) + (e.param ? ' (field: ' + e.param + ')' : '') });
    }
    res.json({ url: out.url });
  }));

  app.get('/api/claim', needStripe, wrap(async (req, res) => {
    const id = String(req.query.session_id || '');
    if (!/^cs_[A-Za-z0-9_]+$/.test(id)) return res.redirect('/?claim=invalid');
    const cs = await stripe.checkout.sessions.retrieve(id);
    const cid = typeof cs.customer === 'string' ? cs.customer : cs.customer && cs.customer.id;
    if (cs.mode !== 'subscription' || cs.status !== 'complete' || !cid) return res.redirect('/?claim=invalid');
    activeCache.delete(cid);
    if (!(await isActive(cid))) return res.redirect('/?claim=pending');
    setSession(res, cid);
    res.redirect('/app?welcome=1');
  }));

  app.post('/api/portal', needStripe, wrap(async (req, res) => {
    const s = session(req);
    if (!s) return res.status(401).json({ error: 'No active session.' });
    let out;
    try { out = await stripe.billingPortal.sessions.create({ customer: s.cid, return_url: baseFor(req) }); }
    catch (e) {
      if (e && (e.code === 'resource_missing' || /No such customer/i.test(e.message || ''))) return res.status(401).json({ error: 'No active session.' });
      throw e;
    }
    res.json({ url: out.url });
  }));

  app.post('/api/logout', (req, res) => {
    res.setHeader('Set-Cookie', COOKIE + '=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax' + (cfg.secure ? '; Secure' : ''));
    res.json({ ok: true });
  });

  app.post('/api/scan', needStripe, wrap(async (req, res) => {
    const s = session(req);
    if (!s || !(await isActive(s.cid))) return res.status(402).json({ error: 'Screenshot reading is a Pro feature.' });

    const m = IMG_RE.exec(String((req.body && req.body.image) || ''));
    if (!m) return res.status(400).json({ error: 'Send a PNG, JPEG, WebP or GIF image.' });
    if (m[2].length > 6 * 1024 * 1024) return res.status(413).json({ error: 'Image is too large.' });

    const now = Date.now();
    const times = (recent.get(s.cid) || []).filter(t => now - t < 60000);
    if (times.length >= 10) return res.status(429).json({ error: 'Too many scans. Wait a minute.' });
    const key = s.cid + ':' + new Date().toISOString().slice(0, 7);
    const used = scanCounts.get(key) || 0;
    if (used >= cfg.scanLimit) return res.status(429).json({ error: 'You have used this month\'s scans.' });
    const today = new Date().toISOString().slice(0, 10);
    if (dayKey !== today) { dayKey = today; dayScans = 0; }
    if (dayScans >= cfg.dailyCap) return res.status(429).json({ error: 'Screenshot reading is very busy today. Try again tomorrow, or type the items in.' });

    let rows;
    try { rows = await extractRows(m[2], m[1]); }
    catch (e) { console.error(e.message); return res.status(502).json({ error: 'Could not read the image. Try a clearer screenshot.' }); }

    times.push(now); prune(recent, 5000); recent.set(s.cid, times);
    prune(scanCounts, 5000); scanCounts.set(key, used + 1); dayScans++;
    res.json({ rows, scansLeft: cfg.scanLimit - used - 1 });
  }));

  // Sign-in by email link, for subscribers on a new device or after clearing cookies.
  // The device that asks for the link waits (it holds a secret in a cookie and checks in every few
  // seconds). The link can be opened on ANY device. Opening it somewhere else asks "was this you?",
  // and a yes signs in the device that is waiting, not the one that tapped the link.
  const PEND = 'bms_pend';
  const LINK_MS = 15 * 60000;
  const pending = new Map();      // request id -> { sec, status: 'pending'|'approved'|'used', cid, exp, at, who }
  const restoreHits = new Map();  // ip -> [timestamps]
  const mailHits = new Map();     // email -> [timestamps]  (so nobody can flood one person's inbox)
  function setPend(res, rid, sec) {
    res.append('Set-Cookie', PEND + '=' + rid + '.' + sec + '; Path=/api; HttpOnly; SameSite=Lax; Max-Age=' + LINK_MS / 1000 + (cfg.secure ? '; Secure' : ''));
  }
  function clearPend(res) {
    res.append('Set-Cookie', PEND + '=; Path=/api; Max-Age=0; HttpOnly; SameSite=Lax' + (cfg.secure ? '; Secure' : ''));
  }
  function newPending(req) {
    const now = Date.now();
    for (const [k, v] of pending) if (v.exp < now) pending.delete(k);
    prune(pending, 5000);
    const rid = crypto.randomBytes(18).toString('base64url');
    const sec = crypto.randomBytes(18).toString('base64url');
    pending.set(rid, { sec, status: 'pending', cid: null, exp: now + LINK_MS, at: now, who: describeDevice(req.headers['user-agent']) });
    return { rid, sec };
  }
  // The pending request that belongs to THIS browser, if any.
  function pendMatch(req) {
    const raw = readCookie(req, PEND);
    const i = raw ? raw.indexOf('.') : -1;
    if (i < 1) return null;
    const rid = raw.slice(0, i), sec = raw.slice(i + 1);
    const rec = pending.get(rid);
    if (!rec || rec.exp < Date.now()) return null;
    const a = Buffer.from(sec), b = Buffer.from(rec.sec);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    return { rid, rec };
  }
  function loginPayload(token) { const p = verify(String(token || ''), cfg.secret); return p && p.t === 'l' ? p : null; }
  function page(res, html, status) {
    res.status(status || 200).set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }).type('html').send(html);
  }
  const form = express.urlencoded({ extended: false, limit: '8kb' });

  app.post('/api/restore', needStripe, wrap(async (req, res) => {
    if (!cfg.mailOn) return res.status(503).json({ error: 'Email sign-in is not set up yet. Open the site on the device where you subscribed, or contact support.' });
    const reply = { ok: true, message: 'If that email has an active subscription, a sign-in link is on its way. It works for 15 minutes. If it does not arrive within a minute, check your spam folder.' };
    const raw = String((req.body && req.body.email) || '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(raw) || raw.length > 200) return res.json(reply);
    const now = Date.now();
    const hits = (restoreHits.get(clientIp(req)) || []).filter(t => now - t < 15 * 60000);
    if (hits.length >= 5) return res.status(429).json({ error: 'Too many tries. Wait a few minutes.' });
    hits.push(now); prune(restoreHits, 5000); restoreHits.set(clientIp(req), hits);
    // Every valid-looking request gets a waiting slot, whether or not the email is a subscriber,
    // so the answer never tells a stranger which emails are customers.
    const wait = newPending(req);
    setPend(res, wait.rid, wait.sec);
    reply.pending = true;
    // At most 4 emails per address per 15 minutes, counted the same for everyone, so a stranger cannot flood
    // a customer's inbox from many computers. Over the limit the answer looks identical; no email is sent.
    const lower = raw.toLowerCase();
    const sent = (mailHits.get(lower) || []).filter(t => now - t < 15 * 60000);
    sent.push(now); prune(mailHits, 5000); mailHits.set(lower, sent);
    if (sent.length > 4) return res.json(reply);
    for (const email of new Set([raw, lower])) {
      const found = await stripe.customers.list({ email, limit: 5 });
      for (const c of found.data) {
        if (await isActive(c.id)) {
          const token = sign({ cid: c.id, rid: wait.rid, exp: now + LINK_MS, t: 'l' }, cfg.secret);
          // Not awaited: sending takes longer than not sending, and that difference would tell a stranger who is a customer.
          try { Promise.resolve(sendMail(email, baseFor(req) + '/api/login?token=' + encodeURIComponent(token))).catch(e => console.error('sign-in email failed: ' + e.message)); }
          catch (e) { console.error('sign-in email failed: ' + e.message); }
          return res.json(reply);
        }
      }
    }
    console.log('sign-in requested: no active subscription found for that email');
    res.json(reply);
  }));

  // The link in the email.
  app.get('/api/login', needStripe, wrap(async (req, res) => {
    const p = loginPayload(req.query.token);
    if (!p || !(await isActive(p.cid))) return res.redirect('/?claim=invalid');
    const rec = p.rid ? pending.get(p.rid) : null;
    if (!rec || rec.exp < Date.now()) { setSession(res, p.cid); return res.redirect('/app'); }  // an older link, or the server restarted: sign in this device
    if (rec.status !== 'pending') return res.redirect('/?claim=used');
    const mine = pendMatch(req);
    if (mine && mine.rid === p.rid) { rec.status = 'used'; clearPend(res); setSession(res, p.cid); return res.redirect('/app'); }  // same browser that asked
    page(res, signInConfirmPage(req.query.token, rec, Date.now()));
  }));

  // "Yes, that was me": the device that asked will sign itself in within a few seconds.
  app.post('/api/login/approve', form, needStripe, wrap(async (req, res) => {
    const p = loginPayload(req.body && req.body.token);
    if (!p || !(await isActive(p.cid))) return res.redirect(303, '/?claim=invalid');
    const rec = p.rid ? pending.get(p.rid) : null;
    if (!rec || rec.exp < Date.now()) { setSession(res, p.cid); return res.redirect(303, '/app'); }
    if (rec.status !== 'pending') return res.redirect(303, '/?claim=used');
    rec.status = 'approved'; rec.cid = p.cid;
    page(res, signInDonePage(rec));
  }));

  // "Sign in on this device instead".
  app.post('/api/login/here', form, needStripe, wrap(async (req, res) => {
    const p = loginPayload(req.body && req.body.token);
    if (!p || !(await isActive(p.cid))) return res.redirect(303, '/?claim=invalid');
    const rec = p.rid ? pending.get(p.rid) : null;
    if (rec && rec.exp >= Date.now()) {
      if (rec.status !== 'pending') return res.redirect(303, '/?claim=used');
      rec.status = 'used';
    }
    setSession(res, p.cid);
    res.redirect(303, '/app');
  }));

  // The waiting device checks in. Only the browser that holds the secret can finish the sign-in.
  app.post('/api/login/poll', needStripe, wrap(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const mine = pendMatch(req);
    if (!mine) return res.json({ status: 'expired' });
    const rec = mine.rec;
    if (rec.status === 'pending') return res.json({ status: 'pending' });
    const approved = rec.status === 'approved';
    rec.status = 'used'; clearPend(res);          // kept (not deleted) until it expires, so the emailed link cannot be used a second time
    if (approved && (await isActive(rec.cid))) { setSession(res, rec.cid); return res.json({ status: 'done', url: '/app' }); }
    res.json({ status: 'expired' });
  }));

  // Pages. The tool itself is only served to active subscribers.
  const PUB = path.join(__dirname, 'public');
  const PRIV = path.join(__dirname, 'private');
  async function subscriber(req) {
    const s = session(req);
    return Boolean(s && stripe && await isActive(s.cid));
  }
  app.get('/', wrap(async (req, res) => {
    if (await subscriber(req)) return res.redirect('/app');
    res.type('html').send(publicPage('index.html'));
  }));
  app.get('/app', wrap(async (req, res) => {
    if (!(await subscriber(req))) return res.redirect('/');
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(path.join(PRIV, 'app.html'));
  }));
  function contactEmail() { return String(env.CONTACT_EMAIL || '').trim().replace(/[^A-Za-z0-9@._+-]/g, ''); }
  function contactHtml() {
    const contact = contactEmail();
    return contact ? 'email us at <a href="mailto:' + contact + '">' + contact + '</a>' : 'use the contact details on your Stripe receipt';
  }
  function addressHtml() {
    return String(env.BUSINESS_ADDRESS || DEFAULT_ADDRESS).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  }
  function fill(html) {
    const contact = contactEmail();
    return html.replace(/@@CONTACT@@/g, contactHtml()).replace(/@@ADDRESS@@/g, addressHtml())
      .replace(/@@DELETEMAIL@@/g, contact ? 'mailto:' + contact + '?subject=' + encodeURIComponent('Delete my data') : '/privacy');
  }
  function publicPage(file) {
    return fill(fs.readFileSync(path.join(PUB, file), 'utf8'));
  }
  function legal(file) {
    return (req, res) => {
      res.type('html').send(fill(fs.readFileSync(path.join(__dirname, 'legal', file), 'utf8')));
    };
  }
  app.get('/robots.txt', (req, res) => res.type('text/plain').send('User-agent: *\nDisallow: /app\nDisallow: /api/\nSitemap: ' + baseFor(req) + '/sitemap.xml\n'));
  // Free calculator pages. They exist so that a search for the tool lands on the tool.
  const LEGAL = [{ slug: 'terms', file: 'terms.html' }, { slug: 'privacy', file: 'privacy.html' }, { slug: 'refunds', file: 'refunds.html' }, { slug: 'cookies', file: 'cookies.html' }, { slug: 'delete-my-data', file: 'delete-my-data.html' }];
  const PAGES = ['/construction-bid-calculator', '/markup-vs-margin-calculator', '/government-bid-calculator'];
  app.get('/sitemap.xml', (req, res) => {
    const b = baseFor(req);
    const day = new Date().toISOString().slice(0, 10);
    res.type('application/xml').send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ['/'].concat(PAGES, LEGAL.map(l => '/' + l.slug)).map(p => '<url><loc>' + b + p + '</loc><lastmod>' + day + '</lastmod></url>').join('') + '</urlset>');
  });
  PAGES.forEach(p => app.get(p, (req, res) => res.type('html').send(publicPage(p.slice(1) + '.html'))));
  app.get('/contractor-bid-calculator', (req, res) => res.redirect(301, '/construction-bid-calculator'));
  // the raw .html files are templates, never served as they are
  app.get(/\.html?$/i, (req, res) => res.status(404).type('text/plain').send('Not found'));
  LEGAL.forEach(l => app.get('/' + l.slug, legal(l.file)));
  app.use('/fonts', express.static(path.join(PUB, 'fonts'), { maxAge: '30d', immutable: true }));
  app.use(express.static(PUB, { index: false, extensions: [], maxAge: '30m' }));
  return app;
}

module.exports = { createApp, sign, verify, cleanBase, signInEmailBody, DEFAULT_ADDRESS, describeDevice };
