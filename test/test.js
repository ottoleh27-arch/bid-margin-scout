'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { createApp, sign, cleanBase, signInEmailBody } = require('../app');
const { parseModelJson } = require('../extract');

const env = { SESSION_SECRET: 'x'.repeat(32), STRIPE_PRICE_ID: 'price_1', BASE_URL: 'http://localhost', SCANS_PER_MONTH: '2', RESEND_API_KEY: 'test' };
const PNG = 'data:image/png;base64,iVBORw0KGgo=';

function fakeStripe(status) {
  return {
    subscriptions: { list: async () => ({ data: status ? [{ status }] : [] }) },
    checkout: { sessions: {
      create: async (args) => { global.__lastCheckout = args; return { url: 'https://checkout.example/c' }; },
      retrieve: async id => id === 'cs_good' ? { mode: 'subscription', status: 'complete', customer: 'cus_1' } : { mode: 'payment', status: 'open', customer: null }
    } },
    customers: { list: async ({ email }) => ({ data: email === 'sub@example.com' ? [{ id: 'cus_1' }] : [] }) },
    billingPortal: { sessions: { create: async () => ({ url: 'https://portal.example/p' }) } }
  };
}

async function boot(status) {
  const calls = { n: 0 };
  const extractRows = async () => { calls.n++; return [{ desc: 'Item', qty: 2, unit: 'EA', cost: null, bid: null }]; };
  const mails = [];
  const sendMail = async (to, link) => { mails.push({ to, link }); };
  const server = createApp({ stripe: fakeStripe(status), extractRows, sendMail, env }).listen(0);
  await new Promise(r => server.once('listening', r));
  return { base: 'http://127.0.0.1:' + server.address().port, server, calls, mails };
}
const cookieFor = cid => 'bms_session=' + encodeURIComponent(sign({ cid, exp: Date.now() + 1e6, t: 's' }, env.SESSION_SECRET));
const post = (base, p, body, cookie) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body || {}) });

test('scan is blocked without a session (402)', async () => {
  const { base, server, calls } = await boot('active');
  const r = await post(base, '/api/scan', { image: PNG });
  assert.equal(r.status, 402); assert.equal(calls.n, 0); server.close();
});

test('scan is blocked when the subscription is canceled', async () => {
  const { base, server } = await boot('canceled');
  const r = await post(base, '/api/scan', { image: PNG }, cookieFor('cus_1'));
  assert.equal(r.status, 402); server.close();
});

test('forged cookie is rejected', async () => {
  const { base, server } = await boot('active');
  const forged = 'bms_session=' + encodeURIComponent(sign({ cid: 'cus_1', exp: Date.now() + 1e6, t: 's' }, 'another-secret-another-secret'));
  const r = await post(base, '/api/scan', { image: PNG }, forged);
  assert.equal(r.status, 402); server.close();
});

test('active subscriber can scan, bad input is rejected, monthly limit applies', async () => {
  const { base, server, calls } = await boot('active');
  const c = cookieFor('cus_1');
  assert.equal((await post(base, '/api/scan', { image: 'not an image' }, c)).status, 400);
  assert.equal((await post(base, '/api/scan', { image: 'data:text/html;base64,AAAA' }, c)).status, 400);
  const ok = await post(base, '/api/scan', { image: PNG }, c);
  assert.equal(ok.status, 200);
  const j = await ok.json(); assert.equal(j.rows[0].desc, 'Item'); assert.equal(j.scansLeft, 1);
  assert.equal((await post(base, '/api/scan', { image: PNG }, c)).status, 200);
  assert.equal((await post(base, '/api/scan', { image: PNG }, c)).status, 429);
  assert.equal(calls.n, 2); server.close();
});

test('checkout, claim and me', async () => {
  const { base, server } = await boot('active');
  const co = await (await post(base, '/api/checkout')).json();
  assert.equal(co.url, 'https://checkout.example/c');
  assert.equal(global.__lastCheckout.subscription_data.trial_period_days, 7);
  const bad = await fetch(base + '/api/claim?session_id=cs_bad', { redirect: 'manual' });
  assert.match(bad.headers.get('location'), /claim=invalid/);
  const good = await fetch(base + '/api/claim?session_id=cs_good', { redirect: 'manual' });
  assert.match(good.headers.get('location'), /welcome=1/);
  const set = good.headers.get('set-cookie'); assert.match(set, /HttpOnly/);
  const me = await (await fetch(base + '/api/me', { headers: { cookie: set.split(';')[0] } })).json();
  assert.equal(me.pro, true);
  const anon = await (await fetch(base + '/api/me')).json(); assert.equal(anon.pro, false);
  server.close();
});

test('model JSON parsing is defensive', () => {
  assert.equal(parseModelJson('```json\n[{"desc":"A","qty":3,"unit":"cs"}]\n```')[0].unit, 'CS');
  assert.deepEqual(parseModelJson('no json here'), []);
  assert.equal(parseModelJson('[{"desc":"A","qty":0},{"desc":"","qty":2},{"desc":"B","qty":"4"}]').length, 1);
});

test('landing is public, tool is only for subscribers', async () => {
  const { base, server } = await boot('active');
  const land = await (await fetch(base + '/')).text();
  assert.match(land, /Start 7-day free trial/); assert.match(land, /taxes included/);
  const anon = await fetch(base + '/app', { redirect: 'manual' });
  assert.equal(anon.status, 302); assert.equal(anon.headers.get('location'), '/');
  const tool = await fetch(base + '/app', { headers: { cookie: cookieFor('cus_1') } });
  assert.equal(tool.status, 200); assert.match(await tool.text(), /Add the bid/);
  const home = await fetch(base + '/', { redirect: 'manual', headers: { cookie: cookieFor('cus_1') } });
  assert.equal(home.headers.get('location'), '/app');
  // the tool file is not reachable as a static file
  assert.equal((await fetch(base + '/app.html')).status, 404);
  assert.equal((await fetch(base + '/private/app.html')).status, 404);
  server.close();
});

test('canceled subscriber cannot open the tool', async () => {
  const { base, server } = await boot('canceled');
  const r = await fetch(base + '/app', { redirect: 'manual', headers: { cookie: cookieFor('cus_1') } });
  assert.equal(r.status, 302); server.close();
});

