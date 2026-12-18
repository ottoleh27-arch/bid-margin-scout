# Removed on December 7, 2026

Bid Margin Scout became a free, account-less app focused on one job: **make a quote**.
Everything that did not help make a bid or send a quote was taken out for now, and is logged here.

**To bring anything back:** the last version that had all of it is git commit `a0fb9bb`
("Know which ad page earns trials; catch a missing sender; reply-to on sign-in email").
For example: `git show a0fb9bb:private/app.html > old-app.html`, or `git show a0fb9bb:app.js`.

## What the app is now

Four tabs: **Home** (all reports), **Bid maker**, **Bids**, **My business**.
No accounts, no payment, no sign-in. Everything is stored in the visitor's own browser.

## Tabs and pages removed

| Removed | Notes |
|---|---|
| Reports page | Merged into Home: four totals, pipeline by field, lost reasons, "needs your attention", recent bids. |
| Calculator (renamed) | Now **Bid maker**. |
| Saved bids (renamed) | Now **Bids**. Every bid shows up here. |
| Customers page and saved customer records | Customer name, contact, address and job are typed fresh on every bid, in the quote dialog. |
| Invoices page, invoice maker, part payments, "who owes you" | Quoting only for now. |
| Compare bids | |
| Price list / catalog | |
| Global search, "+ New" menu, "More" sheet | |
| "Finish setting up" dock and first-run checklist | Replaced by the three-step welcome card on Home. |

## Billing and accounts removed (all of it)

- Stripe: checkout, claim, customer portal ("Manage billing"), subscription checks, the `stripe` package.
- 7-day trial, the $20/month price, all "Start free trial" / "Subscribe" buttons and the sticky mobile subscribe bar.
- Email sign-in (Resend): sign-in links, "this device instead" flow, rate limits, the sign-in cookie `bms_session`.
- Sign out button, "Pro active" badge, session handling.
- Screenshot reader (Anthropic API, `extract.js`, `/api/scan`, monthly and daily scan limits). Removed so no open paid endpoint exists on a site with no accounts.
- Trial attribution (which page or ad a trial came from).
- `/api/health` details about Stripe, price, email and Anthropic keys. It now returns only `ok`.
- Refund Policy page and every link to it. `/refunds` redirects to `/terms`.
- Environment variables no longer used: `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_API_VERSION`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `SCANS_PER_MONTH`, `SCANS_PER_DAY_ALL`, `RESEND_API_KEY`, `MAIL_FROM`, `SESSION_SECRET`.

## Bid maker: removed

- Screenshot scan, paste-a-bid box, CSV import, sample bid.
- "Leave out" column on each row.
- Cash-flow note, rule checks (set-aside and subcontracting limits, bond thresholds, wage-determination flag) and the buyer / set-aside pickers. The jobs are treated as private work.
- Hidden from the screen and set to neutral values: contract type, subcontract share, hauled share, wage-determination minimum, retainage % and days, change-order amounts, allowances, price override, contract months, supplier and government payment days, financing APR, bond premium.
  The math in `src/core.js` still supports all of them. Only the inputs are hidden.
- "Other costs for this job" now starts at $0 (it used to start at $150).
- Bid notes box, "actual cost / actual price" tracking, save-as-copy, duplicate bid, "clear all bids".
- Copy summary button, backup export and import.

## Quote dialog: removed

- Saved-customer picker and "save this customer".
- Per-job terms and disclosures text fields (your standard terms still come from My business).
- Copy quote and Print quote buttons. Kept: **Send quote as PDF**, **Text it**, **Email it**, **Download PDF only**.
- Payment-instructions field ("how to pay").

## Home / reports: removed

- Reports sections taken out: **How close were your estimates** (actual vs quoted), **Money** (invoiced and collected), **Who owes you**, and **Download your data** (CSV downloads of bids and customers).
- Reports kept on Home: pipeline by field and why bids were lost, plus totals, needs-your-attention and recent bids.
- Also removed with them: the Actual results and My price list dialogs, and the New invoice dialog.

## My business: removed

- Billing and Sign out buttons, backup export and import.
- Kept: company name, contact, address, website, licenses, legal terms library, and "Delete everything on this device".

## Website: removed or rewritten

- Landing page: pricing section, paid-app preview, "Start free trial" buttons, sign-in box, trial and cancellation fine print, billing FAQ. Rewritten as a free landing page with one button, "Open the bid maker", and a 10-question FAQ.
- The three calculator pages (`/construction-bid-calculator`, `/markup-vs-margin-calculator`, `/government-bid-calculator`): checkout script, trial buttons, "$20 a month" text, refund link. Their buttons now link to `/app`.
- Legal pages: Terms, Privacy, Cookies and Delete-my-data rewritten for a free, account-less app. Subscription, renewal, refund, Stripe, sign-in cookie, screenshot and attribution sections removed. A short note remains for anyone who subscribed earlier.
- Structured data on the landing page no longer lists a price.

