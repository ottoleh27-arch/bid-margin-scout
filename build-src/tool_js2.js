
function setRowsFromText(text){
  const out=parseLines(text);
  lines.supplies=out.rows;
  $('skipNote').textContent=out.skipped.length
    ? out.skipped.length+' line'+(out.skipped.length===1?'':'s')+' skipped because no quantity and unit were found: '+out.skipped.slice(0,3).map(function(s){ return '"'+(s.length>40?s.slice(0,40)+'…':s)+'"'; }).join(', ')+(out.skipped.length>3?', and more.':'.')
    : (lines.supplies.length?'All lines were read.':'No line items found. End each line with a quantity and unit, such as 400 CS.');
  renderTable(); update(); touch();
}
function clearAll(){
  lines[model]=[]; isExample=false; $('paste').value=''; $('skipNote').textContent=''; $('bidName').value='';
  setParams(Object.assign(defaultsFor(model),{}));
  showBanner(); renderTable(); update(); touch(); $('drop').focus();
}
function csvSplit(line){
  const out=[]; let cur='', q=false;
  for(let i=0;i<line.length;i++){
    const c=line[i];
    if(q){ if(c==='"'){ if(line[i+1]==='"'){ cur+='"'; i++; } else q=false; } else cur+=c; }
    else if(c==='"') q=true;
    else if(c===','){ out.push(cur); cur=''; }
    else cur+=c;
  }
  out.push(cur); return out;
}
function summaryText(){
  const p=params(), M=MODELS[model], rs=R(), N=computeBid(model,rs,p), v=N.priced?verdict(N.margin):null;
  const L=['BID SUMMARY: '+(($('bidName').value||'').trim()||'Untitled bid')+' ('+M.label+')'];
  rs.forEach(function(r,i){
    const ln=N.lines[i]; if(!ln||!ln.ok) return;
    L.push((i+1)+'. '+M.cols.map(function(c){ const x=r[c.k]; return (x===null||x===undefined||x==='')?'':c.l+' '+x; }).filter(Boolean).join(' | '));
  });
  L.push('Bid total: '+usd0.format(N.rev));
  L.push('All-in cost: '+usd0.format(N.cost));
  L.push('Profit: '+usd0.format(N.profit)+' ('+pctText(N.margin)+')'+(v?' - '+v.text:''));
  L.push('Cash fronted: '+usd0.format(N.cash));
  return L.join('\n');
}

