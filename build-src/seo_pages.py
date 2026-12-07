#!/usr/bin/env python3
"""Builds the three free-calculator pages into the repo's public folder."""
import json, html, re
H = '/home/claude/work/'
OUT = '/home/claude/repo-bms/public/'
QC_HTML = open(H + 'qc.html', encoding='utf-8').read()
QC_CSS = open(H + 'qc.css').read()
SITE = 'https://bidmarginscout.com'

CSS = '''
:root{--bg:#f8fafc;--surface:#fff;--field:#f1f5f9;--ink:#0f172a;--muted:#475569;--line:#e2e8f0;--line2:#cbd5e1;--accent:#ea580c;--accent-text:#c2410c}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-text-size-adjust:100%}
a{color:var(--accent-text)}a:focus-visible,button:focus-visible{outline:3px solid #ea580c;outline-offset:2px}
.top{background:#0b1220;border-bottom:3px solid #ea580c}.topin{max-width:1040px;margin:0 auto;padding:12px 20px;display:flex;align-items:center;gap:20px}
.brand{color:#f8fafc;text-decoration:none;font-weight:700;font-size:18px;white-space:nowrap}
.nav{display:flex;gap:18px;margin-left:auto;align-items:center}.nav a{color:#cbd5e1;text-decoration:none;font-size:15px}.nav a:hover{color:#fff}
.btn{font:inherit;font-weight:700;font-size:15px;background:#ea580c;color:#0b1220;border:0;border-radius:9px;padding:10px 16px;cursor:pointer;text-decoration:none;display:inline-block;line-height:1.3}.btn:hover{background:#f97316}
.nowrap{white-space:nowrap}
.btn-lg{font-size:17px;padding:14px 22px;border-radius:10px}
main{max-width:1040px;margin:0 auto;padding:30px 20px 20px}
h1{font-size:clamp(30px,5vw,44px);line-height:1.1;letter-spacing:-.03em;margin:0 0 12px;max-width:20ch}
h2{font-size:clamp(22px,3vw,28px);line-height:1.2;letter-spacing:-.02em;margin:46px 0 10px}
h3{font-size:18px;margin:0 0 4px}
.lede{font-size:19px;color:var(--muted);max-width:62ch;margin:0 0 14px}
.badges{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 22px;padding:0;list-style:none}.badges li{background:#e7f5ec;color:#14532d;border-radius:999px;padding:4px 12px;font-size:14px;font-weight:600}
.prose{max-width:70ch}.prose p{margin:0 0 14px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin:14px 0}
.cell{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:14px 16px}.cell p{margin:0;font-size:15px;color:var(--muted)}
ol.steps{padding-left:22px;max-width:70ch}ol.steps li{margin:0 0 8px}
table{border-collapse:collapse;width:100%;max-width:560px;font-size:16px;background:var(--surface)}th,td{border:1px solid var(--line2);padding:8px 12px;text-align:left}th{background:var(--field)}
.tw{overflow-x:auto}
.ex{background:var(--surface);border:1px solid var(--line2);border-left:4px solid #ea580c;border-radius:10px;padding:16px 18px;max-width:70ch}.ex p{margin:0 0 8px}.ex p:last-child{margin:0}
.faq details{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:0 16px;margin:0 0 8px;max-width:78ch}.faq summary{cursor:pointer;font-weight:650;padding:14px 0;line-height:1.35}.faq details[open] summary{padding-bottom:6px}.faq details p{margin:0 0 14px;color:var(--muted)}
.cta{background:#0b1220;color:#f8fafc;border-radius:14px;padding:26px 24px;margin:44px 0 10px;display:flex;gap:18px;align-items:center;justify-content:space-between;flex-wrap:wrap}.cta h2{margin:0 0 4px;font-size:24px;color:#fff}.cta p{margin:0;color:#cbd5e1;max-width:52ch;font-size:16px}.cta .cf{margin-top:8px;font-size:14px}.cta .cf a{color:#e2e8f0}
.rel{display:flex;flex-wrap:wrap;gap:10px;margin:10px 0}.rel a{background:var(--surface);border:1px solid var(--line2);border-radius:10px;padding:10px 14px;text-decoration:none;font-weight:600;color:var(--ink)}.rel a:hover{border-color:#ea580c}
.small{font-size:14px;color:var(--muted)}
.skip{position:absolute;left:-999px;top:8px;background:#ea580c;color:#0b1220;padding:8px 12px;border-radius:6px;font-weight:700;z-index:30;text-decoration:none}.skip:focus{left:8px}
footer{max-width:1040px;margin:0 auto;padding:10px 20px 90px;color:var(--muted);font-size:14px}footer p{margin:0 0 8px}
.toast{position:fixed;left:50%;bottom:20px;transform:translateX(-50%) translateY(30px);background:#0b1220;color:#fff;padding:12px 18px;border-radius:10px;opacity:0;pointer-events:none;transition:.25s;max-width:90vw;z-index:20}.toast.on{opacity:1;transform:translateX(-50%)}
.sticky{display:none}
.mk{background:var(--surface);border:1px solid var(--line2);border-radius:12px;padding:20px;max-width:640px}
.mk label{display:block;font-weight:600;font-size:14px;margin:12px 0 4px}.mk label:first-child{margin-top:0}
.mk input,.mk select{width:100%;padding:11px 12px;font:inherit;font-size:17px;border:1px solid var(--line2);border-radius:8px;background:var(--bg);color:var(--ink);min-height:46px}
.mk .row{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.mk .out{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-top:16px}.mk .out div{background:var(--field);border-radius:10px;padding:12px}.mk .out b{display:block;font-size:24px;font-variant-numeric:tabular-nums}.mk .out span{font-size:13px;color:var(--muted)}
@media(max-width:720px){.nav a{display:none}.nav{margin-left:auto}.topin{padding:10px 16px}main{padding:22px 16px 10px}.mk .row{grid-template-columns:1fr}
 .sticky{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:10;background:#fff;border-top:1px solid var(--line2);padding:10px 14px;gap:10px;align-items:center}.sticky .btn{flex:1;text-align:center}.sticky span{font-size:13px;color:var(--muted);max-width:90px;line-height:1.2}}
'''

