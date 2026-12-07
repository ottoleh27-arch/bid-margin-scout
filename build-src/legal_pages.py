#!/usr/bin/env python3
"""Writes the five legal pages into the repo's legal/ folder.
Placeholders filled in by the server: @@CONTACT@@ (email link), @@ADDRESS@@ (mailing address), @@DELETEMAIL@@ (mailto link)."""
OUT = '/home/claude/repo-bms/legal/'
UPDATED = 'December 6, 2026'
SITE = 'https://bidmarginscout.com'

CSS = '''
:root{--bg:#fafafa;--ink:#09090b;--body:#3f3f46;--muted:#52525b;--line:#d4d4d8;--card:#fff}
@media (prefers-color-scheme:dark){:root{--bg:#09090b;--ink:#fafafa;--body:#d4d4d8;--muted:#a1a1aa;--line:#3f3f46;--card:#111114}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif}
.skip{position:absolute;left:-999px;top:8px;background:#ea580c;color:#0b1220;padding:8px 12px;border-radius:6px;font-weight:700;z-index:5}.skip:focus{left:8px}
main{max-width:740px;margin:0 auto;padding:32px 20px 40px}
a{color:var(--ink)}a:focus-visible{outline:3px solid #ea580c;outline-offset:2px}
h1{font-size:clamp(30px,6vw,38px);letter-spacing:-.03em;line-height:1.1;margin:22px 0 6px}
h2{font-size:21px;margin:34px 0 6px;letter-spacing:-.01em;line-height:1.25}
p,li{color:var(--body)}li{margin:0 0 6px}
.meta{color:var(--muted);font-size:14px}
.top a{font-weight:600;text-decoration:none}
.box{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:14px 16px;margin:14px 0}
.box p{margin:0 0 8px}.box p:last-child{margin:0}
table{border-collapse:collapse;width:100%;font-size:15px;margin:10px 0;background:var(--card)}th,td{border:1px solid var(--line);padding:8px 10px;text-align:left;vertical-align:top;color:var(--body)}th{color:var(--ink)}
.tw{overflow-x:auto}
footer{max-width:740px;margin:0 auto;padding:10px 20px 70px;border-top:1px solid var(--line);font-size:14px;color:var(--muted)}
footer p{margin:10px 0;color:var(--muted)}footer a{color:var(--muted)}
@media (max-width:640px){table,thead,tbody,tr,th,td{display:block}thead{position:absolute;left:-999px}tr{border:1px solid var(--line);border-radius:8px;margin:0 0 10px;padding:6px 8px;background:var(--card)}td{border:0;padding:4px 2px}td::before{content:attr(data-label) ": ";font-weight:650;color:var(--ink)}}
'''

NAV = [('/terms', 'Terms of Service'), ('/privacy', 'Privacy Policy'), ('/refunds', 'Refund Policy'),
       ('/cookies', 'Cookie Policy'), ('/delete-my-data', 'Delete my data')]


def page(slug, title, desc, h1, body):
    links = ' &middot; '.join('<a href="%s">%s</a>' % (u, t) for u, t in NAV)
    return '''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>%(title)s | Bid Margin Scout</title>
<meta name="description" content="%(desc)s">
<link rel="canonical" href="%(site)s/%(slug)s">
<meta name="robots" content="index,follow">
<meta name="theme-color" content="#0b1220">
<link rel="icon" type="image/png" sizes="96x96" href="/favicon.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<style>%(css)s</style></head><body>
<a class="skip" href="#main">Skip to main content</a>
<main id="main">
<nav class="top" aria-label="Back to the site"><a href="/">&larr; Bid Margin Scout</a></nav>
<h1>%(h1)s</h1>
<p class="meta">Last updated %(updated)s.</p>
%(body)s
</main>
<footer>
<nav aria-label="Legal pages"><p>%(links)s</p></nav>
<p>Bid Margin Scout &middot; @@ADDRESS@@ &middot; @@CONTACT@@</p>
</footer>
</body></html>
''' % dict(title=title, desc=desc, site=SITE, slug=slug, css=CSS, h1=h1, updated=UPDATED, body=body, links=links)