$('parseBtn').addEventListener('click',function(){ isExample=false; showBanner(); setRowsFromText($('paste').value); });
$('exampleBtn').addEventListener('click',function(){ loadSample('supplies'); showBanner(); renderTable(); update(); });
$('clearBtn').addEventListener('click',clearAll);
$('addRow').addEventListener('click',function(){
  const M=MODELS[model]; R().push(M.blank()); isExample=false; showBanner(); renderTable(); update(); touch();
  const el=$('f0_'+(R().length-1)); if(el) el.focus();
});
$('rows').addEventListener('input',function(e){
  const el=e.target, k=el.dataset.k; if(!k) return;
  const r=R()[+el.closest('tr').dataset.i]; if(!r) return;
  const col=MODELS[model].cols.filter(function(c){ return c.k===k; })[0];
  if(col.t==='num') r[k]=num(el.value); else if(col.t==='unit') r[k]=el.value.toUpperCase(); else r[k]=el.value;
  update(); touch();
});
$('rows').addEventListener('change',function(e){
  const el=e.target; if(el.tagName!=='SELECT'||!el.dataset.k) return;
  const r=R()[+el.closest('tr').dataset.i]; if(r){ r[el.dataset.k]=el.value; update(); touch(); }
});
$('rows').addEventListener('click',function(e){
  const b=e.target.closest('[data-del]'); if(!b) return;
  R().splice(+b.dataset.del,1); renderTable(); update(); touch();
});
$('assume').addEventListener('input',function(){ update(); touch(); });
$('assume').addEventListener('change',function(){ update(); touch(); });
$('setupExtra').addEventListener('input',function(){ update(); touch(); });
$('setupExtra').addEventListener('change',function(){ update(); touch(); });
$('margin').addEventListener('input',function(){ const n=num($('margin').value); if(n!==null) $('marginRange').value=Math.min(50,n); update(); touch(); });
$('marginRange').addEventListener('input',function(){ $('margin').value=$('marginRange').value; update(); touch(); });
$('buyer').addEventListener('change',function(){ update(); touch(); });
$('setAside').addEventListener('change',function(){ update(); touch(); });
$('models').addEventListener('click',function(e){
  const b=e.target.closest('[data-model]'); if(!b||b.dataset.model===model) return;
  const m=b.dataset.model;
  if(cur.id){
    // a saved bid keeps its type; picking another type starts a new bid
    if(!confirmLeave()) return;
    lines[m]=[]; setParams(defaultsFor(m)); $('bidName').value=''; $('bidNotes').value='';
    cur={id:null,createdAt:null}; dirty=false; savedAt=null; isExample=false;
  }
  setModel(m); window.scrollTo({top:0,behavior:'smooth'});
});
$('models').addEventListener('keydown',function(e){
  if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft') return;
  e.preventDefault();
  const i=MODEL_KEYS.indexOf(model), n=MODEL_KEYS[(i+(e.key==='ArrowRight'?1:MODEL_KEYS.length-1))%MODEL_KEYS.length];
  setModel(n); const nb=$('models').querySelector('[data-model="'+n+'"]'); if(nb) nb.focus();
});
$('fileIn').addEventListener('change',function(e){
  const f=e.target.files&&e.target.files[0]; if(!f) return;
  const rd=new FileReader();
  rd.onload=function(){
    let t=String(rd.result||'');
    if(/\.csv$/i.test(f.name)) t=t.split(/\r?\n/).map(function(l){ return l.trim()?csvSplit(l).map(function(s){ return s.trim(); }).join(' | '):''; }).join('\n');
    $('paste').value=t; isExample=false; showBanner(); setRowsFromText(t);
  };
  rd.readAsText(f);
});
$('copyBtn').addEventListener('click',function(){
  const t=summaryText(), box=$('copybox');
  function fallback(){ box.value=t; box.style.display='block'; box.select(); $('copyMsg').textContent='Copy was blocked. Select the text below and copy it.'; }
  try{
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(t).then(function(){ box.style.display='none'; $('copyMsg').textContent='Copied.'; },fallback);
    } else fallback();
  }catch(err){ fallback(); }
});

// ===== Saved bids =====
const STORE_KEY='bms.bids.v1';
let memStore=null, bids=[], cur={id:null,createdAt:null}, selArr=[], savedAt=null, storeOk=true;

function uid(){ return 'b'+Date.now().toString(36)+Math.random().toString(36).slice(2,7); }
function cleanRows(m,arr){
  const M=MODELS[m];
  return (Array.isArray(arr)?arr.slice(0,500):[]).map(function(r){
    r=r||{}; const o={};
    M.cols.forEach(function(c){
      const v=r[c.k];
      if(c.t==='num') o[c.k]=num(v);
      else if(c.t==='unit') o[c.k]=String(v===undefined||v===null?'EA':v).toUpperCase().slice(0,12);
      else if(c.t==='cat') o[c.k]=CONS_CATS.indexOf(v)>=0?v:'Other';
      else o[c.k]=String(v===undefined||v===null?'':v).slice(0,300);
    });
    return o;
  });
}
function cleanBid(b){
  if(!b||typeof b!=='object') return null;
  const m=MODELS[b.model]?b.model:'supplies';
  const pin=(b.params&&typeof b.params==='object')?b.params:{};
  const dflt=defaultsFor(m), p={};
  const mg=num(pin.margin); p.margin=clamp(mg===null?15:mg,0,90);
  p.buyer=pin.buyer==='local'?'local':'federal'; p.setAside=pin.setAside===true;
  FIELDS.forEach(function(f){
    if(f.kind==='sel'){ p[f.id]=f.opts.some(function(o){ return o[0]===pin[f.id]; })?pin[f.id]:dflt[f.id]; return; }
    const n=num(pin[f.id]);
    p[f.id]=n===null?(f.opt?null:(num(dflt[f.id])===null?0:num(dflt[f.id]))):clamp(n,0,1e9);
  });
  return {
    id:String(b.id||'').replace(/[^\w-]/g,'').slice(0,40)||uid(),
    name:String(b.name||'Untitled bid').slice(0,120),
    notes:String(b.notes||'').slice(0,2000),
    model:m,
    createdAt:Number(b.createdAt)||Date.now(),
    updatedAt:Number(b.updatedAt)||Date.now(),
    rows:cleanRows(m,b.rows),
    params:p
  };
}
function loadBids(){
  let raw=null;
  try{ raw=localStorage.getItem(STORE_KEY); }catch(e){ raw=memStore; }
  if(!raw) return [];
  try{ const a=JSON.parse(raw); return (Array.isArray(a)?a:[]).map(cleanBid).filter(Boolean); }catch(e){ return []; }
}
function persist(){
  const raw=JSON.stringify(bids); memStore=raw;
  try{ localStorage.setItem(STORE_KEY,raw); storeOk=true; }catch(e){ storeOk=false; }
  return storeOk;
}
function evaluate(b){
  const N=computeBid(b.model,b.rows,b.params);
  return {N:N,v:N.priced?verdict(N.margin):null,ck:checkRules(b.model,b.params,N,b.rows)};
}
function fmtDate(ts){ return new Date(ts).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}); }
function fmtTime(ts){ return new Date(ts).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}); }

