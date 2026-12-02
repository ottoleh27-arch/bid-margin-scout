'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { createApp, sign, cleanBase } = require('../app');
const { parseModelJson } = require('../extract');

const env = { SESSION_SECRET: 'x'.repeat(32), STRIPE_PRICE_ID: 'price_1', BASE_URL: 'http://localhost', SCANS_PER_MONTH: '2' };
const PNG = 'data:image/png;base64,iVBORw0KGgo=';

function fakeStripe(status) {
  return {
    subscriptions: { list: async () => ({ data: status ? [{ status }] : [] }) },
    checkout: { sessions: {
      create: async () => ({ url: 'https://checkout.example/c' }),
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
  assert.match(land, /Subscribe for \$20\/month/);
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
  const yes = await (await post(base, '/api/restore', { email: 'sub@example.com' })).json();
  assert.ok(yes.message.startsWith(msg)); assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'sub@example.com');
  const link = mails[0].link.replace(base.replace('127.0.0.1', 'localhost'), base).replace('http://localhost', base);
  const url = new URL(link); url.protocol = 'http:'; 
  const token = url.searchParams.get('token');
  const ok = await fetch(base + '/api/login?token=' + encodeURIComponent(token), { redirect: 'manual' });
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

test('health reports setting status without exposing values', async () => {
  const { base, server } = await boot('active');
  const h = await (await fetch(base + '/api/health')).json();
  assert.equal(h.ok, true); assert.equal(h.priceId, 'ok'); assert.equal(h.stripeKey, 'missing');
  assert.ok(!JSON.stringify(h).includes('price_1')); server.close();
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