# ------------------------------------------------------------------ Terms
TERMS = '''
<p>These Terms are an agreement between you and Bid Margin Scout (&ldquo;we&rdquo;, &ldquo;us&rdquo;), @@ADDRESS@@. By starting a free trial, subscribing or using the paid tool, you agree to these Terms and to our <a href="/privacy">Privacy Policy</a>. If you do not agree, please do not use the service. The free calculators on our site can be used without an account.</p>

<h2>What Bid Margin Scout is</h2>
<p>Bid Margin Scout is a calculator that estimates the profit on a government or private bid, flags common rules on public work, and helps you prepare a customer quote and invoice. It gives estimates only. It is not legal, tax, accounting or contracting advice, and it does not submit bids for you. You are responsible for the prices, terms and wording of every quote and invoice you send to a customer. For public work, always read the solicitation and its clauses, and check current rules, before you bid.</p>

<h2>Who can use it</h2>
<p>The service is for businesses and the people who run them. You must be at least 18 years old and able to enter into a contract. The service is not directed to children, and we do not knowingly collect information from anyone under 18.</p>

<h2>Free trial, subscription and automatic renewal</h2>
<div class="box">
<p><strong>The short version:</strong> 7 days free. Then $20 a month, taxes included, charged automatically every month until you cancel. Cancel any time from the Manage billing button in the app.</p>
</div>
<ul>
<li><strong>Free trial.</strong> New subscribers get a 7-day free trial. Checkout asks for a card so the subscription can start, and you are not charged during the trial. If you cancel before the trial ends, you pay nothing.</li>
<li><strong>Automatic renewal.</strong> When the trial ends, your card is charged $20, taxes included, and then again every month on the same date, through Stripe, until you cancel. Your subscription renews automatically each month unless you cancel.</li>
<li><strong>How to cancel.</strong> Open the app and select Manage billing. It opens Stripe&rsquo;s billing page, where you can cancel in a few clicks. You can also email us and we will cancel it for you. Cancelling takes effect at the end of the period you have already paid for, and you keep access until then. You will not be charged again.</li>
<li><strong>Price changes.</strong> If we change the price, we will tell you at least 30 days before it applies to you, by email or on the site, and you can cancel before it takes effect.</li>
<li><strong>Failed payments.</strong> If a payment fails, access may stop until it is fixed.</li>
<li><strong>Refunds.</strong> After a charge is made it is non-refundable, except for billing mistakes and the other cases in our <a href="/refunds">Refund Policy</a>. Cancel before the trial ends and you pay nothing.</li>
</ul>

<h2>Your data and your quotes</h2>
<p>Your saved bids, customers, invoices, and the business details you enter are stored in your own browser on your own device. We do not receive them and we cannot recover them if you clear your browser data or lose the device, so use Export backup to keep a copy. You are responsible for the information you enter about your own customers and for sending quotes and invoices lawfully. When you use screenshot reading, you give us permission to send that image to our reading provider only to read the line items for you. See the <a href="/privacy">Privacy Policy</a> for details.</p>

<h2>Using the service</h2>
<p>Do not misuse the service, resell access, share your sign-in with others, scrape it, upload content you do not have the right to use, use it for anything unlawful, or try to break or overload it. Screenshot reading has monthly and daily limits so it stays available to everyone.</p>

<h2>Our rights</h2>
<p>We own the service, its design and the Bid Margin Scout name. While your subscription is active, we give you a limited, non-exclusive, non-transferable right to use it for your own business. You keep ownership of your own data and quotes.</p>

<h2>Availability and changes</h2>
<p>We may update, change or pause the service, for example for maintenance. If we decide to end the service, we will tell you in advance and refund any time you have paid for and not used.</p>

<h2>No guarantee</h2>
<p>The service is provided &ldquo;as is&rdquo;. We do not promise that results are correct, that rules have not changed, or that the service will always be available. Your decisions about what to bid and what to charge are your own.</p>

<h2>Limit of liability</h2>
<p>To the extent the law allows, we are not liable for lost profits, lost bids, lost data or other indirect losses that come from using the estimates or the service, and our total liability to you for any claim is limited to the amount you paid us in the 12 months before the claim. Some places do not allow certain limits, so these apply only as far as your local law permits. Nothing in these Terms limits rights you have under law that cannot be waived.</p>

<h2>Ending your account</h2>
<p>You can stop using the service and cancel at any time. We may suspend or end your access if you break these Terms or misuse the service; if we do this for a reason other than your misuse, we will refund the unused part of the period you paid for.</p>

<h2>Governing law</h2>
<p>These Terms are governed by the laws of the State of California, USA, without regard to its conflict-of-law rules.</p>

<h2>Changes to these Terms</h2>
<p>We may update these Terms. The date at the top shows when they last changed. If a change is significant, we will tell you on the site or by email before it applies to you.</p>

<h2>Contact</h2>
<p>Bid Margin Scout, @@ADDRESS@@. To reach us, @@CONTACT@@.</p>
'''