function refreshStatus(){
  const el=$('saveStatus');
  if(!cur.id){ el.className='status'; el.textContent='Not saved yet'; }
  else if(dirty){ el.className='status dirty'; el.textContent='Unsaved changes'; }
  else { el.className='status saved'; el.textContent='Saved'+(savedAt?' at '+fmtTime(savedAt):''); }
  $('saveBtn').textContent=cur.id?'Save changes':'Save bid';
  $('saveCopyBtn').hidden=!cur.id;
  const n=bids.length; $('savedCount').textContent=n; $('savedCount').dataset.n=n;
  $('cmpCount').textContent=selArr.length; $('cmpCount').dataset.n=selArr.length;
}
function saveCurrent(asCopy){
  const now=Date.now();
  const b=cleanBid({
    id:(!cur.id||asCopy)?uid():cur.id,
    name:$('bidName').value.trim()||'Untitled bid',
    notes:$('bidNotes').value, model:model,
    createdAt:(!cur.id||asCopy)?now:cur.createdAt,
    updatedAt:now, rows:R(), params:params()
  });
  if(asCopy&&cur.id&&b.name===(bids.find(function(x){ return x.id===cur.id; })||{}).name) b.name=b.name+' (copy)';
  const i=bids.findIndex(function(x){ return x.id===b.id; });
  if(i>=0) bids[i]=b; else bids.unshift(b);
  const ok=persist();
  cur={id:b.id,createdAt:b.createdAt}; dirty=false; savedAt=now; isExample=false; showBanner();
  $('bidName').value=b.name; refreshStatus();
  if(!ok){ const el=$('saveStatus'); el.className='status dirty'; el.textContent='This browser blocked saving. Use Export backup on the Saved bids page so you do not lose it.'; }
}
function confirmLeave(){
  return !dirty || !R().length || confirm('You have unsaved changes to this bid. Continue without saving?');
}
function loadIntoCalc(b){
  isExample=false;
  lines[b.model]=b.rows.map(function(r){ return Object.assign({},r); });
  setModel(b.model,{load:true});
  setParams(b.params);
  $('bidName').value=b.name; $('bidNotes').value=b.notes;
  $('paste').value=''; $('skipNote').textContent='';
  cur={id:b.id,createdAt:b.createdAt}; dirty=false; savedAt=b.updatedAt;
  showBanner(); renderTable(); update(); refreshStatus();
}
function clearEverything(){
  if(!confirm('Clear everything on this page? This removes the example or any items and settings you entered. Your saved bids are not touched.')) return;
  lines[model]=[]; isExample=false; setParams(defaultsFor(model));
  $('bidName').value=''; $('bidNotes').value=''; $('paste').value=''; $('skipNote').textContent='';
  cur={id:null,createdAt:null}; dirty=false; savedAt=null;
  showBanner(); renderTable(); update(); refreshStatus(); showView('calc'); window.scrollTo(0,0); $('bidName').focus();
}
function newBid(){
  if(!confirmLeave()) return;
  lines[model]=[]; isExample=false; setParams(defaultsFor(model));
  $('bidName').value=''; $('bidNotes').value=''; $('paste').value=''; $('skipNote').textContent='';
  cur={id:null,createdAt:null}; dirty=false; savedAt=null;
  showBanner(); renderTable(); update(); refreshStatus(); showView('calc'); $('bidName').focus();
}