test('email sign-in link: sent only to active subscribers, works once signed, one purpose per token', async () => {
  const { base, server, mails } = await boot('active');
  const msg = 'If that email has an active subscription';
  const nope = await (await post(base, '/api/restore', { email: 'stranger@example.com' })).json();
  assert.ok(nope.message.startsWith(msg)); assert.equal(mails.length, 0);
  const yesRes = await post(base, '/api/restore', { email: 'sub@example.com' });
  const yes = await yesRes.json();
  const pend = (yesRes.headers.get('set-cookie') || '').match(/bms_pend=[^;]+/)[0];
  assert.ok(yes.message.startsWith(msg)); assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'sub@example.com');
  const link = mails[0].link.replace(base.replace('127.0.0.1', 'localhost'), base).replace('http://localhost', base);
  const url = new URL(link); url.protocol = 'http:'; 
  const token = url.searchParams.get('token');
  const ok = await fetch(base + '/api/login?token=' + encodeURIComponent(token), { redirect: 'manual', headers: { cookie: pend } });
  assert.equal(ok.headers.get('location'), '/app'); assert.match(ok.headers.get('set-cookie'), /bms_session/);
  // a login token is not a session cookie
  const asCookie = await post(base, '/api/scan', { image: PNG }, 'bms_session=' + encodeURIComponent(token));
  assert.equal(asCookie.status, 402);
  // a session cookie is not a login token
  const sess = decodeURIComponent(cookieFor('cus_1').split('=')[1]);
  const bad = await fetch(base + '/api/login?token=' + encodeURIComponent(sess), { redirect: 'manual' });
  assert.match(bad.headers.get('location'), /claim=invalid/);
  server.close();
});

test('sign-in requests are rate limited', async () => {
  const { base, server } = await boot('active');
  let last;
  for (let i = 0; i < 7; i++) last = await post(base, '/api/restore', { email: 'sub@example.com' });
  assert.equal(last.status, 429); server.close();
});

const postFrom = (base, p, body, ip, extra) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip, ...(extra || {}) }, body: JSON.stringify(body || {}) });

test('security: one address cannot be flooded with sign-in emails, and the answer never changes', async () => {
  const { base, server, mails } = await boot('active');
  const replies = [];
  for (let i = 0; i < 6; i++) { const r = await postFrom(base, '/api/restore', { email: 'sub@example.com' }, '203.0.113.' + (10 + i)); assert.equal(r.status, 200, 'request ' + i); replies.push((await r.json()).message); }
  assert.equal(mails.length, 4, 'only 4 emails go to one address in 15 minutes, even from 6 different computers');
  assert.equal(new Set(replies).size, 1, 'the answer is identical whether or not an email was sent');
  const stranger = await (await postFrom(base, '/api/restore', { email: 'nobody@example.com' }, '203.0.113.99')).json();
  assert.equal(stranger.message, replies[0], 'strangers get the same words as customers');
  server.close();
});

test('security: rate limits follow the visitor behind Cloudflare, not Cloudflare itself', async () => {
  const { base, server } = await boot('active');
  for (let i = 0; i < 8; i++) { const r = await postFrom(base, '/api/restore', { email: 'p' + i + '@example.com' }, '198.51.100.' + (i + 1)); assert.equal(r.status, 200, 'different visitors are not throttled together (' + i + ')'); }
  let last; for (let i = 0; i < 7; i++) last = await postFrom(base, '/api/restore', { email: 'q' + i + '@example.com' }, '198.51.100.200');
  assert.equal(last.status, 429, 'one visitor repeating is throttled');
  const junk = await postFrom(base, '/api/restore', { email: 'z@example.com' }, 'not an address <script>');
  assert.equal(junk.status, 200, 'a junk header is ignored, not trusted');
  server.close();
});