# ------------------------------------------------------------------ Privacy
PRIVACY = '''
<p>This policy explains what Bid Margin Scout (&ldquo;we&rdquo;, &ldquo;us&rdquo;) collects, why, who sees it, and how you can control it. We keep it short because we collect very little. We are at @@ADDRESS@@, and you can reach us: @@CONTACT@@.</p>

<div class="box">
<p><strong>In short.</strong> We do not sell your data. We do not use advertising or analytics trackers. Your saved bids, customers and invoices stay in your own browser and are not sent to us. We never see your card number.</p>
</div>

<h2>What we collect</h2>
<ul>
<li><strong>Email and subscription details.</strong> When you subscribe, Stripe collects your email, card and billing details. We do not see or store your card number. We keep only the Stripe customer reference we need to check that your subscription is active.</li>
<li><strong>Where your trial came from.</strong> When you start a trial, we note which page of our site you were on and, if the link you clicked carried one, an ad or campaign tag. It is saved with your Stripe record so we can see which pages work. It contains nothing about you personally, and we do not use cookies or tracking IDs for it.</li>
<li><strong>Sign-in link requests.</strong> If you ask for a sign-in link, we look up your email in Stripe and send the link through our email provider. The link is signed and expires after 15 minutes. We do not keep a database of these requests.</li>
<li><strong>A sign-in cookie.</strong> After you subscribe or sign in, we set one cookie so you stay signed in. See the <a href="/cookies">Cookie Policy</a>.</li>
<li><strong>Technical logs.</strong> Our hosting and security providers receive standard technical information such as your IP address and browser type when you visit, and keep short-term logs to run and protect the service. We do not use this to build a profile of you.</li>
<li><strong>If you email us.</strong> We keep your message and our reply so we can help you.</li>
</ul>

<h2>What we do not collect</h2>
<p>We do not collect your card number, a password, or your location. The free calculators on our site run in your browser; what you type into them is not sent to us or saved. We do not use Google Analytics, advertising pixels or similar trackers on our site.</p>

<h2>Screenshots you upload</h2>
<p>When you use screenshot reading, the image is sent to Anthropic&rsquo;s API so the line items can be read, and the items are returned to you. Bid Margin Scout does not store the image or the result on our servers. Anthropic handles the image under its own terms and privacy policy. Please do not upload images containing information you are not allowed to share.</p>

<h2>Your saved bids, customers and invoices</h2>
<p>Saved bids, notes and costs, customer records, invoices, and the business name and details you type into a quote stay in your own browser on your own device. They are not sent to our servers. When you email or text a quote, it goes through your own mail or messages app, not through our servers. Clearing your browser data can erase them, so use Export backup to keep a copy. Because we do not receive your customers&rsquo; information, you are responsible for how you collect and use it.</p>

<h2>Why we use information</h2>
<p>To start and manage your subscription, check that it is active, let you sign in, read screenshots you choose to upload, answer your messages, protect the service from abuse, and meet legal and tax obligations.</p>

<h2>Who we share it with</h2>
<div class="tw"><table>
<thead><tr><th scope="col">Provider</th><th scope="col">What they do</th></tr></thead>
<tbody>
<tr><td data-label="Provider">Stripe</td><td data-label="What they do">Takes payments and keeps subscription records</td></tr>
<tr><td data-label="Provider">Resend</td><td data-label="What they do">Sends the sign-in email</td></tr>
<tr><td data-label="Provider">Anthropic</td><td data-label="What they do">Reads the line items from screenshots you upload</td></tr>
<tr><td data-label="Provider">Render</td><td data-label="What they do">Hosts the site</td></tr>
<tr><td data-label="Provider">Cloudflare</td><td data-label="What they do">Delivers the site quickly and protects it from attacks</td></tr>
</tbody></table></div>
<p>We do not sell your personal information, and we do not share it for advertising. We may disclose information if the law requires it or to protect our rights and the safety of others. Our site fonts are hosted on our own site, so visiting it does not send a request to a font provider.</p>

<h2>How long we keep it</h2>
<p>Stripe keeps payment and subscription records for as long as its own policies and tax and legal rules require. Emails you send us are kept while we need them to help you and for a reasonable time after. Everything stored in your browser stays there until you delete it.</p>

<h2>Your rights and choices</h2>
<p>Wherever you live, you can ask us to tell you what we hold about you, correct it, or delete it. If you live in California, the European Economic Area, the United Kingdom or another place with privacy laws, you may also have the right to a copy of your data, to object to or limit certain uses, and not to be treated differently for using these rights. We do not sell or share personal information for advertising, so there is nothing to opt out of.</p>
<p>To make a request, see <a href="/delete-my-data">Delete my data</a>, or email us from the address on your account. We may need to confirm it is you, and we will reply within 30 days. You can also cancel any time from the Manage billing button in the app.</p>

<h2>Children</h2>
<p>Bid Margin Scout is for businesses and is not directed to children. You must be at least 18 to subscribe. We do not knowingly collect personal information from anyone under 18. If you believe a child has given us information, contact us and we will delete it.</p>

<h2>Security</h2>
<p>The site uses HTTPS. The sign-in cookie cannot be read by scripts on the page. Card details are handled by Stripe. No service can promise perfect security, and if a breach affects you we will notify you as the law requires.</p>

<h2>Where data is processed</h2>
<p>We and our providers are based in or operate from the United States and may process information there and in other countries.</p>

<h2>Do Not Track</h2>
<p>We do not track you across other sites, so there is nothing to turn off.</p>

<h2>Changes to this policy</h2>
<p>We may update this policy. The date at the top shows when it last changed. If a change is significant, we will say so on the site or by email.</p>

<h2>Contact</h2>
<p>Bid Margin Scout, @@ADDRESS@@. You can also @@CONTACT@@.</p>
'''

