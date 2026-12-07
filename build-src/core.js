// ==CORE START==
const UNITS='EA|EACH|BX|BOX|CS|CASE|PK|PKG|PACK|RM|REAM|GAL|LB|LBS|FT|HR|HRS|MO|MONTH|YR|LOT|SET|PR|PAIR|DZ|BT|CT|SF|SY|LF|JB|UNIT|UNITS|TON|CY';
function num(v){ if(v===null||v===undefined||v==='') return null; const n=parseFloat(String(v).replace(/[$,\s]/g,'')); return Number.isFinite(n)?n:null; }
function round2(n){ return Math.round(n*100)/100; }
function clamp(n,a,b){ return Math.min(b,Math.max(a,n)); }

function parseLines(text){
  const rows=[], skipped=[];
  const re=new RegExp('(\\d[\\d,]*(?:\\.\\d+)?)\\s*('+UNITS+')\\b','gi');
  for(const raw of String(text).split(/\r?\n/)){
    const line=raw.trim(); if(!line) continue;
    if(/[|\t]/.test(line)){
      const p=line.split(/[|\t]/).map(s=>s.trim());
      const q=num(p[1]);
      if(p[0] && q!==null){ rows.push({desc:p[0],qty:q,unit:(p[2]||'EA').toUpperCase(),cost:num(p[3]),bid:num(p[4])}); continue; }
    }
    let m,last=null; re.lastIndex=0;
    while((m=re.exec(line))) last=m;
    if(!last){ skipped.push(line); continue; }
    let desc=(line.slice(0,last.index)+' '+line.slice(last.index+last[0].length)).trim();
    desc=desc.replace(/^(?:item\s*|clin\s*)?\d{1,5}[.)\-:]?\s+/i,'').replace(/[\s,;:\-]+$/,'').replace(/\s{2,}/g,' ');
    if(!desc) desc='Line item';
    rows.push({desc:desc,qty:num(last[1]),unit:last[2].toUpperCase(),cost:null,bid:null});
  }
  return {rows:rows,skipped:skipped};
}

function verdict(margin){
  if(margin===null||margin===undefined) return null;
  if(margin>=0.10) return {level:'good',text:'Worth bidding'};
  if(margin>=0.05) return {level:'warn',text:'Thin margin'};
  return {level:'bad',text:'Reprice or skip'};
}

// ---- shared helpers ----
// Price from cost: target margin (profit as % of price) or target markup (% added to cost)
function upOf(c,p){ const x=gv(p,'margin',15); return p.pm==='markup'?c*(1+clamp(x,0,300)/100):c/(1-clamp(x,0,90)/100); }
function gv(p,k,d){ const n=num(p[k]); return n===null?d:Math.max(0,n); }
function gapDays(p){ return Math.max(0,gv(p,'govDays',45)-gv(p,'supDays',30)); }
function monthsOf(p){ return Math.max(1,gv(p,'months',12)); }
function finish(model,p,rev,items,cashCosts,priced,pricedCount,missing,lines,extra){
  // change orders and allowances apply to every bid type
  const coAmt=priced?gv(p,'coAmt',0):0, coCost=priced?gv(p,'coCost',0):0, allow=priced?gv(p,'allow',0):0;
  rev=rev+coAmt+allow;
  // allIn: the price also covers the one-off "other costs" for the job, with the same percent added on top
  if(p.allIn&&priced){ const fx=gv(p,'fixed',0); if(fx>0) rev+=upOf(fx,p); }
  // drive time: a flat amount the owner charges. It goes on the price exactly as typed (no percent on top).
  const drive=(priced&&model!=='freight')?gv(p,'drive',0):0;
  rev+=drive;
  items=items.concat([{label:'Drive time',amt:drive},{label:'Change order costs',amt:coCost},{label:'Allowance items (at cost)',amt:allow}]);
  const live=items.filter(function(i){ return i.amt>0.004; });
  const cost=items.reduce(function(s,i){ return s+i.amt; },0);
  const profit=rev-cost;
  const gap=gapDays(p);
  const fixed=gv(p,'fixed',0);
  let cash=0;
  if(priced){
    if(model==='supplies') cash=(gap>0?cashCosts:0)+fixed;
    else cash=Math.min(cashCosts,cashCosts/monthsOf(p)*(gap/30))+fixed;
  }
  const out={model:model,drive:drive,rev:rev,items:live,cost:cost,profit:profit,margin:rev>0?profit/rev:null,markup:cost>0?profit/cost:null,breakEven:cost,coAmt:coAmt,allow:allow,cash:cash,priced:priced,pricedCount:pricedCount,missing:missing,lines:lines,gap:gap,subPct:0,mats:0};
  if(extra) for(const k in extra) out[k]=extra[k];
  return out;
}