test('security: a slow email provider cannot slow the answer (no timing tell for customers)', async () => {
  const sendMail = () => new Promise(() => {});   // never finishes
  const server = createApp({ stripe: fakeStripe('active'), extractRows: async () => [], sendMail, env }).listen(0);
  await new Promise(r => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const t0 = Date.now();
  const r = await postFrom(base, '/api/restore', { email: 'sub@example.com' }, '192.0.2.5');
  assert.equal(r.status, 200); assert.ok(Date.now() - t0 < 2000, 'answered without waiting for the mail');
  server.close();
});

test('security: big request bodies are refused everywhere except the screenshot reader', async () => {
  const { base, server } = await boot('active');
  const big = { email: 'a@b.co', junk: 'x'.repeat(40000) };
  const r = await postFrom(base, '/api/restore', big, '192.0.2.7');
  assert.equal(r.status, 413);
  const ok = await post(base, '/api/scan', { image: PNG }, cookieFor('cus_1'));
  assert.notEqual(ok.status, 413, 'the screenshot reader still accepts images');
  server.close();
});

test('security: the "was this you" page warns people to only approve their own request', async () => {
  const { base, server, mails } = await boot('active');
  await postFrom(base, '/api/restore', { email: 'sub@example.com' }, '192.0.2.9', { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0 Safari/537.36' });
  const page = await (await fetch(mails[0].link.replace(/^https?:\/\/[^/]+/, base))).text();
  assert.ok(/Only tap Yes if you just asked for a sign-in link on that device/.test(page), 'warning is shown');
  assert.ok(/Chrome on a Windows computer/.test(page), 'it names the asking device');
  assert.ok(/Do not tap anything/.test(page), 'and what to do if it was not them');
  server.close();
});

test('health reports setting status without exposing values', async () => {
  const { base, server } = await boot('active');
  const h = await (await fetch(base + '/api/health')).json();
  assert.equal(h.ok, true); assert.equal(h.priceId, 'ok'); assert.equal(h.stripeKey, 'missing'); assert.match(h.emailFrom, /^missing/, 'warns when the test sender would be used'); assert.ok(!JSON.stringify(h).includes('resend'), 'never prints the sender address');
  assert.ok(!JSON.stringify(h).includes('price_1')); server.close();
});

test('health says whether sign-in emails come from your own domain or the test sender', async () => {
  for (const [from, want] of [['Bid Margin Scout <hello@bidmarginscout.com>', /^ok$/], ['Bid Margin Scout <onboarding@resend.dev>', /^test sender/], ['', /^missing/]]) {
    const server = createApp({ stripe: fakeStripe('active'), extractRows: async () => [], sendMail: async () => {}, env: { ...env, MAIL_FROM: from } }).listen(0);
    await new Promise(r => server.once('listening', r));
    const h = await (await fetch('http://127.0.0.1:' + server.address().port + '/api/health')).json();
    assert.match(h.emailFrom, want, 'MAIL_FROM=' + from); assert.ok(!JSON.stringify(h).includes('@'), 'no address leaks');
    server.close();
  }
});

test('every element id a page script looks up exists on that page', () => {
  const fs = require('fs');
  for (const file of ['public/index.html', 'private/app.html']) {
    const html = fs.readFileSync(require('path').join(__dirname, '..', file), 'utf8');
    const script = html.split('<script>')[1] || '';
    const wanted = new Set([...script.matchAll(/\$\('([A-Za-z0-9_-]+)'\)/g)].map(m => m[1]));
    const have = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
    // Row inputs such as c0 are created by the page at run time, so skip those.
    const missing = [...wanted].filter(id => !have.has(id) && !/^[a-z]\d+$/.test(id));
    assert.deepEqual(missing, [], file + ' script looks for missing ids: ' + missing.join(', '));
  }
});

test('BASE_URL is cleaned up from common typing mistakes', () => {
  const ok = 'https://bid-margin-scout.onrender.com';
  assert.equal(cleanBase(ok), ok);
  assert.equal(cleanBase(ok + '/'), ok);
  assert.equal(cleanBase('  ' + ok + '  '), ok);
  assert.equal(cleanBase('"' + ok + '"'), ok);
  assert.equal(cleanBase('==> Available at your primary URL ' + ok), ok);
  assert.equal(cleanBase('bid-margin-scout.onrender.com'), ok);
  assert.equal(cleanBase('https://placeholder.com'), 'https://placeholder.com');
  assert.equal(cleanBase(''), '');
  assert.equal(cleanBase('not a url'), '');
});

test('checkout still works when BASE_URL is missing or garbled', async () => {
  for (const bad of ['', 'not a url', 'Available at your primary URL http://x.test/']) {
    let seen;
    const stripe = fakeStripe('active');
    stripe.checkout.sessions.create = async a => { seen = a; return { url: 'https://checkout.example/c' }; };
    const server = createApp({ stripe, extractRows: async () => [], sendMail: async () => {}, env: { ...env, BASE_URL: bad } }).listen(0);
    await new Promise(r => server.once('listening', r));
    const base = 'http://127.0.0.1:' + server.address().port;
    const r = await post(base, '/api/checkout');
    assert.equal(r.status, 200, 'BASE_URL=' + JSON.stringify(bad));
    assert.match(seen.success_url, /^https?:\/\/[^ ]+\/api\/claim\?session_id=\{CHECKOUT_SESSION_ID\}$/);
    server.close();
  }
});

test('a product id in STRIPE_PRICE_ID is swapped for the product monthly price', async () => {
  let seen;
  const stripe = fakeStripe('active');
  stripe.prices = { list: async q => { assert.equal(q.product, 'prod_X'); return { data: [{ id: 'price_year', recurring: { interval: 'year' } }, { id: 'price_month', recurring: { interval: 'month' } }] }; } };
  stripe.checkout.sessions.create = async a => { seen = a; return { url: 'https://checkout.example/c' }; };
  const server = createApp({ stripe, extractRows: async () => [], sendMail: async () => {}, env: { ...env, STRIPE_PRICE_ID: ' "prod_X" ' } }).listen(0);
  await new Promise(r => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const r = await post(base, '/api/checkout');
  assert.equal(r.status, 200);
  assert.equal(seen.line_items[0].price, 'price_month');
  server.close();
});

test('a placeholder BASE_URL is ignored in favour of the real request address', async () => {
  let seen;
  const stripe = fakeStripe('active');
  stripe.checkout.sessions.create = async a => { seen = a; return { url: 'https://checkout.example/c' }; };
  const server = createApp({ stripe, extractRows: async () => [], sendMail: async () => {}, env: { ...env, BASE_URL: 'https://placeholder.com' } }).listen(0);
  await new Promise(r => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  await post(base, '/api/checkout');
  assert.ok(seen.success_url.startsWith(base + '/api/claim'), seen.success_url);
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

test('federal subcontracting limits: 50% services and supplies, 85% general construction, 75% specialty trade', () => {
  const C = loadCore();
  const mk = (model, extra, sub) => C.checkRules(model, { buyer: 'federal', setAside: true, subs: 0, ...extra }, { rev: 100000, subPct: sub }, []).sub.level;
  assert.equal(mk('labor', {}, 60), 'bad');
  assert.equal(mk('labor', {}, 30), 'ok');
  assert.equal(mk('construction', { ctype: 'general' }, 80), 'warn');
  assert.equal(mk('construction', { ctype: 'general' }, 84), 'warn');
  assert.equal(mk('construction', { ctype: 'general' }, 90), 'bad');
  assert.equal(mk('construction', { ctype: 'specialty' }, 80), 'bad');
  assert.equal(mk('construction', { ctype: 'specialty' }, 40), 'ok');
  assert.equal(C.checkRules('freight', { buyer: 'federal', setAside: true, hauled: 60 }, { rev: 1000 }, []).sub.level, 'bad');
  assert.equal(C.checkRules('labor', { buyer: 'federal', setAside: false }, { rev: 1000, subPct: 99 }, []).sub.level, 'ok');
});

test('construction bond checks and wage determination flag', () => {
  const C = loadCore();
  const p = { buyer: 'federal', setAside: false, ctype: 'general' };
  assert.equal(C.checkRules('construction', p, { rev: 200000, subPct: 0 }, []).bond.level, 'warn');
  assert.equal(C.checkRules('construction', p, { rev: 20000, subPct: 0 }, []).bond, null);
  assert.equal(C.wageFlags('labor', { wdMin: 17 }, [{ wage: 16 }, { wage: 20 }]).level, 'bad');
  assert.equal(C.wageFlags('labor', { wdMin: null }, [{ wage: 16 }]), null);
});

test('security headers are set and legal pages are served', async () => {
  const server = createApp({ stripe: fakeStripe('active'), extractRows: async () => [], sendMail: async () => {}, env }).listen(0);
  await new Promise(r => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const r = await fetch(base + '/terms');
  assert.equal(r.status, 200);
  assert.match(await r.text(), /Terms of Service/);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r.headers.get('x-frame-options'), 'DENY');
  assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  const p = await fetch(base + '/privacy');
  assert.match(await p.text(), /Privacy Policy/);
  assert.equal((await fetch(base + '/terms.html')).status, 404);
  server.close();
});

test('email sign-in says so plainly when email is not set up', async () => {
  const e2 = { ...env }; delete e2.RESEND_API_KEY;
  const server = createApp({ stripe: fakeStripe('active'), extractRows: async () => [], sendMail: async () => {}, env: e2 }).listen(0);
  await new Promise(r => server.once('listening', r));
  const r = await post('http://127.0.0.1:' + server.address().port, '/api/restore', { email: 'a@b.co' });
  assert.equal(r.status, 503);
  server.close();
});

test('sign-in link uses the real site address, not a placeholder BASE_URL', async () => {
  let sent;
  const stripe = fakeStripe('active');
  stripe.customers = { list: async () => ({ data: [{ id: 'cus_1' }] }) };
  const server = createApp({ stripe, extractRows: async () => [], sendMail: async (to, link) => { sent = link; }, env: { ...env, BASE_URL: 'https://placeholder.com' } }).listen(0);
  await new Promise(r => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  await post(base, '/api/restore', { email: 'a@b.co' });
  assert.ok(sent && sent.startsWith(base + '/api/login?token='), sent);
  server.close();
});

test('truncated model output keeps the complete rows', () => {
  const { parseModelJson } = require('../extract');
  const rows = parseModelJson('[{"desc":"Paper","qty":4,"unit":"CS"},{"desc":"Gloves","qty":2,"unit":"BX"},{"desc":"Cut o');
  assert.equal(rows.length, 2);
});

test('negative and missing numbers never produce NaN results', () => {
  const C = loadCore();
  for (const model of ['supplies', 'labor', 'construction', 'freight']) {
    const N = C.computeBid(model, [{ qty: -3, cost: -5, people: -1, hrs: 0, wage: -2, trips: 0, miles: 0, cat: 'Materials' }, {}], { ...baseP, margin: 95 });
    for (const k of ['rev', 'cost', 'profit', 'cash']) assert.ok(Number.isFinite(N[k]), model + ' ' + k);
  }
});

test('robots and sitemap', async () => {
  const { base, server } = await boot('none');
  const r = await (await fetch(base + '/robots.txt')).text();
  assert.match(r, /Sitemap: .*\/sitemap\.xml/); assert.match(r, /Disallow: \/app/);
  const x = await (await fetch(base + '/sitemap.xml')).text();
  assert.match(x, /<loc>.*\/terms<\/loc>/);
  server.close();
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

test('a session for a customer that no longer exists counts as not subscribed', async () => {
  const { createApp, sign } = require('../app.js');
  const env = { SESSION_SECRET: 'x'.repeat(40), STRIPE_PRICE_ID: 'price_test', BASE_URL: 'http://127.0.0.1:0', NODE_ENV: 'development' };
  const stripe = { subscriptions: { list: async () => { const e = new Error("No such customer: 'cus_old'"); e.code = 'resource_missing'; throw e; } } };
  const server = createApp({ stripe, extractRows: async () => [], sendMail: async () => {}, env }).listen(0);
  const port = server.address().port;
  const cookie = 'bms_session=' + encodeURIComponent(sign({ cid: 'cus_old', exp: Date.now() + 1e7, t: 's' }, env.SESSION_SECRET));
  const r = await fetch('http://127.0.0.1:' + port + '/api/me', { headers: { cookie } });
  const j = await r.json();
  server.close();
  assert.equal(r.status, 200);
  assert.equal(j.pro, false);
});

test('SEO: sitemap lists calculator page, calculator page and og image are served', async () => {
  const { createApp } = require('../app.js');
  const env = { SESSION_SECRET: 'x'.repeat(40), STRIPE_PRICE_ID: 'price_test', BASE_URL: 'http://127.0.0.1:0', NODE_ENV: 'development' };
  const server = createApp({ stripe: null, extractRows: async () => [], sendMail: async () => {}, env }).listen(0);
  const base = 'http://127.0.0.1:' + server.address().port;
  const sm = await (await fetch(base + '/sitemap.xml')).text();
  const pg = await fetch(base + '/markup-vs-margin-calculator');
  const og = await fetch(base + '/og.png');
  const home = await (await fetch(base + '/')).text();
  server.close();
  assert.ok(sm.includes('/markup-vs-margin-calculator'));
  assert.equal(pg.status, 200);
  assert.equal(og.status, 200);
  assert.ok(home.includes('rel="canonical"') && home.includes('FAQPage'));
});

test('My business: company, licenses, legal terms library and saved customers ship in the app', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'private', 'app.html'), 'utf8');
  ['viewBiz', 'bzName', 'bzCredLabel', 'bzClText', 'bzCuName', 'qCustPick', 'qCEmail', 'qCPhone', 'qCAddr', 'qSite', 'qInd', 'qLibPick', 'qScope', 'qTermsJob', 'qSign'].forEach((id) => {
    assert.ok(html.includes('id="' + id + '"'), 'missing element ' + id);
  });
  ['My business', 'Legal terms library', 'Terms and conditions', 'Legal notices and disclosures'].forEach((t) => assert.ok(html.includes(t), 'missing ' + t));
  // every field the calculator covers has industries with starter exclusions
  ['Plumbing', 'Electrical', 'Concrete and masonry', 'Office and medical supplies', 'Printing and promotional', 'Janitorial and cleaning', 'Security services', 'Trucking and hauling', 'Courier and delivery', 'Moving', 'Warehousing and supply chain', 'Government contract or subcontract'].forEach((t) => assert.ok(html.includes(t), 'missing industry ' + t));
});

test('app shell: left menu, + New menu, Home dashboard and Customers page ship in the app', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'private', 'app.html'), 'utf8');
  ['side', 'newMenu', 'viewHome', 'homeKpis', 'homeRem', 'homeRecent', 'viewCustomers', 'custCount', 'bzCuAdd', 'bzCustomers', 'viewSaved', 'viewCompare', 'viewCalc', 'viewBiz', 'portalBtn', 'signOutBtn'].forEach((id) => {
    assert.ok(html.includes('id="' + id + '"'), 'missing element ' + id);
  });
  ['home', 'calc', 'saved', 'compare', 'customers', 'biz'].forEach((v) => assert.ok(html.includes('data-view="' + v + '"'), 'missing menu item ' + v));
  ['New bid', 'New customer', 'Add a license', 'Add legal terms'].forEach((t) => assert.ok(html.includes(t), 'missing ' + t));
  // opens on Home, and the saved-data keys are unchanged so existing bids, customers and terms keep loading
  assert.ok(html.includes('<body data-view="home">'));
  ['bms.bids.v1', 'bms.biz.v1'].forEach((k) => assert.ok(html.includes(k), 'storage key changed: ' + k));
});

test('invoices, bid status and reports ship in the app', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'private', 'app.html'), 'utf8');
  ['viewInvoices', 'invList', 'invKpis', 'invNew', 'invDlg', 'iBid', 'iType', 'iDep', 'iNo', 'iIssued', 'iTerms', 'iDue', 'iCust', 'iNote', 'iDisc', 'iTax', 'iPayAmt', 'iPayAdd', 'iPayFull', 'iPayList', 'iSave', 'iEmail', 'iPrint', 'iPreview', 'viewReports', 'repKpis', 'repBars', 'repTable', 'repMoney', 'statusSel', 'invCount'].forEach((id) => {
    assert.ok(html.includes('id="' + id + '"'), 'missing element ' + id);
  });
  ['data-view="invoices"', 'data-view="reports"', 'data-new="invoice"', 'bms.inv.v1', 'The balance after a deposit', 'Due on receipt', 'Pipeline by field'].forEach((t) => assert.ok(html.includes(t), 'missing ' + t));
  // costs and profit are never printed on an invoice
  const fn = html.slice(html.indexOf('function invHTML'), html.indexOf('function mailtoUrl'));
  assert.ok(fn.length > 100 && !/profit|\.cost\b|computeBid|evaluate\(|\.margin\b/i.test(fn), 'invoice document must not reference cost, profit or margin');
});

test('app: search, part payments, who-owes-you report, downloads and the first-run welcome ship', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'private', 'app.html'), 'utf8');
  ['searchOpen', 'searchDlg', 'gsIn', 'gsList', 'repAging', 'csvMsg', 'homeWelcome', 'homeGrid', 'repLost'].forEach((id) => assert.ok(html.includes('id="' + id + '"'), 'missing element ' + id));
  ['data-csv="invoices"', 'data-csv="bids"', 'data-csv="customers"', 'Record payment', 'Who owes you', 'Download your data', 'Follow up on', 'Why bids were lost', 'sentAt', 'Email a reminder'].forEach((t) => assert.ok(html.includes(t), 'missing ' + t));
  // spreadsheet downloads must neutralise formulas that start with = + - @
  assert.ok(/function csvCell/.test(html) && /\^\[=\+\\-@/.test(html), 'csv cells should be escaped against formula injection');
  // saved data keys stay the same so earlier invoices keep loading
  assert.ok(html.includes('bms.inv.v1'));
});

