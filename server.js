'use strict';
const { createApp, signInEmailBody } = require('./app');
const { makeExtractor } = require('./extract');

const env = process.env;
const stripe = env.STRIPE_SECRET_KEY ? require('stripe')(String(env.STRIPE_SECRET_KEY).trim(), { apiVersion: env.STRIPE_API_VERSION || '2025-03-31.basil' }) : null;
const extractRows = makeExtractor({ apiKey: env.ANTHROPIC_API_KEY, model: env.ANTHROPIC_MODEL });

if (!env.SESSION_SECRET) { console.error('Missing SESSION_SECRET. Copy .env.example and set it.'); process.exit(1); }
if (!stripe) console.warn('STRIPE_SECRET_KEY not set: billing is disabled, the free tool still works.');
if (!env.ANTHROPIC_API_KEY) console.warn('ANTHROPIC_API_KEY not set: screenshot reading will fail.');

async function sendMail(to, link) {
  if (!env.RESEND_API_KEY) throw new Error('RESEND_API_KEY is not set');
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: env.MAIL_FROM || 'Bid Margin Scout <onboarding@resend.dev>',
      to: [to],
      subject: 'Your Bid Margin Scout sign-in link',
      // Replies (for example "I never got my subscription") reach a real inbox instead of disappearing.
      ...(String(env.CONTACT_EMAIL || '').trim() ? { reply_to: String(env.CONTACT_EMAIL).trim().replace(/[^A-Za-z0-9@._+-]/g, '') } : {}),
      text: signInEmailBody(link, env.BUSINESS_ADDRESS)
    })
  });
  if (!r.ok) {
    let detail = '';
    try { detail = String(await r.text()).replace(/\s+/g, ' ').slice(0, 300); } catch (e) { /* ignore */ }
    throw new Error('Mail provider returned ' + r.status + (detail ? ': ' + detail : ''));
  }
}

const port = env.PORT || 3000;
createApp({ stripe, extractRows, sendMail, env }).listen(port, () => console.log('Bid Margin Scout on port ' + port));