BUY_JS = '''
function attrib(){var o={from:location.pathname},q=new URLSearchParams(location.search);['utm_source','utm_medium','utm_campaign','utm_term','utm_content'].forEach(function(k){var v=q.get(k);if(v)o[k]=v.slice(0,60)});return o}
document.querySelectorAll('[data-buy]').forEach(function(b){
  b.addEventListener('click',async function(){
    var t=document.getElementById('buyMsg');function say(m){t.textContent=m;t.classList.add('on');clearTimeout(say.t);say.t=setTimeout(function(){t.classList.remove('on')},6000)}
    say('Opening secure checkout…');
    try{
      var r=await fetch('/api/checkout',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(attrib())});
      var d={};try{d=await r.json()}catch(e){}
      if(r.ok&&d.url) window.location.href=d.url; else say(d.error||'Checkout is not available right now.');
    }catch(e){say('Checkout is not available right now. Please try again.')}
  });
});
'''

def e(s):
    return html.escape(s, quote=True)

def faq_html(items):
    return '<div class="faq">' + ''.join('<details><summary>%s</summary><p>%s</p></details>' % (q, a) for q, a in items) + '</div>'

def plain(s):
    return re.sub(r'<[^>]+>', '', s)

TOOLS = [
    ('/construction-bid-calculator', 'Construction bid calculator'),
    ('/markup-vs-margin-calculator', 'Markup vs margin'),
    ('/government-bid-calculator', 'Government bid check'),
]

def related(current):
    return '<div class="rel">' + ''.join('<a href="%s">%s</a>' % (u, t) for u, t in TOOLS if u != current) + '<a href="/">The full tool: bid, quote and invoice</a></div>'

def cta(h, p):
    return '<section class="cta"><div><h2>%s</h2><p>%s</p><p class="cf">Cancel before the trial ends and you pay nothing. Renews monthly until you cancel. Charges are non-refundable. <a href="/terms">Terms</a> &middot; <a href="/refunds">Refund Policy</a></p></div><button type="button" class="btn btn-lg" data-buy>Start 7-day free trial</button></section>' % (h, p)