// ===== Views =====
const VIEWS={calc:'viewCalc',saved:'viewSaved',compare:'viewCompare'};
function showView(name){
  if(!VIEWS[name]) name='calc';
  Object.keys(VIEWS).forEach(function(k){ $(VIEWS[k]).hidden=(k!==name); });
  document.querySelectorAll('.tab').forEach(function(tb){ if(tb.dataset.view===name) tb.setAttribute('aria-current','page'); else tb.removeAttribute('aria-current'); });
  document.body.dataset.view=name;
  if(name==='saved') renderSaved();
  if(name==='compare') renderCompare();
  window.scrollTo(0,0);
}
document.addEventListener('click',function(e){
  const v=e.target.closest('button[data-view]'); if(!v) return;
  showView(v.dataset.view);
});

function pillFor(v){ return v?'<span class="pill '+v.level+'">'+esc(v.text)+'</span>':'<span class="pill info">Not priced</span>'; }
function renderSaved(){
  selArr=selArr.filter(function(id){ return bids.some(function(b){ return b.id===id; }); });
  const list=bids.map(function(b){ return {b:b,e:evaluate(b)}; });
  const mode=$('sortSel').value;
  list.sort(function(x,y){
    if(mode==='profit') return (y.e.N.priced?y.e.N.profit:-Infinity)-(x.e.N.priced?x.e.N.profit:-Infinity);
    if(mode==='margin') return (y.e.N.margin===null?-Infinity:y.e.N.margin)-(x.e.N.margin===null?-Infinity:x.e.N.margin);
    if(mode==='name') return x.b.name.localeCompare(y.b.name);
    return y.b.updatedAt-x.b.updatedAt;
  });
  $('savedEmpty').hidden=list.length>0; $('savedTableWrap').hidden=!list.length;
  $('savedRows').innerHTML=list.map(function(o){
    const b=o.b, N=o.e.N, has=N.priced, on=selArr.indexOf(b.id)>=0;
    return '<tr data-id="'+esc(b.id)+'">'+
      '<td class="sel"><input type="checkbox" data-sel="'+esc(b.id)+'"'+(on?' checked':'')+' aria-label="Select '+esc(b.name)+' for comparison"></td>'+
      '<td class="nm" data-label="Bid"><button type="button" class="link" data-open="'+esc(b.id)+'">'+esc(b.name)+'</button><small>'+esc(MODELS[b.model].label)+' · updated '+fmtDate(b.updatedAt)+' · '+b.rows.length+' row'+(b.rows.length===1?'':'s')+'</small></td>'+
      '<td class="fig" data-label="Bid total">'+(has?usd0.format(N.rev):'—')+'</td>'+
      '<td class="fig" data-label="Profit">'+(has?usd0.format(N.profit):'—')+'</td>'+
      '<td class="fig" data-label="Margin">'+pctText(N.margin)+'</td>'+
      '<td data-label="Verdict">'+pillFor(o.e.v)+'</td>'+
      '<td class="acts"><button type="button" data-open="'+esc(b.id)+'">Open</button> <button type="button" data-dup="'+esc(b.id)+'">Duplicate</button> <button type="button" class="ghost danger" data-rm="'+esc(b.id)+'">Delete</button></td></tr>';
  }).join('');
  $('cmpBtn').disabled=selArr.length<2;
  $('cmpBtn').textContent=selArr.length>=2?'Compare '+selArr.length+' bids':'Compare selected';
  refreshStatus();
}
$('sortSel').addEventListener('change',renderSaved);
$('savedRows').addEventListener('change',function(e){
  const c=e.target.closest('[data-sel]'); if(!c) return;
  const id=c.dataset.sel, i=selArr.indexOf(id);
  if(c.checked){
    if(selArr.length>=4){ c.checked=false; $('savedMsg').textContent='You can compare up to four bids at a time.'; return; }
    if(i<0) selArr.push(id);
  } else if(i>=0) selArr.splice(i,1);
  $('savedMsg').textContent='';
  $('cmpBtn').disabled=selArr.length<2;
  $('cmpBtn').textContent=selArr.length>=2?'Compare '+selArr.length+' bids':'Compare selected';
  refreshStatus();
});
$('savedRows').addEventListener('click',function(e){
  const o=e.target.closest('[data-open]'), d=e.target.closest('[data-dup]'), x=e.target.closest('[data-rm]');
  if(o){ const b=bids.find(function(z){ return z.id===o.dataset.open; }); if(b&&confirmLeave()){ loadIntoCalc(b); showView('calc'); } }
  else if(d){
    const b=bids.find(function(z){ return z.id===d.dataset.dup; }); if(!b) return;
    const n=cleanBid(Object.assign({},b,{id:uid(),name:b.name+' (copy)',createdAt:Date.now(),updatedAt:Date.now()}));
    bids.unshift(n); persist(); renderSaved(); $('savedMsg').textContent='Duplicated as "'+n.name+'".';
  } else if(x){
    const b=bids.find(function(z){ return z.id===x.dataset.rm; }); if(!b) return;
    if(!confirm('Delete "'+b.name+'"? This cannot be undone.')) return;
    bids=bids.filter(function(z){ return z.id!==b.id; }); persist();
    if(cur.id===b.id){ cur={id:null,createdAt:null}; dirty=true; }
    renderSaved(); $('savedMsg').textContent='Deleted.';
  }
});
$('cmpBtn').addEventListener('click',function(){ showView('compare'); });
$('cmpPick').addEventListener('click',function(){ showView('saved'); });
$('cmpPrint').addEventListener('click',function(){ window.print(); });
$('exportBtn').addEventListener('click',function(){
  if(!bids.length){ $('savedMsg').textContent='Nothing to export yet.'; return; }
  const blob=new Blob([JSON.stringify({app:'bid-margin-scout',version:2,bids:bids},null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob);
  a.download='bid-margin-scout-backup-'+new Date().toISOString().slice(0,10)+'.json';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(a.href); },1000);
  $('savedMsg').textContent='Backup downloaded.';
});
$('importIn').addEventListener('change',function(e){
  const f=e.target.files&&e.target.files[0]; e.target.value=''; if(!f) return;
  const rd=new FileReader();
  rd.onload=function(){
    try{
      const d=JSON.parse(String(rd.result||'')); const arr=Array.isArray(d)?d:(d&&d.bids);
      if(!Array.isArray(arr)) throw new Error('bad');
      let added=0, updated=0, skipped=0;
      arr.slice(0,500).map(cleanBid).filter(Boolean).forEach(function(b){
        const i=bids.findIndex(function(x){ return x.id===b.id; });
        if(i<0){ bids.push(b); added++; }
        else if(b.updatedAt>bids[i].updatedAt){ bids[i]=b; updated++; }
        else skipped++;
      });
      bids=bids.slice(0,300); persist(); renderSaved();
      $('savedMsg').textContent='Imported '+added+' new'+(updated?', updated '+updated:'')+(skipped?', skipped '+skipped+' already here':'')+'.';
    }catch(err){ $('savedMsg').textContent='That file is not a Bid Margin Scout backup.'; }
  };
  rd.readAsText(f);
});

