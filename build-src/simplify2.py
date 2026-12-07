#!/usr/bin/env python3
"""Second simplification pass (Dec 7, 2026): Home = 2-step setup + your bids, plain My business,
simpler Bid maker and quote dialog. Reads template.bak23 (output of simplify.py), writes template.html."""
import re
H = '/home/claude/work/'
s = open(H + 'template.bak23', encoding='utf-8').read()


def sub(a, b, count=1):
    global s
    n = s.count(a)
    assert n == count, ('expected %d of %r found %d' % (count, a[:90], n))
    s = s.replace(a, b)


def cut(start, end, new, incl_end=True):
    """Replace text from start marker through end marker (inclusive) with new."""
    global s
    assert s.count(start) == 1, ('start', start[:80], s.count(start))
    i = s.index(start)
    j = s.index(end, i)
    if incl_end:
        j += len(end)
    s = s[:i] + new + s[j:]


# ---------------------------------------------------------------- CSS
sub('</style>', '''
/* ===== Dec 7 simplification: big, plain, few choices ===== */
.bigbtn{display:block;width:100%;font-size:20px;padding:18px 20px;border-radius:12px;margin:0 0 4px}
#homeSetup .sp{box-shadow:none;margin:0 0 16px;animation:none}
#homeSetup .splist{max-height:none}
.splist li.now .spacts button.primary{font-size:16px;padding:12px 18px}
.sptitle{font-size:16px}
.spwhy{font-size:14px}
.bzsimple{max-width:640px}
.bzsimple .field input,.bzsimple .field textarea{font-size:17px}
.bzsimple .field label{font-size:16px}
.bzsimple em{font-style:normal;color:var(--muted);font-weight:400}
.hrow .hfig{white-space:nowrap}
.danger-zone{margin-top:18px;max-width:640px}
.danger-zone summary{cursor:pointer;color:var(--muted);font-size:14px}
body[data-view="calc"] .setupdock{display:none !important}
@media (max-width:720px){
  .setupdock{display:none !important}
  #quoteDlg .dlg-acts #qText{grid-column:1/-1;font-size:17px}
}
</style>''')

# ---------------------------------------------------------------- Home
cut('  <div id="viewHome">', '    </div>\n  </div>\n\n  <!-- ===== Bid maker ===== -->', '''  <div id="viewHome">
    <div class="viewhead">
      <div><h1>Home</h1><p class="lede" id="homeLede" style="margin:6px 0 0">Price a job, then send your customer a quote.</p></div>
    </div>
    <div id="homeSetup"></div>
    <button type="button" class="primary bigbtn" data-new="bid">+ Start a new bid</button>
    <section class="card" style="margin-top:16px" aria-labelledby="homeRecH">
      <div class="bzhead"><h2 id="homeRecH">Your bids</h2><button type="button" class="ghost" data-view="saved">See all bids</button></div>
      <div id="homeRecent"></div>
    </section>
  </div>

  <!-- ===== Bid maker ===== -->''')

# ---------------------------------------------------------------- Bid maker
sub('<label for="bidName">Bid name</label>', '<label for="bidName">Job name</label>')
sub('placeholder="Untitled bid" autocomplete="off">', 'placeholder="Example: Smith kitchen" autocomplete="off">')
sub('<h2 id="hMod">What are you bidding on?</h2>', '<h2 id="hMod">What kind of work is it?</h2>')
sub('<h2 id="h3s">Enter your numbers</h2>', '<h2 id="h3s">Type in your costs</h2>')
cut('      <section class="card" aria-labelledby="h2s">', '      </section>\n', '''      <section class="card" aria-labelledby="h2s">
        <div class="card-head"><span class="no">3</span><h2 id="h2s">Add your profit</h2></div>
        <div class="field"><label for="margin" id="marginLabel">How much to add on top of your cost</label>
          <div class="rangewrap"><input type="number" id="margin" min="0" max="300" step="1" value="20" inputmode="decimal"><span>%</span></div>
          <small>Most businesses add 15% to 30%.</small>
        </div>
        <div hidden><select id="pm"><option value="markup">markup</option><option value="margin">margin</option></select><input type="range" id="marginRange" min="0" max="50" step="0.5" value="15" aria-hidden="true" tabindex="-1"></div>
      </section>
''')
sub('''      <details open>
        <summary><span>Add-on costs</span></summary>''', '''      <details>
        <summary><span>Other costs (optional)</span></summary>''')
sub('<div class="sheet-head"><h2>Bid sheet</h2>', '<div class="sheet-head"><h2>Your price</h2>')
sub('''<div class="big"><div><div class="k">Your profit</div><div class="v" id="bigProfit">—</div></div><div><div class="k" style="text-align:right">Margin</div><div class="m" id="bigMargin">—</div></div></div>''',
    '''<div class="big"><div><div class="k">Price for your customer</div><div class="v" id="bigPrice">—</div></div><div><div class="k" style="text-align:right">Your profit</div><div class="m" id="bigProfit">—</div></div></div>''')
sub('<button id="quoteBtn" type="button" class="primary">Create customer quote</button>', '<button id="quoteBtn" type="button" class="primary bigbtn">Make the customer quote</button>')
sub('<a href="#result" class="barbtn">See bid sheet</a>', '<a href="#result" class="barbtn">See price</a>')

# plain words in the four kinds of work, and hide the columns most people do not need
sub("hint:'Buying goods from a supplier and reselling them. Enter what your supplier charges per unit and the app prices each item.',\n    tableHint:'Cost is what your supplier charges per unit. Check each row and remove anything that is not a real line item.',\n    totalLabel:'Gross profit'",
    "hint:'You buy items and resell them. Type each item and what one of them costs you.',\n    tableHint:'One line per item. Cost each is what you pay for one.',\n    totalLabel:'Profit'")
sub("{k:'qty',l:'Qty',t:'num',cls:'qty'},{k:'unit',l:'Unit',t:'unit',cls:'unit'},\n          {k:'cost',l:'Your cost',lab:'Your cost / unit',t:'num',cls:'money',ph:'0.00'},{k:'bid',l:'Your price',lab:'Your price / unit',t:'num',cls:'money',sugg:true,ph:'auto'}]",
    "{k:'qty',l:'How many',t:'num',cls:'qty'},{k:'unit',l:'Unit',t:'unit',cls:'unit',hide:1},\n          {k:'cost',l:'Cost each',lab:'Cost each',t:'num',cls:'money',ph:'0.00'},{k:'bid',l:'Your price',lab:'Your price / unit',t:'num',cls:'money',sugg:true,ph:'auto',hide:1}]")
sub("hint:'Selling people’s time: janitorial, security, IT support, engineering, staffing, training. Enter each labor category with hours and wage; the app adds payroll costs and overhead.',\n    tableHint:'One row per labor category or job title. Hours each is the hours one person works over the whole contract. Leave the bill rate blank to price from your target margin.',\n    whole:true,totalLabel:'Line revenue'",
    "hint:'You sell your workers’ time. Type each kind of worker, how many, their hours and their pay.',\n    tableHint:'One line per kind of worker. Hours is for one person for the whole job.',\n    whole:true,totalLabel:'Price'")
sub("cols:[{k:'title',l:'Labor category',t:'text',cls:'item'},{k:'people',l:'People',t:'num',cls:'qty'},{k:'hrs',l:'Hours each',t:'num',cls:'qty'},\n          {k:'wage',l:'Wage $/hr',lab:'Wage per hour',t:'num',cls:'money',ph:'0.00'},{k:'rate',l:'Bill rate $/hr',lab:'Your bill rate per hour',t:'num',cls:'money',sugg:true,ph:'auto'}]",
    "cols:[{k:'title',l:'Worker',lab:'Kind of worker',t:'text',cls:'item'},{k:'people',l:'How many',t:'num',cls:'qty'},{k:'hrs',l:'Hours',lab:'Hours per person',t:'num',cls:'qty'},\n          {k:'wage',l:'Pay per hour',lab:'Pay per hour',t:'num',cls:'money',ph:'0.00'},{k:'rate',l:'Bill rate $/hr',lab:'Your bill rate per hour',t:'num',cls:'money',sugg:true,ph:'auto',hide:1}]")
