#!/usr/bin/env python3
"""Writes the four legal pages into the repo's legal/ folder.
Placeholders filled in by the server: @@CONTACT@@ (email link), @@ADDRESS@@ (mailing address), @@DELETEMAIL@@ (mailto link)."""
OUT = '/home/claude/repo-bms/legal/'
UPDATED = 'December 7, 2026'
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

NAV = [('/terms', 'Terms of Service'), ('/privacy', 'Privacy Policy'),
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
<p>These Terms are an agreement between you and Bid Margin Scout (&ldquo;we&rdquo;, &ldquo;us&rdquo;), @@ADDRESS@@. By using the bid maker or the free calculators on our site, you agree to these Terms and to our <a href="/privacy">Privacy Policy</a>. If you do not agree, please do not use the service.</p>

<h2>What Bid Margin Scout is</h2>
<p>Bid Margin Scout is a tool that estimates the profit on a bid and helps you prepare and send customer quotes, bills and paid invoices. It gives estimates only. It is not legal, tax, accounting or contracting advice, and it does not submit bids for you. You are responsible for the prices, terms and wording of every quote, bill and invoice you send to a customer, and for reading the actual solicitation or contract before you bid.</p>

<h2>It is free</h2>
<div class="box">
<p><strong>The short version:</strong> Bid Margin Scout is free to use. There is no card and no subscription. An account is optional.</p>
</div>
<p>If we ever add anything that costs money, we will tell you first, and you will not be charged for anything unless you agree to it. If you started a free trial or a subscription before the service became free, @@CONTACT@@ and we will make sure you are not charged.</p>

<h2>Who can use it</h2>
<p>The service is for businesses and the people who run them. You must be at least 18 years old and able to enter into a contract. The service is not directed to children, and we do not knowingly collect information from anyone under 18.</p>

<h2>Your account</h2>
<p>You can use Bid Margin Scout without an account. If you create one, keep your password to yourself and tell us if you think someone else is using your account. One account is for one business. You can delete your account at any time from the Account page.</p>

<h2>Your data and your quotes</h2>
<p>Without an account, your saved bids and the business details you enter are stored only in your own browser on your own device, and we cannot recover them if you clear your browser data or lose the device. With an account, they are also saved to your account on our server so you can see them on any device. You are responsible for the information you enter about your own customers and for sending quotes lawfully. When you send a quote, it goes through your own email, messages or share menu, not through our servers.</p>

<h2>Using the service</h2>
<p>Do not misuse the service, resell it, scrape it, use it for anything unlawful, or try to break or overload it.</p>

<h2>Our rights</h2>
<p>We own the service, its design and the Bid Margin Scout name. We give you a limited, non-exclusive, non-transferable right to use it for your own business. You keep ownership of your own data and quotes.</p>

<h2>Availability and changes</h2>
<p>We may update, change or pause the service, for example for maintenance, and we may end it. If we decide to end it, we will say so on the site first.</p>

<h2>No guarantee</h2>
<p>The service is provided &ldquo;as is&rdquo;. We do not promise that results are correct, that rules have not changed, or that the service will always be available. Your decisions about what to bid and what to charge are your own.</p>

<h2>Limit of liability</h2>
<p>To the extent the law allows, we are not liable for lost profits, lost bids, lost data or other indirect losses that come from using the estimates or the service, and our total liability to you for any claim is limited to the amount you paid us in the 12 months before the claim. Some places do not allow certain limits, so these apply only as far as your local law permits. Nothing in these Terms limits rights you have under the law that cannot be waived.</p>

<h2>Ending your use</h2>
<p>You can stop using the service at any time. We may block access if you break these Terms or misuse the service.</p>

<h2>Governing law</h2>
<p>These Terms are governed by the laws of the State of California, USA, without regard to its conflict-of-law rules.</p>

<h2>Changes to these Terms</h2>
<p>We may update these Terms. The date at the top shows when they last changed. If a change is significant, we will tell you on the site before it applies to you.</p>

<h2>Contact</h2>
<p>Bid Margin Scout, @@ADDRESS@@. To reach us, @@CONTACT@@.</p>
'''

# ------------------------------------------------------------------ Privacy
PRIVACY = '''
<p>This policy explains what Bid Margin Scout (&ldquo;we&rdquo;, &ldquo;us&rdquo;) collects, why, who sees it, and how you can control it. We keep it short because we collect very little. We are at @@ADDRESS@@, and you can reach us: @@CONTACT@@.</p>

<div class="box">
<p><strong>In short.</strong> An account is optional. Without one, your saved bids and business details stay in your own browser. With one, we keep your email, your bids and your business details on our server so you can see them on any device. We do not sell your data. We do not use advertising or analytics trackers.</p>
</div>

<h2>What we collect</h2>
<ul>
<li><strong>If you create an account.</strong> Your email address, your password in scrambled form (a salted hash we cannot turn back into the password), and what you save: your bids, the customer details you type into them, and your business details, licenses and terms. We use them only to show your work to you when you sign in.</li>
<li><strong>Quotes you text or email.</strong> When you press Text it or Email it, we keep a copy of that quote (the PDF, plus the business name, job, total and date) on our server so the link in your message opens on any phone. Anyone who has the link can open that quote, so send it only to your customer. Quote links are deleted after 180 days.</li>
<li><strong>Technical logs.</strong> Our hosting and security providers receive standard technical information such as your IP address and browser type when you visit, and keep short-term logs to run and protect the service. We do not use this to build a profile of you.</li>
<li><strong>If you email us.</strong> We keep your message and our reply so we can help you.</li>
<li><strong>If you used a trial or subscription before the service became free.</strong> Our payment provider, Stripe, still holds the email and billing records from then. You can ask us to cancel it and delete it. See <a href="/delete-my-data">Delete my data</a>.</li>
</ul>

<h2>What we do not collect</h2>
<p>We do not ask for a card number or your location, and you do not need an account. The free calculators run in your browser; what you type into them is not sent to us. Without an account, the bid maker keeps everything in your browser too. We do not use Google Analytics, advertising pixels or similar trackers on our site.</p>

<h2>Your saved bids and business details</h2>
<p>Saved bids, costs, the customer details you type into a quote, and your company name, licenses and legal terms are kept in your own browser on your own device. If you are signed in to an account, they are also saved to your account on our server. Nobody else can see them. The quote PDF is made on your device. When you email or text a quote, it goes through your own mail or messages app, not through our servers. Clearing your browser data can erase everything. Because we do not receive your customers&rsquo; information, you are responsible for how you collect and use it.</p>

<h2>Why we use information</h2>
<p>To run and protect the service, keep your account and saved work, send you a password reset email when you ask for one, answer your messages, and meet legal and tax obligations.</p>

<h2>Who we share it with</h2>
<div class="tw"><table>
<thead><tr><th scope="col">Provider</th><th scope="col">What they do</th></tr></thead>
<tbody>
<tr><td data-label="Provider">Render</td><td data-label="What they do">Hosts the site and stores account data</td></tr>
<tr><td data-label="Provider">Resend</td><td data-label="What they do">Sends password reset emails you ask for</td></tr>
<tr><td data-label="Provider">Cloudflare</td><td data-label="What they do">Delivers the site quickly and protects it from attacks</td></tr>
<tr><td data-label="Provider">Stripe</td><td data-label="What they do">Holds payment records only for people who subscribed before the service became free</td></tr>
</tbody></table></div>
<p>We do not sell your personal information, and we do not share it for advertising. We may disclose information if the law requires it or to protect our rights and the safety of others. Our site fonts are hosted on our own site, so visiting it does not send a request to a font provider.</p>

<h2>How long we keep it</h2>
<p>Quote links are deleted 180 days after they are made. Account data is kept until you delete your account. Deleting it removes your email, password and saved work from our server. Emails you send us are kept while we need them to help you and for a reasonable time after. Stripe keeps payment records for as long as its own policies and tax and legal rules require. Everything stored in your browser stays there until you delete it.</p>

<h2>Your rights and choices</h2>
<p>Wherever you live, you can ask us to tell you what we hold about you, correct it, or delete it. If you live in California, the European Economic Area, the United Kingdom or another place with privacy laws, you may also have the right to a copy of your data, to object to or limit certain uses, and not to be treated differently for using these rights. We do not sell or share personal information for advertising, so there is nothing to opt out of.</p>
<p>To make a request, see <a href="/delete-my-data">Delete my data</a>, or email us. We may need to confirm it is you, and we will reply within 30 days.</p>

<h2>Children</h2>
<p>Bid Margin Scout is for businesses and is not directed to children. You must be at least 18 to use it. We do not knowingly collect personal information from anyone under 18. If you believe a child has given us information, contact us and we will delete it.</p>

<h2>Security</h2>
<p>The site uses HTTPS. Passwords are stored only as salted hashes. The sign-in cookie cannot be read by scripts on the page. No service can promise perfect security, and if a breach affects you we will notify you as the law requires.</p>

<h2>Where data is processed</h2>
<p>We and our providers are based in or operate from the United States and may process information there and in other countries.</p>

<h2>Do Not Track</h2>
<p>We do not track you across other sites, so there is nothing to turn off.</p>

<h2>Changes to this policy</h2>
<p>We may update this policy. The date at the top shows when it last changed. If a change is significant, we will say so on the site.</p>

<h2>Contact</h2>
<p>Bid Margin Scout, @@ADDRESS@@. You can also @@CONTACT@@.</p>
'''

# ------------------------------------------------------------------ Cookies
COOKIES = '''
<p>This page lists everything our site stores in your browser. It is a short list.</p>

<div class="box">
<p><strong>In short.</strong> Our site sets one cookie, and only if you sign in to an account. We do not use advertising, analytics or tracking cookies. Because of that, we do not show a cookie banner. If that ever changes, we will ask for your permission first.</p>
</div>

<h2>Cookie</h2>
<div class="tw"><table>
<thead><tr><th scope="col">Name</th><th scope="col">What it is for</th><th scope="col">Details</th></tr></thead>
<tbody>
<tr><td data-label="Name"><code>bms_sid</code></td><td data-label="What it is for">Keeps you signed in to your account. Strictly necessary for accounts. Not set if you never sign in.</td><td data-label="Details">Our own cookie (first party). Lasts up to 90 days or until you sign out. Cannot be read by scripts on the page.</td></tr>
</tbody></table></div>

<h2>Data kept on your device</h2>
<p>The bid maker uses your browser&rsquo;s local storage, which works like a notebook kept on your device. It holds your saved bids, your business details, licenses and legal terms, and a few preferences. Without an account, this information stays on your device. Signing out erases it from the device. You can erase it at any time with the Delete everything on this device button on the My business page, or by clearing this site&rsquo;s data in your browser settings.</p>

<h2>Other companies</h2>
<p>Our hosting and security provider, Cloudflare, may set short technical cookies that help keep the site secure. We do not use them to track you or to show you ads.</p>
<p>Our fonts are hosted on our own site, so visiting it does not contact a font provider.</p>

<h2>Controlling cookies</h2>
<p>You can block or delete cookies in your browser settings. The bid maker and the calculators work without any account, so you can use them with cookies off.</p>
<p>See also our <a href="/privacy">Privacy Policy</a>.</p>
'''

# ------------------------------------------------------------------ Delete my data
DELETE = '''
<p>You can delete your data yourself, or ask us to. Here is what exists and how to remove it.</p>

<h2>1. Data on your device (your bids and business details)</h2>
<p>Your saved bids and business details are stored only in your browser on your device. We do not have a copy. To erase them:</p>
<ol>
<li>Open the bid maker and go to the My business page.</li>
<li>Select <strong>Delete everything on this device</strong>.</li>
</ol>
<p>You can also clear this site&rsquo;s data in your browser settings.</p>

<h2>2. Your account</h2>
<p>If you created an account, sign in, open the <strong>Account</strong> page, open <strong>Delete my account</strong> and type your password. Your email, password and everything saved in the account are removed from our server right away. If you cannot sign in, @@CONTACT@@ and we will delete it for you.</p>

<h2>3. If you started a trial or subscription earlier</h2>
<p>Bid Margin Scout is now free. If you paid or started a trial before that, your email and billing record are held with our payment provider, Stripe. To have the subscription cancelled and the record deleted:</p>
<ol>
<li><a href="@@DELETEMAIL@@">Send us a request</a>, from the email address you used. Say &ldquo;Delete my data&rdquo;. If your email app does not open, @@CONTACT@@.</li>
<li>We may reply to confirm it is you.</li>
<li>We cancel any subscription first, then delete your customer record and tell you when it is done. We reply within 30 days.</li>
</ol>
<p>Some records may be kept where the law or tax rules require it, for example payment records held by Stripe. We will tell you if that applies.</p>

<h2>4. Quote links</h2>
<p>Quotes you sent with Text it or Email it are deleted automatically after 180 days. To have one removed sooner, @@CONTACT@@ with the link.</p>

<h2>5. What we do not hold</h2>
<p>Without an account, we do not store your saved bids, your customers&rsquo; details or your quotes. We never store a card number.</p>

<h2>Other requests</h2>
<p>You can use the same email to ask what we hold about you, to correct it, or to ask for a copy. See our <a href="/privacy">Privacy Policy</a> for your rights.</p>
'''

PAGES = [
    ('terms', 'Terms of Service', 'The terms for using Bid Margin Scout, a free bid maker: what the estimates are and are not, your data, and your responsibilities.', 'Terms of Service', TERMS),
    ('privacy', 'Privacy Policy', 'What Bid Margin Scout collects, who sees it and how to control it. Accounts are optional; without one, your bids stay in your own browser.', 'Privacy Policy', PRIVACY),
    ('cookies', 'Cookie Policy', 'Bid Margin Scout sets one sign-in cookie only if you use an account, and no advertising or tracking cookies. What is stored in your browser.', 'Cookie Policy', COOKIES),
    ('delete-my-data', 'Delete My Data', 'How to delete your saved bids from your device and how to ask Bid Margin Scout to cancel an earlier subscription and delete its records.', 'Delete my data', DELETE),
]

for slug, title, desc, h1, body in PAGES:
    fname = OUT + slug + '.html'
    open(fname, 'w', encoding='utf-8').write(page(slug, title, desc, h1, body))
    print(slug, len(body))