// ---- 1. Supplies and printing: priced per unit ----
function computeSupplies(rows,p){
  let rev=0,cost=0,priced=0,missing=0; const lines=[];
  const m=clamp(gv(p,'margin',15),0,90)/100;
  for(const r of rows){
    if(r.off){ lines.push({ok:false,sugg:null,off:true}); continue; }
    const c=num(r.cost), q=(num(r.qty)===null&&c!==null)?1:num(r.qty);
    if(c===null||c<0||q===null||!(q>0)){ missing++; lines.push({ok:false,sugg:null}); continue; }
    const sugg=round2(upOf(c,p));
    const b=num(r.bid), price=b!==null?b:sugg;
    lines.push({ok:true,sugg:sugg,rev:q*price,cost:q*c,total:q*price-q*c});
    rev+=q*price; cost+=q*c; priced++;
  }
  const gap=gapDays(p);
  const ship=cost*gv(p,'ship',0)/100;
  const fin=cost*(gv(p,'apr',0)/100)*gap/365;
  const bond=rev*gv(p,'bond',0)/100;
  const fixed=priced>0?gv(p,'fixed',0):0;
  if(p.allIn&&priced>0&&ship>0) rev+=upOf(ship,p);   // shipping is priced in too
  return finish('supplies',p,rev,[
    {label:'Goods',amt:cost},{label:'Shipping',amt:ship},{label:'Financing while you wait',amt:fin},
    {label:'Bond premium',amt:bond},{label:'Other costs',amt:fixed}
  ],cost+ship,priced>0,priced,missing,lines);
}

// ---- 2. Labor and services: hours x wage, loaded with fringe and overhead ----
function computeLabor(rows,p){
  const m=clamp(gv(p,'margin',15),0,90)/100, fr=gv(p,'fringe',0)/100, hw=gv(p,'hw',0), oh=gv(p,'oh',0)/100;
  let hours=0,wages=0,fringe=0,hwTot=0,ohTot=0,laborRev=0,priced=0,missing=0; const lines=[];
  for(const r of rows){
    if(r.off){ lines.push({ok:false,sugg:null,off:true}); continue; }
    const hr=num(r.hrs), w=num(r.wage), n=(num(r.people)===null&&(hr!==null||w!==null))?1:num(r.people);
    if(n===null||hr===null||w===null||w<0||!(n*hr>0)){ missing++; lines.push({ok:false,sugg:null}); continue; }
    const h=n*hr, wd=h*w, f=wd*fr, hwc=h*hw, o=(wd+f+hwc)*oh;
    const perHr=(w*(1+fr)+hw)*(1+oh);
    const sugg=round2(upOf(perHr,p));
    const rt=num(r.rate), price=rt!==null?rt:sugg;
    hours+=h; wages+=wd; fringe+=f; hwTot+=hwc; ohTot+=o; laborRev+=h*price; priced++;
    lines.push({ok:true,sugg:sugg,rev:h*price,cost:wd+f+hwc+o,total:h*price,hours:h,wage:w});
  }
  const odc=gv(p,'odc',0), subs=gv(p,'subs',0);
  const any=priced>0||odc>0||subs>0;
  const pass=upOf(odc+subs,p);
  const ovr=num(p.override);
  const rev=!any?0:(ovr!==null&&ovr>0?ovr:laborRev+pass);
  const cashCosts=wages+fringe+hwTot+odc+subs;
  const fin=cashCosts*(gv(p,'apr',0)/100)*gapDays(p)/365;
  const bond=rev*gv(p,'bond',0)/100;
  const fixed=any?gv(p,'fixed',0):0;
  const out=finish('labor',p,rev,[
    {label:'Wages',amt:wages},{label:'Taxes and benefits',amt:fringe+hwTot},{label:'Overhead',amt:ohTot},
    {label:'Other direct costs',amt:odc},{label:'Subcontractors',amt:subs},
    {label:'Financing while you wait',amt:fin},{label:'Bond premium',amt:bond},{label:'Other costs',amt:fixed}
  ],cashCosts,any,priced,missing,lines,{hours:hours});
  out.subPct=rev>0?subs/rev*100:0;
  out.avgRate=hours>0&&rev>0?(rev-upOf(odc+subs,p))/hours:null;
  return out;
}