sub("hint:'Building and trade work. List every cost by type; the app adds contingency, overhead and your markup, and checks bonds and subcontracting limits.',\n    tableHint:'One row per cost. Pick the type so materials, labor, equipment and subcontractors are tracked separately. Materials do not count toward the subcontracting limit.',\n    whole:true,totalLabel:'Line cost'",
    "hint:'Building or trade work. Type every cost: materials, labor, equipment.',\n    tableHint:'One line per cost. Pick what kind of cost it is.',\n    whole:true,totalLabel:'Cost'")
sub("cols:[{k:'desc',l:'Cost item',t:'text',cls:'item'},{k:'cat',l:'Type',t:'cat',cls:'cat'},{k:'qty',l:'Qty',t:'num',cls:'qty'},{k:'unit',l:'Unit',t:'unit',cls:'unit'},\n          {k:'cost',l:'Unit cost',lab:'Your cost / unit',t:'num',cls:'money',ph:'0.00'},{k:'sec',l:'Section',lab:'Section (optional, such as Kitchen or Phase 1)',t:'text',cls:'sec',ph:'optional'}]",
    "cols:[{k:'desc',l:'What it is',t:'text',cls:'item'},{k:'cat',l:'Kind',t:'cat',cls:'cat'},{k:'qty',l:'How many',t:'num',cls:'qty'},{k:'unit',l:'Unit',t:'unit',cls:'unit',hide:1},\n          {k:'cost',l:'Cost each',lab:'Cost each',t:'num',cls:'money',ph:'0.00'},{k:'sec',l:'Section',lab:'Section (optional, such as Kitchen or Phase 1)',t:'text',cls:'sec',ph:'optional',hide:1}]")
sub("hint:'Moving goods by truck or van. Enter each route with trips and miles; the app works out fuel, driver pay and upkeep per trip.',\n    tableHint:'One row per route or lane. Miles is one way with a load. Empty return miles are added from the deadhead setting below.',\n    totalLabel:'Gross profit'",
    "hint:'You haul or deliver. Type each trip and how many miles it is.',\n    tableHint:'One line per route. Miles is one way.',\n    totalLabel:'Profit'")
sub("cols:[{k:'desc',l:'Route or lane',t:'text',cls:'item'},{k:'trips',l:'Trips',t:'num',cls:'qty'},{k:'miles',l:'Miles',lab:'Miles per trip',t:'num',cls:'qty'},\n          {k:'extra',l:'Tolls etc.',lab:'Tolls and other per trip',t:'num',cls:'money',ph:'0.00'},{k:'price',l:'Price / trip',lab:'Your price per trip',t:'num',cls:'money',sugg:true,ph:'auto'}]",
    "cols:[{k:'desc',l:'Route',t:'text',cls:'item'},{k:'trips',l:'Trips',t:'num',cls:'qty'},{k:'miles',l:'Miles',lab:'Miles per trip',t:'num',cls:'qty'},\n          {k:'extra',l:'Tolls',lab:'Tolls per trip',t:'num',cls:'money',ph:'0.00'},{k:'price',l:'Price / trip',lab:'Your price per trip',t:'num',cls:'money',sugg:true,ph:'auto',hide:1}]")

# fewer "other costs": hide waste, sales tax and labor subcontractors (neutral 0)
sub("  {id:'subs',m:['labor'],", "  {h:1,id:'subs',m:['labor'],")
sub("  {id:'waste',m:['construction'],", "  {h:1,id:'waste',m:['construction'],")
sub("  {id:'tax',m:['construction'],", "  {h:1,id:'tax',m:['construction'],")
sub("l:'Freight and handling (% of cost)'", "l:'Shipping (% of your cost)'")
# fuel and drive time: one box, right under the costs
sub("  {id:'fixed',m:MODEL_KEYS,", "  {id:'drive',m:['supplies','labor','construction'],l:'Drive time ($)',s:'What you charge to drive to the job. It is added to the price.',d:0,step:10,isNew:true},\n  {id:'fixed',m:MODEL_KEYS,")
sub('        <div class="btnrow"><button id="addRow" type="button">Add a row</button></div>\n', '        <div class="btnrow"><button id="addRow" type="button">Add a row</button></div>\n        <div id="driveBox" class="drivebox"></div>\n')
sub("  FIELDS.forEach(function(f){ inputs[f.id]=$(f.id); });\n}", "  FIELDS.forEach(function(f){ inputs[f.id]=$(f.id); });\n  $('driveBox').appendChild($('drive').closest('.field'));   // shown right under the costs, not tucked away\n}")
sub(".danger-zone{margin-top:18px;max-width:640px}", ".danger-zone{margin-top:18px;max-width:640px}\n.drivebox .field{max-width:340px;margin-top:14px}\n.drivebox input{font-size:17px}")

# the table only shows the columns that are not hidden
sub("""  $('thead').innerHTML='<tr><th>#</th>'+M.cols.map(function(c){""", """  const COLS=M.cols.filter(function(c){ return !c.hide; });
  $('thead').innerHTML='<tr><th>#</th>'+COLS.map(function(c){""")
sub("""    M.cols.forEach(function(c,ci){
      const id='f'+ci+'_'+i, v=r[c.k], aria=c.l+', row '+(i+1);""", """    COLS.forEach(function(c,ci){
      const id='f'+ci+'_'+i, v=r[c.k], aria=(c.lab||c.l)+', row '+(i+1);""")

# price by adding a percent on top of cost (markup), the way most owners think
sub("const p={margin:15,pm:'margin',buyer:'private',setAside:false};", "const p={margin:20,pm:'markup',allIn:true,buyer:'private',setAside:false};")
sub("""  const p={margin:clamp(mv===null?15:mv,0,$('pm').value==='markup'?300:90),pm:$('pm').value==='markup'?'markup':'margin',buyer:'private',setAside:false};""",
    """  const p={margin:clamp(mv===null?20:mv,0,300),pm:'markup',allIn:true,buyer:'private',setAside:false};""")
# saved bids are priced the same way the screen prices them
sub("  p.buyer='private'; p.setAside=false;\n  FIELDS.forEach(function(f){\n    if(f.h){ const dv", "  p.buyer='private'; p.setAside=false; p.allIn=true;\n  FIELDS.forEach(function(f){\n    if(f.h){ const dv")
sub("""function syncPm(){
  const mk=$('pm').value==='markup';
  $('marginLabel').textContent=mk?'Target markup':'Target margin';
  $('margin').max=mk?300:90;
}""", """function syncPm(){ $('pm').value='markup'; $('margin').max=300; }""")
sub("""  const m=num(p.margin); $('margin').value=m===null?15:m; $('marginRange').value=Math.min(50,m===null?15:m);
  $('pm').value=p.pm==='markup'?'markup':'margin';""", """  let m=num(p.margin); if(m===null) m=20;
  // older bids stored a margin (profit as % of price); show it as the same price added on top of cost
  if(p.pm!=='markup') m=m>=99?300:Math.round(m/(100-m)*1000)/10;
  $('margin').value=m; $('pm').value='markup';""")
sub("""$('margin').addEventListener('input',function(){ const n=num($('margin').value); if(n!==null) $('marginRange').value=Math.min(50,n); update(); touch(); });
$('marginRange').addEventListener('input',function(){ $('margin').value=$('marginRange').value; update(); touch(); });""",
    """$('margin').addEventListener('input',function(){ update(); touch(); });""")

# the sheet leads with the price to give the customer; zero lines are left out
sub("""  $('bigProfit').textContent=has?usd0.format(N.profit):'—';
  $('bigMargin').textContent=has?pctText(N.margin):'—';""", """  $('bigPrice').textContent=has?usd0.format(N.rev):'—';
  $('bigProfit').textContent=has?usd0.format(N.profit):'—';""")
sub("""    ? [['Bid total',money(N.rev)]].concat(N.items.map(function(i){ return [i.label,money(i.amt,true)]; }))""",
    """    ? [['Price for your customer',money(N.rev)]].concat(N.items.filter(function(i){ return Math.abs(i.amt)>=0.5; }).map(function(i){ return [i.label,money(i.amt,true)]; }))""")
sub("""'<div class="total"><span>Profit</span><i></i>""", """'<div class="total"><span>Your profit</span><i></i>""")
sub("""'<div><span class="hint" style="font-family:var(--body)">Add your costs to at least one row and the sheet fills in.</span></div>';""",
    """'<div><span class="hint" style="font-family:var(--body)">Type a cost in step 2 and your price shows up here.</span></div>';""")