def page(slug, title, desc, h1, lede, body, faq, widget_name, extra_css='', extra_js=''):
    url = SITE + '/' + slug
    ld = [
        {"@context": "https://schema.org", "@type": "WebApplication", "name": widget_name, "url": url,
         "applicationCategory": "BusinessApplication", "operatingSystem": "Web",
         "description": desc, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"},
         "publisher": {"@type": "Organization", "name": "Bid Margin Scout", "url": SITE}},
        {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": plain(q), "acceptedAnswer": {"@type": "Answer", "text": plain(a)}} for q, a in faq]},
        {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Bid Margin Scout", "item": SITE + '/'},
            {"@type": "ListItem", "position": 2, "name": widget_name, "item": url}]},
    ]
    ldjs = ''.join('<script type="application/ld+json">%s</script>\n' % json.dumps(x, ensure_ascii=False).replace('</', '<\\/') for x in ld)
    nav = ''.join('<a href="%s">%s</a>' % (u, t) for u, t in TOOLS)
    return '''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>%(title)s</title>
<meta name="description" content="%(desc)s">
<link rel="canonical" href="%(url)s">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta name="theme-color" content="#0b1220">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Bid Margin Scout">
<meta property="og:title" content="%(title)s">
<meta property="og:description" content="%(desc)s">
<meta property="og:url" content="%(url)s">
<meta property="og:image" content="%(site)s/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="96x96" href="/favicon.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
%(ld)s<style>%(css)s%(qc)s%(extra)s</style>
</head>
<body>
<a class="skip" href="#main">Skip to main content</a>
<header class="top"><div class="topin"><a class="brand" href="/">Bid Margin Scout</a><nav class="nav" aria-label="Free tools">%(nav)s</nav><button type="button" class="btn nowrap" data-buy>Start free trial</button></div></header>
<main id="main">
<h1>%(h1)s</h1>
<p class="lede">%(lede)s</p>
%(body)s
<h2>Questions</h2>
%(faq)s
<h2>More free tools</h2>
%(rel)s
</main>
<footer>
<p>These are estimates to help you decide, not legal, tax or accounting advice. Questions or a problem? @@CONTACT@@.</p>
<p><a href="/terms">Terms</a> &middot; <a href="/privacy">Privacy</a> &middot; <a href="/refunds">Refunds</a> &middot; <a href="/cookies">Cookies</a> &middot; <a href="/delete-my-data">Delete my data</a> &middot; <a href="/">Bid Margin Scout</a></p>
<p>&copy; 2026 Bid Margin Scout &middot; @@ADDRESS@@</p>
</footer>
<div class="sticky"><button type="button" class="btn" data-buy>Start 7-day free trial</button><span>Then $20 a month</span></div>
<div class="toast" id="buyMsg" role="status"></div>
<script src="/qc.js" defer></script>
<script>%(buy)s%(js)s</script>
</body>
</html>
''' % dict(title=e(title), desc=e(desc), url=url, site=SITE, ld=ldjs, css=CSS, qc=QC_CSS, extra=extra_css, nav=nav, h1=h1, lede=lede,
           body=body, faq=faq_html(faq), rel=related('/' + slug), buy=BUY_JS, js=extra_js)

BADGES = '<ul class="badges"><li>Free</li><li>Instant results</li><li>No sign-up</li><li>Nothing is saved or sent</li></ul>'