## Tests and tooling removed

- The 62 old tests about Stripe, sign-in, refunds, scan limits, attribution and the paid-app panels were replaced by 24 tests for the free static site and the quote math. The bid-math tests were kept.
- End-to-end suites in `/home/claude/e2e` for sign-in, attribution, phone checkout and the old pages are no longer relevant. `four.js` and `site.js` cover the new app and site.

## Data left on visitors' devices

People who used the old version still have `bms.inv.v1`, `bms.ui.v1`, `bms.library.v1` and any saved-customer data in their browser. The new app ignores it. "Delete everything on this device" erases every `bms.*` key, old ones included.
Old saved bids still open. Their hidden pricing fields are set to neutral values when loaded, and their notes and actuals are kept but no longer shown.

---

# Second pass, December 7, 2026 (afternoon): simple enough for anyone

Goal: someone who is not good with technology can set up and send a quote without help.
The version before this pass is git commit `d6771cc`.

## Home
- Removed: the four totals (win rate, open pipeline, won work, average margin), **Pipeline by field** and its "Show as a table", **Why bids were lost**, and **Needs your attention** (follow-up, expiring license and thin-margin reminders).
- Home is now: a **Get set up** panel, one big **+ Start a new bid** button, and **Your bids**.
- **Get set up is back, with 2 steps:** 1) Add your business info, 2) Make your first bid. On a computer it sits in the bottom-right corner of Home, Bids and My business (not over the Bid maker) and can be hidden; on a phone it is the top of Home. When both are done it says "You are all set" and closes for good.

## Bids
- Removed: the "Show" filter (All / Open / Won / Lost), the Margin column, and the "Why was it lost?" picker. Status per bid stays (Waiting to hear / Won / Lost).

## My business
- Was: Company (name, phone-or-email, address, website), a list of licenses with expiry dates and fields, and a legal terms library with types and trades.
- Now one short form: **Business name, Phone number, Email, Address, License number, Your terms**, and a **Save** button. Website, license expiry dates, per-trade licenses and terms, and terms types are gone.
- Older saved data is folded in automatically: all licenses become one license line, all terms become one block of terms.
- "Delete everything on this device" moved into a closed "Delete my data" section so it is not pressed by accident.

## Bid maker
- Pricing is now one box: **"How much to add on top of your cost" (%)**, default 20%. Removed: the margin-or-markup picker and the slider.
- The price now covers **every** cost with that percent on top, including shipping and "other costs for this job" (before, those came out of your profit). Older bids saved with a margin are shown as the same price expressed as a percent on top.
- Removed columns: Unit, per-line "Your price" / bill rate / price per trip overrides, and construction Section. Columns are now in plain words (Item, How many, Cost each; Worker, How many, Hours, Pay per hour; What it is, Kind, How many, Cost each; Route, Trips, Miles, Tolls).
- "Add-on costs" is now **Other costs (optional)**, closed by default. Removed from it: material waste %, sales tax %, and labor subcontractor cost (all now 0).
- The bid sheet now leads with **Price for your customer** and **Your profit**. The margin percent is no longer shown. Zero lines are hidden.
- Making the customer quote now saves the bid automatically.

## Customer quote
- Removed: job site address and "Same as customer address", job title (it uses the job name), field/trade picker, "Add scope checklist", exclusions for this job and "Add suggested exclusions", the "From My business" tick list (your license and terms are always included), and the separate "Send quote as PDF" button.
- Now: Your customer (name, phone, email, job address), The work (what the job includes), More options (closed), and three buttons: **Text it to my customer**, **Email it**, **Save as PDF**.

## Added (Dec 7, 2026, later): Drive time
- One box under the costs in step 2 of the Bid maker: **Drive time ($)**, for supplies, labor and construction (freight already counts fuel per trip). Whatever the owner types is added to the price exactly as typed (no percent on top) and shows as its own "Drive time" line on the customer's quote.
- Quote options now start **off**: "Show a price on each line" (the quote shows only the total unless ticked) and "Add signature lines".

## Changed (Dec 7, 2026, 2 pm): nothing pre-filled
- A new bid starts **blank**: no profit percent, no shipping, payroll, overhead, contingency, fuel or other numbers typed in for you. The usual number shows only as a grey hint ("e.g. 20"). A blank box counts as 0.
- "How many" starts blank too; a cost typed with no quantity counts once.
- The Bid maker's "New bid" button is now **Clear all**: it empties everything on the screen (job, costs, percent, drive time, customer) and starts over. A saved bid stays in Bids.
- New **See an example** button at the top: fills in a sample job for the kind of work picked, so people can see how each box is used.
- No grey hint text in any box (job name, terms, job description, percents, costs), so nothing looks pre-filled.

