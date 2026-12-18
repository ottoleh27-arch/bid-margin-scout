'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { createApp, cleanBase } = require('../app');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

async function boot(env) {
  const server = createApp({ env: env || { BASE_URL: 'http://localhost', SITE_EMAIL: 'help@example.com' } }).listen(0);
  await new Promise(r => server.once('listening', r));
  return { base: 'http://127.0.0.1:' + server.address().port, server };
}


// ---- the free, static site ----
test('the landing page and the bid maker are open to everyone, with no account', async () => {
  const { base, server } = await boot();
  const home = await fetch(base + '/', { redirect: 'manual' });
  assert.equal(home.status, 200);
  const html = await home.text();
  assert.ok(html.includes('href="/app"') && /free/i.test(html));
  assert.ok(!/checkout|subscribe|\$20|free trial|per month|\/mo\b/i.test(html), 'landing has no subscription or trial wording');
  assert.ok(html.includes('1% online payment fee') && html.includes('1% for Bid Margin Scout (at least $1, at most $50)') && !html.includes('0.5%') && /Cash, check/i.test(html), 'landing states the online payment fees up front');
  const app = await fetch(base + '/app', { redirect: 'manual' });
  assert.equal(app.status, 200);
  assert.match(app.headers.get('cache-control') || '', /no-cache/);
  assert.ok((await app.text()).includes('id="viewCalc"'));
  assert.ok(!(home.headers.get('set-cookie') || '') && !(app.headers.get('set-cookie') || ''), 'no cookie unless someone signs in');
  server.close();
});

test('everything billing and screenshot-scan is gone from the server', async () => {
  const { base, server } = await boot();
  for (const p of ['/api/checkout', '/api/claim', '/api/me', '/api/portal', '/api/logout', '/api/scan', '/api/restore', '/api/login', '/api/login/start']) {
    for (const method of ['GET', 'POST']) {
      const r = await fetch(base + p, { method, redirect: 'manual' });
      assert.ok(r.status === 404, method + ' ' + p + ' should be 404, got ' + r.status);
    }
  }
  const src = read('app.js') + read('server.js') + read('package.json') + read('render.yaml');
  assert.ok(!/anthropic|SESSION_SECRET|sk_live|sk_test/i.test(src), 'no scan code, old settings or Stripe keys left');
  assert.ok(!fs.existsSync(path.join(ROOT, 'extract.js')) && !fs.existsSync(path.join(ROOT, 'legal', 'refunds.html')));
  server.close();
});