# ---------------------------------------------------------------- 1. construction bid calculator
body1 = BADGES + QC_HTML + '''
<h2>How to use the bid calculator</h2>
<ol class="steps">
<li><strong>Enter your costs.</strong> Materials, labor hours, what an hour of labor really costs you, subcontractors and other costs such as permits and equipment.</li>
<li><strong>Add overhead.</strong> A percentage of those costs for the office, insurance, tools and trucks that every job has to help pay for.</li>
<li><strong>Pick your profit goal.</strong> Choose margin or markup and a percentage. The calculator gives you the price that reaches it.</li>
<li><strong>Test a price.</strong> Type the price you are thinking of quoting to see what you would keep and whether the job is worth bidding.</li>
</ol>

<h2>What a construction bid should include</h2>
<div class="prose"><p>Most bids that lose money did not have a bad markup. They left something out. Check this list before you send a price.</p></div>
<div class="grid">
<div class="cell"><h3>Materials, with waste</h3><p>Cut-offs, breakage and the extra trip to the store.</p></div>
<div class="cell"><h3>Labor, with burden</h3><p>Wages plus payroll taxes, workers' compensation and insurance. Your cost per hour is higher than the paycheck.</p></div>
<div class="cell"><h3>Subcontractors</h3><p>Their price, plus your time to manage them.</p></div>
<div class="cell"><h3>Equipment and fuel</h3><p>Rentals, dump fees, delivery and the truck.</p></div>
<div class="cell"><h3>Permits and fees</h3><p>Permits, inspections, licensing and bonds.</p></div>
<div class="cell"><h3>Overhead</h3><p>The cost of being in business that is not tied to one job.</p></div>
<div class="cell"><h3>Contingency</h3><p>A cushion for the surprise behind the wall. Add it under Other costs here.</p></div>
<div class="cell"><h3>Slow payment</h3><p>Financing a job you are not paid for yet is a real cost on bigger jobs.</p></div>
</div>

<h2>A worked example</h2>
<div class="ex">
<p>Materials $6,200. Labor 120 hours at $46.50 is $5,580. Subcontractors $1,800. Other costs $400. That is $13,980 in direct costs.</p>
<p>Add 10% overhead, $1,398, and your total cost is $15,378.</p>
<p>To keep a 20% margin you quote $15,378 divided by 0.80, which is about $19,223. Your profit is about $3,845. As a markup on cost, that is 25%, not 20%.</p>
</div>

<h2>Margin or markup?</h2>
<div class="prose"><p>Margin is the share of the price you keep. Markup is the percentage you add to cost. They are different numbers: a 20% markup is only a 16.7% margin. If your goal is to keep a set share of every job, think in margin. The <a href="/markup-vs-margin-calculator">markup vs margin calculator</a> converts one into the other.</p></div>

<h2>How much margin is enough?</h2>
<div class="prose"><p>There is no single right number. Many contractors aim for roughly 10% to 20% after overhead, and charge more for small, rushed or risky jobs. Under 10% leaves little room for a surprise, because one change order nobody agreed to in writing can erase it. The verdict above uses 10% and up as worth bidding, 5% to 10% as thin and under 5% as reprice or skip. It is a rule of thumb, so use your own judgment.</p></div>
''' + cta('Ready to save the bid and send the quote?', 'Bid Margin Scout adds sales tax, change orders, bonds and financing, then builds a customer quote that leaves your costs out, and invoices the job when you win it. 7 days free, then $20 a month.')

faq1 = [
    ('How do I calculate a construction bid?', 'Add your direct costs: materials, labor, subcontractors and other costs. Add overhead as a percentage of those costs. Then divide the total by one minus the margin you want. A $15,378 total cost at a 20% margin gives a price of about $19,223.'),
    ('What markup should a contractor use?', 'It depends on the job and your overhead. To keep a given margin, the markup has to be higher than the margin: a 20% margin needs a 25% markup, and a 25% margin needs a 33.3% markup. The markup vs margin calculator shows the conversion for any number.'),
    ('How do I estimate my overhead percentage?', 'Add up a year of costs that are not tied to one job, such as insurance, office, vehicles, tools, software and your own admin time. Divide that by a year of direct job costs. The 10% in the calculator is a placeholder, so replace it with your real number.'),
    ('Should I add contingency to a bid?', 'On jobs with unknowns, yes. In this quick check, add it to Other costs. The full Bid Margin Scout tool has a separate contingency line so the quote shows the scope and price only.'),
    ('Does this include sales tax, change orders, bonds or financing?', 'No. This is a quick check of price, profit and margin. Taxes, change orders, bond premiums and the cost of waiting to be paid come out of your profit too. The full tool adds them.'),
    ('Is my data saved or sent anywhere?', 'No. The calculator runs in your browser. What you type is not sent to us or stored.'),
    ('Does it work for plumbing, electrical, roofing and remodeling?', 'Yes. Any trade can use it. The inputs are costs every job has: materials, labor, subs and overhead.'),
    ('What does the verdict mean?', 'It compares your margin with simple bands: 10% and above is worth bidding, 5% to 10% is thin, under 5% is reprice or skip. It is a rule of thumb, not advice.'),
]