// ---- 3. Construction and trades: cost build-up with markup ----
const CONS_CATS=['Materials','Labor','Equipment','Subcontractor','Permits and fees','Other'];
function computeConstruction(rows,p){
  const m=clamp(gv(p,'margin',15),0,90)/100;
  const by={Materials:0,Labor:0,Equipment:0,Subcontractor:0,'Permits and fees':0,Other:0};
  let priced=0,missing=0; const lines=[];
  for(const r of rows){
    if(r.off){ lines.push({ok:false,sugg:null,off:true}); continue; }
    const c=num(r.cost), q=(num(r.qty)===null&&c!==null)?1:num(r.qty);
    if(q===null||c===null||c<0||!(q>0)){ missing++; lines.push({ok:false,sugg:null}); continue; }
    const cat=by[r.cat]!==undefined?r.cat:'Other';
    by[cat]+=q*c; priced++;
    lines.push({ok:true,sugg:null,cost:q*c,total:q*c});
  }
  const burden=by.Labor*gv(p,'burden',0)/100;
  const waste=by.Materials*gv(p,'waste',0)/100, salesTax=(by.Materials+waste)*gv(p,'tax',0)/100;
  const direct=by.Materials+by.Labor+by.Equipment+by.Subcontractor+by['Permits and fees']+by.Other+burden+waste+salesTax;
  const cont=direct*gv(p,'contPct',0)/100;
  const ohAmt=(direct+cont)*gv(p,'ohPct',0)/100;
  const sugg=direct>0?upOf(direct+cont+ohAmt,p):0;
  const ovr=num(p.override);
  const rev=direct>0?(ovr!==null&&ovr>0?ovr:sugg):0;
  const apr=gv(p,'apr',0)/100;
  const fin=direct*apr*gapDays(p)/365 + rev*gv(p,'retPct',0)/100*apr*gv(p,'retDays',0)/365;
  const bond=rev*gv(p,'bond',0)/100;
  const fixed=direct>0?gv(p,'fixed',0):0;
  const out=finish('construction',p,rev,[
    {label:'Materials',amt:by.Materials},{label:'Material waste',amt:waste},{label:'Sales tax on materials',amt:salesTax},{label:'Labor',amt:by.Labor},{label:'Labor burden',amt:burden},{label:'Equipment',amt:by.Equipment},
    {label:'Subcontractors',amt:by.Subcontractor},{label:'Permits and fees',amt:by['Permits and fees']},{label:'Other direct',amt:by.Other},
    {label:'Contingency',amt:cont},{label:'Overhead',amt:ohAmt},
    {label:'Financing and retainage',amt:fin},{label:'Bond premium',amt:bond},{label:'Other costs',amt:fixed}
  ],direct,direct>0,priced,missing,lines,{suggRev:sugg,mats:by.Materials});
  const base=rev-by.Materials;
  out.subPct=base>0?by.Subcontractor/base*100:0;
  return out;
}

// ---- 4. Freight and logistics: per trip, from miles and running costs ----
function computeFreight(rows,p){
  const m=clamp(gv(p,'margin',15),0,90)/100;
  const mpg=gv(p,'mpg',6.5), fuelPpm=mpg>0?gv(p,'fuel',0)/mpg:0, drv=gv(p,'driver',0), mnt=gv(p,'maint',0), dead=gv(p,'dead',0)/100;
  let rev=0,fuel=0,driver=0,maint=0,extra=0,priced=0,missing=0; const lines=[];
  for(const r of rows){
    if(r.off){ lines.push({ok:false,sugg:null,off:true}); continue; }
    const mi=num(r.miles), t=(num(r.trips)===null&&mi!==null)?1:num(r.trips);
    if(t===null||mi===null||!(t>0)||!(mi>0)){ missing++; lines.push({ok:false,sugg:null}); continue; }
    const all=mi*(1+dead), ex=num(r.extra)||0;
    const costTrip=all*(fuelPpm+drv+mnt)+ex;
    const sugg=round2(upOf(costTrip,p));
    const pr=num(r.price), price=pr!==null?pr:sugg;
    fuel+=t*all*fuelPpm; driver+=t*all*drv; maint+=t*all*mnt; extra+=t*ex; rev+=t*price; priced++;
    lines.push({ok:true,sugg:sugg,rev:t*price,cost:t*costTrip,total:t*price-t*costTrip});
  }
  const cashCosts=fuel+driver+maint+extra;
  const fin=cashCosts*(gv(p,'apr',0)/100)*gapDays(p)/365;
  const bond=rev*gv(p,'bond',0)/100;
  const fixed=priced>0?gv(p,'fixed',0):0;
  return finish('freight',p,rev,[
    {label:'Fuel',amt:fuel},{label:'Driver pay',amt:driver},{label:'Maintenance, tires',amt:maint},
    {label:'Tolls and trip costs',amt:extra},{label:'Financing while you wait',amt:fin},
    {label:'Bond premium',amt:bond},{label:'Other costs',amt:fixed}
  ],cashCosts,priced>0,priced,missing,lines);
}

