const $=function(id){ return document.getElementById(id); };
const usd0=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
const usd2=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:2});
function esc(s){ return String(s===null||s===undefined?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function pctText(m){ return m===null||m===undefined?'—':(m*100).toFixed(1)+'%'; }

// ===== The four bid types =====
const MODELS={
  supplies:{
    label:'Supplies & printing', sub:'Office and medical supplies, furniture, equipment, printing',
    hint:'Buying goods from a supplier and reselling them. Enter what your supplier charges per unit and the app prices each item.',
    tableHint:'Cost is what your supplier charges per unit. Check each row and remove anything that is not a real line item.',
    totalLabel:'Gross profit', focus:'cost', blank:function(){ return {desc:'',qty:1,unit:'EA',cost:null,bid:null}; },
    cols:[{k:'desc',l:'Item',t:'text',cls:'item'},{k:'qty',l:'Qty',t:'num',cls:'qty'},{k:'unit',l:'Unit',t:'unit',cls:'unit'},
          {k:'cost',l:'Your cost',lab:'Your cost / unit',t:'num',cls:'money',ph:'0.00'},{k:'bid',l:'Your price',lab:'Your price / unit',t:'num',cls:'money',sugg:true,ph:'auto'}],
    total:function(L){ return L.total; },
    scan:function(f){ return {desc:f.desc,qty:f.qty,unit:f.unit,cost:null,bid:null}; },
    scanDone:'Now enter your cost for each one.',
    assume:function(p){ return 'Freight '+gv(p,'ship',0)+'% · supplier '+gv(p,'supDays',0)+' days · buyer '+gv(p,'govDays',0)+' days'; }
  },
  labor:{
    label:'Labor & services', sub:'Cleaning, staffing, IT, engineering, consulting, training',
    hint:'Selling people’s time: janitorial, security, IT support, engineering, staffing, training. Enter each labor category with hours and wage; the app adds payroll costs and overhead.',
    tableHint:'One row per labor category or job title. Hours each is the hours one person works over the whole contract. Leave the bill rate blank to price from your target margin.',
    whole:true,totalLabel:'Line revenue', focus:'wage', blank:function(){ return {title:'',people:1,hrs:null,wage:null,rate:null}; },
    cols:[{k:'title',l:'Labor category',t:'text',cls:'item'},{k:'people',l:'People',t:'num',cls:'qty'},{k:'hrs',l:'Hours each',t:'num',cls:'qty'},
          {k:'wage',l:'Wage $/hr',lab:'Wage per hour',t:'num',cls:'money',ph:'0.00'},{k:'rate',l:'Bill rate $/hr',lab:'Your bill rate per hour',t:'num',cls:'money',sugg:true,ph:'auto'}],
    total:function(L){ return L.rev; },
    scan:function(f){ return {title:f.desc+(f.qty?' ('+f.qty+' '+f.unit+')':''),people:1,hrs:/^HRS?$/.test(f.unit)?f.qty:null,wage:null,rate:null}; },
    scanDone:'Check the hours, then enter the wage for each one.',
    assume:function(p){ return 'Taxes and benefits '+gv(p,'fringe',0)+'% · overhead '+gv(p,'oh',0)+'% · buyer pays in '+gv(p,'govDays',0)+' days'; }
  },
  construction:{
    label:'Construction & trades', sub:'Renovation, electrical, mechanical, elevators, landscaping',
    hint:'Building and trade work. List every cost by type; the app adds contingency, overhead and your markup, and checks bonds and subcontracting limits.',
    tableHint:'One row per cost. Pick the type so materials, labor, equipment and subcontractors are tracked separately. Materials do not count toward the subcontracting limit.',
    whole:true,totalLabel:'Line cost', focus:'cost', blank:function(){ return {desc:'',cat:'Materials',qty:1,unit:'LS',cost:null}; },
    cols:[{k:'desc',l:'Cost item',t:'text',cls:'item'},{k:'cat',l:'Type',t:'cat',cls:'cat'},{k:'qty',l:'Qty',t:'num',cls:'qty'},{k:'unit',l:'Unit',t:'unit',cls:'unit'},
          {k:'cost',l:'Unit cost',lab:'Your cost / unit',t:'num',cls:'money',ph:'0.00'}],
    total:function(L){ return L.total; },
    scan:function(f){ return {desc:f.desc,cat:'Other',qty:f.qty,unit:f.unit,cost:null}; },
    scanDone:'Pick the cost type and enter your unit cost for each one.',
    assume:function(p){ return 'Contingency '+gv(p,'contPct',0)+'% · overhead '+gv(p,'ohPct',0)+'% · buyer pays in '+gv(p,'govDays',0)+' days'; }
  },
  freight:{
    label:'Freight & logistics', sub:'Delivery, hauling, moving, courier, supply chain',
    hint:'Moving goods by truck or van. Enter each route with trips and miles; the app works out fuel, driver pay and upkeep per trip.',
    tableHint:'One row per route or lane. Miles is one way with a load. Empty return miles are added from the deadhead setting below.',
    totalLabel:'Gross profit', focus:'miles', blank:function(){ return {desc:'',trips:1,miles:null,extra:null,price:null}; },
    cols:[{k:'desc',l:'Route or lane',t:'text',cls:'item'},{k:'trips',l:'Trips',t:'num',cls:'qty'},{k:'miles',l:'Miles',lab:'Miles per trip',t:'num',cls:'qty'},
          {k:'extra',l:'Tolls etc.',lab:'Tolls and other per trip',t:'num',cls:'money',ph:'0.00'},{k:'price',l:'Price / trip',lab:'Your price per trip',t:'num',cls:'money',sugg:true,ph:'auto'}],
    total:function(L){ return L.total; },
    scan:function(f){ return {desc:f.desc,trips:f.qty,miles:null,extra:null,price:null}; },
    scanDone:'Now enter the miles for each route.',
    assume:function(p){ return 'Fuel $'+gv(p,'fuel',0).toFixed(2)+'/gal · '+gv(p,'mpg',0)+' mpg · buyer pays in '+gv(p,'govDays',0)+' days'; }
  }
};
const MODEL_KEYS=['supplies','labor','construction','freight'];

// ===== Setting fields (generated) =====
// d: default (number or per-model object). l / s: label and small text (string or per-model object).
const FIELDS=[
  {g:'setup',id:'ctype',kind:'sel',m:['construction'],l:'Kind of construction',opts:[['general','General construction'],['specialty','Specialty trade (one trade, such as electrical)']],d:'general'},
  {g:'setup',id:'subPct',m:['supplies'],l:'Share you would subcontract (%)',s:'Resellers usually pass most of the work to a supplier.',d:100,step:1},
  {g:'setup',id:'hauled',m:['freight'],l:'Share hauled by other carriers (%)',s:'Counts toward the subcontracting limit on a set-aside.',d:0,step:1},
  {g:'assume',id:'ship',m:['supplies'],l:'Freight and handling (% of cost)',d:3,step:0.5},
  {g:'assume',id:'fringe',m:['labor'],l:'Payroll taxes and benefits (% of wages)',s:'Employer taxes, workers comp and benefits.',d:22,step:0.5},
  {g:'assume',id:'hw',m:['labor'],l:'Health and welfare ($ per hour worked)',s:'The fixed rate a wage determination may require. Leave at 0 if none.',d:0,step:0.01},
  {g:'assume',id:'oh',m:['labor'],l:'Overhead (% of labor cost)',s:'Management, insurance, vehicles, office.',d:12,step:0.5},
  {g:'assume',id:'odc',m:['labor'],l:'Materials and other direct costs ($)',s:'Supplies, equipment, travel for the whole contract.',d:0,step:50},
  {g:'assume',id:'subs',m:['labor'],l:'Subcontractor cost ($)',s:'Work you pay other firms to do.',d:0,step:50},
  {g:'assume',id:'wdMin',m:['labor'],l:'Minimum wage from the wage determination ($/hr)',s:'Optional. Rows paid less than this are flagged.',d:'',step:0.01,opt:true},
  {g:'assume',id:'contPct',m:['construction'],l:'Contingency (% of direct cost)',s:'Cushion for surprises and change orders.',d:5,step:0.5},
  {g:'assume',id:'ohPct',m:['construction'],l:'Overhead (% of cost)',s:'Office, insurance, supervision.',d:10,step:0.5},
  {g:'assume',id:'retPct',m:['construction'],l:'Retainage held back (%)',s:'Part of each payment the buyer keeps until the job is done.',d:0,step:1},
  {g:'assume',id:'retDays',m:['construction'],l:'Days retainage is held',d:60,step:5},
  {g:'assume',id:'fuel',m:['freight'],l:'Fuel price ($ per gallon)',d:4,step:0.05},
  {g:'assume',id:'mpg',m:['freight'],l:'Miles per gallon',d:6.5,step:0.1},
  {g:'assume',id:'driver',m:['freight'],l:'Driver pay ($ per mile)',s:'Or use pay per hour divided by average mph.',d:0.65,step:0.01},
  {g:'assume',id:'maint',m:['freight'],l:'Maintenance and tires ($ per mile)',d:0.2,step:0.01},
  {g:'assume',id:'dead',m:['freight'],l:'Empty return miles (% added)',s:'Deadhead: driving back without a load.',d:10,step:1},
  {g:'assume',id:'override',m:['labor','construction'],l:'Your bid total ($)',s:'Optional. Leave blank to price from your target margin.',d:'',step:100,opt:true},
  {g:'assume',id:'months',m:['labor','construction','freight'],l:{labor:'Contract length (months)',construction:'Project length (months)',freight:'Contract length (months)'},s:'Used to estimate how much cash you tie up.',d:{labor:12,construction:6,freight:12},step:1,shared:true},
  {g:'assume',id:'supDays',m:MODEL_KEYS,l:{supplies:'Supplier payment terms (days)',def:'Days until you pay your costs'},s:{supplies:'Net 30 means you pay them 30 days after delivery.',labor:'Payroll usually runs every one to two weeks.',construction:'Suppliers and crews are often paid in 30 days.',freight:'Drivers and fuel are paid right away.'},d:{supplies:30,labor:14,construction:30,freight:14},step:1,shared:true},
  {g:'assume',id:'govDays',m:MODEL_KEYS,l:'Buyer pays you after (days)',d:45,step:1},
  {g:'assume',id:'apr',m:MODEL_KEYS,l:'Cost of borrowing (% a year)',s:'Charged on cash you front while waiting.',d:10,step:0.5},
  {g:'assume',id:'bond',m:MODEL_KEYS,l:'Bond premium (% of bid)',s:'Ask a surety for a quote on construction.',d:0,step:0.1},
  {g:'assume',id:'fixed',m:MODEL_KEYS,l:'Fixed costs for this bid ($)',s:'Insurance, admin time, filing.',d:150,step:10}
];
function pick(v,m){ if(v===undefined||v===null) return ''; if(typeof v==='object') return v[m]!==undefined?v[m]:(v.def!==undefined?v.def:''); return v; }
function defOf(f,m){ return pick(f.d,m); }
const inputs={};
function buildFields(){
  const mk=function(f){
    let ctl;
    if(f.kind==='sel') ctl='<select id="'+f.id+'">'+f.opts.map(function(o){ return '<option value="'+o[0]+'">'+esc(o[1])+'</option>'; }).join('')+'</select>';
    else ctl='<input type="number" id="'+f.id+'" min="0" step="'+(f.step||1)+'" inputmode="decimal">';
    return '<div class="field" data-fid="'+f.id+'"><label for="'+f.id+'"></label>'+ctl+'<small></small></div>';
  };
  $('setupExtra').innerHTML=FIELDS.filter(function(f){ return f.g==='setup'; }).map(mk).join('');
  $('assume').innerHTML=FIELDS.filter(function(f){ return f.g==='assume'; }).map(mk).join('');
  FIELDS.forEach(function(f){ inputs[f.id]=$(f.id); });
}
function applyFieldLabels(){
  FIELDS.forEach(function(f){
    const box=inputs[f.id].closest('.field'), on=f.m.indexOf(model)>=0;
    box.hidden=!on; if(!on) return;
    box.querySelector('label').textContent=pick(f.l,model);
    const s=pick(f.s,model); const sm=box.querySelector('small'); sm.textContent=s; sm.hidden=!s;
  });
}
function defaultsFor(m){
  const p={margin:15,buyer:'federal',setAside:false};
  FIELDS.forEach(function(f){ const v=defOf(f,m); p[f.id]=(v===''?(f.opt?null:''):v); });
  return p;
}
function params(){
  const mv=num($('margin').value);
  const p={margin:clamp(mv===null?15:mv,0,90),buyer:$('buyer').value,setAside:$('setAside').checked};
  FIELDS.forEach(function(f){ const el=inputs[f.id]; p[f.id]=f.kind==='sel'?el.value:num(el.value); });
  return p;
}
function setParams(p){
  const m=num(p.margin); $('margin').value=m===null?15:m; $('marginRange').value=Math.min(50,m===null?15:m);
  $('buyer').value=p.buyer==='local'?'local':'federal'; $('setAside').checked=p.setAside===true;
  FIELDS.forEach(function(f){ const v=p[f.id]; inputs[f.id].value=(v===null||v===undefined)?'':v; });
}

// ===== Samples (so every bid type shows how it works) =====
const EXAMPLE_TEXT=[
 '0001 Copy paper, 8.5x11, 20 lb, white, 10 reams per case   400 CS',
 '0002 Nitrile exam gloves, medium, 100 per box   250 BX',
 '0003 Hand sanitizer, 1 gallon refill   120 EA',
 '0004 Trash liners, 40x46, 1.5 mil, case of 100   150 CS',
 '0005 Dry erase markers, assorted, 12 pack   300 PK',
 'Page 2 of 4',
 'Delivery to all district campuses within 14 days of order'
].join('\n');
const EXAMPLE_COSTS=[34.20,8.90,14.75,17.40,5.60];
function supplySample(){ const r=parseLines(EXAMPLE_TEXT).rows; r.forEach(function(x,i){ if(EXAMPLE_COSTS[i]!==undefined) x.cost=EXAMPLE_COSTS[i]; }); return r; }
const SAMPLES={
  supplies:{name:'Sample: school district office supplies',params:{},rows:supplySample},
  labor:{name:'Sample: federal building janitorial, 12 months',params:{odc:6000,fixed:1200,setAside:true,subs:0},rows:function(){ return [
    {title:'Janitor',people:3,hrs:2080,wage:16.5,rate:null},
    {title:'Lead janitor',people:1,hrs:2080,wage:19,rate:null},
    {title:'Floor technician, part time',people:1,hrs:520,wage:18,rate:null}]; }},
  construction:{name:'Sample: restroom renovation',params:{bond:1.5,fixed:600,months:3},rows:function(){ return [
    {desc:'Tile, backer board and finishes',cat:'Materials',qty:1,unit:'LS',cost:9800},
    {desc:'Plumbing fixtures',cat:'Materials',qty:6,unit:'EA',cost:640},
    {desc:'Demolition crew',cat:'Labor',qty:120,unit:'HR',cost:42},
    {desc:'Carpentry and tile crew',cat:'Labor',qty:260,unit:'HR',cost:46},
    {desc:'Lift and tool rental',cat:'Equipment',qty:1,unit:'LS',cost:1200},
    {desc:'Plumbing subcontractor',cat:'Subcontractor',qty:1,unit:'LS',cost:7500},
    {desc:'Dumpster and permits',cat:'Other',qty:1,unit:'LS',cost:1150}]; }},
  freight:{name:'Sample: base supply deliveries, 12 months',params:{fixed:2400,hauled:0},rows:function(){ return [
    {desc:'Warehouse to Base A',trips:120,miles:85,extra:12,price:null},
    {desc:'Depot to Base B',trips:48,miles:210,extra:25,price:null},
    {desc:'Return pickups, local',trips:60,miles:40,extra:0,price:null}]; }}
};

// ===== State =====
let model='supplies';
const lines={supplies:[],labor:[],construction:[],freight:[]};
let isExample=true, dirty=false, lastN=null, lastP=null;
function R(){ return lines[model]; }
function touch(){ dirty=true; refreshStatus(); }
function showBanner(){
  $('exampleBanner').style.display=isExample?'flex':'none';
  $('exampleText').textContent='A sample '+MODELS[model].label.toLowerCase()+' bid is loaded so you can see how this works.';
}
function loadSample(m){
  const S=SAMPLES[m];
  lines[m]=S.rows();
  setParams(Object.assign(defaultsFor(m),S.params));
  $('bidName').value=S.name; $('bidNotes').value='';
  if(m==='supplies') $('paste').value=EXAMPLE_TEXT;
  $('skipNote').textContent='';
  isExample=true;
}
function setModel(m,opt){
  opt=opt||{};
  if(!MODELS[m]) m='supplies';
  const prev=model;
  if(!opt.load){
    // keep shared settings sensible when moving between types
    FIELDS.forEach(function(f){ if(f.shared&&String(inputs[f.id].value)===String(defOf(f,prev))) inputs[f.id].value=defOf(f,m); });
  }
  model=m;
  if(!opt.load&&isExample) loadSample(m);
  if(!opt.load&&!isExample&&m!==prev){ if(!dirty) touch(); else refreshStatus(); }
  const M=MODELS[m];
  $('models').querySelectorAll('[data-model]').forEach(function(b){ b.setAttribute('aria-checked',b.dataset.model===m?'true':'false'); b.tabIndex=b.dataset.model===m?0:-1; });
  $('modelHint').textContent=M.hint; $('tableHint').textContent=M.tableHint;
  $('textDetails').style.display=m==='supplies'?'':'none';
  $('marginNote').textContent=m==='construction'?'Your markup on cost. Used for the suggested bid total when you leave "Your bid total" blank.':(m==='labor'?'Used to price any labor row where the bill rate is left blank.':'Used to price any row where your price is left blank.');
  $('assumeHint').textContent=m==='supplies'?'':'These are starting estimates. Replace them with your own numbers.';
  applyFieldLabels(); showBanner(); renderTable(); update();
}
function buildModelButtons(){
  $('models').innerHTML=MODEL_KEYS.map(function(k){
    return '<button type="button" role="radio" class="mbtn" data-model="'+k+'" aria-checked="false"><b>'+esc(MODELS[k].label)+'</b><span>'+esc(MODELS[k].sub)+'</span></button>';
  }).join('');
}

// ===== Rows table =====
function renderTable(){
  const M=MODELS[model], rs=R();
  $('thead').innerHTML='<tr><th>#</th>'+M.cols.map(function(c){ return '<th>'+esc(c.l)+'</th>'; }).join('')+'<th style="text-align:right">'+esc(M.totalLabel)+'</th><th></th></tr>';
  const tb=$('rows'); tb.innerHTML='';
  rs.forEach(function(r,i){
    const tr=document.createElement('tr'); tr.dataset.i=i;
    let h='<td class="idx">'+(i+1)+'</td>';
    M.cols.forEach(function(c,ci){
      const id='f'+ci+'_'+i, v=r[c.k], aria=c.l+', row '+(i+1);
      let ctl;
      if(c.t==='cat') ctl='<select class="in" id="'+id+'" data-k="'+c.k+'" aria-label="'+esc(aria)+'">'+CONS_CATS.map(function(x){ return '<option'+(x===v?' selected':'')+'>'+x+'</option>'; }).join('')+'</select>';
      else if(c.t==='num') ctl='<input type="number" class="in" id="'+id+'" data-k="'+c.k+'" min="0" step="any" inputmode="decimal" value="'+esc(v)+'" placeholder="'+esc(c.ph||'')+'" aria-label="'+esc(aria)+'">';
      else ctl='<input type="text" class="in" id="'+id+'" data-k="'+c.k+'" value="'+esc(v)+'" aria-label="'+esc(aria)+'">';
      h+='<td class="'+c.cls+'" data-label="'+esc(c.lab||c.l)+'">'+ctl+'</td>';
    });
    h+='<td class="gross" data-label="'+esc(M.totalLabel)+'">—</td><td class="x"><button type="button" class="del" data-del="'+i+'" aria-label="Remove row '+(i+1)+'">×</button></td>';
    tr.innerHTML=h; tb.appendChild(tr);
  });
  $('emptyRows').style.display=rs.length?'none':'block';
}

function update(){
  const p=params(), M=MODELS[model], rs=R();
  const N=computeBid(model,rs,p); lastN=N; lastP=p;
  const trs=$('rows').querySelectorAll('tr');
  N.lines.forEach(function(L,i){
    const tr=trs[i]; if(!tr) return;
    M.cols.forEach(function(c){ if(c.sugg){ const el=tr.querySelector('[data-k="'+c.k+'"]'); if(el) el.placeholder=L.sugg!==null?L.sugg.toFixed(2):'auto'; } });
    tr.querySelector('.gross').textContent=L.ok?(M.whole?usd0:usd2).format(M.total(L)):'—';
  });
  $('assumeSum').textContent=M.assume(p);

  const has=N.priced, v=has?verdict(N.margin):null, st=$('stamp'), level=v?v.level:'none';
  st.className='stamp '+level+(level!==lastLevel&&v?' hit':'');
  st.textContent=v?v.text:'Enter costs'; lastLevel=level;
  $('priced').textContent=has?N.pricedCount+' of '+rs.length+' rows priced':'';
  $('bigProfit').textContent=has?usd0.format(N.profit):'—';
  $('bigMargin').textContent=has?pctText(N.margin):'—';
  const money=function(n,neg){ return (neg?'− ':'')+usd0.format(Math.abs(n)); };
  $('ledger').innerHTML=has
    ? [['Bid total',money(N.rev)]].concat(N.items.map(function(i){ return [i.label,money(i.amt,true)]; }))
        .map(function(r){ return '<div><span>'+esc(r[0])+'</span><i></i><span>'+r[1]+'</span></div>'; }).join('')+
      '<div class="total"><span>Profit</span><i></i><span>'+usd0.format(N.profit)+'</span></div>'
    : '<div><span class="hint" style="font-family:var(--body)">Add your costs to at least one row and the sheet fills in.</span></div>';
  const gap=N.gap, fixed=gv(p,'fixed',0);
  $('cashNote').textContent=has?(N.cash>fixed+1?'You front about '+usd0.format(N.cash)+' before the buyer pays'+(gap>0?', for roughly '+gap+' days of costs.':'.'):'Your payment timing covers the wait, so you front almost no cash.'):'';
  $('barText').textContent=has?'Profit '+usd0.format(N.profit)+' · '+pctText(N.margin):'Enter your costs';

  const ck=checkRules(model,p,N,rs), items=[];
  const label={ok:'OK',warn:'Check',bad:'Problem',info:'Note'};
  [ck.sub,ck.bond].forEach(function(c){ if(c) items.push(c); });
  const wf=wageFlags(model,p,rs); if(wf) items.push(wf);
  ck.extra.forEach(function(c){ items.push(c); });
  if(N.missing>0) items.push({level:'info',text:N.missing+' row'+(N.missing===1?' is':'s are')+' missing a number and '+(N.missing===1?'is':'are')+' left out.'});
  if(has&&model==='labor'&&N.avgRate) items.push({level:'info',text:'Your average billing rate works out to about '+usd2.format(N.avgRate)+' an hour across '+Math.round(N.hours).toLocaleString('en-US')+' hours.'});
  if(has&&model==='construction'&&num(p.override)!==null&&num(p.override)>0) items.push({level:'info',text:'At your target margin the suggested bid total is '+usd0.format(N.suggRev)+'.'});
  if(has&&gap>0&&model!=='supplies') items.push({level:'info',text:'You pay your costs about '+gap+' days before the buyer pays you. Faster buyer payment or longer supplier terms cut the cash you front.'});
  if(has&&gap>0&&model==='supplies') items.push({level:'info',text:'You pay your supplier '+gap+' days before the buyer pays you. Longer supplier terms cut the cash you front.'});
  $('flags').innerHTML=items.map(function(c){ return '<li><span class="pill '+c.level+'">'+label[c.level]+'</span><span>'+esc(c.text)+'</span></li>'; }).join('');
  return N;
}
let lastLevel='';
