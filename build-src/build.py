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
_ld=[{"@context":"https://schema.org","@type":"SoftwareApplication","name":"Bid Margin Scout","url":"https://bidmarginscout.com","applicationCategory":"BusinessApplication","operatingSystem":"Web","description":"Bid calculator for contractors. See real profit and margin on government and private jobs, then send a professional quote and invoice the job.","offers":{"@type":"Offer","price":"20.00","priceCurrency":"USD","description":"7-day free trial, then $20 per month"}},
 {"@context":"https://schema.org","@type":"Organization","name":"Bid Margin Scout","url":"https://bidmarginscout.com"},
 {"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":q,"acceptedAnswer":{"@type":"Answer","text":a}} for q,a in _faq]}]
_seo='''<title>Bid Calculator and Quote Maker for Contractors | Bid Margin Scout</title>
<meta name="description" content="Bid calculator for contractors. See your real profit and margin on construction, trade and government bids, then send a clean quote and invoice. 7 days free.">
<link rel="canonical" href="https://bidmarginscout.com/">
<meta name="theme-color" content="#0b1220">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Bid Margin Scout">
<meta property="og:url" content="https://bidmarginscout.com/">
<meta property="og:title" content="Bid Margin Scout: know your profit before you bid">
<meta property="og:description" content="See real margin on any construction or government bid, then send a professional quote that hides your costs. 7 days free, then $20 a month.">
<meta property="og:image" content="https://bidmarginscout.com/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Bid Margin Scout: know your profit before you bid">
<meta name="twitter:description" content="Bid calculator for contractors. Real margin, pro customer quotes. 7 days free.">
<meta name="twitter:image" content="https://bidmarginscout.com/og.png">
'''+''.join('<script type="application/ld+json">'+_json.dumps(x,ensure_ascii=False).replace('</','<\\/')+'</script>\n' for x in _ld)
head=head[:_t0]+_seo+head[_t1:]

land_js='''<script src="/qc.js" defer></script>
<script>
const $=function(id){ return document.getElementById(id); };
function toast(t){ const el=$('buyMsg'); el.textContent=t; el.classList.add('on'); clearTimeout(toast.t); toast.t=setTimeout(function(){ el.classList.remove('on'); },6000); }
async function post(path,body){
  const r=await fetch(path,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{})});
  let d={}; try{ d=await r.json(); }catch(e){}
  return {ok:r.ok,data:d};
}
// Which page (and which ad) the visit came from, sent only when they start the trial. No cookies, nothing stored.
function attrib(){ const o={from:location.pathname}, q=new URLSearchParams(location.search); ['utm_source','utm_medium','utm_campaign','utm_term','utm_content'].forEach(function(k){ const v=q.get(k); if(v) o[k]=v.slice(0,60); }); return o; }
const SRC=attrib();   // read now: the claim-message code below tidies the address bar
document.querySelectorAll('[data-buy]').forEach(function(b){
  b.addEventListener('click',async function(){
    toast('Opening secure checkout…');
    const r=await post('/api/checkout',SRC);
    if(r.ok&&r.data.url) window.location.href=r.data.url; else toast(r.data.error||'Checkout is not available right now.');
  });
});
// Sign-in by email link. This page waits while the link is opened on ANY device, then signs itself in.
(function(){
  const KEY='bms.signin.v1', msg=$('restoreMsg');
  let timer=null, until=0;
  function forget(){ try{ localStorage.removeItem(KEY); }catch(e){} }
  function stop(){ if(timer){ clearTimeout(timer); timer=null; } }
  async function check(){
    const r=await post('/api/login/poll');
    return r.data.status||'expired';
  }
  async function tick(loud){
    stop();
    if(Date.now()>until){ forget(); if(loud) msg.textContent='That sign-in request has expired. Enter your email again to get a new link.'; return; }
    let s='pending'; try{ s=await check(); }catch(e){}
    if(s==='done'){ forget(); msg.textContent='Signed in. Opening your account…'; location.href='/app'; return; }
    if(s==='expired'){ forget(); if(loud) msg.textContent='That sign-in request ended. Enter your email again to get a new link.'; return; }
    timer=setTimeout(function(){ tick(true); },2500);
  }
  function wait(ms){ until=Date.now()+ms; try{ localStorage.setItem(KEY,String(until)); }catch(e){} tick(true); }
  document.addEventListener('visibilitychange',function(){ if(!document.hidden&&timer){ tick(true); } });
  $('restoreForm').addEventListener('submit',async function(e){
    e.preventDefault(); msg.textContent='Sending…'; stop();
    const r=await post('/api/restore',{email:$('restoreEmail').value});
    msg.textContent=r.data.message||r.data.error||'Try again in a minute.';
    if(r.ok&&r.data.pending){
      msg.textContent+=' Open the link on any device, your phone or this computer. This page signs you in automatically.';
      wait(15*60000);
    }
  });
  // Came back to the page (or opened it in a new tab) after approving the link elsewhere.
  let saved=0; try{ saved=Number(localStorage.getItem(KEY))||0; }catch(e){}
  if(saved>Date.now()){ until=saved; tick(false); }
})();
(function(){
  const el=$('momentStamp');
  if('IntersectionObserver' in window&&el){
    const io=new IntersectionObserver(function(es){ es.forEach(function(en){ if(en.isIntersecting){ el.classList.add('hit'); io.disconnect(); } }); },{threshold:.6});
    io.observe(el);
  }
  const q=new URLSearchParams(location.search);
  if(q.get('canceled')) toast('Checkout was canceled. You have not been charged.');
  else if(q.get('claim')==='pending') toast('Your payment is still processing. Please refresh this page in a minute.');
  else if(q.get('claim')) toast('That sign-in link is invalid or has expired. Please request a new one below, or start your free trial.');
  if(q.toString()) history.replaceState(null,'',location.pathname);
})();
</script>
</body>
</html>'''
open(A+'public/index.html','w',encoding='utf-8').write(head+land.replace('<!--PREVIEWBANNER-->','')+land_js)

