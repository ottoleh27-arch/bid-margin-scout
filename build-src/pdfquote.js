// ===== Real PDF quote: drawn with jsPDF (self-hosted, loaded only the first time it is needed) =====
let pdfLoad=null;
function pdfLib(){
  if(window.jspdf&&window.jspdf.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
  if(pdfLoad) return pdfLoad;
  pdfLoad=new Promise(function(res,rej){
    const s=document.createElement('script'); s.src='/vendor/jspdf-4.2.1.min.js'; s.async=true;
    s.onload=function(){ if(window.jspdf&&window.jspdf.jsPDF) res(window.jspdf.jsPDF); else { pdfLoad=null; rej(new Error('The PDF maker did not start. Reload the page and try again.')); } };
    s.onerror=function(){ pdfLoad=null; rej(new Error('The PDF maker could not load. Check your connection and try again.')); };
    document.head.appendChild(s);
  });
  return pdfLoad;
}
// The built-in PDF fonts cover Latin letters only, so swap fancy punctuation and drop anything they cannot draw.
function pdfSafe(s){
  return String(s==null?'':s).replace(/\r\n?/g,'\n')
    .replace(/[‘’‛′]/g,"'").replace(/[“”‟″]/g,'"')
    .replace(/[–—−]/g,'-').replace(/[•●▪·‧]/g,'-').replace(/…/g,'...')
    .replace(/→/g,'->').replace(/€/g,'EUR ').replace(/[     ]/g,' ')
    .replace(/[^\n\x20-\x7E¡-ÿ]/g,'');
}
function pdfFileName(kind,job,who){
  const clean=function(t){ return String(t||'').normalize('NFKD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9]+/g,' ').trim().replace(/\s+/g,'-').slice(0,40); };
  return [kind,clean(job),clean(who)].filter(Boolean).join('-')||kind;
}
// A tiny page layout helper: letter paper, 0.75 inch margins, flowing text, page breaks, page numbers.
function PdfPage(J,meta){
  const doc=new J({unit:'pt',format:'letter',compress:true,putOnlyUsedFonts:true});
  try{ doc.setProperties({title:pdfSafe(meta.title),author:pdfSafe(meta.author),subject:pdfSafe(meta.subject),creator:'Bid Margin Scout'}); }catch(e){}
  const PW=612, PH=792, M=54, CW=PW-2*M, BOT=PH-66;
  const INK='#111827', MUTE='#4b5563', FAINT='#6b7280', RULE='#d1d5db', FILL='#f3f4f6';
  const P={doc:doc,PW:PW,PH:PH,M:M,CW:CW,y:M,INK:INK,MUTE:MUTE,FAINT:FAINT,RULE:RULE,FILL:FILL,footL:meta.footer||''};
  P.font=function(size,bold,color){ doc.setFont('helvetica',bold?'bold':'normal'); doc.setFontSize(size); doc.setTextColor(color||INK); };
  P.wrap=function(str,w,size,bold){ P.font(size,bold); return doc.splitTextToSize(pdfSafe(str),w); };
  P.page=function(){ doc.addPage(); P.y=M; };
  P.need=function(h){ if(P.y+h>BOT){ P.page(); return true; } return false; };
  P.gap=function(h){ P.y+=h; };
  P.rule=function(color,w,x1,x2){ doc.setDrawColor(color||RULE); doc.setLineWidth(w||0.6); doc.line(x1==null?M:x1,P.y,x2==null?M+CW:x2,P.y); };
  P.text=function(str,o){            // wrapped text block; flows across pages
    o=o||{}; const size=o.size||10.5, lh=o.lh||size*1.38, x=o.x==null?M:o.x, w=o.w||CW;
    const lines=P.wrap(str,w,size,o.bold);
    lines.forEach(function(ln){
      P.need(lh); P.font(size,o.bold,o.color);
      if(o.align==='right') doc.text(ln,x+w,P.y+size,{align:'right'}); else doc.text(ln,x,P.y+size);
      P.y+=lh;
    });
    return lines.length;
  };
  P.label=function(str,o){           // small spaced capitals
    o=o||{}; P.need(14); P.font(8,true,o.color||FAINT);
    try{ doc.setCharSpace(0.9); }catch(e){}
    doc.text(pdfSafe(str).toUpperCase(),o.x==null?M:o.x,P.y+8);
    try{ doc.setCharSpace(0); }catch(e){}
    P.y+=13;
  };
  P.bullets=function(list,o){
    o=o||{}; const size=o.size||10.5, lh=size*1.38, ind=14;
    list.forEach(function(item){
      const lines=P.wrap(item,CW-ind,size,false);
      lines.forEach(function(ln,i){
        P.need(lh); P.font(size,false,INK);
        if(i===0){ doc.setFillColor(INK); doc.circle(M+4,P.y+size*0.55,1.4,'F'); }
        doc.text(ln,M+ind,P.y+size); P.y+=lh;
      });
      P.y+=2;
    });
  };
  P.footers=function(){
    const n=doc.getNumberOfPages();
    for(let i=1;i<=n;i++){
      doc.setPage(i);
      doc.setDrawColor(RULE); doc.setLineWidth(0.6); doc.line(M,PH-48,M+CW,PH-48);
      P.font(8,false,FAINT);
      doc.text(pdfSafe(P.footL),M,PH-34);
      doc.text('Page '+i+' of '+n,M+CW,PH-34,{align:'right'});
    }
  };
  return P;
}
function buildQuotePdf(J,q){
  const co=q.company, c=q.customer;
  const P=PdfPage(J,{title:'Quote: '+q.job,author:co.name||'',subject:'Quote'+(c.name?' for '+c.name:''),footer:(co.name?co.name+'  |  ':'')+'Quote: '+q.job+'  |  '+q.date});
  const doc=P.doc, M=P.M, CW=P.CW;
  // ---- header
  doc.setFillColor(P.INK); doc.rect(0,0,P.PW,10,'F');
  P.y=40;
  const top=P.y;
  const nameLines=P.wrap(co.name||'Your business',CW-190,20,true);
  nameLines.forEach(function(ln){ P.font(20,true); doc.text(ln,M,P.y+18); P.y+=24; });
  [co.address,[co.contact,co.website].filter(Boolean).join('  |  ')].filter(Boolean).forEach(function(l){ P.text(l,{size:9.5,color:P.MUTE,w:CW-190,lh:13}); });
  if(q.creds.length) P.text(q.creds.join('  |  '),{size:8.5,color:P.FAINT,w:CW-190,lh:12});
  const leftEnd=P.y;
  P.font(28,true,P.INK); doc.text('QUOTE',M+CW,top+24,{align:'right'});
  P.font(10,false,P.MUTE); doc.text(pdfSafe(q.date),M+CW,top+42,{align:'right'});
  doc.text('Valid until '+pdfSafe(q.until),M+CW,top+56,{align:'right'});
  P.y=Math.max(leftEnd,top+64)+12;
  P.rule(P.INK,1.4); P.gap(16);
  // ---- parties
  const hasC=c.name||c.addr||c.email||c.phone;
  if(hasC||q.site){
    const startY=P.y, colW=(CW-24)/2; let endY=startY;
    const block=function(label,x,lines){
      P.y=startY; P.label(label,{x:x});
      lines.forEach(function(l,i){ P.text(l,{x:x,w:colW,size:i===0?11.5:10,bold:i===0,color:i===0?P.INK:P.MUTE,lh:i===0?15:13.5}); });
      endY=Math.max(endY,P.y);
    };
    const cl=[c.name||'',c.addr||'',[c.email,c.phone].filter(Boolean).join('  |  ')].filter(Boolean);
    if(hasC&&q.site){ block('Prepared for',M,cl); block('Job site',M+colW+24,[q.site]); }
    else if(hasC) block('Prepared for',M,cl);
    else block('Job site',M,[q.site]);
    P.y=endY+12;
  }
  // ---- job title and scope
  P.need(60);
  P.text(q.job,{size:17,bold:true,lh:22}); P.gap(6);
  if(q.scope){ P.label('Scope of work'); qparas(q.scope).forEach(function(t){ P.text(t,{size:10.5}); P.gap(4); }); P.gap(6); }
  // ---- price table
  const showP=q.show, hasQ=q.items.some(function(i){ return i.qty; }), wP=showP?92:0, wQ=hasQ?78:0, wD=CW-wQ-wP-24;
  const th=function(){
    P.need(24+30);
    doc.setFillColor(P.FILL); doc.rect(M,P.y,CW,22,'F');
    P.font(8.5,true,P.MUTE); try{ doc.setCharSpace(0.7); }catch(e){}
    doc.text('DESCRIPTION',M+10,P.y+14.5); if(hasQ) doc.text('QTY',M+10+wD+wQ,P.y+14.5,{align:'right'}); if(showP) doc.text('PRICE',M+CW-10,P.y+14.5,{align:'right'});
    try{ doc.setCharSpace(0); }catch(e){}
    P.y+=22;
  };
  th();
  const drawRow=function(desc,qty,price,o){
    o=o||{}; const size=10, lh=13.5; const lines=P.wrap(desc,wD,size,o.bold);
    const h=Math.max(lines.length,1)*lh+12;
    if(P.need(h)) th();
    P.font(size,o.bold,o.color||P.INK);
    lines.forEach(function(ln,i){ doc.text(ln,M+10,P.y+6+size+i*lh); });
    if(qty){ P.font(size,false,P.MUTE); doc.text(pdfSafe(qty),M+10+wD+wQ,P.y+6+size,{align:'right'}); }
    if(showP&&price!==null&&price!==undefined){ P.font(size,o.bold,o.color||P.INK); doc.text(usd2.format(price),M+CW-10,P.y+6+size,{align:'right'}); }
    P.y+=h; doc.setDrawColor('#e5e7eb'); doc.setLineWidth(0.5); doc.line(M,P.y,M+CW,P.y);
  };
  let curSec=null;
  q.items.forEach(function(i){
    if(i.sec&&i.sec!==curSec){
      const sub=q.items.filter(function(x){ return x.sec===i.sec; }).reduce(function(a,x){ return a+x.price; },0);
      drawRow(i.sec+(showP?'  (subtotal '+usd2.format(sub)+')':''),'',null,{bold:true});
    }
    curSec=i.sec; drawRow(i.desc,i.qty,i.price);
  });
  if(q.co>0) drawRow('Approved change orders','',q.co);
  if(q.allow>0) drawRow('Allowance for items you choose','',q.allow);
  // ---- totals
  P.gap(14); P.need(70);
  const tx=M+CW-10;
  P.font(15,true,P.INK); doc.text('Total',M+CW-300,P.y+15); doc.text(usd2.format(q.total),tx,P.y+15,{align:'right'});
  doc.setDrawColor(P.INK); doc.setLineWidth(1.2); doc.line(M+CW-320,P.y-2,M+CW,P.y-2);
  P.y+=26;
  if(q.dep>0){
    P.font(10,false,P.MUTE); doc.text('Deposit to schedule the work ('+q.dep+'%)',M+CW-300,P.y+10); P.font(10,true,P.INK); doc.text(usd2.format(q.depAmt),tx,P.y+10,{align:'right'}); P.y+=17;
    P.font(10,false,P.MUTE); doc.text('Balance due on completion',M+CW-300,P.y+10); P.font(10,true,P.INK); doc.text(usd2.format(round2(q.total-q.depAmt)),tx,P.y+10,{align:'right'}); P.y+=17;
  }
  P.gap(14);
  // ---- sections
  const sect=function(title,fn){ P.need(44); P.label(title); fn(); P.gap(8); };
  const paras=function(t){ qparas(t).forEach(function(x){ P.text(x,{size:10}); P.gap(3); }); };
  if(q.excl.length) sect('Exclusions',function(){ P.bullets(q.excl,{size:10}); });
  if(q.jobTerms) sect('Terms for this job',function(){ paras(q.jobTerms); });
  if(q.qual.length) sect('Qualifications',function(){ q.qual.forEach(paras); });
  if(q.warr.length) sect('Warranty',function(){ q.warr.forEach(paras); });
  if(q.jobDisc) sect('Disclosures for this job',function(){ paras(q.jobDisc); });
  P.need(30); P.text('This quote is valid until '+q.until+'.',{size:10.5,bold:true}); P.gap(10);
  // ---- signatures
  if(q.sign){
    P.need(60); P.gap(26);   // keep the signature lines on the last page of the quote instead of alone on a new page
    const w=(CW-40)/2;
    doc.setDrawColor(P.INK); doc.setLineWidth(0.8); doc.line(M,P.y,M+w,P.y); doc.line(M+w+40,P.y,M+CW,P.y);
    P.font(8.5,false,P.MUTE); doc.text('Customer signature and date',M,P.y+12); doc.text('Contractor signature and date',M+w+40,P.y+12);
    P.y+=30;
  }
  // ---- terms and legal notices on their own pages
  if(q.terms.length||q.legal.length){
    P.page();
    const blocks=function(a){ a.forEach(function(x){ P.need(40); P.text(x.title,{size:9.5,bold:true,lh:13}); qparas(x.text).forEach(function(t){ P.text(t,{size:8.5,lh:11.8,color:'#1f2937'}); P.gap(3); }); P.gap(6); }); };
    if(q.terms.length){ P.text('Terms and conditions',{size:13,bold:true,lh:18}); P.gap(6); blocks(q.terms); }
    if(q.legal.length){ P.need(60); P.gap(6); P.text('Legal notices and disclosures',{size:13,bold:true,lh:18}); P.gap(6); blocks(q.legal); }
  }
  P.footers();
  return doc;
}
// A short, clear message to go with the PDF (or to text on its own).
function quoteMessage(q,o){
  o=o||{}; const co=q.company, c=q.customer, usd=usd2.format.bind(usd2);
  const L=['Hello'+(c.name?' '+c.name:'')+',',''];
  L.push('Here is your quote'+(co.name?' from '+co.name:'')+' for '+q.job+'.');
  L.push('Total: '+usd(q.total));
  if(q.dep>0) L.push('To schedule the work: '+usd(q.depAmt)+' deposit ('+q.dep+'%). The balance of '+usd(round2(q.total-q.depAmt))+' is due on completion.');
  L.push('Valid until '+q.until+'.');
  if(o.attached) L.push('','The full quote, with the scope of work and terms, is attached as a PDF.');
  L.push('','To accept, or if you have any questions, just reply to this message.','','Thank you,'+(co.name?'\n'+co.name:'')+(co.contact?'\n'+co.contact:''));
  return L.join('\n');
}
// Short note that rides along with the quote PDF in a text thread (the PDF is the paper the customer sees).
function textMessage(q,o){
  o=o||{}; const co=q.company, c=q.customer, usd=usd2.format.bind(usd2);
  const L=['Hi'+(c.name?' '+c.name:'')+', this is '+(co.name||'your contractor')+'.','','Quote: '+q.job,'Total: '+usd(q.total)];
  if(q.dep>0) L.push('Deposit to schedule: '+usd(q.depAmt)+' ('+q.dep+'%)');
  L.push('Valid until '+q.until,'');
  L.push(o.attached?'Your full quote, with the scope of work and terms, is attached.':'Your full written quote, with the scope of work and terms, is on its way as a PDF.');
  L.push('Reply to accept, or with any questions.');
  if(co.name||co.contact) L.push('',[co.name,co.contact].filter(Boolean).join('\n'));
  return L.join('\n');
}
// Show phone numbers the way people write them: 7142723222 -> (714) 272-3222.
function fmtPhones(s){
  return String(s==null?'':s).replace(/(^|[^\w])(?:\+?1[\s.-]?)?\(?(\d{3})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})(?![\w@])/g,'$1($2) $3-$4');
}
const qPdf={key:'',file:null,pending:null,timer:null};
function qPdfKey(q){ try{ return JSON.stringify(q); }catch(e){ return String(Date.now()); } }
function quotePdfFile(q){
  const key=qPdfKey(q);
  if(qPdf.file&&qPdf.key===key) return Promise.resolve(qPdf.file);
  if(qPdf.pending&&qPdf.key===key) return qPdf.pending;
  qPdf.key=key; qPdf.file=null;
  const mine=qPdf.pending=pdfLib().then(function(J){
    const doc=buildQuotePdf(J,q);
    const blob=doc.output('blob');
    const name=pdfFileName('Quote',q.job,q.customer.name||q.company.name)+'.pdf';
    let f; try{ f=new File([blob],name,{type:'application/pdf'}); }catch(e){ f=blob; f.name=name; }
    if(qPdf.key===key){ qPdf.file=f; }
    if(qPdf.pending===mine) qPdf.pending=null;
    return f;
  },function(e){ if(qPdf.pending===mine){ qPdf.pending=null; qPdf.key=''; } throw e; });
  return mine;
}
// Make the PDF in the background while you edit, so Send is instant and the phone still treats the tap as a real tap.
function quotePdfWarm(){
  clearTimeout(qPdf.timer);
  qPdf.timer=setTimeout(function(){ if(!$('quoteDlg').open) return; const q=quoteModel(); if(q) quotePdfFile(q).catch(function(){}); },700);
}
function openExternal(url){ window.location.href=url; }
function downloadFile(f){
  const u=URL.createObjectURL(f), a=document.createElement('a');
  a.href=u; a.download=f.name||'quote.pdf'; a.rel='noopener'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function(){ URL.revokeObjectURL(u); },60000);
}
function qBusy(on,msg){ ['qSend','qPdf','qEmail','qText'].forEach(function(id){ const b=$(id); if(b) b.disabled=on; }); if(msg!==undefined) $('qMsg').textContent=msg; }
async function qMakePdf(){
  const q=renderQuote(); if(!q) return null;
  qBusy(true,'Making your PDF...');
  try{ const f=await quotePdfFile(q); qBusy(false,''); return {q:q,f:f}; }
  catch(e){ qBusy(false,(e&&e.message)||'Could not make the PDF. Try again.'); return null; }
}
