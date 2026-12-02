'use strict';
const crypto = require('crypto');
const path = require('path');
const express = require('express');

const COOKIE = 'bms_session';
const SESSION_DAYS = 35;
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

function createApp({ stripe, extractRows, sendMail, env }) {
  const cfg = {
    secret: String(env.SESSION_SECRET || '').trim(),
    priceId: String(env.STRIPE_PRICE_ID || '').trim().replace(/^["']+|["']+$/g, ''),
    baseUrl: cleanBase(env.BASE_URL) || cleanBase(env.RENDER_EXTERNAL_URL),
    scanLimit: Number(env.SCANS_PER_MONTH || 150),
    secure: env.NODE_ENV === 'production'
  };
  if (cfg.secret.length < 16) throw new Error('SESSION_SECRET is ' + cfg.secret.length + ' characters long but must be at least 16. Set it to a long random value in your host\'s environment settings.');

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '7mb' }));

  const activeCache = new Map();   // customerId -> { ok, t }
  const scanCounts = new Map();    // customerId:YYYY-MM -> count
  const recent = new Map();        // customerId -> [timestamps]

  async function isActive(cid) {
    const hit = activeCache.get(cid);
    if (hit && Date.now() - hit.t < 60000) return hit.ok;
    const subs = await stripe.subscriptions.list({ customer: cid, status: 'all', limit: 10 });
    const ok = subs.data.some(s => ACTIVE.has(s.status));
    activeCache.set(cid, { ok, t: Date.now() });
    return ok;
  }

  function setSession(res, cid) {
    const exp = Date.now() + SESSION_DAYS * 86400000;
    const parts = [COOKIE + '=' + encodeURIComponent(sign({ cid, exp, t: 's' }, cfg.secret)),
      'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=' + SESSION_DAYS * 86400];
    if (cfg.secure) parts.push('Secure');
    res.setHeader('Set-Cookie', parts.join('; '));
  }

  function session(req) { const p = verify(readCookie(req, COOKIE), cfg.secret); return p && p.t === 's' ? p : null; }

  // Our own address: the cleaned BASE_URL, or else the address this request came in on.
  const PLACEHOLDER_HOST = /^https?:\/\/([^/]*\.)?(placeholder\.com|example\.(com|org|net)|yourdomain\.com|your-app\.onrender\.com|localhost)(:\d+)?$/i;
  function baseFor(req) {
    if (cfg.baseUrl && !PLACEHOLDER_HOST.test(cfg.baseUrl)) return cfg.baseUrl;
    return req.protocol + '://' + req.get('host');
  }

  function needStripe(req, res, next) {
    if (!stripe || !cfg.priceId) {
      const missing = [!stripe && 'STRIPE_SECRET_KEY', !cfg.priceId && 'STRIPE_PRICE_ID'].filter(Boolean);
      return res.status(503).json({ error: 'Billing is not set up. Missing in Render: ' + missing.join(', ') + '.' });
    }
    next();
  }

  const wrap = fn => (req, res) => fn(req, res).catch(err => {
    console.error(err.message);
    res.status(500).json({ error: 'Something went wrong. Try again.' });
  });

  // Safe to expose: reports only whether settings are present, never their values.
  app.get('/api/health', (req, res) => {
    const key = String(env.STRIPE_SECRET_KEY || '');
    res.json({
      ok: true,
      stripeKey: key.startsWith('sk_test_') ? 'test' : key.startsWith('sk_live_') ? 'live' : key ? 'wrong-type' : 'missing',
      priceId: !cfg.priceId ? 'missing' : /^price_/.test(cfg.priceId) ? 'ok' : /^prod_/.test(cfg.priceId) ? 'product-id (auto-resolving)' : 'wrong-type',
      baseUrl: cfg.baseUrl || 'not set (using the address visitors use)',
      anthropicKey: env.ANTHROPIC_API_KEY ? 'set' : 'missing',
      emailSignIn: env.RESEND_API_KEY ? 'set' : 'missing'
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

  app.post('/api/checkout', needStripe, wrap(async (req, res) => {
    let out;
    try {
      out = await stripe.checkout.sessions.create({
        mode: 'subscription',
        line_items: [{ price: await priceFor(), quantity: 1 }],
        allow_promotion_codes: true,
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
    const out = await stripe.billingPortal.sessions.create({ customer: s.cid, return_url: baseFor(req) });
    res.json({ url: out.url });
  }));

  app.post('/api/logout', (req, res) => {
    res.setHeader('Set-Cookie', COOKIE + '=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax');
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

    let rows;
    try { rows = await extractRows(m[2], m[1]); }
    catch (e) { console.error(e.message); return res.status(502).json({ error: 'Could not read the image. Try a clearer screenshot.' }); }

    times.push(now); recent.set(s.cid, times);
    scanCounts.set(key, used + 1);
    res.json({ rows, scansLeft: cfg.scanLimit - used - 1 });
  }));

  // Sign-in by email link, for subscribers on a new device or after clearing cookies.
  const restoreHits = new Map(); // ip -> [timestamps]
  app.post('/api/restore', needStripe, wrap(async (req, res) => {
    const reply = { ok: true, message: 'If that email has an active subscription, a sign-in link is on its way. It works for 15 minutes.' };
    const raw = String((req.body && req.body.email) || '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(raw) || raw.length > 200) return res.json(reply);
    const now = Date.now();
    const hits = (restoreHits.get(req.ip) || []).filter(t => now - t < 15 * 60000);
    if (hits.length >= 5) return res.status(429).json({ error: 'Too many tries. Wait a few minutes.' });
    hits.push(now); restoreHits.set(req.ip, hits);
    for (const email of new Set([raw, raw.toLowerCase()])) {
      const found = await stripe.customers.list({ email, limit: 5 });
      for (const c of found.data) {
        if (await isActive(c.id)) {
          const token = sign({ cid: c.id, exp: now + 15 * 60000, t: 'l' }, cfg.secret);
          try { await sendMail(email, cfg.baseUrl + '/api/login?token=' + encodeURIComponent(token)); }
          catch (e) { console.error('sign-in email failed: ' + e.message); }
          return res.json(reply);
        }
      }
    }
    res.json(reply);
  }));

  app.get('/api/login', needStripe, wrap(async (req, res) => {
    const p = verify(String(req.query.token || ''), cfg.secret);
    if (!p || p.t !== 'l' || !(await isActive(p.cid))) return res.redirect('/?claim=invalid');
    setSession(res, p.cid);
    res.redirect('/app');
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
    res.sendFile(path.join(PUB, 'index.html'));
  }));
  app.get('/app', wrap(async (req, res) => {
    if (!(await subscriber(req))) return res.redirect('/');
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(path.join(PRIV, 'app.html'));
  }));
  app.use(express.static(PUB, { index: false }));
  return app;
}

module.exports = { createApp, sign, verify, cleanBase };