sub("""  $('barText').textContent=has?(v?v.text+' · ':'')+usd0.format(N.profit)+' · '+pctText(N.margin):'Enter your costs';""",
    """  $('barText').textContent=has?'Price '+usd0.format(N.rev)+' · profit '+usd0.format(N.profit):'Type in your costs';""")

# opening the quote saves the bid, so nothing is lost and it shows up in Bids
sub("""  if(!quoteBuild()){ $('copyMsg').textContent='Please price at least one row before creating the quote.'; return; }""",
    """  if(!quoteBuild()){ $('copyMsg').textContent='Type a cost in step 2 first.'; return; }
  if(!cur.id||dirty) saveCurrent();""")
sub("""$('quoteBtn').addEventListener('click',function(){""", """$('quoteBtn').addEventListener('click',function(){
  $('qJob').value=$('bidName').value.trim()||$('qJob').value;""")
sub("return 'The bid is saved in Bids and marked as sent. Home will remind you to follow up if there is no answer.';",
    "return 'The bid is saved in Bids and marked as sent.';")

# ---------------------------------------------------------------- Bids
sub('<p class="lede" style="margin:6px 0 0">Every bid you have made. Open one to change it or send the quote, and mark it Won or Lost.</p>',
    '<p class="lede" style="margin:6px 0 0">Every bid you have saved. Press Open to change it or send the quote.</p>')
sub('''        <div class="sorter"><label for="statusSel" style="font-weight:500">Show</label>
          <select id="statusSel"><option value="all">All bids</option><option value="open">Open</option><option value="won">Won</option><option value="lost">Lost</option></select></div>
''', '''        <div hidden><select id="statusSel" aria-hidden="true" tabindex="-1"><option value="all">All bids</option></select></div>
''')
sub('<thead><tr><th>Bid</th><th class="fig">Bid total</th><th class="fig">Profit</th><th class="fig">Margin</th><th></th></tr></thead>',
    '<thead><tr><th>Bid</th><th class="fig">Price</th><th class="fig">Your profit</th><th></th></tr></thead>')
sub("""      (b.status==='lost'?'<select class="stsel" data-why="'+esc(b.id)+'" aria-label="Why was '+esc(b.name)+' lost?"><option value="">Why? (optional)</option>'+Object.keys(LOST_WHY).map(function(k){ return '<option value="'+k+'"'+(b.lostWhy===k?' selected':'')+'>'+esc(LOST_WHY[k])+'</option>'; }).join('')+'</select>':'')+'</td>'+""",
    """      '</td>'+""")
sub("""      '<td class="fig" data-label="Bid total">'+(has?usd0.format(N.rev):'—')+'</td>'+
      '<td class="fig" data-label="Profit">'+(has?usd0.format(N.profit):'—')+'</td>'+
      '<td class="fig" data-label="Margin">'+pctText(N.margin)+'</td>'+""", """      '<td class="fig" data-label="Price">'+(has?usd0.format(N.rev):'—')+'</td>'+
      '<td class="fig" data-label="Your profit">'+(has?usd0.format(N.profit):'—')+'</td>'+""")
sub("""<option value="open"'+(b.status==='open'?' selected':'')+'>Open</option>""", """<option value="open"'+(b.status==='open'?' selected':'')+'>Waiting to hear</option>""")
sub("""}).join('')||'<tr><td colspan="5" class="nomatch">""", """}).join('')||'<tr><td colspan="4" class="nomatch">""")
sub("""  const w=e.target.closest('[data-why]'); if(!w) return;
  const b=bids.find(function(x){ return x.id===w.dataset.why; }); if(!b) return;
  b.lostWhy=LOST_WHY[w.value]?w.value:''; persist();
""", "")
sub('<strong>No bids yet</strong><span>Make a bid and press Save bid. It will show up here.</span><button type="button" class="primary" data-new="bid">Make a bid</button>',
    '<strong>No bids yet</strong><span>Your bids show up here after you save them.</span><button type="button" class="primary" data-new="bid">Start a new bid</button>')

# ---------------------------------------------------------------- My business
cut('    <div class="viewhead">\n      <div><h1>My business</h1>', '      <p class="status" id="wipeMsg" role="status"></p>\n    </section>\n', '''    <div class="viewhead">
      <div><h1>My business</h1><p class="lede" style="margin:6px 0 0">This goes at the top of every quote. Fill it in once.</p></div>
    </div>
    <section class="card bzsimple" aria-labelledby="bzH1">
      <h2 id="bzH1" class="sr">Business info</h2>
      <div class="field"><label for="bzName">Business name</label><input type="text" id="bzName" maxlength="80" autocomplete="organization"></div>
      <div class="field"><label for="bzPhone">Phone number</label><input type="tel" id="bzPhone" maxlength="40" autocomplete="tel" inputmode="tel"></div>
      <div class="field"><label for="bzEmail">Email <em>(optional)</em></label><input type="email" id="bzEmail" maxlength="80" autocomplete="email"></div>
      <div class="field"><label for="bzAddr">Address <em>(optional)</em></label><input type="text" id="bzAddr" maxlength="160" autocomplete="street-address"></div>
      <div class="field"><label for="bzLic">License number <em>(optional)</em></label><input type="text" id="bzLic" maxlength="120"></div>
      <div class="field"><label for="bzTerms">Your terms <em>(optional)</em></label><textarea id="bzTerms" class="qta" rows="5" maxlength="60000" placeholder="For example: Half down to start. The rest is due when the job is done."></textarea><small>Printed at the bottom of every quote.</small></div>
      <div class="btnrow"><button type="button" class="primary" id="bzSave">Save</button><span class="hint" id="bzCoMsg" role="status"></span></div>
    </section>
    <details class="danger-zone" id="privacyCard">
      <summary>Delete my data</summary>
      <p class="hint">We do not keep copies of your bids. This erases everything saved in this browser. It cannot be undone.</p>
      <div class="btnrow"><button type="button" class="ghost" id="wipeBtn">Delete everything on this device</button></div>
      <p class="status" id="wipeMsg" role="status"></p>
    </details>
''')

sub("function bizBlank(){ return {company:{name:'',contact:'',address:'',website:'',pay:''},creds:[],clauses:[],customers:[],last:''}; }",
    "function bizBlank(){ return {company:{name:'',contact:'',phone:'',email:'',address:'',website:'',pay:''},creds:[],clauses:[],customers:[],last:''}; }")
sub("  b.company={name:sstr(c.name,80),contact:sstr(c.contact,80),address:sstr(c.address,160),website:sstr(c.website,80),pay:sstr(c.pay,1500)};",
    "  b.company={name:sstr(c.name,80),contact:sstr(c.contact,130),phone:sstr(c.phone,40),email:sstr(c.email,80),address:sstr(c.address,160),website:sstr(c.website,80),pay:sstr(c.pay,1500)};")