test('app: the Finish setting up panel ships, keeps nagging until done, and is not printed', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'private', 'app.html'), 'utf8');
  ['setupDock', 'setupLive', 'bzPay'].forEach((id) => assert.ok(html.includes('id="' + id + '"'), 'missing element ' + id));
  ['Finish setting up', 'Say how customers pay you', 'Add a license or insurance', 'Save your first customer', 'Price your first job', 'You are all set', 'setupSkip', 'setupDone'].forEach((t) => assert.ok(html.includes(t), 'missing ' + t));
  assert.ok(/@media print\{\.setupdock\{display:none/.test(html), 'panel must not print');
  assert.ok(!html.includes('id="homeSetup"'), 'the old Home checklist card should be gone');
  // payment details live with the company and start every new invoice
  assert.ok(html.includes('company.pay||ui.invNote'));
});

test('public pages show no stray backslash text (a build bug once printed \\n at the top of the page)', () => {
  ['index.html', 'markup-vs-margin-calculator.html', 'construction-bid-calculator.html', 'government-bid-calculator.html'].forEach((f) => {
    const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'public', f), 'utf8');
    const outsideScripts = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
    assert.ok(!/\\n/.test(outsideScripts), f + ' has a literal backslash-n in the page text');
    assert.ok(!/<\/script>\\n/.test(html), f + ' has a literal backslash-n after a script tag');
  });
});