// ===== Compare =====
function renderCompare(){
  const items=selArr.map(function(id){ return bids.find(function(b){ return b.id===id; }); }).filter(Boolean);
  selArr=items.map(function(b){ return b.id; }); refreshStatus();
  const ok=items.length>=2;
  $('cmpEmpty').hidden=ok; $('cmpWrap').hidden=!ok;
  if(!ok){ $('cmpTable').innerHTML=''; return; }
  const ev=items.map(evaluate);
  const maxM=Math.max.apply(null,ev.map(function(e){ return e.N.margin===null?0:e.N.margin; }).concat([0.0001]));
  const lab={ok:'OK',warn:'Check',bad:'Problem',info:'Note'};
  const defs=[
    {k:'Verdict',cell:function(e){ return e.v?'<span class="miniverdict '+e.v.level+'">'+esc(e.v.text)+'</span>':'<span class="miniverdict none">Not priced</span>'; },fig:false},
    {k:'Profit',val:function(e){ return e.N.priced?e.N.profit:null; },cell:function(e){ return e.N.priced?usd0.format(e.N.profit):'—'; },best:'max'},
    {k:'Margin',val:function(e){ return e.N.margin; },cell:function(e){ return pctText(e.N.margin)+(e.N.margin!==null?'<div class="mbar"><i style="width:'+clamp(e.N.margin/maxM*100,2,100).toFixed(0)+'%"></i></div>':''); },best:'max'},
    {k:'Bid total',cell:function(e){ return e.N.priced?usd0.format(e.N.rev):'—'; }},
    {k:'All-in cost',cell:function(e){ return e.N.priced?usd0.format(e.N.cost)+'<small>'+e.N.items.slice(0,3).map(function(i){ return esc(i.label)+' '+usd0.format(i.amt); }).join(' · ')+'</small>':'—'; }},
    {k:'Cash you front',val:function(e){ return e.N.priced?e.N.cash:null; },cell:function(e){ return e.N.priced?usd0.format(e.N.cash):'—'; },best:'min'},
    {k:'Rows priced',cell:function(e,b){ return e.N.pricedCount+' of '+b.rows.length; }},
    {k:'Bid type',cell:function(e,b){ return esc(MODELS[b.model].label)+'<small>'+(b.params.buyer==='local'?'State or local':'Federal')+(b.params.setAside?' · set-aside':'')+'</small>'; },fig:false},
    {k:'Subcontracting',cell:function(e){ return e.ck.sub?'<span class="pill '+e.ck.sub.level+'">'+lab[e.ck.sub.level]+'</span><small>'+esc(e.ck.sub.text)+'</small>':'—'; },fig:false},
    {k:'Bonds',cell:function(e){ return e.ck.bond?'<span class="pill '+e.ck.bond.level+'">'+lab[e.ck.bond.level]+'</span><small>'+esc(e.ck.bond.text)+'</small>':'<span class="mini">None required</span>'; },fig:false}
  ];
  let h='<thead><tr><th></th>'+items.map(function(b){
    return '<th scope="col"><span class="colname">'+esc(b.name)+'</span><span class="colmeta">Updated '+fmtDate(b.updatedAt)+'</span><span class="colacts"><button type="button" data-copen="'+esc(b.id)+'">Open</button><button type="button" class="ghost" data-cdrop="'+esc(b.id)+'">Remove</button></span></th>';
  }).join('')+'</tr></thead><tbody>';
  defs.forEach(function(d){
    const bestSet={};
    if(d.val){
      const vals=ev.map(d.val), real=vals.filter(function(x){ return x!==null; });
      if(real.length>=2){
        const top=d.best==='min'?Math.min.apply(null,real):Math.max.apply(null,real);
        if(Math.max.apply(null,real)!==Math.min.apply(null,real)) vals.forEach(function(x,i){ if(x===top) bestSet[i]=true; });
      }
    }
    h+='<tr><th scope="row">'+d.k+'</th>'+ev.map(function(e,i){
      const isBest=bestSet[i];
      return '<td class="'+(d.fig===false?'':'fig ')+(isBest?'best':'')+'">'+d.cell(e,items[i])+(isBest?'<em class="tag">Best</em>':'')+'</td>';
    }).join('')+'</tr>';
  });
  $('cmpTable').innerHTML=h+'</tbody>';
}
$('cmpTable').addEventListener('click',function(e){
  const o=e.target.closest('[data-copen]'), x=e.target.closest('[data-cdrop]');
  if(o){ const b=bids.find(function(z){ return z.id===o.dataset.copen; }); if(b&&confirmLeave()){ loadIntoCalc(b); showView('calc'); } }
  else if(x){ selArr=selArr.filter(function(id){ return id!==x.dataset.cdrop; }); renderCompare(); }
});