cut('// ===== My business: company, licenses and legal terms =====', "$('viewBiz').addEventListener('click',bzClick);", r'''// ===== My business: one short form. License and terms are kept as one entry each, so every quote prints them. =====
const BZ_IDS=['bzName','bzPhone','bzEmail','bzAddr','bzLic','bzTerms'];
// Older versions had a phone-or-email field, a list of licenses and a library of terms. Fold them into the simple form once.
function bzMigrate(b){
  let ch=false; const c=b.company;
  if(!c.phone&&!c.email&&c.contact){
    c.contact.split(/\s*[·|;,]\s*/).forEach(function(x){ if(!x) return; if(x.indexOf('@')>0){ if(!c.email) c.email=x.slice(0,80); } else if(!c.phone) c.phone=x.slice(0,40); });
    ch=true;
  }
  if(b.creds.length&&!(b.creds.length===1&&b.creds[0].id==='lic1')){
    const t=b.creds.map(function(x){ return x.id==='lic1'?x.number:(x.number?x.label+' '+x.number:x.label); }).filter(Boolean).join('; ').slice(0,120);
    b.creds=t?[{id:'lic1',label:'License',number:t,expires:'',ind:'all'}]:[]; ch=true;
  }
  if(b.clauses.length&&!(b.clauses.length===1&&b.clauses[0].id==='terms1')){
    const t=b.clauses.map(function(x){ return x.id==='terms1'?x.text:(x.title+'\n'+x.text); }).join('\n\n').slice(0,60000);
    b.clauses=[{id:'terms1',title:'Terms and conditions',kind:'terms',ind:'all',text:t,updated:Date.now()}]; ch=true;
  }
  return ch;
}
function renderBiz(){
  const b=bizLoad(); if(bzMigrate(b)) bizSave(b);
  if(BZ_IDS.indexOf((document.activeElement||{}).id||'')>=0) return;
  const lic=b.creds.find(function(x){ return x.id==='lic1'; }), tm=b.clauses.find(function(x){ return x.id==='terms1'; });
  $('bzName').value=b.company.name; $('bzPhone').value=b.company.phone; $('bzEmail').value=b.company.email; $('bzAddr').value=b.company.address;
  $('bzLic').value=lic?lic.number:''; $('bzTerms').value=tm?tm.text:'';
}
function bzWrite(){
  const b=bizLoad(); bzMigrate(b);
  const v=function(id){ return $(id).value.trim(); }, phone=v('bzPhone'), email=v('bzEmail');
  b.company=Object.assign({},b.company,{name:v('bzName'),phone:phone,email:email,address:v('bzAddr'),contact:[phone,email].filter(Boolean).join(' · ')});
  b.creds=b.creds.filter(function(x){ return x.id!=='lic1'; }); if(v('bzLic')) b.creds.unshift({id:'lic1',label:'License',number:v('bzLic'),expires:'',ind:'all'});
  b.clauses=b.clauses.filter(function(x){ return x.id!=='terms1'; }); if(v('bzTerms')) b.clauses.unshift({id:'terms1',title:'Terms and conditions',kind:'terms',ind:'all',text:$('bzTerms').value.slice(0,60000),updated:Date.now()});
  return bizSave(b);
}
BZ_IDS.forEach(function(id){ $(id).addEventListener('input',function(){ bzWrite(); $('bzCoMsg').textContent=''; }); });
$('bzSave').addEventListener('click',function(){
  const ok=bzWrite();
  $('bzCoMsg').textContent=ok?'Saved ✓':'This browser blocked saving. Turn off private browsing to keep your details.';
  setupRefresh();
  if(ok&&!setupSteps().list[1].done) setTimeout(function(){ $('bzCoMsg').textContent='Saved ✓  Next, start your first bid on Home.'; },10);
});''')

# ---------------------------------------------------------------- Quote dialog: only what a customer quote needs
cut('  <p class="hint" style="margin:0 0 12px">This is what your customer sees', '</dialog>', '''  <p class="hint" style="margin:0 0 12px">Your customer sees the work and the price. They never see your costs or profit.</p>
  <div class="dlg-grid">
    <div class="dlg-form">
      <div class="qsetup" id="qSetup" hidden><strong>Add your business name first</strong> so it shows at the top of the quote.<button type="button" class="primary" id="qSetupBtn">Add my business info</button></div>
      <details class="qsecd" open><summary>Your customer</summary>
        <div class="field"><label for="qCust">Customer name</label><input type="text" id="qCust" maxlength="80" autocomplete="off"></div>
        <div class="field"><label for="qCPhone">Customer phone</label><input type="tel" id="qCPhone" maxlength="40" autocomplete="off" inputmode="tel"></div>
        <div class="field"><label for="qCEmail">Customer email <em>(optional)</em></label><input type="email" id="qCEmail" maxlength="120" autocomplete="off"></div>
        <div class="field"><label for="qCAddr">Job address <em>(optional)</em></label><input type="text" id="qCAddr" maxlength="160" autocomplete="off"></div>
      </details>
      <details class="qsecd" open><summary>The work</summary>
        <div class="field"><label for="qScope">What the job includes <em>(optional)</em></label><textarea id="qScope" class="qta" rows="4" maxlength="5000" placeholder="For example: Tear out old cabinets, install new ones, haul away debris."></textarea></div>
      </details>
      <details class="qsecd"><summary>More options</summary>
        <div class="field"><label for="qValid">Quote good for (days)</label><input type="number" id="qValid" min="1" max="365" value="30" inputmode="numeric"></div>
        <div class="field"><label for="qDep">Deposit to start the work (% of total)</label><input type="number" id="qDep" min="0" max="100" step="1" value="0" inputmode="decimal"></div>
        <div class="field check"><input type="checkbox" id="qShow"><label for="qShow">Show a price on each line (otherwise only the total)</label></div>
        <div class="field check"><input type="checkbox" id="qSign"><label for="qSign">Add signature lines</label></div>
      </details>
      <div hidden>
        <input type="text" id="qSite" tabindex="-1"><button type="button" id="qSameAddr" tabindex="-1"></button><input type="text" id="qJob" tabindex="-1">
        <select id="qInd" tabindex="-1"></select><button type="button" id="qAddScope" tabindex="-1"></button>
        <textarea id="qExclJob" tabindex="-1"></textarea><button type="button" id="qAddExcl" tabindex="-1"></button>
        <div id="qLibPick"></div><button type="button" id="qOpenBiz" tabindex="-1"></button>
        <button type="button" id="qSend" tabindex="-1"></button>
      </div>
    </div>
    <div class="dlg-prev"><div id="qPreview"></div></div>
  </div>
  <div class="btnrow dlg-acts">
    <button type="button" class="primary" id="qText">Text it to my customer</button>
    <button type="button" id="qEmail">Email it</button>
    <button type="button" id="qPdf">Save as PDF</button>
    <span class="hint" id="qMsg" role="status"></span>
  </div>
  <p class="hint" style="margin:10px 0 0">The quote goes as a PDF. Nothing is sent until you press send in your own messages or email.</p>
</dialog>''')
# the "set up first" note shows when there is no business name yet
sub("  const empty=!biz.company.name&&!biz.creds.length&&!biz.clauses.length;\n  $('qSetup').hidden=!empty;",
    "  $('qSetup').hidden=Boolean(biz.company.name);")