p1 = page('construction-bid-calculator',
          'Free Construction Bid Calculator | Bid Margin Scout',
          'Free construction bid calculator: enter materials, labor, subs and overhead to get the price to quote, your profit and margin. No sign-up.',
          'Free construction bid calculator',
          'Enter your costs and the profit you want. You get the price to quote, your real margin and a clear verdict on whether the job is worth bidding. It runs in your browser, so nothing is sent or saved.',
          body1, faq1, 'Construction Bid Calculator')

# ---------------------------------------------------------------- 2. markup vs margin
def rows_markup():
    out = []
    for m in (10, 15, 20, 25, 30, 40, 50, 75, 100):
        out.append('<tr><td>%d%%</td><td>%.1f%%</td></tr>' % (m, m / (100 + m) * 100))
    return ''.join(out)

def rows_margin():
    out = []
    for g in (10, 15, 20, 25, 30, 35, 40, 50):
        out.append('<tr><td>%d%%</td><td>%.1f%%</td></tr>' % (g, g / (100 - g) * 100))
    return ''.join(out)

body2 = BADGES + '''
<div class="mk">
<div class="row"><div><label for="cost">Your cost ($)</label><input id="cost" type="text" inputmode="decimal" autocomplete="off" value="10,000"></div>
<div><label for="mode">I know my target</label><select id="mode"><option value="margin">Margin %</option><option value="markup">Markup %</option></select></div></div>
<label for="pct">Percent</label><input id="pct" type="text" inputmode="decimal" autocomplete="off" value="20">
<div class="out" role="status" aria-live="polite"><div><b id="price">$0</b><span>Selling price</span></div><div><b id="profit">$0</b><span>Profit</span></div><div><b id="mgn">0%</b><span>Margin</span></div><div><b id="mku">0%</b><span>Markup</span></div></div>
</div>

<h2>The difference in one line</h2>
<div class="prose"><p><strong>Markup</strong> is profit divided by cost. <strong>Margin</strong> is profit divided by the selling price. A 25% markup on a $10,000 cost gives a $12,500 price and a 20% margin, not 25%. If you price with markup but judge the business by margin, you will think you are earning more than you are.</p></div>

<h2>Markup to margin</h2>
<div class="tw"><table><thead><tr><th scope="col">Markup on cost</th><th scope="col">Margin on price</th></tr></thead><tbody>''' + rows_markup() + '''</tbody></table></div>

<h2>Margin you want, markup you need</h2>
<div class="tw"><table><thead><tr><th scope="col">Margin you want</th><th scope="col">Markup you need</th></tr></thead><tbody>''' + rows_margin() + '''</tbody></table></div>

<h2>Formulas</h2>
<div class="prose">
<p><strong>Price from markup:</strong> cost &times; (1 + markup)</p>
<p><strong>Price from margin:</strong> cost &divide; (1 &minus; margin)</p>
<p><strong>Margin from markup:</strong> markup &divide; (1 + markup)</p>
<p><strong>Markup from margin:</strong> margin &divide; (1 &minus; margin)</p>
</div>

<h2>Common mistakes</h2>
<div class="grid">
<div class="cell"><h3>Adding the margin to cost</h3><p>Adding 20% to cost gives a 16.7% margin. To keep 20% of the price, divide cost by 0.80.</p></div>
<div class="cell"><h3>Forgetting overhead</h3><p>Markup has to pay for overhead first. What is left is profit.</p></div>
<div class="cell"><h3>One rate for everything</h3><p>Materials, labor and subcontractors carry different risk. Many contractors use different rates for each.</p></div>
<div class="cell"><h3>Ignoring what happens after the bid</h3><p>Change orders, callbacks and slow payment all take a slice of the profit you planned.</p></div>
</div>

<h2>This is only the start of a real bid</h2>
<div class="prose"><p>Labor burden, overhead, contingency, permits, waste and change orders all come out of your profit before it reaches you. Try the <a href="/construction-bid-calculator">construction bid calculator</a> to add them up, or let Bid Margin Scout do it and build a clean customer quote that leaves your costs and profit out.</p></div>
''' + cta('See your real profit before you bid', 'Enter your costs, get a verdict, send a professional quote and invoice the job. 7 days free, then $20 a month.')