$('saveBtn').addEventListener('click',function(){ saveCurrent(false); });
$('saveCopyBtn').addEventListener('click',function(){ saveCurrent(true); });
$('newBtn').addEventListener('click',newBid);
$('clearAllBtn').addEventListener('click',clearEverything);
$('bidName').addEventListener('input',touch);
$('bidNotes').addEventListener('input',touch);
window.addEventListener('beforeunload',function(e){ if(dirty&&R().length&&!isExample){ e.preventDefault(); e.returnValue=''; } });
document.addEventListener('keydown',function(e){
  if((e.ctrlKey||e.metaKey)&&e.key==='s'&&document.body.dataset.view==='calc'){ e.preventDefault(); saveCurrent(false); }
});

// ===== Screenshot reader and billing =====
async function api(path,opts){
  const r=await fetch(path,Object.assign({credentials:'same-origin',headers:{'Content-Type':'application/json'}},opts||{}));
  let data={}; try{ data=await r.json(); }catch(e){}
  return {ok:r.ok,status:r.status,data:data};
}
function scanMsg(t){ $('scanMsg').textContent=t; }
async function openPortal(){
  const r=await api('/api/portal',{method:'POST',body:'{}'});
  if(r.ok&&r.data.url) window.location.href=r.data.url; else scanMsg(r.data.error||'Billing page is not available right now.');
}
function fileToJpegDataUrl(file){
  return new Promise(function(resolve,reject){
    const url=URL.createObjectURL(file), img=new Image();
    img.onload=function(){
      const max=1800, s=Math.min(1,max/Math.max(img.width,img.height));
      const c=document.createElement('canvas'); c.width=Math.round(img.width*s); c.height=Math.round(img.height*s);
      const x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height); x.drawImage(img,0,0,c.width,c.height);
      URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg',0.88));
    };
    img.onerror=function(){ URL.revokeObjectURL(url); reject(new Error('That file is not an image.')); };
    img.src=url;
  });
}
async function handleImage(file){
  if(!file||!/^image\//.test(file.type)){ scanMsg('Choose an image file.'); return; }
  scanMsg('Reading your screenshot…');
  try{
    const dataUrl=await fileToJpegDataUrl(file);
    const r=await api('/api/scan',{method:'POST',body:JSON.stringify({image:dataUrl})});
    if(r.status===402){ window.location.href='/'; return; }
    if(!r.ok){ scanMsg(r.data.error||'Could not read that image.'); return; }
    const M=MODELS[model], found=(r.data.rows||[]).map(M.scan);
    if(!found.length){ scanMsg('No line items found. Try a closer, sharper screenshot of the item table.'); return; }
    const replace=isExample||R().length===0;
    lines[model]=replace?found:R().concat(found);
    isExample=false; showBanner();
    if(model==='supplies') $('paste').value=(r.data.rows||[]).map(function(f){ return f.desc+'   '+f.qty+' '+f.unit; }).join('\n');
    $('skipNote').textContent='';
    renderTable(); update(); touch();
    scanMsg('Added '+found.length+' row'+(found.length===1?'':'s')+'. '+M.scanDone+(typeof r.data.scansLeft==='number'?' Scans left this month: '+r.data.scansLeft+'.':''));
    const fi=MODELS[model].cols.map(function(c){ return c.k; }).indexOf(M.focus);
    const first=$('f'+fi+'_0'); if(first) first.focus();
  }catch(err){ scanMsg(err.message||'Could not read that image.'); }
}
$('portalBtn').addEventListener('click',openPortal);
$('signOutBtn').addEventListener('click',async function(){ if(!confirmLeave()) return; await api('/api/logout',{method:'POST',body:'{}'}); window.location.href='/'; });
$('drop').addEventListener('click',function(){ $('imgIn').click(); });
$('drop').addEventListener('keydown',function(e){ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); $('imgIn').click(); } });
$('imgIn').addEventListener('change',function(e){ const f=e.target.files&&e.target.files[0]; e.target.value=''; handleImage(f); });
['dragenter','dragover'].forEach(function(t){ $('drop').addEventListener(t,function(e){ e.preventDefault(); $('drop').classList.add('over'); }); });
['dragleave','drop'].forEach(function(t){ $('drop').addEventListener(t,function(e){ e.preventDefault(); $('drop').classList.remove('over'); }); });
$('drop').addEventListener('drop',function(e){ const f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0]; handleImage(f); });
document.addEventListener('paste',function(e){
  if(e.target&&/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
  const items=(e.clipboardData&&e.clipboardData.items)||[];
  for(const it of items){ if(it.type&&it.type.indexOf('image/')===0){ e.preventDefault(); handleImage(it.getAsFile()); return; } }
});
(function(){
  const q=new URLSearchParams(location.search);
  if(q.get('welcome')) scanMsg('Welcome. Your subscription is active. Drop a screenshot to start.');
  if(q.toString()) history.replaceState(null,'',location.pathname);
})();

// ===== Start =====
buildFields(); buildModelButtons();
bids=loadBids();
loadSample('supplies');
setModel('supplies',{load:true});
dirty=false; refreshStatus();