# ---------------------------------------------------------------- Home code: setup steps + your bids
cut('function renderHome(){', "  b.status=t.dataset.hstat==='won'?'won':'lost'; b.lostWhy=''; b.updatedAt=Date.now(); persist(); renderHome();\n});", r'''function renderHome(){
  const co=bizLoad().company.name;
  $('homeLede').textContent=co?('Welcome, '+co+'. Price a job, then send your customer a quote.'):'Price a job, then send your customer a quote.';
  const recent=bids.slice().sort(function(x,y){ return y.updatedAt-x.updatedAt; }).slice(0,8);
  $('homeRecent').innerHTML=recent.length?recent.map(function(b){
    const N=evaluate(b).N;
    return '<div class="hrow"><div class="hname"><button type="button" class="link" data-hopen="'+esc(b.id)+'">'+esc(b.name)+'</button><small class="mini">'+esc(((b.quote&&b.quote.cust)?b.quote.cust+' · ':'')+fmtDate(b.updatedAt))+'</small></div><div class="hfig">'+(N.priced?usd0.format(N.rev):'—')+' '+statusPill(b)+'</div></div>';
  }).join(''):'<p class="bzempty">No bids yet. Press <b>Start a new bid</b> above.</p>';
  setupRefresh();
  updateNavCounts();
}
$('viewHome').addEventListener('click',function(e){
  const o=e.target.closest('[data-hopen]'); if(!o) return;
  const b=bids.find(function(z){ return z.id===o.dataset.hopen; }); if(b&&confirmLeave()){ loadIntoCalc(b); showView('calc'); }
});

// ===== Getting set up: two steps. On a computer it sits in the corner of every page until done; on a phone it is the top of Home. =====
const SETUP_KEY='bms.setup.v1';
function setupState(){ try{ return JSON.parse(localStorage.getItem(SETUP_KEY)||'{}')||{}; }catch(e){ return {}; } }
function setupPut(o){ try{ localStorage.setItem(SETUP_KEY,JSON.stringify(o)); }catch(e){} }
function setupSteps(){
  const c=bizLoad().company;
  const L=[
    {k:'biz',t:'Add your business info',why:'Your business name and phone number go at the top of every quote.',btn:'Add my business info',done:Boolean(c.name&&(c.phone||c.email||c.contact)),
      go:function(){ showView('biz'); setTimeout(function(){ const el=$(c.name?'bzPhone':'bzName'); el.focus(); el.scrollIntoView({block:'center'}); },30); }},
    {k:'bid',t:'Make your first bid',why:'Pick the kind of work, type in your costs, and we work out your price.',btn:'Start my first bid',done:bids.length>0,go:function(){ newBid(); }}
  ];
  const now=L.find(function(x){ return !x.done; })||null;
  return {list:L,okN:L.filter(function(x){ return x.done; }).length,now:now,complete:!now};
}
let setupMin=false;
function setupHtml(phone){
  const st=setupSteps();
  if(st.complete) return '<section class="sp" aria-labelledby="spH"><div class="sphead"><div><h2 id="spH">You are all set</h2><p>2 of 2 done</p></div></div><div class="spbar"><i style="width:100%"></i></div><div class="spdone"><p>Your business info is saved and goes on every quote.</p><div class="btnrow"><button type="button" class="primary" data-sp="close">Close</button></div></div></section>';
  if(setupMin&&!phone) return '<button type="button" class="sppill" data-sp="open"><span class="ring" style="--p:'+(st.okN*50)+'"><b>'+st.okN+'</b></span>Get set up<span class="sr">, '+st.okN+' of 2 done</span></button>';
  return '<section class="sp" aria-labelledby="spH"><div class="sphead"><div><h2 id="spH">Get set up</h2><p>'+st.okN+' of 2 done</p></div>'+(phone?'':'<button type="button" class="ghost spx" data-sp="min">Hide</button>')+'</div><div class="spbar" role="progressbar" aria-valuemin="0" aria-valuemax="2" aria-valuenow="'+st.okN+'"><i style="width:'+(st.okN*50)+'%"></i></div><ol class="splist">'+
    st.list.map(function(x){
      if(x.done) return '<li class="done"><span class="sptick" aria-hidden="true">✓</span><span class="sptitle">'+esc(x.t)+'<span class="sr"> (done)</span></span></li>';
      if(st.now&&st.now.k===x.k) return '<li class="now"><span class="sptick" aria-hidden="true"></span><span class="sptitle">'+esc(x.t)+'</span><p class="spwhy">'+esc(x.why)+'</p><span class="spacts"><button type="button" class="primary" data-sp="go" data-k="'+x.k+'">'+esc(x.btn)+'</button></span></li>';
      return '<li><span class="sptick" aria-hidden="true"></span><button type="button" class="sptitle" data-sp="go" data-k="'+x.k+'">'+esc(x.t)+'</button></li>';
    }).join('')+'</ol></section>';
}
let setupLast={dock:null,home:null};
function setupRefresh(){
  const dock=$('setupDock'), home=$('homeSetup'); if(!dock||!home) return;
  const phone=window.matchMedia('(max-width:720px)').matches, closed=setupState().closed===true;
  const dh=(closed||phone)?'':setupHtml(false), hh=(closed||!phone)?'':setupHtml(true);
  dock.hidden=!dh;
  if(dh!==setupLast.dock){ setupLast.dock=dh; dock.innerHTML=dh; }
  if(hh!==setupLast.home){ setupLast.home=hh; home.innerHTML=hh; }
}
function setupClick(e){
  const b=e.target.closest('[data-sp]'); if(!b) return;
  const a=b.dataset.sp;
  if(a==='min'){ setupMin=true; setupRefresh(); }
  else if(a==='open'){ setupMin=false; setupRefresh(); }
  else if(a==='close'){ const s0=setupState(); s0.closed=true; setupPut(s0); setupRefresh(); }
  else if(a==='go'){ const x=setupSteps().list.find(function(y){ return y.k===b.dataset.k; }); if(x) x.go(); setupRefresh(); }
}
$('setupDock').addEventListener('click',setupClick); $('homeSetup').addEventListener('click',setupClick);
document.addEventListener('focusout',function(){ setTimeout(setupRefresh,300); });
window.addEventListener('storage',setupRefresh);
window.matchMedia('(max-width:720px)').addEventListener('change',setupRefresh);''')

# setup should also notice saving a bid
sub("  $('bidName').value=b.name; refreshStatus();\n", "  $('bidName').value=b.name; refreshStatus(); try{ setupRefresh(); }catch(e){}\n")

# drive time shows on the customer's quote as its own line
sub("  const co=gv(p,'coAmt',0), al=gv(p,'allow',0), core=Math.max(0,N.rev-co-al);", "  const co=gv(p,'coAmt',0), al=gv(p,'allow',0), dv=N.drive||0, core=Math.max(0,N.rev-co-al-dv);")
sub("  return {items:items,co:co,allow:al,total:round2(used+co+al)};\n}", "  if(dv>0){ items.push({desc:'Drive time',qty:'',price:round2(dv),sec:''}); used=round2(used+dv); }\n  return {items:items,co:co,allow:al,total:round2(used+co+al)};\n}")

# quote options start off: total only, no signature lines
sub("show:o.show!==false,sign:o.sign!==false,", "show:o.show===true,sign:o.sign===true,")

# a per-line price column that is now hidden must not change the price behind the user's back
sub("    o.off=r.off===true;\n    return o;", "    M.cols.forEach(function(c){ if(c.hide&&c.sugg) o[c.k]=null; });\n    o.off=r.off===true;\n    return o;")

sub("$('assume').addEventListener('input',function(){ update(); touch(); });", "$('assume').addEventListener('input',function(){ update(); touch(); });\n$('driveBox').addEventListener('input',function(){ update(); touch(); });")

# ---------------------------------------------------------------- nothing filled in for you: blank fields, Clear all, Example
sub("blank:function(){ return {desc:'',qty:1,unit:'EA',cost:null,bid:null}; }", "blank:function(){ return {desc:'',qty:null,unit:'EA',cost:null,bid:null}; }")
sub("blank:function(){ return {title:'',people:1,hrs:null,wage:null,rate:null}; }", "blank:function(){ return {title:'',people:null,hrs:null,wage:null,rate:null}; }")
sub("blank:function(){ return {desc:'',cat:'Materials',qty:1,unit:'LS',cost:null,sec:''}; }", "blank:function(){ return {desc:'',cat:'Materials',qty:null,unit:'LS',cost:null,sec:''}; }")
sub("blank:function(){ return {desc:'',trips:1,miles:null,extra:null,price:null}; }", "blank:function(){ return {desc:'',trips:null,miles:null,extra:null,price:null}; }")
sub("{k:'qty',l:'How many',t:'num',cls:'qty'},{k:'unit',l:'Unit',t:'unit',cls:'unit',hide:1},\n          {k:'cost',l:'Cost each',lab:'Cost each',t:'num',cls:'money',ph:'0.00'}",
    "{k:'qty',l:'How many',t:'num',cls:'qty',ph:'1'},{k:'unit',l:'Unit',t:'unit',cls:'unit',hide:1},\n          {k:'cost',l:'Cost each',lab:'Cost each',t:'num',cls:'money',ph:'0.00'}", count=2)
sub("{k:'people',l:'How many',t:'num',cls:'qty'}", "{k:'people',l:'How many',t:'num',cls:'qty',ph:'1'}")
sub("{k:'trips',l:'Trips',t:'num',cls:'qty'}", "{k:'trips',l:'Trips',t:'num',cls:'qty',ph:'1'}")
# settings start blank; the usual number shows only as a grey hint
sub("""  const p={margin:20,pm:'markup',allIn:true,buyer:'private',setAside:false};
  FIELDS.forEach(function(f){ const v=defOf(f,m); p[f.id]=(v===''?(f.opt?null:''):v); });""", """  const p={margin:'',pm:'markup',allIn:true,buyer:'private',setAside:false};
  FIELDS.forEach(function(f){ const v=defOf(f,m); p[f.id]=f.h?(v===''?(f.opt?null:''):v):''; });""")
sub("  const p={margin:clamp(mv===null?20:mv,0,300),pm:'markup',allIn:true,buyer:'private',setAside:false};", "  const p={margin:clamp(mv===null?0:mv,0,300),pm:'markup',allIn:true,buyer:'private',setAside:false};")
sub("    const el=inputs[f.id]; p[f.id]=f.kind==='sel'?el.value:num(el.value);", "    const el=inputs[f.id]; p[f.id]=f.kind==='sel'?el.value:(num(el.value)||0);   // blank counts as 0")
sub("""  let m=num(p.margin); if(m===null) m=20;
  // older bids stored a margin (profit as % of price); show it as the same price added on top of cost
  if(p.pm!=='markup') m=m>=99?300:Math.round(m/(100-m)*1000)/10;
  $('margin').value=m; $('pm').value='markup';""", """  let m=num(p.margin);
  // older bids stored a margin (profit as % of price); show it as the same price added on top of cost
  if(m!==null&&p.pm!=='markup') m=m>=99?300:Math.round(m/(100-m)*1000)/10;
  $('margin').value=m===null?'':m; $('pm').value='markup';""")