function computeBid(model,rows,p){
  if(model==='labor') return computeLabor(rows,p);
  if(model==='construction') return computeConstruction(rows,p);
  if(model==='freight') return computeFreight(rows,p);
  return computeSupplies(rows,p);
}

// ---- Rule checks (FAR 52.219-14, 13 CFR 125.6, FAR 28.102) ----
// Federal small-business set-asides: the most you may pay firms that are not similarly situated.
const SUB_LIMITS={services:50,supplies:50,'construction-general':85,'construction-specialty':75};
function ruleType(model,p){
  if(model==='construction') return p.ctype==='specialty'?'construction-specialty':'construction-general';
  return model==='supplies'?'supplies':'services';
}
function checkRules(model,p,N,rows){
  const out={sub:null,bond:null,extra:[]};
  const type=ruleType(model,p), isCons=model==='construction';
  const rev=N?N.rev:0;
  if(p.buyer==='private'){
    out.sub={level:'info',text:'Private job: no government subcontracting caps apply. Your contract with the customer decides who may do what.'};
    if(isCons) out.bond={level:'info',text:'Get a signed contract and a deposit before you order materials. Check your state licensing, permit and lien-waiver rules.'};
    out.extra.push({level:'info',text:'Put every change order in writing and get it signed before you do the extra work.'});
    return out;
  }
  if(p.buyer==='local'){
    out.sub={level:'info',text:'State, county and city rules vary. Read the solicitation for any limit on subcontracting or any required self-performance.'};
    if(isCons) out.bond={level:'info',text:'Many states require bid, performance and payment bonds on public construction. Check the threshold in the solicitation.'};
    out.extra.push({level:'info',text:'Public jobs often carry prevailing-wage rules. Check the solicitation for the wage rates you must pay.'});
    return out;
  }
  let sp=model==='freight'?gv(p,'hauled',0):(model==='supplies'?gv(p,'subPct',0):(N?N.subPct:0));
  sp=Math.round(sp*10)/10;
  if(!p.setAside){
    out.sub={level:'ok',text:'No federal subcontracting cap applies when the contract is not a set-aside. Still read the clauses for other limits.'};
  } else if(model==='supplies'){
    out.sub={level:'warn',text:'On a small-business set-aside for supplies, a reseller generally must supply products made by a small manufacturer (nonmanufacturer rule). Otherwise you may pay firms that are not similarly situated at most 50% of the amount the government pays, excluding materials. Confirm which applies, or ask for a waiver.'};
  } else {
    const limit=SUB_LIMITS[type];
    const basis=isCons?'the amount the government pays you, excluding materials':'the amount the government pays you';
    const mine=model==='freight'?'You plan to haul '+(100-sp)+'% with your own trucks.':'Your subcontracting is about '+sp+'% of the bid'+(isCons?' (excluding materials)':'')+'.';
    if(sp>limit) out.sub={level:'bad',text:'Over the limit. On a set-aside you may pay firms that are not similarly situated at most '+limit+'% of '+basis+'. '+mine+' Lower the subcontracted share or the bid is at risk.'};
    else if(sp>limit*0.8) out.sub={level:'warn',text:'Close to the '+limit+'% cap on subcontracting. '+mine+' Leave room for change orders.'};
    else out.sub={level:'ok',text:'Within the '+limit+'% cap on subcontracting for a set-aside. '+mine};
  }
  if(isCons&&rev>0){
    if(rev>150000) out.bond={level:'warn',text:'Over $150,000, construction needs a bid guarantee plus performance and payment bonds. Get a surety quote before you bid.'};
    else if(rev>35000) out.bond={level:'warn',text:'Between $35,000 and $150,000, construction needs an alternative to a payment bond, such as a letter of credit.'};
  }
  if(model==='labor') out.extra.push({level:'info',text:'Federal service contracts over $2,500 are usually covered by the Service Contract Act. Use the wage determination in the solicitation as your minimum wage and fringe.'});
  if(isCons) out.extra.push({level:'info',text:'Federal construction over $2,000 is covered by Davis-Bacon. Pay at least the wage determination for each trade.'});
  if(model==='freight') out.extra.push({level:'info',text:'Check the solicitation for insurance minimums, operating authority and any hazmat requirements.'});
  return out;
}
function wageFlags(model,p,rows){
  const min=num(p.wdMin); if(model!=='labor'||min===null) return null;
  const low=rows.filter(function(r){ const w=num(r.wage); return w!==null&&w<min; }).length;
  return low?{level:'bad',text:low+' labor row'+(low===1?' pays':'s pay')+' less than the wage determination minimum of $'+min.toFixed(2)+' an hour.'}:{level:'ok',text:'Every labor row meets the wage determination minimum.'};
}
// ==CORE END==
