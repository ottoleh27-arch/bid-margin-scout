import os
H='/home/claude/work/'; A='/home/claude/bid-margin-scout-app/'
core=open(H+'core.js',encoding='utf-8').read()
tool=open(H+'template.html',encoding='utf-8').read().replace('@@CORE@@',core)
lcss=open(H+'landing_css.txt').read()
land=open(H+'landing_body.html',encoding='utf-8').read()
land=land.replace('<!--QC-->',open(H+'qc.html',encoding='utf-8').read())
lcss=lcss+open(H+'qc.css').read()
os.makedirs(A+'private',exist_ok=True)
open(A+'private/app.html','w',encoding='utf-8').write(tool.replace('<!--PREVIEW-->',''))

head=tool[:tool.index('</style>')]+lcss+'</style>\n</head>\n<body>\n'
import re as _re, json as _json
_t0=head.index('<title>'); _t1=head.index('<link rel="icon"')
_faq=[(_re.sub(r'<[^>]+>','',q).strip(),_re.sub(r'<[^>]+>','',a).strip()) for q,a in _re.findall(r'<details><summary>(.*?)</summary><p>(.*?)</p></details>',land,_re.S)]
_ld=[{"@context":"https://schema.org","@type":"SoftwareApplication","name":"Bid Margin Scout","url":"https://bidmarginscout.com","applicationCategory":"BusinessApplication","operatingSystem":"Web","description":"Free bid maker for contractors and small businesses. See real profit and margin on any bid, then send your customer a professional quote.","offers":{"@type":"Offer","price":"0","priceCurrency":"USD","description":"Free to use, no account"}},
 {"@context":"https://schema.org","@type":"Organization","name":"Bid Margin Scout","url":"https://bidmarginscout.com"},
 {"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":q,"acceptedAnswer":{"@type":"Answer","text":a}} for q,a in _faq]}]
_seo='''<title>Free Bid Maker and Quote Maker for Contractors | Bid Margin Scout</title>
<meta name="description" content="Bid calculator for contractors. See your real profit and margin on construction, trade and government bids, then send your customer a clean quote. Free, no sign-up.">
<link rel="canonical" href="https://bidmarginscout.com/">
<meta name="theme-color" content="#0b1220">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Bid Margin Scout">
<meta property="og:url" content="https://bidmarginscout.com/">
<meta property="og:title" content="Bid Margin Scout: know your profit before you bid">
<meta property="og:description" content="See real margin on any construction or government bid, then send a professional quote that hides your costs. Free, no sign-up.">
<meta property="og:image" content="https://bidmarginscout.com/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Bid Margin Scout: know your profit before you bid">
<meta name="twitter:description" content="Free bid maker for contractors. Real margin, pro customer quotes. No sign-up.">
<meta name="twitter:image" content="https://bidmarginscout.com/og.png">
'''+''.join('<script type="application/ld+json">'+_json.dumps(x,ensure_ascii=False).replace('</','<\\/')+'</script>\n' for x in _ld)
head=head[:_t0]+_seo+head[_t1:]

land_js='''<script src="/qc.js" defer></script>
<script>
(function(){
  const el=document.getElementById('momentStamp');
  if('IntersectionObserver' in window&&el){
    const io=new IntersectionObserver(function(es){ es.forEach(function(en){ if(en.isIntersecting){ el.classList.add('hit'); io.disconnect(); } }); },{threshold:.6});
    io.observe(el);
  }
})();
</script>
</body>
</html>'''
open(A+'public/index.html','w',encoding='utf-8').write(head+land+land_js)