# ---- preview: landing, then the tool after a simulated subscribe ----
h=tool
s=h.index('async function api(path,opts){'); e=h.index('function scanMsg(')
stub='''const PREVIEW_ROWS=[
  {desc:'Disposable face masks, adult, 50 per box',qty:300,unit:'BX',cost:null,bid:null},
  {desc:'Floor cleaner concentrate, 1 gallon',qty:90,unit:'GAL',cost:null,bid:null},
  {desc:'Paper towels, 12 rolls per case',qty:180,unit:'CS',cost:null,bid:null},
  {desc:'Safety vests, high visibility, assorted sizes',qty:60,unit:'EA',cost:null,bid:null}
];
async function api(path,opts){
  await new Promise(function(r){ setTimeout(r,600); });
  if(path==='/api/scan') return {ok:true,status:200,data:{rows:PREVIEW_ROWS,scansLeft:149}};
  return {ok:true,status:200,data:{}};
}
'''
h=h[:s]+stub+h[e:]
b="$('portalBtn').addEventListener('click',openPortal);"
assert b in h
h=h.replace(b,"$('portalBtn').addEventListener('click',function(){ scanMsg('Preview: in the live app this opens the Stripe billing page, where you can cancel or update your card.'); });")
h=h.replace('id="signOutBtn"','id="signOutBtn" hidden')
h=h.replace('<div class="wrap">','<div class="wrap" id="tool" hidden>',1)
h=h.replace('<div class="bar" id="bar">','<div class="bar" id="bar" style="display:none">',1)
h=h.replace('<!--PREVIEW-->','<div class="banner" style="margin-top:12px"><span>Preview: you are inside the paid tool. Screenshot reading is simulated, so a dropped image loads four sample items.</span></div>')
banner='<div class="banner" style="margin-top:12px"><span>App preview. Subscribing here is simulated and takes no payment. In the live app, the tool below only opens for paying subscribers.</span></div>'
land_p=land.replace('<!--PREVIEWBANNER-->',banner)
prev_js='''<script>
document.querySelectorAll('[data-buy]').forEach(function(b){
  b.addEventListener('click',function(){
    $('buyMsg').textContent='Preview: opening checkout…'; $('buyMsg').classList.add('on');
    setTimeout(function(){ $('buyMsg').classList.remove('on'); $('landing').hidden=true; $('tool').hidden=false; $('bar').style.display=''; window.scrollTo(0,0); },700);
  });
});
$('restoreForm').addEventListener('submit',function(e){ e.preventDefault(); $('restoreMsg').textContent='Preview: in the live app this emails a sign-in link that works for 15 minutes.'; });
(function(){
  const el=$('momentStamp');
  if('IntersectionObserver' in window&&el){
    const io=new IntersectionObserver(function(es){ es.forEach(function(en){ if(en.isIntersecting){ el.classList.add('hit'); io.disconnect(); } }); },{threshold:.6});
    io.observe(el);
  }
})();
</script>
'''
h=h.replace('<body>\n','<body>\n'+land_p+'\n',1)
h=h.replace('</style>',lcss+'</style>',1)
h=h.replace('</script>\n</body>','</script>\n'+prev_js+'</body>',1)
h=h.replace('<title>Bid Margin Scout: Know your profit before you bid, then send a pro quote</title>','<title>Bid Margin Scout Preview</title>')
open('/home/claude/preview.html','w',encoding='utf-8').write(h)
