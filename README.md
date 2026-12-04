# Bid Margin Scout

Subscribers drop a screenshot of a bid, add their supplier costs, and see their real margin.
The whole tool is behind a $20/month Stripe subscription with a 7-day free trial. Visitors only see the landing page.

## Launch

1. **Stripe**: create an account, then Product catalog > Add product > recurring price of $20.00 / month.
   Copy the price ID (`price_...`) and your secret key (`sk_test_...` while testing). Turn on the
   Customer portal (Settings > Billing > Customer portal) so subscribers can cancel themselves.
   Click "Activate payments" early: approval can take a while.
2. **Anthropic**: create an API key at console.anthropic.com and add a few dollars of credit.
   Each scan costs a cent or two. `SCANS_PER_MONTH` (default 150) caps cost per subscriber.
3. **Host**: any Node host works (Hostinger Node.js hosting by ZIP upload, Render, Railway, Fly.io).
   Start command: `npm start`. Set the variables in `.env.example`. `BASE_URL` is your site's
   address with no trailing slash.
4. **Sign-in emails (recommended)**: create a Resend account (resend.com), verify your domain,
   and set `RESEND_API_KEY` and `MAIL_FROM`. Without it, subscribers stay signed in on the
   browser they paid with for 35 days, but cannot get back in from a new device.
5. Test with Stripe test keys (card 4242 4242 4242 4242), then swap in live keys and the live price ID.

## Run locally

    npm install
    # set the variables from .env.example in your shell
    npm start      # http://localhost:3000
    npm test

## How it works

- `/` is the public landing page. `/app` is the tool, and the server only sends it to a visitor
  whose Stripe subscription is active. The tool file lives in `private/` and is not served as a
  static file.
- No database. Stripe is the source of truth. After checkout the server verifies the session and
  sets a signed, HttpOnly cookie holding the Stripe customer ID. Each request re-checks the
  subscription (cached 60 seconds), so cancellations take effect within a minute.
- "Email me a link" finds the Stripe customer by email and, only if their subscription is active,
  emails a 15-minute sign-in link. The page always gives the same reply, so it does not reveal
  who is a customer.
- Scan counters and rate limits live in memory and reset when the server restarts.
- Before charging real customers, add your own Terms and Privacy pages and review Stripe's and
  Anthropic's usage terms.

## Optional settings
- `CONTACT_EMAIL`: shown on the Terms and Privacy pages.
- `SCANS_PER_DAY_ALL`: daily cap on screenshot scans across all users (default 1500).
- `STRIPE_API_VERSION`: defaults to `2025-03-31.basil`.