# ------------------------------------------------------------------ Refunds
REFUNDS = '''
<p>This page says exactly when we refund a payment and when we do not. Please read it before you start your trial.</p>

<div class="box">
<p><strong>The short version.</strong> Cancel before your 7-day free trial ends and you pay nothing. Once a monthly charge goes through, it is non-refundable, except for the billing mistakes and other cases listed below. Cancelling stops the next charge. It does not refund the one already made.</p>
</div>

<h2>The free trial is your time to decide</h2>
<p>Your first 7 days are free, with full access. Checkout shows the price and the date your trial ends. If you cancel before that date, you are not charged at all. If you do not cancel, your card is charged $20 (taxes included) when the trial ends and every month after that until you cancel. Use the Manage billing button in the app, or email us.</p>

<h2>Payments are non-refundable</h2>
<p>After a charge is made, we do not refund it. That includes a change of mind, forgetting to cancel, not using the service, unused days, partial months, and not using particular features. When you cancel, you keep access until the end of the period you already paid for, and you are not charged again.</p>

<h2>What we will refund</h2>
<p>We will refund a charge, in full, in these cases:</p>
<ul>
<li><strong>A billing mistake on our side:</strong> you were charged twice for the same period, or charged the wrong amount.</li>
<li><strong>Charged after you cancelled:</strong> you cancelled before the renewal date and were charged anyway. We check this against Stripe&rsquo;s records.</li>
<li><strong>A charge you did not authorize:</strong> for example, someone used your card to start a subscription without your knowledge.</li>
<li><strong>A price increase without notice:</strong> if we ever raise the price and charge the new price without telling you 30 days ahead, we will refund the difference.</li>
<li><strong>We end the service:</strong> if we end or suspend the service for a reason other than your own misuse, we will refund the unused part of the period you paid for.</li>
</ul>
<p>In other cases we may, at our sole discretion, refund or credit all or part of a charge, for example if the service was unavailable for most of a billing period because of a problem on our side. Doing this once does not mean we will do it again.</p>

<h2>How to ask</h2>
<p>@@CONTACT@@ from the email address on your account. Tell us the date and amount of the charge and why you think it should be refunded. Please ask within 30 days of the charge, so we can check it against our payment records. We usually reply within 2 business days. Approved refunds go back to the card you paid with, through Stripe, and your bank may take 5 to 10 business days to show them. A refund includes any sales tax you paid on that charge.</p>

<h2>Payments and Stripe</h2>
<p>Payments are processed by Stripe. Stripe may also receive and handle refund or dispute requests that you send to it directly, and it may decide them under its own rules. We ask it to apply this policy.</p>

<h2>Disputes with your bank</h2>
<p>Please contact us before disputing a charge with your bank, because we can usually fix a real problem faster. If you dispute a charge that this policy treats as non-refundable, we will give your bank and Stripe our records, including your sign-up and the notice of these terms and this policy, and we may suspend access while the dispute is open.</p>

<h2>Your legal rights</h2>
<p>Bid Margin Scout is sold for business use. This policy does not limit any right the law gives you that cannot be waived, wherever you live.</p>

<p>See also the <a href="/terms">Terms of Service</a>.</p>
'''

