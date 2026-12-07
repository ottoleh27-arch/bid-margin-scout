'use strict';
const path = require('path');
const fs = require('fs');
const express = require('express');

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
function createApp({ env } = {}) {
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

  // Safe to expose: says the site is up and nothing else.
  app.get('/api/health', (req, res) => {
    res.json({ ok: true, baseUrl: cfg.baseUrl || 'not set (using the address visitors use)' });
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
  app.get('/robots.txt', (req, res) => res.type('text/plain').send('User-agent: *\nDisallow: /app\nDisallow: /api/\nSitemap: ' + baseFor(req) + '/sitemap.xml\n'));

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