## Added (Dec 7, 2026, afternoon): optional accounts
- A fifth tab, **Sign in** (it says **Account** once signed in), with **Sign in** and **Create account**: email and password, "Show password", "Forgot your password?" (emails a 60-minute link through Resend).
- Signed in, every save also goes to the person's own account on the server, and signing in on another phone or computer brings back their bids and business info. Work done before signing up is kept and added to the new account.
- Sign out erases that person's data from the device, so the next person starts empty. "Delete my account" (password required) removes everything from the server.
- Storage: small files on a Render disk (`DATA_DIR=/var/data`). Without the disk, accounts stay switched off in production rather than lose data on a redeploy.
- Accounts are optional: anyone can still use the bid maker without one.
- Privacy, Cookies, Terms and Delete-my-data pages and the home page FAQ were updated to match.

## Changed (Dec 7, 2026, 3 pm): texts and emails send a link to the quote
- Why: "Text it" attached the PDF to the text. iPhone to iPhone that goes over iMessage and works; to Samsung and other Android phones it falls back to MMS, which drops PDF files.
- Now "Text it" opens Messages with the customer's number and a short note already filled in, including a link like bidmarginscout.com/q/…; the owner just presses send. The link opens a simple quote page (business name, job, total, good-until date) with an "Open the full quote" button for the PDF. Works on every phone.
- "Email it" works the same way: the email opens ready to send with the link, so there is nothing to attach.
- Quote links are kept on the server (Render disk) and deleted after 180 days. Only real PDFs are accepted, with a daily limit per connection. Privacy and Delete-my-data pages updated.
- If the server cannot make a link (offline), the old way (share or save the PDF) is used as a backup.

## Added (Dec 7, 2026, 4 pm): quote, then bill, then paid invoice; customers back; Spanish
- **Active quotes** tab replaces Bids. Sections: Quotes sent (waiting for an answer), Bills sent (waiting to be paid), Not sent yet, Paid, Customer said no.
  - Quote sent: **Send bill**, **Change the price**, **Customer said no**.
  - Bill sent: **Mark as paid**, **Send bill again**, **Change the bill**.
  - Paid: **Send paid invoice**.
- The send window has three choices at the top: **Quote**, **Bill**, **Paid invoice** (only after it is marked paid). Bills say BILL, "Amount due", "Due on receipt" and how to pay; paid invoices say INVOICE, PAID and the date. Texts, emails and the customer's link page match.
- The tab shows how many quotes and bills are still open. Home says how much is waiting to be paid.
- **Customers** tab is back (simpler than before): name, phone, email, address; New quote, Edit, Delete. Customers are saved automatically when you send them something, and the send window has a "Saved customer" picker.
- My business: new **How customers pay you** (printed on bills) and **Quotes and bills are written in** (English or Español).
- **Español** button at the top of the app switches every word on screen to Spanish (and back with **English**).
- Home page FAQ and Terms updated for bills and Spanish.

## Changed (Dec 15, 2026): owner-operators, customer-paid bank fee
- **Target customers:** the site now speaks to owner-operators and small service businesses (handyman, cleaning, yard and pool, painting, moving and hauling, mobile detailing and pressure washing, mobile mechanics, delivery drivers) instead of contractors and government bidders. New home page, titles, descriptions and FAQ.
- **Removed:** the government bid calculator from the site's links and sitemap. Its address now sends people to the home page (301), so old links and ads still work.
- **Fees:** on bank payments the customer now pays our online payment fee (1%, at least $1, at most $50) as its own line, shown before they pay. Card payments are unchanged (0.5% from the business), because a percentage fee added to a card payment is a card surcharge.
- **Signing page:** the button is always pressable and says what is missing; the browser's own form check is off so the message always shows.

## Changed (Dec 18, 2026): one 1% fee, legal pages rewritten
- **Card fee:** raised from 0.5% (max $100) to 1% (min $1, max $50), the same as bank payments, so Bid Margin Scout earns 1% however the customer pays. Bank payments are unchanged: the customer pays the 1% as its own line. Cards: it comes out of the payment (no card surcharge on customers).
- **Not refundable:** the customer is now told on the signing page that the online payment fee is not refundable; the home page FAQ explains refunds.
- **Legal pages rewritten** to match the current site (Terms, Privacy, Cookies, Delete my data). Removed old wording about the "bid maker", solicitations and quotes never reaching our servers. Added: fee table, Stripe, deposits, links, e-signatures, reminder emails, a section for customers who receive a bill, acceptable use, disputes (Orange County, CA), retention table, California rights and Global Privacy Control.
- **Consent lines:** "By creating an account, you agree to our Terms of Service and Privacy Policy" under Create my account, and "By turning on online payments, you agree to these fees and to our Terms of Service" under Turn on online payments.
- **Customer pages:** signing page says what is saved (name, signature, time, internet address) and links Privacy and Terms; bill pages link Terms and Privacy; reminder emails end with "Sent for [business] by Bid Margin Scout" and the P.O. Box.