# ------------------------------------------------------------------ Cookies
COOKIES = '''
<p>This page lists everything our site stores in your browser. It is a short list.</p>

<div class="box">
<p><strong>In short.</strong> We use one cookie, and only to keep you signed in. We do not use advertising, analytics or tracking cookies. Because of that, we do not show a cookie banner. If that ever changes, we will ask for your permission first.</p>
</div>

<h2>Cookie</h2>
<div class="tw"><table>
<thead><tr><th scope="col">Name</th><th scope="col">What it is for</th><th scope="col">Details</th></tr></thead>
<tbody>
<tr><td data-label="Name"><code>bms_session</code></td><td data-label="What it is for">Keeps you signed in after you subscribe or use a sign-in link. Strictly necessary for the paid tool.</td><td data-label="Details">Our own cookie (first party). Lasts up to 35 days or until you sign out. Cannot be read by scripts on the page, and is only sent to our site.</td></tr>
</tbody></table></div>
<p>If you block or delete this cookie, you will be signed out and will need to ask for a sign-in link again.</p>

<h2>Data kept on your device</h2>
<p>The paid tool also uses your browser&rsquo;s local storage and session storage, which work like a notebook kept on your device. They hold your saved bids, customers, invoices, business details, preferences such as which setup steps you have finished, and a temporary state for the setup panel. This information stays on your device and is not sent to us. You can erase it at any time with the Delete everything on this device button in the app, or by clearing this site&rsquo;s data in your browser settings.</p>

<h2>Other companies</h2>
<p>When you start your free trial, you go to Stripe&rsquo;s secure checkout page. Stripe is a separate company and may use its own cookies on its pages for payments and fraud prevention. Our hosting and security provider, Cloudflare, may also set short technical cookies that help keep the site secure. We do not use them to track you or to show you ads.</p>
<p>Our fonts are hosted on our own site, so visiting it does not contact a font provider.</p>

<h2>Controlling cookies</h2>
<p>You can block or delete cookies in your browser settings. The free calculators work without any account, so you can use them with cookies off.</p>
<p>See also our <a href="/privacy">Privacy Policy</a>.</p>
'''