faq2 = [
    ('What is the difference between markup and margin?', 'Markup is the percentage you add on top of your cost. Margin is the percentage of the selling price that is profit. A 20% markup is a 16.7% margin.'),
    ('How do I turn a margin into a markup?', 'Divide the margin by one minus the margin. A 25% margin is 0.25 &divide; 0.75, which is a 33.3% markup.'),
    ('How do I turn a markup into a margin?', 'Divide the markup by one plus the markup. A 50% markup is 0.5 &divide; 1.5, which is a 33.3% margin.'),
    ('Should I price with markup or margin?', 'Either works if you use it correctly. Many owners price with markup because it is quick, then check the margin, because margin is what shows up in your profit and loss statement.'),
    ('Is gross margin the same as net profit?', 'No. The margin here is profit after the costs you include in the bid, including overhead. Net profit also takes out costs that were not in the bid, so it is usually lower.'),
    ('Does this calculator save what I type?', 'No. It runs in your browser and nothing is sent or stored.'),
]
js2 = '''
(function(){
  var c=document.getElementById('cost'),m=document.getElementById('mode'),p=document.getElementById('pct');
  function n(s){var t=String(s||'').replace(/[^0-9.]/g,'');var d=t.indexOf('.');if(d>=0)t=t.slice(0,d+1)+t.slice(d+1).replace(/\\./g,'');var v=parseFloat(t);return isFinite(v)&&v>0?Math.min(v,1e9):0}
  function f(v){return '$'+Math.round(v).toLocaleString('en-US')}
  function q(v){return (Math.round(v*1000)/10).toFixed(1).replace(/\\.0$/,'')+'%'}
  function run(){
    var cost=n(c.value),x=n(p.value)/100,price;
    if(m.value==='margin'){x=Math.min(x,.95);price=cost/(1-x)}else{x=Math.min(x,10);price=cost*(1+x)}
    var profit=price-cost;
    document.getElementById('price').textContent=f(price);
    document.getElementById('profit').textContent=f(profit);
    document.getElementById('mgn').textContent=price>0?q(profit/price):'0%';
    document.getElementById('mku').textContent=cost>0?q(profit/cost):'0%';
  }
  [c,m,p].forEach(function(el){el.addEventListener('input',run);el.addEventListener('change',run)});run();
})();
'''
p2 = page('markup-vs-margin-calculator',
          'Markup vs Margin Calculator for Contractors | Bid Margin Scout',
          'Free markup vs margin calculator for contractors. Enter your cost and a margin or markup to see the price, profit and the matching percentage.',
          'Markup vs margin calculator for contractors',
          'Markup and margin are not the same number. Mixing them up is one of the most common ways a bid ends up earning less than you planned. Enter your cost and one percentage to see the other.',
          body2, faq2, 'Markup vs Margin Calculator', extra_js=js2)