test('security headers are set and the legal pages are served with business details', async () => {
  const { base, server } = await boot();
  const r = await fetch(base + '/');
  const h = n => r.headers.get(n) || '';
  assert.match(h('content-security-policy'), /default-src 'self'/);
  assert.match(h('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(h('x-content-type-options'), 'nosniff');
  assert.equal(h('x-frame-options'), 'DENY');
  assert.ok(!h('x-powered-by'));
  for (const slug of ['terms', 'privacy', 'cookies', 'delete-my-data']) {
    const p = await fetch(base + '/' + slug);
    assert.equal(p.status, 200, slug);
    const t = await p.text();
    assert.ok(!/@@[A-Z]+@@/.test(t), slug + ' has an unfilled placeholder');
    assert.ok(t.includes('P.O. Box 19036') && t.includes('help@example.com'), slug + ' shows the business details');
    assert.ok(!/non-refundable|renews automatically|7-day|\$20|0\.5%|bid maker/i.test(t), slug + ' has no old billing terms or old fees');
  }
  const terms = await (await fetch(base + '/terms')).text(), priv = await (await fetch(base + '/privacy')).text();
  assert.ok(terms.includes('1% of the payment, at least $1 and at most $50') && terms.includes('Stripe Services Agreement') && /Electronic signatures and records/.test(terms) && /Reminder emails/.test(terms) && /If you received a quote or bill/.test(terms), 'terms match the site: fees, Stripe, signatures, reminders, customers');
  assert.ok(/Signatures/.test(priv) && priv.includes('Resend') && priv.includes('180 days') && /Global Privacy Control/.test(priv), 'privacy policy covers signatures, email provider, retention and GPC');
  const del = await (await fetch(base + '/delete-my-data')).text();
  assert.ok(del.includes('mailto:help@example.com'));
  assert.equal((await fetch(base + '/terms.html')).status, 404, 'raw template files are not served');
  const fl = await fetch(base + '/flyer.pdf'); assert.equal(fl.status, 200, 'the flyer PDF is served'); assert.match(fl.headers.get('content-type') || '', /pdf/);
  server.close();
});

test('the old refund page redirects to the terms and the contact line falls back to the address', async () => {
  const { base, server } = await boot();
  const r = await fetch(base + '/refunds', { redirect: 'manual' });
  assert.equal(r.status, 301); assert.equal(r.headers.get('location'), '/terms');
  server.close();
  const b = await boot({ SITE_EMAIL: '' });
  const t = await (await fetch(b.base + '/terms')).text();
  assert.ok(/mailing address on this page/.test(t) && !/Stripe receipt/i.test(t));
  b.server.close();
  const c = await boot({ CONTACT_EMAIL: 'someone.personal@gmail.com' });
  const pages = (await Promise.all(['/terms', '/privacy', '/cookies', '/delete-my-data'].map(async p => (await fetch(c.base + p)).text()))).join('');
  assert.ok(pages.includes('bidmarginscout@gmail.com') && !pages.includes('someone.personal'), 'public pages show only the business inbox, never an old personal address');
  c.server.close();
});

test('health says the site is up and exposes no settings', async () => {
  const { base, server } = await boot();
  const j = await (await fetch(base + '/api/health')).json();
  assert.equal(j.ok, true);
  assert.deepEqual(Object.keys(j).sort(), ['accounts', 'baseUrl', 'ok', 'onlinePayments', 'passwordResetEmail']);
  server.close();
});

test('BASE_URL is cleaned up from common typing mistakes', () => {
  assert.equal(cleanBase('https://bidmarginscout.com/'), 'https://bidmarginscout.com');
  assert.equal(cleanBase('  "bidmarginscout.com"  '), 'https://bidmarginscout.com');
  assert.equal(cleanBase('my site is https://bidmarginscout.com/ ok'), 'https://bidmarginscout.com');
  assert.equal(cleanBase('not a url'), '');
  assert.equal(cleanBase(''), '');
});

test('robots and sitemap list the real pages, not the app or the removed refund page', async () => {
  const { base, server } = await boot({ BASE_URL: 'https://bidmarginscout.com' });
  const robots = await (await fetch(base + '/robots.txt')).text();
  assert.match(robots, /Disallow: \/app/); assert.match(robots, /Sitemap: https:\/\/bidmarginscout\.com\/sitemap\.xml/);
  const map = await (await fetch(base + '/sitemap.xml')).text();
  for (const p of ['/', '/construction-bid-calculator', '/markup-vs-margin-calculator', '/terms', '/privacy', '/cookies', '/delete-my-data'])
    assert.ok(map.includes('<loc>https://bidmarginscout.com' + p + '</loc>'), p);
  assert.ok(!map.includes('government'), 'the government page is no longer listed');
  const gov = await fetch(base + '/government-bid-calculator', { redirect: 'manual' });
  assert.equal(gov.status, 301); assert.equal(gov.headers.get('location'), '/', 'old government links land on the home page');
  assert.ok(!map.includes('/refunds') && !map.includes('/app<'));
  server.close();
});

test('a placeholder BASE_URL is ignored in favour of the real request address', async () => {
  const { base, server } = await boot({ BASE_URL: 'https://placeholder.com' });
  const map = await (await fetch(base + '/sitemap.xml')).text();
  assert.ok(map.includes('<loc>' + base + '/</loc>'), map.slice(0, 300));
  server.close();
});

test('calculator pages: own title, canonical link, free open-the-bid-maker buttons and no billing', async () => {
  const { base, server } = await boot();
  for (const slug of ['construction-bid-calculator', 'markup-vs-margin-calculator']) {
    const r = await fetch(base + '/' + slug);
    assert.equal(r.status, 200, slug);
    const h = await r.text();
    assert.ok(h.includes('<link rel="canonical" href="https://bidmarginscout.com/' + slug + '">'), slug + ' canonical');
    assert.ok(/<title>[^<]{20,}<\/title>/.test(h) && /application\/ld\+json/.test(h), slug + ' title and schema');
    assert.ok((h.match(/href="\/app"/g) || []).length >= 2, slug + ' links to the bid maker');
    assert.ok(!/data-buy|\/api\/checkout|\/refunds|free trial|\$20|non-refundable|Stripe/i.test(h), slug + ' has no billing');
    assert.ok(!/@@[A-Z]+@@/.test(h));
  }
  const old = await fetch(base + '/contractor-bid-calculator', { redirect: 'manual' });
  assert.equal(old.status, 301); assert.equal(old.headers.get('location'), '/construction-bid-calculator');
  server.close();
});

test('every element id a page script looks up exists on that page', () => {
  for (const file of ['public/index.html', 'private/app.html']) {
    const html = read(file);
    const script = html.split('<script>')[1] || '';
    const wanted = new Set([...script.matchAll(/\$\('([A-Za-z0-9_-]+)'\)/g)].map(m => m[1]));
    const have = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
    // Row inputs such as c0 are created by the page at run time, so skip those.
    // setting inputs are built at run time from the FIELDS list, so count those as present
    const built = new Set([...script.matchAll(/\{(?:h:1,)?id:'(\w+)'/g)].map(m => m[1]));
    const missing = [...wanted].filter(id => !have.has(id) && !built.has(id) && !/^[a-z]\d+$/.test(id));
    assert.deepEqual(missing, [], file + ' script looks for missing ids: ' + missing.join(', '));
  }
});

test('the app has six tabs: Home, Bid maker, Active quotes, Customers, My business, Sign in', () => {
  const html = read('private/app.html');
  const nav = html.match(/<nav class="snav"[\s\S]*?<\/nav>/)[0];
  assert.deepEqual([...nav.matchAll(/data-view="(\w+)"/g)].map(m => m[1]), ['home', 'calc', 'saved', 'customers', 'biz', 'account']);
  const bnav = html.match(/id="bnav"[\s\S]*?<\/nav>/)[0];
  assert.equal((bnav.match(/data-view="/g) || []).length, 6);
  for (const id of ['viewHome', 'viewCalc', 'viewSaved', 'viewBiz', 'quoteDlg', 'homeRecent', 'homeSetup', 'setupDock', 'bigPrice', 'qPdf', 'qText', 'qEmail'])
    assert.ok(html.includes('id="' + id + '"'), id);
  // pages and features that were taken out for now (see REMOVED.md)
  for (const id of ['viewReports', 'viewInvoices', 'viewCompare', 'billBtn', 'signOut', 'scanBtn', 'moreDlg', 'repKpis', 'repBars', 'repTable', 'repLost', 'homeRem', 'homeWelcome', 'bzCredAdd', 'bzClAdd', 'bigMargin'])
    assert.ok(!html.includes('id="' + id + '"'), id + ' should be gone');
  assert.ok(!/js\.stripe\.com|sk_live|pk_live/i.test(html), 'no Stripe code or keys in the app; payments happen on Stripe’s own page');
  assert.deepEqual([...new Set([...html.matchAll(/'(\/api\/[\w/-]*)/g)].map(m => m[1].replace(/\/$/, '')))].every(u => u.startsWith('/api/account') || u === '/api/quote-link'), true, 'the app only talks to the account and quote-link APIs');
});

test('saved customers: a Customers page, a picker in the send dialog, saved when you send', () => {
  const html = read('private/app.html');
  for (const id of ['viewCustomers', 'custList', 'custAdd', 'qPickCust', 'cuName', 'cuPhone']) assert.ok(html.includes('id="' + id + '"'), id);
  assert.ok(/function custRemember\(/.test(html) && /persist\(\); custRemember\(\);/.test(html), 'sending saves the customer');
});

test('quote, bill and paid invoice: the papers and the texts follow the kind and the language', () => {
  const src = read('private/app.html');
  const usd2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const textMessage = new Function('usd2', 'round2', 'var docLang;' + appFn(src, 'dueOf') + appFn(src, 'textMessage') + '; return textMessage;')(usd2, n => Math.round(n * 100) / 100);
  const q = { company: { name: 'Joe Plumbing', contact: '(714) 555-0000' }, customer: { name: 'Maria' }, job: 'Water heater', total: 1320, dep: 0, depAmt: 0, until: 'Jan 6, 2027', pay: 'Zelle 714-555-0000' };
  const bill = textMessage({ ...q, kind: 'bill' }, { link: 'https://x/q/1' });
  assert.ok(bill.includes('Here is your bill for Water heater.') && bill.includes('Amount due: $1,320.00') && bill.includes('How to pay: Zelle 714-555-0000') && bill.includes('https://x/q/1'));
  const paid = textMessage({ ...q, kind: 'paid' }, { link: 'https://x/q/2' });
  assert.ok(paid.includes('Thank you for your payment of $1,320.00 for Water heater.') && paid.includes('Your paid invoice is here:'));
  const es = textMessage({ ...q, kind: 'quote', lang: 'es' }, { link: 'https://x/q/3' });
  assert.ok(es.startsWith('Hola Maria, le saluda Joe Plumbing.') && es.includes('Vea su cotización completa aquí:'));
  for (const id of ['qKinds', 'aqQuoted', 'aqBilled', 'aqPaid', 'bzPay', 'bzDocLang', 'langBtn']) assert.ok(src.includes('id="' + id + '"'), id);
});

test('public pages show no stray backslash text (a build bug once printed \\n at the top of the page)', () => {
  ['index.html', 'markup-vs-margin-calculator.html', 'construction-bid-calculator.html'].forEach((f) => {
    const html = read('public/' + f);
    const outsideScripts = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
    assert.ok(!/\\n/.test(outsideScripts), f + ' has a literal backslash-n in the page text');
    assert.ok(!/<\/script>\\n/.test(html), f + ' has a literal backslash-n after a script tag');
  });
});

test('home page: free, one clear button to the bid maker, FAQ schema and SEO basics', () => {
  const html = read('public/index.html');
  for (const s of ['Start free', 'Is it really free?', 'Where is my information kept?', 'owner-operators', 'Do I need a contractor’s license to use it?', '<link rel="canonical"', 'application/ld+json'])
    assert.ok(html.includes(s), s);
  assert.ok((html.match(/"@type": ?"Question"/g) || []).length >= 10, 'FAQ schema should list every question');
  assert.ok(!/"offers"|"price"|priceCurrency/i.test(html) || /"price": ?"0"/.test(html), 'structured data shows no paid price');
});

test('PDF quote: the PDF maker is self-hosted (works under the strict script policy) and the app uses it', async () => {
  const { base, server } = await boot();
  const js = await fetch(base + '/vendor/jspdf-4.2.1.min.js');
  assert.equal(js.status, 200); assert.match(js.headers.get('content-type'), /javascript/);
  const body = await js.text(); assert.ok(body.length > 100000 && /jsPDF/.test(body), 'real library');
  assert.ok(!/(^|[^\w.])eval\(|new Function\(/.test(body), 'needs no unsafe-eval');
  const lic = await fetch(base + '/vendor/jspdf-LICENSE.txt'); assert.equal(lic.status, 200); assert.match(await lic.text(), /Permission is hereby granted/);
  const csp = (await fetch(base + '/')).headers.get('content-security-policy') || '';
  const scriptSrc = (csp.match(/script-src [^;]+/) || [''])[0], others = csp.replace(/form-action [^;]+/, '');
  assert.ok(/script-src 'self'/.test(csp) && !/unsafe-eval/.test(csp) && !/https?:\/\//.test(scriptSrc) && !/https?:\/\/(?!127)/.test(others), 'csp keeps scripts on our own site (only forms may continue to Stripe checkout): ' + csp);
  assert.match(csp, /form-action 'self' https:\/\/checkout\.stripe\.com(;|$)/);
  const app = await (await fetch(base + '/app')).text();
  for (const id of ['qSend', 'qPdf', 'qText', 'qEmail', 'bnav']) assert.ok(app.includes('id="' + id + '"'), id + ' is in the app');
  assert.ok(app.includes('/vendor/jspdf-4.2.1.min.js'));
  server.close();
});

// ---- bid models and rule checks (core code shared with the page) ----
function loadCore() {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'core.js'), 'utf8');
  return new Function(src + '; return { computeBid, checkRules, verdict, wageFlags };')();
}
const baseP = { margin: 15, apr: 10, govDays: 45, supDays: 30, bond: 0, fixed: 150, months: 12 };

test('labor bid: wages, fringe, overhead and financing add up', () => {
  const C = loadCore();
  const N = C.computeBid('labor', [{ people: 2, hrs: 2080, wage: 16, rate: null }], { ...baseP, supDays: 14, fringe: 22, hw: 0, oh: 12, odc: 5000, subs: 0 });
  const wages = 66560, fringe = wages * 0.22, oh = (wages + fringe) * 0.12, fin = (wages + fringe + 5000) * 0.10 * 31 / 365;
  const cost = wages + fringe + oh + 5000 + fin + 150;
  assert.ok(Math.abs(N.cost - cost) < 1, 'cost ' + N.cost + ' vs ' + cost);
  assert.ok(Math.abs(N.profit - (N.rev - cost)) < 1);
  assert.equal(N.priced, true);
});

test('construction bid: price from cost, contingency, overhead and margin; sub share excludes materials', () => {
  const C = loadCore();
  const N = C.computeBid('construction', [{ cat: 'Materials', qty: 1, cost: 10000 }, { cat: 'Subcontractor', qty: 1, cost: 5000 }],
    { ...baseP, contPct: 5, ohPct: 10, retPct: 0, retDays: 0 });
  assert.ok(Math.abs(N.rev - (15000 * 1.05 * 1.10) / 0.85) < 0.01);
  assert.ok(Math.abs(N.subPct - 5000 / (N.rev - 10000) * 100) < 0.01);
});

test('freight bid: cost per trip from miles, fuel, driver and upkeep', () => {
  const C = loadCore();
  const N = C.computeBid('freight', [{ trips: 100, miles: 100, extra: 10, price: null }], { ...baseP, fuel: 4, mpg: 6.5, driver: 0.65, maint: 0.2, dead: 10 });
  const perTrip = 110 * (4 / 6.5 + 0.65 + 0.2) + 10;
  const fin = 100 * perTrip * 0.10 * 15 / 365;
  assert.ok(Math.abs(N.cost - (100 * perTrip + fin + 150)) < 1);
});

test('negative and missing numbers never produce NaN results', () => {
  const C = loadCore();
  for (const model of ['supplies', 'labor', 'construction', 'freight']) {
    const N = C.computeBid(model, [{ qty: -3, cost: -5, people: -1, hrs: 0, wage: -2, trips: 0, miles: 0, cat: 'Materials' }, {}], { ...baseP, margin: 95 });
    for (const k of ['rev', 'cost', 'profit', 'cash']) assert.ok(Number.isFinite(N[k]), model + ' ' + k);
  }
});

test('construction: labor burden, change orders and allowances change price and cost', () => {
  const C = loadCore();
  const rows = [{ desc: 'Crew', cat: 'Labor', qty: 100, unit: 'HR', cost: 50 }];
  const a = C.computeBid('construction', rows, { ...baseP, apr: 0, contPct: 0, ohPct: 0, burden: 0, fixed: 0 });
  const b = C.computeBid('construction', rows, { ...baseP, apr: 0, contPct: 0, ohPct: 0, burden: 20, fixed: 0, coAmt: 1000, coCost: 600, allow: 500 });
  assert.ok(Math.abs(b.rev - (a.rev * 1.2 + 1500)) < 1, 'rev ' + b.rev);
  assert.ok(Math.abs(b.cost - (5000 * 1.2 + 600 + 500)) < 1, 'cost ' + b.cost);
  assert.ok(Math.abs(b.markup - b.profit / b.cost) < 1e-9);
  assert.ok(Math.abs(b.breakEven - b.cost) < 1e-9);
});

test('private jobs get no government subcontracting or set-aside checks', () => {
  const C = loadCore();
  const rows = [{ desc: 'Sub', cat: 'Subcontractor', qty: 1, unit: 'LS', cost: 90000 }];
  const p = { ...baseP, buyer: 'private', setAside: true, ctype: 'specialty', contPct: 0, ohPct: 0 };
  const N = C.computeBid('construction', rows, p);
  const ck = C.checkRules('construction', p, N, rows);
  assert.equal(ck.sub.level, 'info');
  assert.ok(!/cap|limit/i.test(ck.bond.text));
  const gov = C.checkRules('construction', { ...p, buyer: 'federal' }, N, rows);
  assert.equal(gov.sub.level, 'bad');
});

test('pricing by markup, material waste and tax, and rows left out', () => {
  const C = loadCore();
  const z = { ...baseP, apr: 0, contPct: 0, ohPct: 0, burden: 0, fixed: 0 };
  const rows = [{ desc: 'Lumber', cat: 'Materials', qty: 1, unit: 'LS', cost: 1000 }, { desc: 'Optional deck', cat: 'Other', qty: 1, unit: 'LS', cost: 5000, off: true }];
  const mg = C.computeBid('construction', rows, { ...z, margin: 20 });
  assert.ok(Math.abs(mg.rev - 1250) < 0.01, 'margin price ' + mg.rev);
  const mk = C.computeBid('construction', rows, { ...z, margin: 20, pm: 'markup' });
  assert.ok(Math.abs(mk.rev - 1200) < 0.01, 'markup price ' + mk.rev);
  const wt = C.computeBid('construction', rows, { ...z, margin: 20, waste: 10, tax: 8 });
  assert.ok(Math.abs(wt.cost - 1000 * 1.1 * 1.08) < 0.01, 'cost ' + wt.cost);
  assert.equal(mg.missing, 0);
  const sup = C.computeBid('supplies', [{ desc: 'a', qty: 1, unit: 'EA', cost: 10, bid: null }], { ...baseP, margin: 25, pm: 'markup' });
  assert.ok(Math.abs(sup.rev - 12.5) < 0.01);
});

test('quick bid check math: the worked example, a quote under the goal, and bad typing', () => {
  const q = require('../public/qc.js');
  const v = { mat: 6200, hrs: 120, rate: 46.5, sub: 1800, oth: 400, oh: 10, mode: 'margin', pct: 20, quote: 0 };
  const r = q.calc(v);
  assert.equal(Math.round(r.cost), 15378); assert.equal(q.money(r.price), '$19,223'); assert.equal(q.money(r.profit), '$3,845');
  assert.equal(q.pct(r.margin), '20%'); assert.equal(q.pct(r.markup), '25%');
  const under = q.calc(Object.assign({}, v, { quote: 17000 }));
  assert.equal(q.pct(under.margin), '9.5%'); assert.ok(/Thin/.test(under.verdict.text));
  const loss = q.calc(Object.assign({}, v, { quote: 15000 }));
  assert.ok(loss.profit < 0); assert.ok(/Reprice/.test(loss.verdict.text));
  assert.equal(q.num('$6,200.50'), 6200.5); assert.equal(q.num('abc'), 0); assert.equal(q.num('-5'), 5);
  const blank = q.calc({ mat: 0, hrs: 0, rate: 0, sub: 0, oth: 0, oh: 10, mode: 'margin', pct: 20, quote: 0 });
  assert.ok(isFinite(blank.price) && isFinite(blank.margin));
  const big = q.calc(Object.assign({}, v, { pct: 99999 }));
  assert.ok(isFinite(big.price));
  const mk = q.calc(Object.assign({}, v, { mode: 'markup', pct: 25 }));
  assert.equal(q.money(mk.price), '$19,223');
});

// The "Text it" button sends the quote itself (the PDF page) with a short note, not a bare text.
function appFn(src, name) {
  const i = src.indexOf('function ' + name + '('); assert.ok(i >= 0, name + ' exists');
  let d = 0; const j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } }
  throw new Error('unbalanced ' + name);
}

test('Text it attaches the quote PDF and the note reads like a business text', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'private', 'app.html'), 'utf8');
  const handler = src.slice(src.indexOf("$('qText').addEventListener"), src.indexOf("$('qText').addEventListener") + 1600);
  assert.ok(/navigator\.share\(\{files:\[f\],text:note\}\)/.test(handler), 'shares the PDF file with the note');
  assert.ok(/downloadFile\(f\)/.test(handler) && /sms:/.test(handler), 'computers without file sharing save the PDF and open Messages');
  const usd2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtPhones = new Function(appFn(src, 'fmtPhones') + '; return fmtPhones;')();
  const textMessage = new Function('usd2', appFn(src, 'textMessage') + '; return textMessage;')(usd2);
  assert.equal(fmtPhones('7142723222'), '(714) 272-3222');
  assert.equal(fmtPhones('+1 714 272 3222'), '(714) 272-3222');
  assert.equal(fmtPhones('call 714.272.3222 or bids@canyon.com'), 'call (714) 272-3222 or bids@canyon.com');
  assert.equal(fmtPhones('bids7142723222@canyon.com'), 'bids7142723222@canyon.com');
  assert.equal(fmtPhones('Lic. 1048576'), 'Lic. 1048576');
  const q = { company: { name: 'Canyon Concrete Cutting', contact: '(714) 272-3222' }, customer: { name: 'Maria' }, job: 'Federal building janitorial, 12 months',
    total: 90523.12, dep: 25, depAmt: 22630.78, until: 'January 5, 2027' };
  const t = textMessage(q, { attached: true });
  assert.ok(t.startsWith('Hi Maria, this is Canyon Concrete Cutting.'));
  const tl = textMessage(q, { link: 'https://bidmarginscout.com/q/abc' });
  assert.ok(tl.includes('See your full quote here:\nhttps://bidmarginscout.com/q/abc') && !/attached/.test(tl), 'with a link the text needs no attachment');
  assert.ok(t.includes('\nTotal: $90,523.12\n') && t.includes('Deposit to schedule: $22,630.78 (25%)') && t.includes('Valid until January 5, 2027'));
  assert.ok(/attached\./.test(t) && !/I will send/.test(t));
  assert.ok(t.endsWith('Canyon Concrete Cutting\n(714) 272-3222'));
  assert.ok(src.includes('company:Object.assign({},biz.company,{contact:fmtPhones(biz.company.contact)})'), 'quotes show the phone formatted');
});

test('the price covers every cost, with the chosen percent added on top (what the screen promises)', () => {
  const C = loadCore();
  const p = { margin: 20, pm: 'markup', allIn: true, ship: 3, fringe: 22, oh: 12, odc: 500, burden: 20, contPct: 5, ohPct: 10, fuel: 4, mpg: 6.5, driver: 0.65, maint: 0.2, dead: 10, fixed: 300, govDays: 0, supDays: 0, apr: 0, bond: 0 };
  const cases = { supplies: [{ desc: 'a', qty: 10, cost: 40 }], labor: [{ title: 'x', people: 2, hrs: 40, wage: 25 }],
    construction: [{ desc: 'm', cat: 'Materials', qty: 1, cost: 1000 }, { desc: 'l', cat: 'Labor', qty: 10, cost: 50 }], freight: [{ desc: 'r', trips: 5, miles: 100, extra: 10 }] };
  for (const m of Object.keys(cases)) {
    const N = C.computeBid(m, cases[m], p);
    assert.ok(Math.abs(N.profit / N.cost - 0.2) < 1e-3, m + ' earns 20% on top of all costs, got ' + (N.profit / N.cost));
  }
  // without allIn the old behaviour stays (other costs come out of profit)
  const old = C.computeBid('supplies', cases.supplies, { ...p, allIn: false });
  assert.ok(old.profit / old.cost < 0.2);
});

test('My business is one short form and setup has exactly two steps', () => {
  const html = read('private/app.html');
  for (const id of ['bzName', 'bzPhone', 'bzEmail', 'bzAddr', 'bzLic', 'bzTerms', 'bzSave']) assert.ok(html.includes('id="' + id + '"'), id);
  const steps = html.slice(html.indexOf('function setupSteps'), html.indexOf('function setupSteps') + 1200);
  assert.equal((steps.match(/\{k:'/g) || []).length, 2);
  assert.ok(/Add your business info/.test(steps) && /Make your first bid/.test(steps));
});

test('drive time is added to the price exactly as typed, and not for freight', () => {
  const C = loadCore();
  const p = { margin: 20, pm: 'markup', allIn: true, fixed: 0, drive: 500, contPct: 0, ohPct: 0, burden: 0, govDays: 0, supDays: 0, apr: 0 };
  const N = C.computeBid('construction', [{ desc: 'm', cat: 'Materials', qty: 1, cost: 1000 }], p);
  assert.ok(Math.abs(N.rev - 1700) < 0.01, 'price ' + N.rev); assert.equal(N.drive, 500);
  const F = C.computeBid('freight', [{ desc: 'r', trips: 1, miles: 10 }], { ...p, fuel: 4, mpg: 6.5, driver: 0.65, maint: 0.2, dead: 10 });
  assert.equal(F.drive, 0);
});

test('a cost typed with no quantity is counted once', () => {
  const C = loadCore();
  const p = { margin: 0, pm: 'markup', allIn: true, fixed: 0, contPct: 0, ohPct: 0, burden: 0 };
  assert.equal(C.computeBid('supplies', [{ desc: 'a', qty: null, cost: 250 }], p).rev, 250);
  assert.equal(C.computeBid('construction', [{ desc: 'a', cat: 'Materials', qty: null, cost: 250 }], p).rev, 250);
  assert.equal(C.computeBid('supplies', [{ desc: 'a', qty: null, cost: null }], p).priced, false);
});

test('the Bid maker starts blank and has Clear all and See an example', () => {
  const html = read('private/app.html');
  assert.ok(/id="newBtn"[^>]*>Clear all</.test(html) && /id="exampleBtn"[^>]*>See an example</.test(html));
  assert.ok(!/id="margin"[^>]*value="/.test(html), 'no profit percent pre-filled');
  assert.ok(html.includes("p[f.id]=f.h?(v===''?(f.opt?null:''):v):'';"), 'visible settings start blank');
});

// ---- accounts ----
async function bootAcct(extra) {
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'bms-'));
  const mails = [];
  const server = createApp({ env: { DATA_DIR: dir, ...(extra || {}) }, sendMail: async (to, subject, text) => { mails.push({ to, subject, text }); } }).listen(0);
  await new Promise(r => server.once('listening', r));
  return { base: 'http://127.0.0.1:' + server.address().port, server, dir, mails };
}
const jpost = (base, p, body, cookie, extra) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}), ...(extra || {}) }, body: JSON.stringify(body || {}) });
const cookieOf = r => (r.headers.get('set-cookie') || '').split(';')[0];

test('accounts: sign up, save, read back, sign out; each account sees only its own data', async () => {
  const { base, server, dir } = await bootAcct();
  assert.equal((await jpost(base, '/api/account/signup', { email: 'bad', password: 'longenough' })).status, 400);
  assert.equal((await jpost(base, '/api/account/signup', { email: 'a@b.co', password: 'short' })).status, 400);
  const up = await jpost(base, '/api/account/signup', { email: 'A@B.co', password: 'longenough1' });
  assert.equal(up.status, 200); const ca = cookieOf(up);
  assert.match(up.headers.get('set-cookie'), /HttpOnly/); assert.match(up.headers.get('set-cookie'), /SameSite=Lax/);
  assert.equal((await jpost(base, '/api/account/signup', { email: 'a@b.co', password: 'longenough1' })).status, 400, 'no second account for one email');
  const put = await fetch(base + '/api/account/data', { method: 'PUT', headers: { 'content-type': 'application/json', cookie: ca }, body: JSON.stringify({ bids: [{ id: 'x1', name: 'Job' }], biz: { company: { name: 'Joe' } } }) });
  assert.equal(put.status, 200);
  const got = await (await fetch(base + '/api/account/data', { headers: { cookie: ca } })).json();
  assert.equal(got.email, 'a@b.co'); assert.equal(got.data.bids[0].name, 'Job'); assert.equal(got.data.biz.company.name, 'Joe');
  const cb = cookieOf(await jpost(base, '/api/account/signup', { email: 'other@b.co', password: 'longenough2' }));
  const other = await (await fetch(base + '/api/account/data', { headers: { cookie: cb } })).json();
  assert.equal(other.data, null, 'a second account starts empty');
  assert.equal((await fetch(base + '/api/account/data')).status, 401);
  assert.equal((await fetch(base + '/api/account/data', { headers: { cookie: 'bms_sid=' + 'x'.repeat(43) } })).status, 401, 'a made-up cookie gets nothing');
  const raw = fs.readdirSync(path.join(dir, 'users')).map(f => fs.readFileSync(path.join(dir, 'users', f), 'utf8')).join('');
  assert.ok(!raw.includes('longenough'), 'passwords are not stored');
  await jpost(base, '/api/account/signout', {}, ca);
  assert.equal((await fetch(base + '/api/account/data', { headers: { cookie: ca } })).status, 401, 'signed out for real');
  const wrong = await jpost(base, '/api/account/signin', { email: 'a@b.co', password: 'nope-nope' });
  assert.equal(wrong.status, 401);
  const back = await jpost(base, '/api/account/signin', { email: 'a@b.co', password: 'longenough1' });
  assert.equal(back.status, 200);
  server.close();
});

test('accounts: a form on another site cannot use the sign-in, and guessing is limited', async () => {
  const { base, server } = await bootAcct();
  const r = await jpost(base, '/api/account/signup', { email: 'c@d.co', password: 'longenough1' }, null, { origin: 'https://evil.example' });
  assert.equal(r.status, 403);
  const form = await fetch(base + '/api/account/signin', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'email=c@d.co&password=x' });
  assert.equal(form.status, 415);
  await jpost(base, '/api/account/signup', { email: 'c@d.co', password: 'longenough1' });
  let last;
  for (let i = 0; i < 11; i++) last = await jpost(base, '/api/account/signin', { email: 'c@d.co', password: 'wrong-' + i });
  assert.equal(last.status, 429);
  server.close();
});

test('accounts: forgot password emails a one-time link that sets a new password', async () => {
  const { base, server, mails } = await bootAcct();
  await jpost(base, '/api/account/signup', { email: 'e@f.co', password: 'longenough1' });
  const a = await (await jpost(base, '/api/account/forgot', { email: 'e@f.co' })).json();
  const b = await (await jpost(base, '/api/account/forgot', { email: 'nobody@f.co' })).json();
  assert.equal(a.message, b.message, 'same answer whether or not the email has an account');
  await new Promise(r => setTimeout(r, 50));
  assert.equal(mails.length, 1); assert.equal(mails[0].to, 'e@f.co');
  const t = mails[0].text.match(/#reset=([A-Za-z0-9_-]+)/)[1];
  const r = await jpost(base, '/api/account/reset', { token: t, password: 'brand-new-pass' });
  assert.equal(r.status, 200);
  assert.equal((await jpost(base, '/api/account/reset', { token: t, password: 'again-again' })).status, 400, 'the link works once');
  assert.equal((await jpost(base, '/api/account/signin', { email: 'e@f.co', password: 'longenough1' })).status, 401);
  assert.equal((await jpost(base, '/api/account/signin', { email: 'e@f.co', password: 'brand-new-pass' })).status, 200);
  server.close();
});

test('accounts: delete my account needs the password and removes everything', async () => {
  const { base, server, dir } = await bootAcct();
  const c = cookieOf(await jpost(base, '/api/account/signup', { email: 'g@h.co', password: 'longenough1' }));
  assert.equal((await jpost(base, '/api/account/delete', { password: 'wrong' }, c)).status, 401);
  assert.equal((await jpost(base, '/api/account/delete', { password: 'longenough1' }, c)).status, 200);
  assert.equal(fs.readdirSync(path.join(dir, 'users')).length, 0);
  assert.equal((await jpost(base, '/api/account/signin', { email: 'g@h.co', password: 'longenough1' })).status, 401);
  server.close();
});

test('accounts stay off in production until a disk is set up, so nothing is lost on a redeploy', async () => {
  const server = createApp({ env: { NODE_ENV: 'production' } }).listen(0);
  await new Promise(r => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const s = await (await fetch(base + '/api/account')).json();
  assert.equal(s.available, false);
  assert.equal((await jpost(base, '/api/account/signup', { email: 'i@j.co', password: 'longenough1' })).status, 503);
  server.close();
});

test('quote links: a real PDF gets a short link that opens on any phone; anything else is refused', async () => {
  const { base, server } = await bootAcct();
  const pdf = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(400, 32)]).toString('base64');
  const r = await jpost(base, '/api/quote-link', { pdf, company: 'Joe <b>', job: 'Heater', total: '$1,200.00', until: 'Jan 6, 2027' });
  assert.equal(r.status, 200);
  const url = (await r.json()).url; assert.match(url, /\/q\/[A-Za-z0-9_-]{22}$/);
  const id = url.split('/q/')[1];
  const page = await fetch(base + '/q/' + id); const html = await page.text();
  assert.equal(page.status, 200); assert.ok(html.includes('Joe &lt;b&gt;') && html.includes('$1,200.00') && html.includes('/q/' + id + '.pdf'));
  assert.equal(page.headers.get('x-robots-tag'), 'noindex');
  const p2 = await fetch(base + '/q/' + id + '.pdf'); assert.equal(p2.headers.get('content-type'), 'application/pdf');
  assert.equal((await jpost(base, '/api/quote-link', { pdf: Buffer.from('<script>alert(1)</script>'.repeat(20)).toString('base64') })).status, 400);
  assert.equal((await jpost(base, '/api/quote-link', { pdf }, null, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await fetch(base + '/q/' + 'z'.repeat(22))).status, 404);
  const robots = await (await fetch(base + '/robots.txt')).text(); assert.match(robots, /Disallow: \/q\//);
  server.close();
});

test('quote links: paid invoices and bills show their own headings, in English and Spanish', async () => {
  const { base, server } = await bootAcct();
  const pdf = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(400, 32)]).toString('base64');
  const page = async (kind, lang) => { const r = await jpost(base, '/api/quote-link', { pdf, company: 'Joe', job: 'Heater', total: '$1,200.00', kind, lang }); return (await fetch((await r.json()).url.replace(/^https?:\/\/[^/]+/, base))).text(); };
  const en = await page('paid', 'en');
  assert.ok(en.includes('Paid invoice from') && en.includes('Total paid') && en.includes('Paid. Thank you!') && en.includes('Open the paid invoice'), 'paid invoice page');
  const es = await page('paid', 'es');
  assert.ok(es.includes('Factura pagada de') && es.includes('Pagada. ¡Gracias!'), 'Spanish paid invoice page');
  const bill = await page('bill', 'en');
  assert.ok(bill.includes('Bill from') && bill.includes('Amount due') && !bill.includes('Pay from my bank account'), 'bill without online payments has no Pay now');
  server.close();
});

// ---- deposits, reminders, closing bills (with a stand-in for Stripe)
async function bootPay() {
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'bms-'));
  const mails = [], calls = [];
  const stripeFetch = async (url, o) => {
    const body = new URLSearchParams(o.body || ''); calls.push({ url, body, acct: o.headers['Stripe-Account'] });
    const j = x => ({ ok: true, json: async () => x });
    if (/\/v1\/accounts$/.test(url)) return j({ id: 'acct_t' });
    if (/account_links/.test(url)) return j({ url: 'https://stripe.test/onboard' });
    if (/\/v1\/accounts\/acct_t/.test(url)) return j({ id: 'acct_t', charges_enabled: true, details_submitted: true, requirements: { currently_due: [] } });
    if (/checkout\/sessions$/.test(url)) return j({ id: 'cs_t', url: 'https://stripe.test/pay' });
    if (/checkout\/sessions\/cs_t/.test(url)) return j({ id: 'cs_t', payment_status: 'unpaid', payment_intent: { status: 'requires_payment_method' } });
    return { ok: false, status: 404, json: async () => ({ error: { message: 'nf' } }) };
  };
  const app = createApp({ env: { DATA_DIR: dir, STRIPE_SECRET_KEY: 'sk_test_x', BASE_URL: 'https://bidmarginscout.com' }, sendMail: async (to, subject, text, opt) => { mails.push({ to, subject, text, opt }); }, stripeFetch });
  const server = app.listen(0); await new Promise(r => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const up = await jpost(base, '/api/account/signup', { email: 'joe@plumb.co', password: 'longenough1' }); const ck = cookieOf(up);
  await jpost(base, '/api/account/payments/connect', {}, ck); await fetch(base + '/api/account/payments', { headers: { cookie: ck } });
  return { base, server, dir, mails, calls, ck, app };
}
const PDF64 = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(400, 32)]).toString('base64');
const LOGO = 'data:image/png;base64,' + 'A'.repeat(200);

test('deposits: a quote with a deposit gets Accept-and-pay buttons; Stripe charges the deposit with our fee', async () => {
  const { base, server, calls, ck } = await bootPay();
  const r = await jpost(base, '/api/quote-link', { pdf: PDF64, company: 'Joe', job: 'Heater', total: '$1,200.00', kind: 'quote', depCents: 30000, dep: '$300.00', logo: LOGO }, ck);
  const d = await r.json(); assert.equal(d.payNow, true);
  const id = d.url.split('/q/')[1], html = await (await fetch(base + '/q/' + id)).text();
  assert.ok(html.includes('Accept and pay the deposit from my bank') && html.includes('$300.00') && html.includes('data:image/png;base64'), 'deposit buttons and logo');
  const first = await fetch(base + '/q/' + id + '/pay?m=bank', { redirect: 'manual' });
  assert.equal(first.headers.get('location'), '/q/' + id + '/sign?m=bank', 'must sign before paying');
  const SIG = 'data:image/png;base64,' + 'B'.repeat(300);
  const bad = await fetch(base + '/q/' + id + '/sign', { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ name: 'Maria Lopez', sig: '<script>', agree: '1', m: 'bank' }) });
  assert.match(bad.headers.get('location'), /sign\?err=1/, 'a fake signature is refused');
  const noAgree = await fetch(base + '/q/' + id + '/sign', { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ name: 'Maria Lopez', sig: SIG, m: 'bank' }) });
  assert.match(noAgree.headers.get('location'), /err=1/, 'must agree');
  const ok = await fetch(base + '/q/' + id + '/sign', { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ name: 'Maria Lopez', sig: SIG, agree: '1', m: 'bank' }) });
  assert.equal(ok.headers.get('location'), '/q/' + id + '/pay?m=bank');
  const after = await (await fetch(base + '/q/' + id)).text();
  assert.ok(/Quote accepted and signed by/.test(after) && after.includes('Maria Lopez'), 'signature shows on the page');
  const st = await (await jpost(base, '/api/account/pay-status', { ids: [id] }, ck)).json();
  assert.equal(st[id].signed.name, 'Maria Lopez'); assert.equal(st[id].signed.sig, SIG); assert.equal(st[id].signed.ip, undefined, 'IP stays on the server');
  const go = await fetch(base + '/q/' + id + '/pay?m=bank', { redirect: 'manual' }); assert.equal(go.status, 303); assert.equal(go.headers.get('location'), 'https://stripe.test/pay');
  // the signing form ends on Stripe's checkout page, so the browser must be allowed to follow the form there
  const csp = (await fetch(base + '/q/' + id + '/sign')).headers.get('content-security-policy') || '';
  assert.match(csp, /form-action 'self' https:\/\/checkout\.stripe\.com/);
  const cs = calls.find(c => /checkout\/sessions$/.test(c.url));
  assert.equal(cs.body.get('line_items[0][price_data][unit_amount]'), '30000'); assert.equal(cs.body.get('payment_intent_data[application_fee_amount]'), '300');
  assert.equal(cs.body.get('line_items[1][price_data][unit_amount]'), '300', 'bank: the customer pays our fee as its own line');
  assert.match(cs.body.get('line_items[1][price_data][product_data][name]'), /Online payment fee/);
  assert.match(cs.body.get('line_items[0][price_data][product_data][name]'), /^Deposit: Heater/);
  // signed out, a deposit shows as text only
  const r2 = await (await jpost(base, '/api/quote-link', { pdf: PDF64, company: 'Joe', job: 'Heater', kind: 'quote', depCents: 30000, dep: '$300.00' })).json();
  const h2 = await (await fetch(r2.url.replace(/^https?:\/\/[^/]+/, base))).text();
  assert.ok(h2.includes('Deposit to start the work') && !h2.includes('Accept and pay'), 'no Pay now when the business has no online payments');
  server.close();
});