test('home page: office preview, new FAQ answers and pricing are present and SEO basics are kept', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'index.html'), 'utf8');
  ['id="office"', 'Can I send invoices?', 'Can I use my own contract wording and license numbers?', 'Customer records, won and lost tracking, invoices with part payments, reports and spreadsheet downloads', '$20', 'Win the job.', 'data-buy', 'id="restoreForm"', '<link rel="canonical" href="https://bidmarginscout.com/">', '<title>Bid Calculator and Quote Maker for Contractors'].forEach((t) => assert.ok(html.includes(t), 'missing ' + t));
  assert.ok((html.match(/"@type": ?"Question"/g) || []).length >= 10, 'FAQ schema should list every question');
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

test('free calculator pages are served with their own title, canonical link, schema, contact email and a working trial button', async () => {
  const srv = createApp({ stripe: fakeStripe('active'), extractRows: async () => [], sendMail: async () => {}, env: Object.assign({}, env, { CONTACT_EMAIL: 'help@example.com' }) }).listen(0);
  await new Promise(r => srv.once('listening', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const seen = new Set();
  for (const p of ['/construction-bid-calculator', '/markup-vs-margin-calculator', '/government-bid-calculator']) {
    const r = await fetch(base + p); assert.equal(r.status, 200, p);
    const t = await r.text();
    assert.ok(t.includes('<link rel="canonical" href="https://bidmarginscout.com' + p + '">'), p + ' canonical');
    const title = (t.match(/<title>([^<]+)<\/title>/) || [])[1]; assert.ok(title && title.length > 20 && title.length < 75, p + ' title length'); assert.ok(!seen.has(title), 'titles must differ'); seen.add(title);
    assert.ok(!t.includes('@@CONTACT@@') && t.includes('mailto:help@example.com'), p + ' contact');
    assert.ok(t.includes('data-buy') && t.includes("'/api/checkout'"), p + ' has a working trial button');
    const ld = [...t.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
    assert.equal(ld.length, 3, p + ' schema blocks'); assert.ok(ld.some(x => x['@type'] === 'FAQPage' && x.mainEntity.length >= 5), p + ' FAQ schema');
    assert.ok(!/<[a-z][^>]*>[^<]*&lt;/.test(JSON.stringify(ld)), p + ' schema holds plain text');
  }
  assert.ok((await (await fetch(base + '/construction-bid-calculator')).text()).includes('data-qc'), 'construction page has the quick check');
  assert.ok((await (await fetch(base + '/government-bid-calculator')).text()).includes('13 CFR 125.6'), 'government page cites its rule');
  const home = await (await fetch(base + '/')).text();
  assert.ok(home.includes('data-qc') && home.includes('id="try"') && home.includes('mailto:help@example.com') && !home.includes('@@CONTACT@@'), 'home shows the free check and the contact line');
  const sm = await (await fetch(base + '/sitemap.xml')).text();
  ['/construction-bid-calculator', '/markup-vs-margin-calculator', '/government-bid-calculator', '/terms', '/privacy'].forEach(p => assert.ok(sm.includes(p), 'sitemap has ' + p));
  const redir = await fetch(base + '/contractor-bid-calculator', { redirect: 'manual' });
  assert.equal(redir.status, 301); assert.equal(redir.headers.get('location'), '/construction-bid-calculator');
  for (const raw of ['/index.html', '/construction-bid-calculator.html', '/government-bid-calculator.html']) assert.equal((await fetch(base + raw)).status, 404, raw + ' must not be served raw');
  assert.equal((await fetch(base + '/qc.js')).status, 200);
  for (const f of ['/favicon.ico', '/favicon.png', '/apple-touch-icon.png', '/og.png']) assert.equal((await fetch(base + f)).status, 200, f + ' should exist');
  srv.close();
});

// ---- sign-in from any device -------------------------------------------------------------
async function askForLink(base, mails, email) {
  const res = await post(base, '/api/restore', { email: email || 'sub@example.com' });
  const body = await res.json();
  const cookie = ((res.headers.get('set-cookie') || '').match(/bms_pend=[^;]+/) || [''])[0];
  const link = mails.length ? new URL(mails[mails.length - 1].link) : null;
  return { res, body, cookie, token: link && link.searchParams.get('token') };
}
const pollWith = (base, cookie) => post(base, '/api/login/poll', {}, cookie);
const formPost = (base, p, token) => fetch(base + p, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'token=' + encodeURIComponent(token) });

test('sign-in on another device: the link opened on a phone signs in the computer that asked', async () => {
  const { base, server, mails } = await boot('active');
  const comp = await askForLink(base, mails);
  assert.equal(comp.body.pending, true); assert.ok(comp.cookie.startsWith('bms_pend='), 'the asking device gets a waiting cookie');
  assert.ok(/HttpOnly/i.test(comp.res.headers.get('set-cookie')), 'the waiting cookie cannot be read by scripts');
  // while nobody has opened the link, the computer keeps waiting
  assert.equal((await (await pollWith(base, comp.cookie)).json()).status, 'pending');
  // the phone opens the link: no cookie from the computer, so it is asked to confirm, and is not signed in
  const phone = await fetch(base + '/api/login?token=' + encodeURIComponent(comp.token), { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 Safari/604.1' } });
  assert.equal(phone.status, 200); assert.ok(!phone.headers.get('set-cookie'), 'the phone is not signed in by just opening the link');
  const html = await phone.text();
  assert.ok(/Was that you\?/.test(html) && /Yes, sign in my/.test(html) && /Sign in on this device instead/.test(html));
  assert.equal(phone.headers.get('referrer-policy'), 'no-referrer'); assert.match(phone.headers.get('cache-control'), /no-store/);
  assert.equal((await (await pollWith(base, comp.cookie)).json()).status, 'pending', 'still waiting until someone says yes');
  // tapping yes
  const yes = await formPost(base, '/api/login/approve', comp.token);
  assert.equal(yes.status, 200); assert.ok(!yes.headers.get('set-cookie'), 'approving does not sign in the phone'); assert.match(await yes.text(), /signing in now/);
  // the computer's next check signs it in
  const done = await pollWith(base, comp.cookie); const d = await done.json();
  assert.equal(d.status, 'done'); assert.equal(d.url, '/app'); assert.match(done.headers.get('set-cookie'), /bms_session=/);
  // and works exactly once
  assert.equal((await (await pollWith(base, comp.cookie)).json()).status, 'expired');
  const again = await fetch(base + '/api/login?token=' + encodeURIComponent(comp.token), { redirect: 'manual' });
  assert.match(again.headers.get('location'), /claim=used/);
  server.close();
});

test('sign-in on the same browser still goes straight in, and the waiting slot is used up', async () => {
  const { base, server, mails } = await boot('active');
  const a = await askForLink(base, mails);
  const r = await fetch(base + '/api/login?token=' + encodeURIComponent(a.token), { redirect: 'manual', headers: { cookie: a.cookie } });
  assert.equal(r.status, 302); assert.equal(r.headers.get('location'), '/app'); assert.match(r.headers.get('set-cookie'), /bms_session=/);
  assert.equal((await (await pollWith(base, a.cookie)).json()).status, 'expired');
  server.close();
});

test('sign-in: "this device instead" signs in the phone and cancels the waiting computer', async () => {
  const { base, server, mails } = await boot('active');
  const a = await askForLink(base, mails);
  const here = await formPost(base, '/api/login/here', a.token);
  assert.equal(here.status, 303); assert.equal(here.headers.get('location'), '/app'); assert.match(here.headers.get('set-cookie'), /bms_session=/);
  assert.equal((await (await pollWith(base, a.cookie)).json()).status, 'expired', 'the other device is not signed in too');
  server.close();
});

test('sign-in: only the browser holding the secret can finish, a stranger or wrong secret cannot', async () => {
  const { base, server, mails } = await boot('active');
  const a = await askForLink(base, mails);
  await formPost(base, '/api/login/approve', a.token);
  const rid = a.cookie.split('=')[1].split('.')[0];
  for (const c of ['', 'bms_pend=' + rid + '.wrongsecret', 'bms_pend=nonsense', 'bms_pend=' + rid]) {
    const r = await pollWith(base, c); const d = await r.json();
    assert.equal(d.status, 'expired', 'cookie "' + c + '"'); assert.ok(!r.headers.get('set-cookie'), 'no session for ' + c);
  }
  assert.equal((await (await pollWith(base, a.cookie)).json()).status, 'done', 'the real owner still can');
  server.close();
});

test('sign-in: a stranger\'s email gets the same answer and a waiting slot that never completes', async () => {
  const { base, server, mails } = await boot('active');
  const nope = await askForLink(base, mails, 'stranger@example.com');
  assert.equal(mails.length, 0); assert.equal(nope.body.pending, true); assert.ok(nope.cookie);
  assert.equal((await (await pollWith(base, nope.cookie)).json()).status, 'pending');
  server.close();
});

test('sign-in: older links and links after a server restart still sign in the device that opens them', async () => {
  const { base, server } = await boot('active');
  const old = sign({ cid: 'cus_1', exp: Date.now() + 1e6, t: 'l' }, env.SESSION_SECRET);
  const r1 = await fetch(base + '/api/login?token=' + encodeURIComponent(old), { redirect: 'manual' });
  assert.equal(r1.headers.get('location'), '/app'); assert.match(r1.headers.get('set-cookie'), /bms_session=/);
  const lost = sign({ cid: 'cus_1', rid: 'not-in-memory', exp: Date.now() + 1e6, t: 'l' }, env.SESSION_SECRET);
  const r2 = await fetch(base + '/api/login?token=' + encodeURIComponent(lost), { redirect: 'manual' });
  assert.equal(r2.headers.get('location'), '/app');
  const expired = sign({ cid: 'cus_1', rid: 'x', exp: Date.now() - 1, t: 'l' }, env.SESSION_SECRET);
  assert.match((await fetch(base + '/api/login?token=' + encodeURIComponent(expired), { redirect: 'manual' })).headers.get('location'), /claim=invalid/);
  assert.match((await formPost(base, '/api/login/approve', 'garbage')).headers.get('location'), /claim=invalid/);
  server.close();
});

test('sign-in: the confirmation page names the device and escapes anything it shows', async () => {
  const { base, server, mails } = await boot('active');
  // the page describes the device that ASKED for the link (the one waiting), not the one that opened it
  const a = await fetch(base + '/api/restore', { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0 Safari/537.36' }, body: JSON.stringify({ email: 'sub@example.com' }) });
  const tok = new URL(mails[0].link).searchParams.get('token');
  const r = await fetch(base + '/api/login?token=' + encodeURIComponent(tok), { headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 Safari/604.1' } });
  const html = await r.text(); assert.ok(a.ok);
  assert.ok(html.includes('Chrome on a Mac') && html.includes('Yes, sign in my computer') && /just now|1 minute ago/.test(html));
  assert.ok(!/<script/i.test(html), 'no scripts on the approval page');
  const { describeDevice } = require('../app');
  assert.equal(describeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 Safari/604.1').text, 'Safari on an iPhone');
  assert.equal(describeDevice('<script>alert(1)</script>').kind, 'device');
  server.close();
});

test('the non-refundable rule is disclosed next to every free-trial button, before anyone enters a card', async () => {
  const { base, server } = await boot('active');
  const sub = await (await fetch(base + '/robots.txt')).text(); assert.ok(sub.length);
  for (const p of ['/', '/construction-bid-calculator', '/government-bid-calculator', '/markup-vs-margin-calculator']) {
    const t = await (await fetch(base + p)).text();
    assert.ok(/non-refundable/i.test(t), p + ' says charges are non-refundable');
    assert.ok(/Cancel (any time )?before the trial ends/i.test(t), p + ' says how to avoid the charge');
    assert.ok(t.includes('href="/refunds"'), p + ' links the refund policy');
  }
  server.close();
});

test('PDF quote: the PDF maker is self-hosted (works under the strict script policy) and the app uses it', async () => {
  const { base, server } = await boot('active');
  const js = await fetch(base + '/vendor/jspdf-4.2.1.min.js');
  assert.equal(js.status, 200); assert.match(js.headers.get('content-type'), /javascript/);
  const body = await js.text(); assert.ok(body.length > 100000 && /jsPDF/.test(body), 'real library');
  assert.ok(!/(^|[^\w.])eval\(|new Function\(/.test(body), 'needs no unsafe-eval');
  const lic = await fetch(base + '/vendor/jspdf-LICENSE.txt'); assert.equal(lic.status, 200); assert.match(await lic.text(), /Permission is hereby granted/);
  const csp = (await fetch(base + '/')).headers.get('content-security-policy') || '';
  assert.ok(/script-src 'self'/.test(csp) && !/unsafe-eval/.test(csp) && !/https?:\/\/(?!127)/.test(csp.replace(/https:\/\/checkout\.stripe\.com/g, '')), 'csp keeps scripts on our own site: ' + csp);
  const app = await (await fetch(base + '/app', { headers: { cookie: cookieFor('cus_1') } })).text();
  for (const id of ['qSend', 'qPdf', 'qText', 'qEmail', 'moreDlg', 'bnav']) assert.ok(app.includes('id="' + id + '"'), id + ' is in the app');
  assert.ok(app.includes('/vendor/jspdf-4.2.1.min.js') && !app.includes('id="qShare"'));
  server.close();
});

test('checkout asks Stripe for a 7-day trial and sends nothing Stripe Managed Payments rejects (custom_text broke live checkout once)', async () => {
  const { base, server } = await boot();
  global.__lastCheckout = null;
  const r = await post(base, '/api/checkout', {});
  assert.equal(r.status, 200);
  assert.equal(global.__lastCheckout.subscription_data.trial_period_days, 7);
  assert.equal(global.__lastCheckout.mode, 'subscription');
  assert.ok(!('custom_text' in global.__lastCheckout), 'custom_text is refused by Stripe Managed Payments');
  assert.ok(!('consent_collection' in global.__lastCheckout), 'consent_collection needs a dashboard setting');
  server.close();
});

test('checkout records which page and ad a trial came from, safely', async () => {
  const { base, server } = await boot();
  global.__lastCheckout = null;
  let r = await post(base, '/api/checkout', { from: '/construction-bid-calculator', utm_source: 'google', utm_campaign: 'Dec <b>launch</b>', utm_term: 'construction bid calculator', utm_content: 'x'.repeat(200), ignored: 'nope' });
  assert.equal(r.status, 200);
  const m = global.__lastCheckout.metadata;
  assert.equal(m.landing, '/construction-bid-calculator'); assert.equal(m.utm_source, 'google'); assert.equal(m.utm_term, 'construction bid calculator');
  assert.ok(!/[<>]/.test(m.utm_campaign) && m.utm_content.length === 60 && !('ignored' in m), 'cleaned and limited');
  assert.deepEqual(global.__lastCheckout.subscription_data.metadata, m, 'also on the subscription');
  assert.ok(!('custom_text' in global.__lastCheckout) && !('consent_collection' in global.__lastCheckout));
  global.__lastCheckout = null;
  r = await post(base, '/api/checkout', { from: 'https://evil.example/x' });
  assert.equal(r.status, 200); assert.ok(!('metadata' in global.__lastCheckout), 'a bad path is dropped, and empty metadata is not sent');
  global.__lastCheckout = null;
  r = await post(base, '/api/checkout', {});
  assert.equal(r.status, 200); assert.ok(!('metadata' in global.__lastCheckout) && !('metadata' in global.__lastCheckout.subscription_data), 'nothing to record: nothing sent');
  server.close();
});

test('sign-in email says why it was sent, who sent it, and where they are', () => {
  const body = signInEmailBody('https://bidmarginscout.com/api/login?token=abc');
  assert.ok(body.includes('https://bidmarginscout.com/api/login?token=abc') && /15 minutes/.test(body));
  assert.ok(/P\.O\. Box 19036, Anaheim, California 92817/.test(body), 'postal address in the footer');
  assert.ok(/someone asked for a sign-in link/.test(body) && /do not send marketing email/.test(body) && body.includes('/privacy'));
  assert.ok(signInEmailBody('x', 'PO Box 5, Town').includes('PO Box 5, Town'), 'address can be overridden');
});

test('legal pages: terms, privacy, refunds, cookies and data deletion are served with business details and the right facts', async () => {
  const srv = createApp({ stripe: fakeStripe('active'), extractRows: async () => [], sendMail: async () => {}, env: Object.assign({}, env, { CONTACT_EMAIL: 'help@example.com' }) }).listen(0);
  await new Promise(r => srv.once('listening', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const get = async p => { const r = await fetch(base + p); assert.equal(r.status, 200, p); return r.text(); };
  const pages = {};
  for (const p of ['/terms', '/privacy', '/refunds', '/cookies', '/delete-my-data']) {
    const t = pages[p] = await get(p);
    assert.ok(!t.includes('@@'), p + ' has no leftover placeholder');
    assert.ok(t.includes('P.O. Box 19036, Anaheim, California 92817') && t.includes('mailto:help@example.com'), p + ' shows address and contact');
    assert.ok(t.includes('<link rel="canonical" href="https://bidmarginscout.com' + p + '">') && /<h1>/.test(t) && t.includes('href="#main"'), p + ' canonical, heading, skip link');
    ['/terms', '/privacy', '/refunds', '/cookies', '/delete-my-data'].forEach(q => assert.ok(t.includes('href="' + q + '"'), p + ' links to ' + q));
    assert.ok(!/fonts\.googleapis|google-analytics|googletagmanager|facebook\.net/.test(t), p + ' loads nothing third party');
  }
  assert.ok(/renews automatically/.test(pages['/terms']) && /30 days/.test(pages['/terms']) && /Manage billing/.test(pages['/terms']) && /18/.test(pages['/terms']) && /California/.test(pages['/terms']));
  assert.ok(/Anthropic/.test(pages['/privacy']) && /Stripe/.test(pages['/privacy']) && /Resend/.test(pages['/privacy']) && /do not sell/.test(pages['/privacy']) && /under 18/.test(pages['/privacy']) && /30 days/.test(pages['/privacy']));
  const rf = pages['/refunds'].replace(/&rsquo;/g, "'");
  assert.ok(/7-day free trial/.test(rf) && /non-refundable/.test(rf), 'refund page: free trial, then non-refundable');
  assert.ok(/charged twice/.test(rf) && /after you cancelled/.test(rf) && /did not authorize/.test(rf) && /30 days/.test(rf), 'refund page keeps the legally safe exceptions');
  assert.ok(/right the law gives you that cannot be waived/.test(rf) && /Stripe/.test(rf), 'refund page keeps the "your legal rights" and Stripe lines');
  assert.ok(!/money-back window/i.test(rf) && !/within 7 days of that charge/.test(rf), 'the old 7-day money-back window is gone');
  assert.ok(/non-refundable/.test(pages['/terms']), 'terms summary says charges are non-refundable');
  assert.ok(/bms_session/.test(pages['/cookies']) && /35 days/.test(pages['/cookies']) && /no advertising|do not use advertising/.test(pages['/cookies']));
  assert.ok(/mailto:help@example\.com\?subject=Delete%20my%20data/.test(pages['/delete-my-data']) && /Delete everything on this device/.test(pages['/delete-my-data']));
  const sm = await get('/sitemap.xml');
  ['/refunds', '/cookies', '/delete-my-data'].forEach(p => assert.ok(sm.includes(p), 'sitemap has ' + p));
  const home = await get('/');
  ['/terms', '/privacy', '/refunds', '/cookies', '/delete-my-data'].forEach(p => assert.ok(home.includes('href="' + p + '"'), 'home links ' + p));
  assert.ok(home.includes('P.O. Box 19036') && !home.includes('@@'), 'home footer has the postal address');
  for (const p of ['/construction-bid-calculator', '/markup-vs-margin-calculator', '/government-bid-calculator']) {
    const t = await get(p); assert.ok(t.includes('href="/refunds"') && t.includes('P.O. Box 19036') && t.includes('href="#main"'), p + ' footer and skip link');
  }
  const app = require('fs').readFileSync(require('path').join(__dirname, '..', 'private', 'app.html'), 'utf8');
  assert.ok(app.includes('id="wipeBtn"') && app.includes('href="/delete-my-data"') && !/fonts\.googleapis|fonts\.gstatic/.test(app) && !/fonts\.googleapis|fonts\.gstatic/.test(home), 'app has the delete button and no Google fonts');
  const csp = (await fetch(base + '/')).headers.get('content-security-policy');
  assert.ok(/font-src 'self';/.test(csp) && !/googleapis|gstatic/.test(csp), 'CSP no longer allows Google');
  for (const f of ['lexend-latin-wght-normal.woff2', 'source-sans-3-latin-wght-normal.woff2', 'dm-mono-latin-400-normal.woff2', 'dm-mono-latin-500-normal.woff2', 'LICENSES.txt']) assert.equal((await fetch(base + '/fonts/' + f)).status, 200, f);
  srv.close();
});

test('sign-in email: the mail provider error is logged with its reason', async () => {
  const { createApp } = require('../app.js');
  const env = { SESSION_SECRET: 'x'.repeat(40), STRIPE_PRICE_ID: 'price_test', BASE_URL: 'http://127.0.0.1:0', NODE_ENV: 'development', RESEND_API_KEY: 're_test' };
  const stripe = { customers: { list: async () => ({ data: [{ id: 'cus_1' }] }) }, subscriptions: { list: async () => ({ data: [{ status: 'active' }] }) } };
  const logged = [];
  const orig = console.error; console.error = (m) => logged.push(String(m));
  const server = createApp({ stripe, extractRows: async () => [], sendMail: async () => { throw new Error('Mail provider returned 403: domain is not verified'); }, env }).listen(0);
  const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/restore', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'a@b.co' }) });
  const body = await res.json();
  server.close(); console.error = orig;
  assert.equal(res.status, 200);
  assert.ok(/spam folder/.test(body.message));
  assert.ok(logged.some((l) => /403: domain is not verified/.test(l)));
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
  assert.ok(t.includes('\nTotal: $90,523.12\n') && t.includes('Deposit to schedule: $22,630.78 (25%)') && t.includes('Valid until January 5, 2027'));
  assert.ok(/attached\./.test(t) && !/I will send/.test(t));
  assert.ok(t.endsWith('Canyon Concrete Cutting\n(714) 272-3222'));
  assert.ok(src.includes('company:Object.assign({},biz.company,{contact:fmtPhones(biz.company.contact)})'), 'quotes show the phone formatted');
});