sub("""    const s=pick(f.s,model); const sm=box.querySelector('small'); sm.textContent=s; sm.hidden=!s;
  });""", """    const s=pick(f.s,model); const sm=box.querySelector('small'); sm.textContent=s; sm.hidden=!s;
    const d=defOf(f,model); inputs[f.id].placeholder=(d!==''&&Number(d)!==0)?'e.g. '+d:'0';
  });""")
sub('<input type="number" id="margin" min="0" max="300" step="1" value="20" inputmode="decimal">', '<input type="number" id="margin" min="0" max="300" step="1" placeholder="e.g. 20" inputmode="decimal">')
sub('<small>Most businesses add 15% to 30%.</small>', '<small>Most businesses add 15% to 30%. Leave it blank and your price is just your cost.</small>')

# Clear all and Example, at the top of the Bid maker
sub('      <button id="saveBtn" type="button" class="primary">Save bid</button>\n      <button id="newBtn" type="button" class="ghost">New bid</button>',
    '      <button id="saveBtn" type="button" class="primary">Save bid</button>\n      <button id="newBtn" type="button" class="ghost">Clear all</button>\n      <button id="exampleBtn" type="button" class="ghost">See an example</button>')
sub("$('newBtn').addEventListener('click',newBid);", r"""$('newBtn').addEventListener('click',function(){
  const typed=dirty||cur.id||$('bidName').value.trim()||R().some(function(r){ return Object.keys(r).some(function(k){ return k!=='unit'&&k!=='cat'&&k!=='off'&&r[k]!==null&&r[k]!==''; }); });
  if(typed&&!confirm(cur.id?'Clear everything and start a blank bid? Your saved bid stays in Bids.':'Clear everything you typed and start over?')) return;
  resetBid(); $('copyMsg').textContent=''; window.scrollTo({top:0,behavior:'smooth'}); $('bidName').focus();
});
// A filled-in example for the kind of work picked, so people can see how each box is used.
const EXAMPLES={
  supplies:{name:'Example: Office supplies for Smith Dental',rows:[{desc:'Copy paper, case of 10 reams',qty:10,cost:42},{desc:'Toner cartridge',qty:4,cost:68},{desc:'Pens, box of 12',qty:12,cost:6.5}],p:{margin:20,ship:3,drive:40},
    q:{cust:'Maria Lopez',phone:'(714) 555-0123',addr:'123 Main St, Anaheim, CA',scope:'Deliver and unload all items to the front office.'}},
  labor:{name:'Example: Office cleaning, one month',rows:[{title:'Janitor',people:2,hrs:80,wage:20},{title:'Supervisor',people:1,hrs:20,wage:28}],p:{margin:20,fringe:22,oh:12,odc:150,drive:60},
    q:{cust:'Maria Lopez',phone:'(714) 555-0123',addr:'123 Main St, Anaheim, CA',scope:'Nightly cleaning of offices, restrooms and break room, Monday to Friday.'}},
  construction:{name:'Example: Kitchen floor tile',rows:[{desc:'Floor tile (square feet)',cat:'Materials',qty:300,cost:4},{desc:'Installer (hours)',cat:'Labor',qty:24,cost:45},{desc:'Tile saw rental',cat:'Equipment',qty:1,cost:150}],p:{margin:20,burden:20,contPct:5,ohPct:10,fixed:75,drive:100},
    q:{cust:'Maria Lopez',phone:'(714) 555-0123',addr:'123 Main St, Anaheim, CA',scope:'Remove old flooring, prepare the floor, install new tile and grout, clean up.'}},
  freight:{name:'Example: Lumber deliveries to a job site',rows:[{desc:'Lumber yard to job site',trips:6,miles:40,extra:8}],p:{margin:20,fuel:4.75,mpg:7,driver:0.7,maint:0.2,dead:50},
    q:{cust:'Maria Lopez',phone:'(714) 555-0123',addr:'123 Main St, Anaheim, CA',scope:'Six loads of lumber, picked up and delivered as scheduled.'}}
};
$('exampleBtn').addEventListener('click',function(){
  if((dirty||cur.id)&&!confirm('Replace what is on the screen with an example? Anything you have not saved will be lost.')) return;
  const ex=EXAMPLES[model], M=MODELS[model];
  lines[model]=ex.rows.map(function(r){ return Object.assign(M.blank(),r); });
  setParams(Object.assign(defaultsFor(model),ex.p));
  $('bidName').value=ex.name; qSet(ex.q);
  cur={id:null,createdAt:null}; dirty=false; savedAt=null;
  renderTable(); update(); refreshStatus();
  $('copyMsg').textContent='This is an example. Press Clear all to start your own.';
  window.scrollTo({top:0,behavior:'smooth'});
});""")

# no grey hint text that could look like it was typed in for you: every box is simply empty
sub(' placeholder="Example: Smith kitchen"', '')
sub(' placeholder="For example: Half down to start. The rest is due when the job is done."', '')
sub(' placeholder="For example: Tear out old cabinets, install new ones, haul away debris."', '')
sub(' placeholder="e.g. 20"', '')
sub("    const d=defOf(f,model); inputs[f.id].placeholder=(d!==''&&Number(d)!==0)?'e.g. '+d:'0';\n", "")
sub(""" value="'+esc(v)+'" placeholder="'+esc(c.ph||'')+'" """, """ value="'+esc(v)+'" """)
sub("if(el) el.placeholder=L.sugg!==null?L.sugg.toFixed(2):'auto';", "if(el) el.placeholder='';")

# ---------------------------------------------------------------- accounts: Sign in / Create account (optional)
sub('M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/></svg>My business</button>\n  </nav>',
    'M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/></svg>My business</button>\n    <button type="button" class="tab" data-view="account"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg><span class="acLabel">Sign in</span></button>\n  </nav>')
sub('M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/></svg><span>My business</span></button>\n</nav>',
    'M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/></svg><span>My business</span></button>\n  <button type="button" class="tab" data-view="account"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg><span class="acLabel">Sign in</span></button>\n</nav>')
sub("const VIEWS={home:'viewHome',calc:'viewCalc',saved:'viewSaved',biz:'viewBiz'};", "const VIEWS={home:'viewHome',calc:'viewCalc',saved:'viewSaved',biz:'viewBiz',account:'viewAccount'};")
sub("  if(name==='biz') renderBiz();\n", "  if(name==='biz') renderBiz();\n  if(name==='account') renderAccount();\n")
sub('  <footer>\n    <p><a href="/terms">Terms</a>', """  <div id="viewAccount" hidden>
    <div class="viewhead"><div><h1 id="acH">Sign in</h1><p class="lede" id="acLede" style="margin:6px 0 0">Sign in to keep your bids and business info on every phone and computer. It is free.</p></div></div>
    <section class="card bzsimple" id="acOff" hidden><p>Accounts are being set up. You can still use everything. Your bids stay on this device for now.</p></section>
    <section class="card bzsimple" id="acForms">
      <div class="actabs"><button type="button" class="actab on" id="acTabIn">Sign in</button><button type="button" class="actab" id="acTabUp">Create account</button></div>
      <form id="acForm" novalidate>
        <div class="field"><label for="acEmail">Email</label><input type="email" id="acEmail" autocomplete="email" maxlength="254" inputmode="email"></div>
        <div class="field"><label for="acPass">Password</label><input type="password" id="acPass" autocomplete="current-password" maxlength="200"><small id="acPassHint" hidden>At least 8 characters.</small></div>
        <div class="field check"><input type="checkbox" id="acShowPw"><label for="acShowPw">Show password</label></div>
        <div class="btnrow"><button type="submit" class="primary bigbtn" id="acGo">Sign in</button></div>
        <p class="status" id="acMsg" role="status"></p>
        <p><button type="button" class="link" id="acForgot">Forgot your password?</button></p>
      </form>
    </section>
    <section class="card bzsimple" id="acReset" hidden>
      <h2>Choose a new password</h2>
      <div class="field"><label for="acNewPass">New password</label><input type="password" id="acNewPass" autocomplete="new-password" maxlength="200"><small>At least 8 characters.</small></div>
      <div class="btnrow"><button type="button" class="primary" id="acResetGo">Save new password</button></div>
      <p class="status" id="acResetMsg" role="status"></p>
    </section>
    <section class="card bzsimple" id="acIn" hidden>
      <p style="font-size:17px">You are signed in as <b id="acWho"></b>.</p>
      <p class="hint">Your bids and business info are saved to your account. Sign in with this email on any phone or computer to see them.</p>
      <p class="status" id="acSync" role="status"></p>
      <div class="btnrow"><button type="button" class="primary" id="acOut">Sign out</button></div>
      <details class="danger-zone"><summary>Delete my account</summary>
        <p class="hint">This deletes your account and everything saved in it. It cannot be undone.</p>
        <div class="field"><label for="acDelPass">Type your password to confirm</label><input type="password" id="acDelPass" autocomplete="current-password" maxlength="200"></div>
        <div class="btnrow"><button type="button" class="ghost" id="acDel">Delete my account</button></div>
        <p class="status" id="acDelMsg" role="status"></p>
      </details>
    </section>
  </div>

  <footer>
    <p><a href="/terms">Terms</a>""")