test('bills: marking paid another way closes the link; a newer bill replaces the old one; only the owner can close', async () => {
  const { base, server, ck } = await bootPay();
  const mk = async () => (await (await jpost(base, '/api/quote-link', { pdf: PDF64, company: 'Joe', job: 'Sink', total: '$100.00', kind: 'bill', cents: 10000 }, ck)).json()).url.split('/q/')[1];
  const a = await mk(), b = await mk();
  const other = cookieOf(await jpost(base, '/api/account/signup', { email: 'x@y.co', password: 'longenough1' }));
  assert.equal((await (await jpost(base, '/api/account/bills-closed', { ids: [a] }, other)).json()).closed, 0, 'someone else cannot close it');
  await jpost(base, '/api/account/bills-closed', { ids: [a], why: 'paid' }, ck);
  await jpost(base, '/api/account/bills-closed', { ids: [b], why: 'replaced' }, ck);
  const ha = await (await fetch(base + '/q/' + a)).text(), hb = await (await fetch(base + '/q/' + b)).text();
  assert.ok(ha.includes('Payment received') && !ha.includes('Pay from my bank'), 'paid bill shows thanks, no Pay now');
  assert.ok(hb.includes('This bill was updated') && !hb.includes('Pay from my bank'), 'replaced bill points to the new one');
  assert.equal((await fetch(base + '/q/' + a + '/pay?m=card', { redirect: 'manual' })).headers.get('location'), '/q/' + a);
  server.close();
});

