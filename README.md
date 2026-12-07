# Bid Margin Scout

A free bid maker for small contractors and suppliers. Price a job, see the real profit, and send the
customer a clean quote. No accounts, no payments, no database: every bid lives in the visitor's own browser.

## The app

Four tabs at `/app`:

- **Home**: reports on your bids (totals, pipeline by field, lost reasons, what needs attention).
- **Bid maker**: enter your numbers, set your price, see profit and margin, then send the quote as a PDF, text or email.
- **Bids**: every bid in one list, with status, total, profit and margin.
- **My business**: company name, contact, address, licenses and your standard legal terms.

Everything that does not help make a quote was taken out for now. See [REMOVED.md](REMOVED.md) for the log
of what was removed and how to bring it back.

## Run locally

    npm install
    npm start      # http://localhost:3000
    npm test

## How it works

- `server.js` / `app.js` is a small Express server. It serves the landing page and calculator pages
  from `public/`, the legal pages from `legal/`, and the bid maker (`private/app.html`) at `/app`.
- No database and no sessions. Bids, business details and preferences are kept in the browser's
  localStorage. The server never receives them.
- `build-src/` holds the sources for the generated pages. `build.py` writes `public/index.html` and
  `private/app.html`, `seo_pages.py` writes the three calculator pages, `legal_pages.py` writes `legal/`.
  Run them from `build-src/` after editing, then commit the output.

## Optional settings

See `.env.example`: `BASE_URL`, `CONTACT_EMAIL`, `BUSINESS_ADDRESS`. Nothing is required.