sub("@media (max-width:720px){\n  .setupdock{display:none !important}", """.actabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;background:var(--field);padding:5px;border-radius:12px;margin-bottom:6px}
.actab{font-size:16px;font-weight:700;padding:12px;border-radius:9px;border:0;background:transparent;color:var(--muted);box-shadow:none}
.actab.on{background:var(--surface);color:var(--ink);box-shadow:0 1px 3px rgba(15,23,42,.18)}
#acForm .status.err,#acResetMsg.err,#acDelMsg.err{color:var(--bad,#b91c1c)}
@media (max-width:720px){
  .bnav{grid-template-columns:repeat(5,minmax(0,1fr))}
  .setupdock{display:none !important}""")
# every save also goes to the account, a moment later
sub("  try{ localStorage.setItem(STORE_KEY,raw); storeOk=true; }catch(e){ storeOk=false; }\n  return storeOk;", "  try{ localStorage.setItem(STORE_KEY,raw); storeOk=true; }catch(e){ storeOk=false; }\n  try{ acPushSoon(); }catch(e){}\n  return storeOk;")
sub("function bizSave(b){ bizMem=b; let ok=true; try{ localStorage.setItem(BIZ_KEY,JSON.stringify(b)); }catch(e){ ok=false; } try{ updateNavCounts(); }catch(e){} return ok; }",
    "function bizSave(b){ bizMem=b; let ok=true; try{ localStorage.setItem(BIZ_KEY,JSON.stringify(b)); }catch(e){ ok=false; } try{ updateNavCounts(); }catch(e){} try{ acPushSoon(); }catch(e){} return ok; }")
sub("updateNavCounts(); renderHome();\n</script>", r"""updateNavCounts(); renderHome();

// ===== Account: optional sign in, so a person's bids and business info follow them to every device =====
let acct={available:false,email:null,canReset:false}, acMode='in', acTimer=null, acReady=false;
async function acApi(method,url,body){
  const r=await fetch(url,{method:method,credentials:'same-origin',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
  let d={}; try{ d=await r.json(); }catch(e){}
  if(!r.ok){ const er=new Error(d.error||'Something went wrong. Please try again.'); er.status=r.status; throw er; }
  return d;
}
function acNav(){ document.querySelectorAll('.acLabel').forEach(function(el){ el.textContent=acct.email?'Account':'Sign in'; }); }
function acSay(id,msg,bad){ const el=$(id); el.textContent=msg||''; el.classList.toggle('err',Boolean(bad)); }
function acSetMode(m){
  acMode=m; $('acTabIn').classList.toggle('on',m==='in'); $('acTabUp').classList.toggle('on',m==='up');
  $('acH').textContent=m==='in'?'Sign in':'Create account';
  $('acGo').textContent=m==='in'?'Sign in':'Create my account';
  $('acPass').autocomplete=m==='in'?'current-password':'new-password';
  $('acPassHint').hidden=m==='in'; $('acForgot').hidden=m!=='in'||!acct.canReset; acSay('acMsg','');
}
function renderAccount(){
  const resetting=!$('acReset').hidden;
  $('acOff').hidden=acct.available||!acReady; $('acForms').hidden=!acct.available||Boolean(acct.email)||resetting; $('acIn').hidden=!acct.email;
  if(acct.email){ $('acH').textContent='Your account'; $('acLede').textContent='Signed in. Everything you save goes to your account.'; $('acWho').textContent=acct.email; }
  else { $('acLede').textContent='Sign in to keep your bids and business info on every phone and computer. It is free.'; acSetMode(acMode); }
}
function acLocal(){ return {bids:bids,biz:bizLoad()}; }
function acPushSoon(){ if(!acct.email) return; clearTimeout(acTimer); acTimer=setTimeout(acPush,700); }
async function acPush(){
  if(!acct.email) return;
  try{ await acApi('PUT','/api/account/data',acLocal()); acSay('acSync','Saved to your account at '+fmtTime(Date.now())+'.'); }
  catch(e){ if(e.status===401){ acct.email=null; acNav(); renderAccount(); } else acSay('acSync','Could not save to your account just now. Your work is still saved on this device and will be sent again with your next change.',true); }
}
// After signing in: bring the account's saved bids and business info onto this device, keeping anything made here first.
async function acPull(){
  const d=await acApi('GET','/api/account/data'), sv=d.data;
  let changed=false;
  if(sv){
    const byId={}; bids.forEach(function(b){ byId[b.id]=b; });
    (sv.bids||[]).forEach(function(x){ const b=cleanBid(x); if(!b) return; const mine=byId[b.id]; if(!mine||b.updatedAt>mine.updatedAt){ byId[b.id]=b; changed=true; } });
    bids=Object.keys(byId).map(function(k){ return byId[k]; }).sort(function(a,b){ return b.updatedAt-a.updatedAt; });
    const sb=sv.biz?bizNormalize(sv.biz):null;
    if(sb&&sb.company.name){ try{ localStorage.setItem(BIZ_KEY,JSON.stringify(sb)); }catch(e){} bizMem=sb; changed=true; }
    const raw=JSON.stringify(bids); memStore=raw; try{ localStorage.setItem(STORE_KEY,raw); }catch(e){}
  }
  acPush();   // the account now holds everything, including what was made on this device before signing in
  updateNavCounts();
  const v=document.body.dataset.view; if(v==='home') renderHome(); if(v==='saved') renderSaved(); if(v==='biz') renderBiz();
  try{ setupRefresh(); }catch(e){}
  return changed;
}
async function acSignedIn(email){
  acct.email=email; acNav(); $('acPass').value=''; $('acReset').hidden=true; renderAccount();
  try{ await acPull(); acSay('acSync','Your bids and business info are saved to your account.'); }
  catch(e){ acSay('acSync','Signed in, but your saved work could not be loaded just now. Refresh the page to try again.',true); }
}
$('acTabIn').addEventListener('click',function(){ acSetMode('in'); });
$('acTabUp').addEventListener('click',function(){ acSetMode('up'); });
$('acShowPw').addEventListener('change',function(){ $('acPass').type=this.checked?'text':'password'; });
$('acForm').addEventListener('submit',async function(e){
  e.preventDefault();
  const email=$('acEmail').value.trim(), pw=$('acPass').value;
  if(!email||!pw){ acSay('acMsg','Please type your email and a password.',true); return; }
  if(acMode==='up'&&pw.length<8){ acSay('acMsg','Your password needs at least 8 characters.',true); return; }
  $('acGo').disabled=true; acSay('acMsg',acMode==='in'?'Signing in…':'Creating your account…');
  try{ const d=await acApi('POST','/api/account/'+(acMode==='in'?'signin':'signup'),{email:email,password:pw}); acSay('acMsg',''); await acSignedIn(d.email); }
  catch(er){ acSay('acMsg',er.message,true); }
  finally{ $('acGo').disabled=false; }
});
$('acForgot').addEventListener('click',async function(){
  const email=$('acEmail').value.trim();
  if(!email){ acSay('acMsg','Type your email above first, then press Forgot your password.',true); $('acEmail').focus(); return; }
  try{ const d=await acApi('POST','/api/account/forgot',{email:email}); acSay('acMsg',d.message); }catch(er){ acSay('acMsg',er.message,true); }
});
$('acResetGo').addEventListener('click',async function(){
  const pw=$('acNewPass').value, t=(location.hash.match(/reset=([A-Za-z0-9_-]+)/)||[])[1]||'';
  if(pw.length<8){ acSay('acResetMsg','Your password needs at least 8 characters.',true); return; }
  try{ const d=await acApi('POST','/api/account/reset',{token:t,password:pw}); history.replaceState(null,'',location.pathname); $('acNewPass').value=''; await acSignedIn(d.email); acSay('acSync','Your new password is saved. You are signed in.'); }
  catch(er){ acSay('acResetMsg',er.message,true); }
});
$('acOut').addEventListener('click',async function(){
  if(dirty&&!confirm('You have a bid that is not saved. Sign out anyway?')) return;
  clearTimeout(acTimer); try{ await acPush(); }catch(e){}
  try{ await acApi('POST','/api/account/signout',{}); }catch(e){}
  // leave nothing of this person on the device, so the next person starts empty
  try{ Object.keys(localStorage).filter(function(k){ return k.indexOf('bms.')===0; }).forEach(function(k){ localStorage.removeItem(k); }); }catch(e){}
  dirty=false; location.replace('/app');
});
$('acDel').addEventListener('click',async function(){
  if(!confirm('Delete your account and everything saved in it? This cannot be undone.')) return;
  try{ await acApi('POST','/api/account/delete',{password:$('acDelPass').value}); }
  catch(er){ acSay('acDelMsg',er.message,true); return; }
  try{ Object.keys(localStorage).filter(function(k){ return k.indexOf('bms.')===0; }).forEach(function(k){ localStorage.removeItem(k); }); }catch(e){}
  dirty=false; alert('Your account is deleted.'); location.replace('/app');
});
(async function(){
  try{ const d=await acApi('GET','/api/account'); acct.available=d.available; acct.canReset=d.canReset; acct.email=d.email; }catch(e){ acct.available=false; }
  acReady=true; acNav();
  if(/[#&]reset=/.test(location.hash)&&acct.available){ $('acReset').hidden=false; showView('account'); $('acNewPass').focus(); return; }
  if(document.body.dataset.view==='account') renderAccount();
  if(acct.email){ try{ await acPull(); }catch(e){} }
})();
</script>""")