test('reminders: emails at 3, 7 and 14 days, reply goes to the business, stop button works, closed bills get none', async () => {
  const { base, server, dir, mails, ck, app } = await bootPay();
  const mk = async (remind) => (await (await jpost(base, '/api/quote-link', { pdf: PDF64, company: 'Joe', job: 'Sink', total: '$100.00', kind: 'bill', cents: 10000, remind }, ck)).json()).url.split('/q/')[1];
  const id = await mk('maria@example.com'), id2 = await mk('bob@example.com'), none = await mk('');
  const age = (x, days) => { const p = path.join(dir, 'quotes', x + '.json'), m = JSON.parse(fs.readFileSync(p)); m.createdAt = Date.now() - days * 864e5; fs.writeFileSync(p, JSON.stringify(m)); };
  await app.locals.sendReminders(); assert.equal(mails.length, 0, 'nothing on day 0');
  age(id, 3.1); age(id2, 3.1); age(none, 30);
  await jpost(base, '/api/account/bills-closed', { ids: [id2], why: 'paid' }, ck);
  await app.locals.sendReminders();
  assert.equal(mails.length, 1); assert.equal(mails[0].to, 'maria@example.com'); assert.equal(mails[0].opt.replyTo, 'joe@plumb.co');
  assert.match(mails[0].subject, /Friendly reminder: your bill from Joe/); assert.ok(mails[0].text.includes('https://bidmarginscout.com/q/' + id) && mails[0].text.includes('/stop'));
  await app.locals.sendReminders(); assert.equal(mails.length, 1, 'not twice for the same step');
  age(id, 7.1); await app.locals.sendReminders(); assert.equal(mails.length, 2);
  const stopGet = await (await fetch(base + '/q/' + id + '/stop')).text(); assert.ok(stopGet.includes('Yes, stop the reminders'), 'opening the link alone does not stop them');
  await fetch(base + '/q/' + id + '/stop', { method: 'POST' });
  age(id, 14.1); await app.locals.sendReminders(); assert.equal(mails.length, 2, 'stopped');
  server.close();
});