# ------------------------------------------------------------------ Delete my data
DELETE = '''
<p>You can delete your data yourself, or ask us to. Here is what exists and how to remove it.</p>

<h2>1. Data on your device (your bids, customers and invoices)</h2>
<p>Your saved bids, customers, invoices and business details are stored only in your browser on your device. We do not have a copy. To erase them:</p>
<ol>
<li>If you want a copy first, open the app and use Export backup on the Saved bids page.</li>
<li>In the app, open the Business page and select <strong>Delete everything on this device</strong>.</li>
</ol>
<p>You can also clear this site&rsquo;s data in your browser settings.</p>

<h2>2. Your account data (email and subscription)</h2>
<p>This is the email and subscription record held with our payment provider, Stripe. To have it deleted:</p>
<ol>
<li><a href="@@DELETEMAIL@@">Send us a deletion request</a>, from the email address on your account. Say &ldquo;Delete my data&rdquo;. If your email app does not open, @@CONTACT@@.</li>
<li>We may reply to confirm it is you.</li>
<li>If you have an active subscription, we will cancel it first. Deleting your account ends your access, and any money owed under the <a href="/refunds">Refund Policy</a> is refunded.</li>
<li>We delete your customer record and tell you when it is done. We reply within 30 days.</li>
</ol>
<p>Some records may be kept where the law or tax rules require it, for example payment records held by Stripe. We will tell you if that applies.</p>

<h2>3. What we do not hold</h2>
<p>We do not store the screenshots you upload, your card number, or your saved bids, so there is nothing to delete for those on our side.</p>

<h2>Other requests</h2>
<p>You can use the same email to ask what we hold about you, to correct it, or to ask for a copy. See our <a href="/privacy">Privacy Policy</a> for your rights.</p>
'''

PAGES = [
    ('terms', 'Terms of Service', 'The terms for using Bid Margin Scout: free trial, monthly subscription, automatic renewal, cancelling, and what the estimates are and are not.', 'Terms of Service', TERMS),
    ('privacy', 'Privacy Policy', 'What Bid Margin Scout collects, who sees it and how to control it. Your saved bids stay in your own browser.', 'Privacy Policy', PRIVACY),
    ('refunds', 'Refund Policy', 'Cancel in the 7-day free trial and pay nothing. Monthly charges are non-refundable except for billing mistakes and the cases listed. How to ask.', 'Refund Policy', REFUNDS),
    ('cookies', 'Cookie Policy', 'Bid Margin Scout uses one sign-in cookie and no advertising or tracking cookies. What is stored in your browser.', 'Cookie Policy', COOKIES),
    ('delete-my-data', 'Delete My Data', 'How to delete your saved bids from your device and how to ask Bid Margin Scout to delete your account data.', 'Delete my data', DELETE),
]

for slug, title, desc, h1, body in PAGES:
    fname = OUT + ('terms' if slug == 'terms' else slug) + '.html'
    open(fname, 'w', encoding='utf-8').write(page(slug, title, desc, h1, body))
    print(slug, len(body))