# link previews and search text: free, simple, no old billing words
sub('<meta name="description" content="Bid Margin Scout shows your real profit and margin on government and private bids for supplies, labor, construction and freight, checks public-work rules, and sends customers a professional quote. 7-day free trial.">', '<meta name="description" content="Free bid maker for contractors and small businesses. Type in your costs, see your price and profit, and text or email your customer a clean quote.">')
sub('<meta property="og:description" content="Enter your costs or drop in a screenshot. See real profit, margin and rule checks. 7 days free, then $20 a month.">', '<meta property="og:description" content="Free. Type in your costs, see your price and profit, and send your customer a clean quote in minutes.">')
sub('<meta property="og:title" content="Know if a bid makes money before you submit it, then send a pro quote">', '<meta property="og:title" content="Bid Margin Scout: price the job, send the quote">')

# ---------------------------------------------------------------- texts and emails carry a link to the quote (works on every phone)
sub("""  L.push(o.attached?'Your full quote, with the scope of work and terms, is attached.':'Your full written quote, with the scope of work and terms, is on its way as a PDF.');""",
    """  if(o.link) L.push('See your full quote here:',o.link,'');
  else L.push(o.attached?'Your full quote, with the scope of work and terms, is attached.':'Your full written quote, with the scope of work and terms, is on its way as a PDF.');""")
sub("""  if(o.attached) L.push('','The full quote, with the scope of work and terms, is attached as a PDF.');""",
    """  if(o.link) L.push('','See your full quote, with the scope of work and terms, here:',o.link);
  else if(o.attached) L.push('','The full quote, with the scope of work and terms, is attached as a PDF.');""")
sub("""$('qText').addEventListener('click',async function(){
  const q0=renderQuote(); if(!q0) return;
  let q=q0, f=(qPdf.file&&qPdf.key===qPdfKey(q0))?qPdf.file:null;
  if(!f){ const r=await qMakePdf(); if(!r) return; q=r.q; f=r.f; }
  const note=textMessage(q,{attached:true});""", """// A PDF attached to a text only reaches iPhones (iMessage); Android phones get regular MMS, which drops it.
// So the text carries a short link to the quote instead, which opens on any phone.
let qLink={key:'',url:''};
function fileB64(f){ return new Promise(function(ok,no){ const r=new FileReader(); r.onload=function(){ ok(String(r.result).split(',')[1]||''); }; r.onerror=no; r.readAsDataURL(f); }); }
async function quoteLink(q,f){
  const key=qPdfKey(q); if(qLink.key===key&&qLink.url) return qLink.url;
  const r=await fetch('/api/quote-link',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({pdf:await fileB64(f),company:q.company.name||'',job:q.job||'',total:usd2.format(q.total),until:q.until||''})});
  const d=await r.json().catch(function(){ return {}; });
  if(!r.ok||!d.url) throw new Error(d.error||'no link');
  qLink={key:key,url:d.url}; return d.url;
}
function smsUrl(phone,text){ return 'sms:'+String(phone||'').replace(/[^\\d+]/g,'')+'?&body='+encodeURIComponent(text); }
function qOpenLink(url,label){
  $('qMsg').innerHTML=''; const a=document.createElement('a'); a.href=url; a.className='qopen'; a.textContent=label; $('qMsg').appendChild(a);
}
$('qText').addEventListener('click',async function(){
  const q0=renderQuote(); if(!q0) return;
  let q=q0, f=(qPdf.file&&qPdf.key===qPdfKey(q0))?qPdf.file:null;
  if(!f){ const r=await qMakePdf(); if(!r) return; q=r.q; f=r.f; }
  let link=''; qBusy(true,'Getting your quote ready to text...');
  try{ link=await quoteLink(q,f); }catch(e){ link=''; }
  qBusy(false);
  if(link){
    const url=smsUrl(q.customer.phone,textMessage(q,{link:link}));
    openExternal(url); markSent();
    qOpenLink(url,'Messages did not open? Tap here to text it');
    return;
  }
  const note=textMessage(q,{attached:true});""")
sub("""$('qEmail').addEventListener('click',async function(){
  const q=renderQuote(); if(!q) return; const to=q.customer.email;""", """$('qEmail').addEventListener('click',async function(){
  const q0=renderQuote(); if(!q0) return; const to0=q0.customer.email;
  // with a link, the email needs no attachment: one tap opens it ready to send
  let link=''; const r0=await qMakePdf();
  if(r0){ qBusy(true,'Getting your quote ready to email...'); try{ link=await quoteLink(r0.q,r0.f); }catch(e){ link=''; } qBusy(false); }
  if(link){
    const q1=r0.q, url='mailto:'+(to0.indexOf('@')>0?encodeURIComponent(to0):'')+'?subject='+encodeURIComponent('Quote: '+q1.job+(q1.company.name?' from '+q1.company.name:''))+'&body='+encodeURIComponent(quoteMessage(q1,{link:link}));
    openExternal(url); markSent();
    qOpenLink(url,'Email did not open? Tap here to email it');
    return;
  }
  const q=q0, to=to0;""")
sub(".danger-zone{margin-top:18px;max-width:640px}", ".danger-zone{margin-top:18px;max-width:640px}\n.qopen{display:inline-block;margin-top:6px;font-weight:700;font-size:16px;color:var(--ink);text-decoration:underline}")
sub('<p class="hint" style="margin:10px 0 0">The quote goes as a PDF. Nothing is sent until you press send in your own messages or email.</p>',
    '<p class="hint" style="margin:10px 0 0">Your customer gets a text or email with a link to the quote, which opens on any phone. Nothing is sent until you press send.</p>')

# the dock lives outside the pages
sub('<dialog id="quoteDlg"', '<aside class="setupdock" id="setupDock" aria-label="Get set up" hidden></aside>\n<dialog id="quoteDlg"')

open(H + 'template.html', 'w', encoding='utf-8').write(s)
print('ok', len(s))
