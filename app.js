'use strict';
const path = require('path');
const fs = require('fs');
const express = require('express');
const crypto = require('crypto');
const { createStore, SESSION_DAYS } = require('./accounts');

const DEFAULT_ADDRESS = 'P.O. Box 19036, Anaheim, California 92817';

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

// A static, free site: the landing page, three calculator pages, the legal pages and the bid maker.
// No accounts, no payments, no database. Bids live in each visitor's own browser.
function createApp({ env, sendMail } = {}) {
  env = env || {};
  const cfg = {
    baseUrl: cleanBase(env.BASE_URL) || cleanBase(env.RENDER_EXTERNAL_URL),
    secure: env.NODE_ENV === 'production'
  };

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

  // Our own address: the cleaned BASE_URL, or else the address this request came in on.
  const PLACEHOLDER_HOST = /^https?:\/\/([^/]*\.)?(placeholder\.com|example\.(com|org|net)|yourdomain\.com|your-app\.onrender\.com|localhost)(:\d+)?$/i;
  function baseFor(req) {
    if (cfg.baseUrl && !PLACEHOLDER_HOST.test(cfg.baseUrl)) return cfg.baseUrl;
    return req.protocol + '://' + req.get('host');
  }

  // ===== Accounts (optional): email + password, each person's bids and business info saved on the server =====
  // Production keeps the files on a Render disk (DATA_DIR). With no disk set up, accounts stay off rather than lose data.
  const dataDir = env.DATA_DIR || (cfg.secure ? '' : path.join(__dirname, 'data'));
  const store = dataDir ? createStore(dataDir) : null;
  const mailer = sendMail || ((env.RESEND_API_KEY && env.MAIL_FROM) ? async (to, subject, text) => {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text, reply_to: env.CONTACT_EMAIL || undefined }) });
    if (!r.ok) throw new Error('mail ' + r.status + ': ' + (await r.text()).slice(0, 200));
  } : null);

  // Safe to expose: says the site is up and nothing else.
  app.get('/api/health', (req, res) => {
    res.json({ ok: true, baseUrl: cfg.baseUrl || 'not set (using the address visitors use)', accounts: Boolean(store), passwordResetEmail: Boolean(mailer) });
  });

  const COOKIE = 'bms_sid';
  function cookieToken(req) {
    const m = String(req.headers.cookie || '').match(/(?:^|;\s*)bms_sid=([A-Za-z0-9_-]{20,100})/);
    return m ? m[1] : '';
  }
  function setCookie(res, t) {
    res.setHeader('Set-Cookie', COOKIE + '=' + t + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + SESSION_DAYS * 86400 + (cfg.secure ? '; Secure' : ''));
  }
  function clearCookie(res) { res.setHeader('Set-Cookie', COOKIE + '=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' + (cfg.secure ? '; Secure' : '')); }
  // simple limits so nobody can guess passwords or flood the reset email
  const hits = new Map();
  function limited(key, max, minutes) {
    const now = Date.now(), h = hits.get(key) || [];
    const recent = h.filter(t => now - t < minutes * 6e4); recent.push(now); hits.set(key, recent);
    if (hits.size > 50000) hits.clear();
    return recent.length > max;
  }
  const ipOf = req => String(req.get('cf-connecting-ip') || req.ip || '');
  const acct = express.Router();
  acct.use(express.json({ limit: '2500kb' }));
  // a form on another site cannot use someone's sign-in
  acct.use((req, res, next) => {
    if (req.method === 'GET') return next();
    const o = req.get('origin');
    if (o && o.replace(/^https?:\/\//, '') !== req.get('host')) return res.status(403).json({ error: 'Not allowed.' });
    if (!/application\/json/.test(req.get('content-type') || '')) return res.status(415).json({ error: 'Not allowed.' });
    next();
  });
  acct.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!store && req.path !== '/') return res.status(503).json({ error: 'Accounts are being set up. Please try again later.' });
    next();
  });
  const who = req => (store ? store.session(cookieToken(req)) : null);
  acct.get('/', (req, res) => { const u = who(req); res.json({ available: Boolean(store), email: u ? u.email : null, canReset: Boolean(mailer) }); });
  acct.post('/signup', (req, res) => {
    if (limited('up:' + ipOf(req), 10, 60)) return res.status(429).json({ error: 'Too many tries. Please wait a few minutes.' });
    const b = req.body || {}, r = store.signUp(b.email, b.password);
    if (r.error) return res.status(400).json({ error: r.error });
    setCookie(res, store.newSession(r.id)); res.json({ email: r.email });
  });
  acct.post('/signin', (req, res) => {
    const b = req.body || {}, e = String(b.email || '').toLowerCase().trim();
    if (limited('in:' + ipOf(req), 20, 15) || limited('in:' + e, 10, 15)) return res.status(429).json({ error: 'Too many tries. Please wait 15 minutes, or use Forgot password.' });
    const u = store.signIn(b.email, b.password);
    if (!u) return res.status(401).json({ error: 'That email and password do not match.' });
    setCookie(res, store.newSession(u.id)); res.json({ email: u.email });
  });
  acct.post('/signout', (req, res) => { store.endSession(cookieToken(req)); clearCookie(res); res.json({ ok: true }); });
  acct.get('/data', (req, res) => {
    const u = who(req); if (!u) return res.status(401).json({ error: 'Please sign in.' });
    res.json({ email: u.email, data: store.getData(u.id) });
  });
  acct.put('/data', (req, res) => {
    const u = who(req); if (!u) return res.status(401).json({ error: 'Please sign in.' });
    const r = store.putData(u.id, req.body || {});
    if (r.error) return res.status(400).json(r);
    res.json(r);
  });
  const SAME = { message: 'If that email has an account, a link to set a new password is on its way. Check your spam folder too.' };
  acct.post('/forgot', async (req, res) => {
    if (!mailer) return res.status(503).json({ error: 'Password reset by email is not set up yet. Please contact us.' });
    const e = String((req.body || {}).email || '').toLowerCase().trim();
    if (limited('fg:' + ipOf(req), 5, 15) || limited('fg:' + e, 3, 60)) return res.json(SAME);
    const r = store.resetFor(e);
    res.json(SAME);   // same answer either way, so nobody can tell who has an account
    if (r) {
      const link = baseFor(req) + '/app#reset=' + r.token;
      mailer(r.email, 'Set a new password for Bid Margin Scout',
        'Someone asked to set a new password for your Bid Margin Scout account.\n\nTo choose a new password, open this link within 60 minutes:\n' + link +
        '\n\nIf you did not ask for this, ignore this email. Your password stays the same.\n\nBid Margin Scout\n' + String(env.BUSINESS_ADDRESS || DEFAULT_ADDRESS))
        .catch(err => console.error('Password reset email failed:', err.message));
    }
  });
  acct.post('/reset', (req, res) => {
    if (limited('rs:' + ipOf(req), 10, 15)) return res.status(429).json({ error: 'Too many tries. Please wait a few minutes.' });
    const b = req.body || {}, r = store.useReset(String(b.token || ''), b.password);
    if (r.error) return res.status(400).json({ error: r.error });
    setCookie(res, store.newSession(r.id)); res.json({ email: r.email });
  });
  acct.post('/delete', (req, res) => {
    const u = who(req); if (!u) return res.status(401).json({ error: 'Please sign in.' });
    if (limited('dl:' + u.id, 5, 15)) return res.status(429).json({ error: 'Too many tries. Please wait a few minutes.' });
    if (!store.signIn(u.email, (req.body || {}).password)) return res.status(401).json({ error: 'That password is not right.' });
    store.deleteUser(u.id); clearCookie(res); res.json({ ok: true });
  });
  app.use('/api/account', acct);

  // ===== Quote links: a short web link to the quote, so a text works on every phone (iPhone and Android alike) =====
  // A PDF attached to a text only survives iPhone-to-iPhone (iMessage); regular MMS to Android drops it. A link always works.
  const QDIR = dataDir ? path.join(dataDir, 'quotes') : '';
  const QDAYS = 180, QID = /^[A-Za-z0-9_-]{22}$/;
  if (QDIR) fs.mkdirSync(QDIR, { recursive: true });
  function cleanQuotes() {
    if (!QDIR) return;
    try { const old = Date.now() - QDAYS * 864e5; for (const f of fs.readdirSync(QDIR)) { const p = path.join(QDIR, f); if (fs.statSync(p).mtimeMs < old) fs.unlinkSync(p); } } catch (e) { /* best effort */ }
  }
  cleanQuotes(); const cleaner = setInterval(cleanQuotes, 6 * 3600e3); if (cleaner.unref) cleaner.unref();
  const qrouter = express.Router();
  qrouter.use(express.json({ limit: '2mb' }));
  qrouter.post('/', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const o = req.get('origin');
    if (o && o.replace(/^https?:\/\//, '') !== req.get('host')) return res.status(403).json({ error: 'Not allowed.' });
    if (!QDIR) return res.status(503).json({ error: 'Quote links are not available right now.' });
    if (limited('ql:' + ipOf(req), 60, 24 * 60)) return res.status(429).json({ error: 'Too many quotes sent today from this connection. Try again tomorrow.' });
    const b = req.body || {};
    let pdf;
    try { pdf = Buffer.from(String(b.pdf || ''), 'base64'); } catch (e) { pdf = Buffer.alloc(0); }
    if (pdf.length < 200 || pdf.length > 1500000 || pdf.slice(0, 5).toString('latin1') !== '%PDF-') return res.status(400).json({ error: 'That quote could not be saved.' });
    const t = v => String(v || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 120);
    const meta = { company: t(b.company), job: t(b.job), total: t(b.total), until: t(b.until), pay: String(b.pay || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 300),
      kind: ['quote', 'bill', 'paid'].includes(b.kind) ? b.kind : 'quote', lang: b.lang === 'es' ? 'es' : 'en', createdAt: Date.now() };
    const id = crypto.randomBytes(16).toString('base64url');
    fs.writeFileSync(path.join(QDIR, id + '.pdf'), pdf);
    fs.writeFileSync(path.join(QDIR, id + '.json'), JSON.stringify(meta));
    res.json({ url: baseFor(req) + '/q/' + id });
  });
  app.use('/api/quote-link', qrouter);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function quoteMeta(id) {
    if (!QDIR || !QID.test(id)) return null;
    try { return JSON.parse(fs.readFileSync(path.join(QDIR, id + '.json'), 'utf8')); } catch (e) { return null; }
  }
  app.get('/q/:id.pdf', (req, res) => {
    const m = quoteMeta(req.params.id); if (!m) return res.status(404).type('text/plain').send('This quote link has expired or does not exist. Ask the business to send it again.');
    res.setHeader('Cache-Control', 'private, max-age=300'); res.setHeader('X-Robots-Tag', 'noindex');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline; filename="Quote.pdf"');
    res.sendFile(path.join(QDIR, req.params.id + '.pdf'));
  });
  const QTXT = {
    en: { quote: ['Quote from', 'Total', 'Open the full quote'], bill: ['Bill from', 'Amount due', 'Open the full bill'], paid: ['Paid invoice from', 'Total paid', 'Open the paid invoice'],
      until: 'Good until ', pay: 'How to pay', paid: 'Paid. Thank you!', foot: 'To accept or ask a question, reply to the text or email this came in. Made with Bid Margin Scout.', who: 'Your contractor', nf: ['Quote not found', 'This link has expired or does not exist. Ask the business to send it again.'] },
    es: { quote: ['Cotización de', 'Total', 'Abrir la cotización completa'], bill: ['Factura de', 'Total a pagar', 'Abrir la factura completa'], paid: ['Factura pagada de', 'Total pagado', 'Abrir la factura pagada'],
      until: 'Válida hasta el ', pay: 'Cómo pagar', paid: 'Pagada. ¡Gracias!', foot: 'Para aceptar o hacer una pregunta, responda al mensaje de texto o correo en el que llegó esto. Hecho con Bid Margin Scout.', who: 'Su contratista', nf: ['No se encontró', 'Este enlace ya venció o no existe. Pida al negocio que se lo envíe de nuevo.'] }
  };
  app.get('/q/:id', (req, res) => {
    const id = req.params.id, m = quoteMeta(id);
    res.setHeader('Cache-Control', 'private, max-age=300'); res.setHeader('X-Robots-Tag', 'noindex');
    if (!m) return res.status(404).type('html').send('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Quote not found</title><body style="font:18px/1.5 system-ui,sans-serif;max-width:560px;margin:40px auto;padding:0 18px"><h1>Quote not found</h1><p>This quote link has expired or does not exist. Ask the business to send it again.</p><p lang="es">Este enlace ya venció o no existe. Pida al negocio que se lo envíe de nuevo.</p></body>');
    const L = QTXT[m.lang === 'es' ? 'es' : 'en'], K = L[m.kind] ? m.kind : 'quote', W = L[K];
    res.type('html').send('<!doctype html><html lang="' + (m.lang === 'es' ? 'es' : 'en') + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>' + esc(W[0] + ' ' + (m.company || L.who)) + '</title>' +
      '<style>body{margin:0;background:#f4f4f5;color:#09090b;font:18px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}main{max-width:560px;margin:0 auto;padding:28px 18px 40px}.card{background:#fff;border:1px solid #e4e4e7;border-radius:16px;padding:24px}h1{font-size:26px;line-height:1.2;margin:0 0 6px}.job{color:#52525b;margin:0 0 18px}.total{font-size:34px;font-weight:700;margin:0}.k{font-size:13px;text-transform:uppercase;letter-spacing:.06em;color:#71717a;margin:0}.until{color:#52525b;margin:6px 0 22px}.paid{display:inline-block;color:#15803d;border:2px solid #15803d;border-radius:8px;padding:2px 10px;font-weight:800;margin:8px 0 18px}.pay{background:#f4f4f5;border-radius:10px;padding:12px 14px;margin:0 0 20px}.btn{display:block;text-align:center;background:#ea580c;color:#0b1220;font-weight:700;font-size:20px;text-decoration:none;padding:16px;border-radius:12px}.btn:focus-visible{outline:3px solid #0b1220;outline-offset:3px}p.small{font-size:14px;color:#71717a;margin-top:22px}</style></head><body><main><div class="card">' +
      '<p class="k">' + esc(W[0]) + '</p><h1>' + esc(m.company || L.who) + '</h1>' + (m.job ? '<p class="job">' + esc(m.job) + '</p>' : '') +
      (m.total ? '<p class="k">' + esc(W[1]) + '</p><p class="total">' + esc(m.total) + '</p>' : '') +
      (K === 'quote' ? (m.until ? '<p class="until">' + esc(L.until + m.until) + '</p>' : '<p class="until"></p>') : '') +
      (K === 'paid' ? '<p class="paid">' + esc(L.paid) + '</p>' : '') +
      (K === 'bill' ? '<p class="until"></p>' + (m.pay ? '<div class="pay"><p class="k">' + esc(L.pay) + '</p>' + esc(m.pay) + '</div>' : '') : '') +
      '<a class="btn" href="/q/' + id + '.pdf">' + esc(W[2]) + '</a></div>' +
      '<p class="small">' + esc(L.foot) + '</p></main></body></html>');
  });


  const PUB = path.join(__dirname, 'public');
  const APP_DIR = path.join(__dirname, 'private');

  function contactEmail() { return String(env.CONTACT_EMAIL || '').trim().replace(/[^A-Za-z0-9@._+-]/g, ''); }
  function contactHtml() {
    const contact = contactEmail();
    return contact ? 'email us at <a href="mailto:' + contact + '">' + contact + '</a>' : 'write to us at the mailing address on this page';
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

  app.get('/', (req, res) => res.type('html').send(publicPage('index.html')));
  // The bid maker. Free and open to everyone. The browser re-checks it on every visit so updates show up.
  app.get('/app', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(APP_DIR, 'app.html'));
  });
  app.get('/robots.txt', (req, res) => res.type('text/plain').send('User-agent: *\nDisallow: /app\nDisallow: /api/\nDisallow: /q/\nSitemap: ' + baseFor(req) + '/sitemap.xml\n'));

  const LEGAL = [{ slug: 'terms', file: 'terms.html' }, { slug: 'privacy', file: 'privacy.html' }, { slug: 'cookies', file: 'cookies.html' }, { slug: 'delete-my-data', file: 'delete-my-data.html' }];
  const PAGES = ['/construction-bid-calculator', '/markup-vs-margin-calculator', '/government-bid-calculator'];
  app.get('/sitemap.xml', (req, res) => {
    const b = baseFor(req);
    const day = new Date().toISOString().slice(0, 10);
    res.type('application/xml').send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ['/'].concat(PAGES, LEGAL.map(l => '/' + l.slug)).map(p => '<url><loc>' + b + p + '</loc><lastmod>' + day + '</lastmod></url>').join('') + '</urlset>');
  });
  PAGES.forEach(p => app.get(p, (req, res) => res.type('html').send(publicPage(p.slice(1) + '.html'))));
  app.get('/contractor-bid-calculator', (req, res) => res.redirect(301, '/construction-bid-calculator'));
  // The refund page is gone because the service is free. Old links go to the Terms.
  app.get('/refunds', (req, res) => res.redirect(301, '/terms'));
  // the raw .html files are templates, never served as they are
  app.get(/\.html?$/i, (req, res) => res.status(404).type('text/plain').send('Not found'));
  LEGAL.forEach(l => app.get('/' + l.slug, legal(l.file)));
  app.use('/fonts', express.static(path.join(PUB, 'fonts'), { maxAge: '30d', immutable: true }));
  app.use(express.static(PUB, { index: false, extensions: [], maxAge: '30m' }));
  return app;
}

module.exports = { createApp, cleanBase, DEFAULT_ADDRESS };