test('fees: bank payments add our fee for the customer to pay; card payments take it from the business; amounts are right', async () => {
  const { base, server, calls, ck } = await bootPay();
  const SIG = 'data:image/png;base64,' + 'C'.repeat(300);
  const mk = async cents => { const d = await (await jpost(base, '/api/quote-link', { pdf: PDF64, company: 'Joe', job: 'Sink', total: '$' + (cents / 100), kind: 'bill', cents }, ck)).json(); return d.url.split('/q/')[1]; };
  const signPay = async (id, m) => { await fetch(base + '/q/' + id + '/sign', { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ name: 'Maria Lopez', sig: SIG, agree: '1', m }) }); calls.length = 0; await fetch(base + '/q/' + id + '/pay?m=' + m, { redirect: 'manual' }); return calls.find(c => /checkout\/sessions$/.test(c.url)).body; };
  const a = await mk(120000);
  const page = await (await fetch(base + '/q/' + a)).text();
  assert.ok(page.includes('$1,212.00 total, includes a $12.00 online payment fee'), 'bill page shows the bank total and fee before paying');
  assert.ok((await (await fetch(base + '/q/' + a + '/sign?m=bank')).text()).includes('adds a $12.00 online payment fee (not refundable). Total: $1,212.00'), 'signing page repeats it, and says it is not refundable');
  const sp = await (await fetch(base + '/q/' + a + '/sign?m=card')).text();
  assert.ok(sp.includes('saved with this paper as the record of your approval') && sp.includes('href="/privacy"') && sp.includes('href="/terms"'), 'signing page says what is saved and links the policies');
  assert.ok(page.includes('href="/terms"') && page.includes('href="/privacy"'), 'bill page links the policies');
  let b = await signPay(a, 'bank');
  assert.equal(b.get('line_items[0][price_data][unit_amount]'), '120000'); assert.equal(b.get('line_items[1][price_data][unit_amount]'), '1200'); assert.equal(b.get('payment_intent_data[application_fee_amount]'), '1200');
  const c = await mk(120000); b = await signPay(c, 'card');
  assert.equal(b.get('line_items[0][price_data][unit_amount]'), '120000'); assert.equal(b.get('line_items[1][price_data][unit_amount]'), null, 'card: nothing added for the customer');
  assert.equal(b.get('payment_intent_data[application_fee_amount]'), '1200', 'card: 1% from the business');
  const bigCard = await mk(10000000); b = await signPay(bigCard, 'card');
  assert.equal(b.get('payment_intent_data[application_fee_amount]'), '5000', 'card: $50 most');
  const smallCard = await mk(2000); b = await signPay(smallCard, 'card');
  assert.equal(b.get('payment_intent_data[application_fee_amount]'), '100', 'card: $1 minimum');
  const small = await mk(2000); b = await signPay(small, 'bank');
  assert.equal(b.get('line_items[1][price_data][unit_amount]'), '100', '$1 minimum on a $20 bill');
  const big = await mk(10000000); b = await signPay(big, 'bank');
  assert.equal(b.get('line_items[1][price_data][unit_amount]'), '5000', '$50 most on a $100,000 bill');
  const fees = await (await fetch(base + '/api/account/payments', { headers: { cookie: ck } })).json();
  assert.equal(fees.fees.bankPayer, 'customer'); assert.equal(fees.fees.cardPayer, 'business');
  server.close();
});
