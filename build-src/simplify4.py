#!/usr/bin/env python3
"""Fourth pass: the app in Spanish with one button (Español / English). Runs in place on template.html."""
import json
from es_app import ES, ES_RX
H = '/home/claude/work/'
s = open(H + 'template.html', encoding='utf-8').read()


def sub(a, b, count=1):
    global s
    n = s.count(a)
    assert n == count, ('expected %d of %r found %d' % (count, a[:100], n))
    s = s.replace(a, b)


# the button, in the menu on a computer and in the top bar on a phone
sub('  <nav class="snav" aria-label="Views">', '  <button type="button" class="langbtn" id="langBtn" lang="es">Español</button>\n  <nav class="snav" aria-label="Views">')
sub('</style>', '''.langbtn{background:transparent;color:#f8fafc;border:1.5px solid rgba(248,250,252,.55);border-radius:999px;padding:7px 14px;font-weight:700;font-size:15px;box-shadow:none;align-self:flex-start;margin:0 8px}
.langbtn:hover{background:rgba(248,250,252,.12)}
@media (max-width:900px){.side .langbtn{grid-area:foot;justify-self:end;margin:0}}
@media (max-width:720px){.side .langbtn{grid-area:srch !important;justify-self:end;padding:6px 12px;font-size:14px}}
</style>''')
# dates in the app follow the language
sub("function fmtDate(ts){ return new Date(ts).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}); }",
    "function fmtDate(ts){ return new Date(ts).toLocaleDateString(appLang==='es'?'es-MX':'en-US',{month:'short',day:'numeric',year:'numeric'}); }")
sub("function fmtTime(ts){ return new Date(ts).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}); }",
    "function fmtTime(ts){ return new Date(ts).toLocaleTimeString(appLang==='es'?'es-MX':'en-US',{hour:'numeric',minute:'2-digit'}); }")

rx = [[a, b] for a, b in ES_RX]
JS = r'''
// ===== The app in Spanish: one button switches every word on screen (customer papers have their own setting in My business) =====
const LANG_KEY='bms.lang';
var appLang=(function(){ try{ return localStorage.getItem(LANG_KEY)==='es'?'es':'en'; }catch(e){ return 'en'; } })();
const ES_TXT=__ES__;
const ES_RX=__RX__.map(function(r){ return [new RegExp(r[0]),r[1]]; });
function tr(t){
  if(appLang!=='es'||!t) return t;
  const k=String(t).replace(/[ \t\r\n]+/g,' ').trim(); if(!k) return t;
  let v=Object.prototype.hasOwnProperty.call(ES_TXT,k)?ES_TXT[k]:undefined;
  if(v===undefined){
    const m=/^(.+), row (\d+)$/.exec(k); if(m) v=tr(m[1])+', línea '+m[2];
    else for(let i=0;i<ES_RX.length;i++){ if(ES_RX[i][0].test(k)){ v=k.replace(ES_RX[i][0],ES_RX[i][1]); break; } }
  }
  if(v===undefined||v===k) return t;
  const s=String(t), lead=s.match(/^\s*/)[0], trail=s.match(/\s*$/)[0];
  return lead+v+trail;
}
function trTree(root){
  if(appLang!=='es'||!root) return;
  if(root.nodeType===3){ const el=root.parentElement; if(el&&!el.closest('script,style,#qPreview,textarea')){ const v=el.dataset.es||tr(root.nodeValue); if(v!==root.nodeValue) root.nodeValue=v; } return; }
  if(root.nodeType!==1||root.closest('script,style,#qPreview')) return;
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT); let n;
  while((n=w.nextNode())){ const el=n.parentElement; if(!el||el.closest('script,style,#qPreview,textarea')) continue; const v=el.dataset.es||tr(n.nodeValue); if(v!==n.nodeValue) n.nodeValue=v; }
  [root].concat(Array.prototype.slice.call(root.querySelectorAll('[aria-label],[title],[data-label]'))).forEach(function(e){ ['aria-label','title','data-label'].forEach(function(a){ const o=e.getAttribute&&e.getAttribute(a); if(o){ const v=tr(o); if(v!==o) e.setAttribute(a,v); } }); });
}
(function(){
  if(appLang!=='es') return;
  document.documentElement.lang='es';
  const oc=window.confirm.bind(window), oa=window.alert.bind(window);
  window.confirm=function(m){ return oc(tr(m)); }; window.alert=function(m){ return oa(tr(m)); };
  function start(){
    trTree(document.body);
    new MutationObserver(function(list){ list.forEach(function(r){ if(r.type==='characterData') trTree(r.target); else r.addedNodes.forEach(trTree); }); })
      .observe(document.body,{childList:true,subtree:true,characterData:true});
  }
  start();
})();
document.getElementById('langBtn').addEventListener('click',function(){
  if(!confirmLeave()) return;
  try{ localStorage.setItem(LANG_KEY,appLang==='es'?'en':'es'); }catch(e){}
  dirty=false; location.reload();
});
'''.replace('__ES__', json.dumps(ES, ensure_ascii=False)).replace('__RX__', json.dumps(rx, ensure_ascii=False))
# short words for the phone's bottom bar
sub('</svg><span>Active quotes</span></button>', '</svg><span data-es="Activas">Active quotes</span></button>')
sub('</svg><span>Bid maker</span></button>', '</svg><span data-es="Cotizar">Bid maker</span></button>')
# examples come out in the app's language
sub("  lines[model]=ex.rows.map(function(r){ return Object.assign(M.blank(),r); });", "  lines[model]=ex.rows.map(function(r){ const x=Object.assign(M.blank(),r); if(x.desc) x.desc=tr(x.desc); if(x.title) x.title=tr(x.title); return x; });")
sub("  $('bidName').value=ex.name; qSet(ex.q);", "  $('bidName').value=tr(ex.name); qSet(Object.assign({},ex.q,{scope:tr(ex.q.scope)}));")
sub("</style>", ".bnav .tab span{white-space:normal;text-align:center;line-height:1.05;}\n</style>")
# runs first thing, so everything drawn later is translated as it appears
sub('<script>\n@@CORE@@', '<script>\n' + JS + '\n@@CORE@@')
open(H + 'template.html', 'w', encoding='utf-8').write(s)
print('ok', len(s))