# ---------------------------------------------------------------- 3. government bid calculator
body3 = BADGES + QC_HTML + '''
<h2>Before you bid on a government job</h2>
<div class="prose"><p>A price that looks profitable can still be a bad bid if you cannot legally perform it the way you priced it. Run through these before you submit.</p></div>
<div class="grid">
<div class="cell"><h3>Are you registered?</h3><p>To win most federal contracts you need a SAM.gov registration and a Unique Entity ID. Many states and cities have their own vendor lists.</p></div>
<div class="cell"><h3>Is it a set-aside?</h3><p>Small business, 8(a), HUBZone, women-owned and service-disabled veteran set-asides add rules on who may do the work.</p></div>
<div class="cell"><h3>How much can you subcontract?</h3><p>On set-asides, limits cap what you may pay firms that are not similarly situated. See the table below.</p></div>
<div class="cell"><h3>Are bonds required?</h3><p>Federal construction above $150,000 needs a bid guarantee plus performance and payment bonds. Smaller jobs may need an alternative.</p></div>
<div class="cell"><h3>What wage must you pay?</h3><p>Federal construction over $2,000 is usually covered by Davis-Bacon. Service contracts over $2,500 are usually covered by the Service Contract Act. Use the wage determination in the solicitation.</p></div>
<div class="cell"><h3>When do you get paid?</h3><p>Government payment can be slow. If you will finance the job for weeks, count that cost in the price.</p></div>
</div>

<h2>Limits on subcontracting for small business set-asides</h2>
<div class="prose"><p>For a set-aside contract above the simplified acquisition threshold, the small business generally may not pay firms that are not similarly situated more than these shares of the amount the government pays. The limits come from 13 CFR 125.6 and the clause at <a href="https://www.acquisition.gov/far/52.219-14" rel="noopener">FAR 52.219-14</a>. Always read the clause in the actual solicitation.</p></div>
<div class="tw"><table><thead><tr><th scope="col">Type of work</th><th scope="col">Most you may pay non-similarly situated subcontractors</th></tr></thead><tbody>
<tr><td>Services (except construction)</td><td>50% of the amount the government pays</td></tr>
<tr><td>Supplies</td><td>50%, excluding the cost of materials</td></tr>
<tr><td>General construction</td><td>85%, excluding the cost of materials</td></tr>
<tr><td>Specialty trade construction</td><td>75%, excluding the cost of materials</td></tr>
</tbody></table></div>
<p class="small prose">A reseller of supplies on a set-aside is often under the nonmanufacturer rule instead, which generally requires supplying products made by a small manufacturer.</p>

<h2>Price to win, but know your floor</h2>
<div class="prose"><p>Government awards often go to the lowest compliant price, so the pull is to cut your number. Work out the lowest price that still leaves you a margin you can live with before you see anyone else's bid. The quick check above gives you that floor. If the lowest price you could win with is under it, the job is probably not worth bidding.</p></div>
''' + cta('Check the rules and the profit in one place', 'Bid Margin Scout checks subcontracting limits and bond thresholds for set-asides as you price, and shows your profit after overhead, bond premium and financing. 7 days free, then $20 a month.')

faq3 = [
    ('What is a limitation on subcontracting?', 'On small business set-aside contracts, the prime must keep a minimum share of the work in-house, or equivalently may pay only a maximum share to firms that are not similarly situated. The share depends on the type of work.'),
    ('Do the limits apply to every government contract?', 'No. They apply to small business set-asides above the simplified acquisition threshold, and to other set-aside or sole-source contracts under programs such as 8(a), HUBZone, service-disabled veteran-owned and women-owned small business. Check the solicitation.'),
    ('What counts as a similarly situated subcontractor?', 'A subcontractor with the same small business program status as the prime. Payments to similarly situated subcontractors do not count against the limit.'),
    ('Does Bid Margin Scout submit government bids for me?', 'No. It tells you whether a bid is worth pursuing, flags rule issues and shows your profit. You submit through the buyer\'s own process.'),
    ('Do state and local jobs follow the same rules?', 'Not necessarily. State, county and city rules vary, and many have their own bond and wage rules. Read the solicitation.'),
    ('Is this legal advice?', 'No. These are estimates and general information to help you decide. Read the actual solicitation and ask a procurement advisor or attorney if you are unsure.'),
]
p3 = page('government-bid-calculator',
          'Government Bid Calculator and Checklist | Bid Margin Scout',
          'Free government bid calculator and checklist: check your profit and margin, subcontracting limits and bond thresholds before you submit a bid.',
          'Government bid calculator and checklist',
          'Check your price, profit and margin, then check the rules that decide whether you can perform the job the way you priced it. Runs in your browser, nothing is sent or saved.',
          body3, faq3, 'Government Bid Calculator')

for slug, content in (('construction-bid-calculator', p1), ('markup-vs-margin-calculator', p2), ('government-bid-calculator', p3)):
    open(OUT + slug + '.html', 'w', encoding='utf-8').write(content)
    print(slug, len(content))
