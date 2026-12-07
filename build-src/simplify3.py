#!/usr/bin/env python3
"""Third pass (Dec 7, 2026, 3 pm): quote -> bill -> paid invoice, Active quotes tab, saved customers,
customer papers in English or Spanish. Runs on the output of simplify2.py (template.html, in place)."""
H = '/home/claude/work/'
s = open(H + 'template.html', encoding='utf-8').read()


def sub(a, b, count=1):
    global s
    n = s.count(a)
    assert n == count, ('expected %d of %r found %d' % (count, a[:100], n))
    s = s.replace(a, b)


def cut(start, end, new):
    global s
    assert s.count(start) == 1, ('start', start[:80], s.count(start))
    i = s.index(start)
    j = s.index(end, i) + len(end)
    s = s[:i] + new + s[j:]


# ================================================================ data: each bid remembers where it is
sub("    sentAt:(Number(b.sentAt)>0&&Number(b.sentAt)<4e12)?Math.round(Number(b.sentAt)):0,",
    "    sentAt:(Number(b.sentAt)>0&&Number(b.sentAt)<4e12)?Math.round(Number(b.sentAt)):0,\n"
    "    billedAt:(Number(b.billedAt)>0&&Number(b.billedAt)<4e12)?Math.round(Number(b.billedAt)):0,\n"
    "    paidAt:(Number(b.paidAt)>0&&Number(b.paidAt)<4e12)?Math.round(Number(b.paidAt)):0,\n"
    "    invAt:(Number(b.invAt)>0&&Number(b.invAt)<4e12)?Math.round(Number(b.invAt)):0,\n"
    "    billTotal:(num(b.billTotal)!==null)?clamp(num(b.billTotal),0,1e10):null,")
sub("    actual:old.actual, status:old.status||'open', sentAt:old.sentAt||0, lostWhy:old.lostWhy||''",
    "    actual:old.actual, status:old.status||'open', sentAt:old.sentAt||0, lostWhy:old.lostWhy||'',\n"
    "    billedAt:old.billedAt||0, paidAt:old.paidAt||0, invAt:old.invAt||0, billTotal:old.billTotal===undefined?null:old.billTotal")

# ================================================================ customer papers: quote, bill or paid invoice, in English or Spanish
DOC = r'''
// ===== Customer papers: a quote, a bill or a paid invoice, in English or Spanish =====
let qKind='quote';   // what the dialog is sending now: quote, bill or paid
let docLang='en';
const DOC_ES={'QUOTE':'COTIZACIÓN','BILL':'FACTURA','INVOICE':'FACTURA','PAID':'PAGADA','Quote':'Cotización','Bill':'Factura','Invoice':'Factura',
  'Your business':'Su negocio','Prepared for':'Preparado para','Bill to':'Facturar a','Job site':'Lugar del trabajo','Scope of work':'Trabajo incluido',
  'Description':'Descripción','DESCRIPTION':'DESCRIPCIÓN','Qty':'Cant.','QTY':'CANT.','Price':'Precio','PRICE':'PRECIO','Total':'Total',
  'Amount due':'Total a pagar','Total paid':'Total pagado','Approved change orders':'Cambios aprobados','Allowance for items you choose':'Reserva para artículos que usted elija',
  'Deposit due to schedule the work ({p}%)':'Depósito para programar el trabajo ({p}%)','Deposit to schedule the work ({p}%)':'Depósito para programar el trabajo ({p}%)',
  'Balance due on completion':'Saldo al terminar el trabajo','Exclusions':'Exclusiones','Qualifications':'Condiciones','Warranty':'Garantía',
  'This quote is valid until {d}.':'Esta cotización es válida hasta el {d}.','Valid until {d}':'Válida hasta el {d}',
  'Customer signature and date':'Firma del cliente y fecha','Contractor signature and date':'Firma del contratista y fecha',
  'Terms and conditions':'Términos y condiciones','Legal notices and disclosures':'Avisos legales','Due on receipt':'Pagar al recibir',
  'How to pay':'Cómo pagar','Please pay on receipt. Thank you for your business!':'Favor de pagar al recibir. ¡Gracias por su preferencia!',
  'Paid in full on {d}. Thank you for your business!':'Pagado por completo el {d}. ¡Gracias por su preferencia!','Paid on {d}':'Pagada el {d}',
  '(subtotal {v})':'(subtotal {v})'};
function D(s,v){ let t=(docLang==='es'&&DOC_ES[s])||s; if(v) Object.keys(v).forEach(function(k){ t=t.split('{'+k+'}').join(v[k]); }); return t; }
function docDate(d){ return d.toLocaleDateString(docLang==='es'?'es-MX':'en-US',{month:'long',day:'numeric',year:'numeric'}); }
const KIND_TITLE={quote:'QUOTE',bill:'BILL',paid:'INVOICE'}, KIND_WORD={quote:'Quote',bill:'Bill',paid:'Invoice'};
'''
sub("function quoteModel(){", DOC + "function quoteModel(){")
sub("""    job:v('qJob')||'Quote',show:$('qShow').checked,date:d.toLocaleDateString('en-US',f),until:until.toLocaleDateString('en-US',f)});""",
    """    job:v('qJob')||'Quote',show:$('qShow').checked,date:docDate(d),until:docDate(until),
    kind:qKind,lang:docLang,pay:String(biz.company.pay||'').trim(),paidDate:docDate(new Date((curBid()||{}).paidAt||Date.now()))});""")
sub("  const days=Math.max(1,Math.min(365,Math.round(num($('qValid').value)||30))), dep=clamp(num($('qDep').value)||0,0,100);",
    "  docLang=(biz.company.docLang==='es')?'es':'en';\n  const days=Math.max(1,Math.min(365,Math.round(num($('qValid').value)||30))), dep=qKind==='quote'?clamp(num($('qDep').value)||0,0,100):0;")

# ---- the on-screen preview
sub("function quoteHTML(q){\n", "function quoteHTML(q){\n  docLang=q.lang||'en'; const K=q.kind||'quote';\n")
sub("""  const sec=function(t,body){ return body?'<div class="qsec"><h4>'+t+'</h4>'+body+'</div>':''; };""",
    """  const sec=function(t,body){ return body?'<div class="qsec"><h4>'+D(t)+'</h4>'+body+'</div>':''; };""")
sub("""<div class="qbiz">'+esc(co.name||'Your business')+'</div>""", """<div class="qbiz">'+esc(co.name||D('Your business'))+'</div>""")
sub("""'</div><div class="qmeta"><b>QUOTE</b><br>'+esc(q.date)+'</div></div>';""",
    """'</div><div class="qmeta"><b>'+D(KIND_TITLE[K])+'</b>'+(K==='paid'?' <span class="qpaid">'+D('PAID')+'</span>':'')+'<br>'+esc(q.date)+'</div></div>';""")
sub("""'<div class="qfor"><span>Prepared for</span>'+esc(c.name)""", """'<div class="qfor"><span>'+D(K==='quote'?'Prepared for':'Bill to')+'</span>'+esc(c.name)""")
sub("""    if(q.site) h+='<div class="qfor"><span>Job site</span>'+esc(q.site)+'</div>';""", """    if(q.site) h+='<div class="qfor"><span>'+D('Job site')+'</span>'+esc(q.site)+'</div>';""")
sub("""  h+='<table><thead><tr><th>Description</th><th class="r">Qty</th>'+(q.show?'<th class="r">Price</th>':'')+'</tr></thead><tbody>';""",
    """  h+='<table><thead><tr><th>'+D('Description')+'</th><th class="r">'+D('Qty')+'</th>'+(q.show?'<th class="r">'+D('Price')+'</th>':'')+'</tr></thead><tbody>';""")
sub("""(q.show?' <span style="font-weight:400;color:#666">(subtotal '+usd2.format(sub)+')</span>':'')""",
    """(q.show?' <span style="font-weight:400;color:#666">'+D('(subtotal {v})',{v:usd2.format(sub)})+'</span>':'')""")
sub("""  if(q.co>0) h+=row('Approved change orders','',q.co);
  if(q.allow>0) h+=row('Allowance for items you choose','',q.allow);
  h+='</tbody></table><div class="qtotal"><span>Total</span><span>'+usd2.format(q.total)+'</span></div>';""",
    """  if(q.co>0) h+=row(D('Approved change orders'),'',q.co);
  if(q.allow>0) h+=row(D('Allowance for items you choose'),'',q.allow);
  h+='</tbody></table><div class="qtotal"><span>'+D(K==='quote'?'Total':(K==='bill'?'Amount due':'Total paid'))+'</span><span>'+usd2.format(q.total)+'</span></div>';""")
sub("""  if(q.dep>0) h+='<div class="qdep"><span>Deposit due to schedule the work ('+q.dep+'%)</span><span>'+usd2.format(q.depAmt)+'</span></div><div class="qdep"><span>Balance due on completion</span><span>'+usd2.format(round2(q.total-q.depAmt))+'</span></div>';""",
    """  if(q.dep>0) h+='<div class="qdep"><span>'+D('Deposit due to schedule the work ({p}%)',{p:q.dep})+'</span><span>'+usd2.format(q.depAmt)+'</span></div><div class="qdep"><span>'+D('Balance due on completion')+'</span><span>'+usd2.format(round2(q.total-q.depAmt))+'</span></div>';""")
sub("""  h+='<p class="qvalid" style="margin-top:14px">This quote is valid until '+esc(q.until)+'.</p>';
  if(q.sign) h+='<div class="qsign"><div>Customer signature and date</div><div>Contractor signature and date</div></div>';""",
    """  if(K==='quote') h+='<p class="qvalid" style="margin-top:14px">'+esc(D('This quote is valid until {d}.',{d:q.until}))+'</p>';
  if(K==='bill'){ if(q.pay) h+='<div class="qsec"><h4>'+D('How to pay')+'</h4><p>'+esc(q.pay)+'</p></div>'; h+='<p class="qvalid" style="margin-top:14px">'+D('Please pay on receipt. Thank you for your business!')+'</p>'; }
  if(K==='paid') h+='<p class="qvalid" style="margin-top:14px">'+esc(D('Paid in full on {d}. Thank you for your business!',{d:q.paidDate}))+'</p>';
  if(q.sign&&K==='quote') h+='<div class="qsign"><div>'+D('Customer signature and date')+'</div><div>'+D('Contractor signature and date')+'</div></div>';""")
sub("""    h+='<div class="qlegal">'+(q.terms.length?'<h4>Terms and conditions</h4>'+blocks(q.terms):'')+(q.legal.length?'<h4>Legal notices and disclosures</h4>'+blocks(q.legal):'')+'</div>';""",
    """    h+='<div class="qlegal">'+(q.terms.length?'<h4>'+D('Terms and conditions')+'</h4>'+blocks(q.terms):'')+(q.legal.length?'<h4>'+D('Legal notices and disclosures')+'</h4>'+blocks(q.legal):'')+'</div>';""")

# ---- the PDF
sub("""function buildQuotePdf(J,q){
  const co=q.company, c=q.customer;
  const P=PdfPage(J,{title:'Quote: '+q.job,author:co.name||'',subject:'Quote'+(c.name?' for '+c.name:''),footer:(co.name?co.name+'  |  ':'')+'Quote: '+q.job+'  |  '+q.date});""",
    """function buildQuotePdf(J,q){
  const co=q.company, c=q.customer; docLang=q.lang||'en'; const K=q.kind||'quote', W=D(KIND_WORD[K]);
  const P=PdfPage(J,{title:W+': '+q.job,author:co.name||'',subject:W+(c.name?' - '+c.name:''),footer:(co.name?co.name+'  |  ':'')+W+': '+q.job+'  |  '+q.date});""")
sub("""  const nameLines=P.wrap(co.name||'Your business',CW-190,20,true);""", """  const nameLines=P.wrap(co.name||D('Your business'),CW-190,20,true);""")
sub("""  P.font(28,true,P.INK); doc.text('QUOTE',M+CW,top+24,{align:'right'});
  P.font(10,false,P.MUTE); doc.text(pdfSafe(q.date),M+CW,top+42,{align:'right'});
  doc.text('Valid until '+pdfSafe(q.until),M+CW,top+56,{align:'right'});""",
    """  P.font(28,true,P.INK); doc.text(pdfSafe(D(KIND_TITLE[K])),M+CW,top+24,{align:'right'});
  P.font(10,false,P.MUTE); doc.text(pdfSafe(q.date),M+CW,top+42,{align:'right'});
  if(K==='quote') doc.text(pdfSafe(D('Valid until {d}',{d:q.until})),M+CW,top+56,{align:'right'});
  if(K==='bill') doc.text(pdfSafe(D('Due on receipt')),M+CW,top+56,{align:'right'});
  if(K==='paid'){ P.font(12,true,'#15803d'); doc.text(pdfSafe(D('PAID')+'  '+D('Paid on {d}',{d:q.paidDate}).replace(/^[^ ]+ /,'')),M+CW,top+58,{align:'right'}); }""")
sub("""    if(hasC&&q.site){ block('Prepared for',M,cl); block('Job site',M+colW+24,[q.site]); }
    else if(hasC) block('Prepared for',M,cl);
    else block('Job site',M,[q.site]);""",
    """    const who=D(K==='quote'?'Prepared for':'Bill to');
    if(hasC&&q.site){ block(who,M,cl); block(D('Job site'),M+colW+24,[q.site]); }
    else if(hasC) block(who,M,cl);
    else block(D('Job site'),M,[q.site]);""")
sub("""  if(q.scope){ P.label('Scope of work');""", """  if(q.scope){ P.label(D('Scope of work'));""")
sub("""    doc.text('DESCRIPTION',M+10,P.y+14.5); if(hasQ) doc.text('QTY',M+10+wD+wQ,P.y+14.5,{align:'right'}); if(showP) doc.text('PRICE',M+CW-10,P.y+14.5,{align:'right'});""",
    """    doc.text(pdfSafe(D('DESCRIPTION')),M+10,P.y+14.5); if(hasQ) doc.text(pdfSafe(D('QTY')),M+10+wD+wQ,P.y+14.5,{align:'right'}); if(showP) doc.text(pdfSafe(D('PRICE')),M+CW-10,P.y+14.5,{align:'right'});""")
sub("""      drawRow(i.sec+(showP?'  (subtotal '+usd2.format(sub)+')':''),'',null,{bold:true});""",
    """      drawRow(i.sec+(showP?'  '+D('(subtotal {v})',{v:usd2.format(sub)}):''),'',null,{bold:true});""")
sub("""  if(q.co>0) drawRow('Approved change orders','',q.co);
  if(q.allow>0) drawRow('Allowance for items you choose','',q.allow);""",
    """  if(q.co>0) drawRow(D('Approved change orders'),'',q.co);
  if(q.allow>0) drawRow(D('Allowance for items you choose'),'',q.allow);""")
sub("""  P.font(15,true,P.INK); doc.text('Total',M+CW-300,P.y+15);""",
    """  P.font(15,true,P.INK); doc.text(pdfSafe(D(K==='quote'?'Total':(K==='bill'?'Amount due':'Total paid'))),M+CW-300,P.y+15);""")
sub("""    P.font(10,false,P.MUTE); doc.text('Deposit to schedule the work ('+q.dep+'%)',M+CW-300,P.y+10);""",
    """    P.font(10,false,P.MUTE); doc.text(pdfSafe(D('Deposit to schedule the work ({p}%)',{p:q.dep})),M+CW-300,P.y+10);""")
sub("""    P.font(10,false,P.MUTE); doc.text('Balance due on completion',M+CW-300,P.y+10);""",
    """    P.font(10,false,P.MUTE); doc.text(pdfSafe(D('Balance due on completion')),M+CW-300,P.y+10);""")
sub("""  if(q.excl.length) sect('Exclusions',function(){ P.bullets(q.excl,{size:10}); });
  if(q.qual.length) sect('Qualifications',function(){ q.qual.forEach(paras); });
  if(q.warr.length) sect('Warranty',function(){ q.warr.forEach(paras); });
  P.need(30); P.text('This quote is valid until '+q.until+'.',{size:10.5,bold:true}); P.gap(10);
  // ---- signatures
  if(q.sign){""",
    """  if(q.excl.length) sect(D('Exclusions'),function(){ P.bullets(q.excl,{size:10}); });
  if(q.qual.length) sect(D('Qualifications'),function(){ q.qual.forEach(paras); });
  if(q.warr.length) sect(D('Warranty'),function(){ q.warr.forEach(paras); });
  if(K==='bill'&&q.pay) sect(D('How to pay'),function(){ P.text(q.pay,{size:11}); });
  P.need(30);
  P.text(K==='quote'?D('This quote is valid until {d}.',{d:q.until}):(K==='bill'?D('Please pay on receipt. Thank you for your business!'):D('Paid in full on {d}. Thank you for your business!',{d:q.paidDate})),{size:10.5,bold:true}); P.gap(10);
  // ---- signatures
  if(q.sign&&K==='quote'){""")
sub("""    P.font(8.5,false,P.MUTE); doc.text('Customer signature and date',M,P.y+12); doc.text('Contractor signature and date',M+w+40,P.y+12);""",
    """    P.font(8.5,false,P.MUTE); doc.text(pdfSafe(D('Customer signature and date')),M,P.y+12); doc.text(pdfSafe(D('Contractor signature and date')),M+w+40,P.y+12);""")
sub("""    if(q.terms.length){ P.text('Terms and conditions',{size:13,bold:true,lh:18}); P.gap(6); blocks(q.terms); }
    if(q.legal.length){ P.need(60); P.gap(6); P.text('Legal notices and disclosures',{size:13,bold:true,lh:18}); P.gap(6); blocks(q.legal); }""",
    """    if(q.terms.length){ P.text(D('Terms and conditions'),{size:13,bold:true,lh:18}); P.gap(6); blocks(q.terms); }
    if(q.legal.length){ P.need(60); P.gap(6); P.text(D('Legal notices and disclosures'),{size:13,bold:true,lh:18}); P.gap(6); blocks(q.legal); }""")
sub("""    const name=pdfFileName('Quote',q.job,q.customer.name||q.company.name)+'.pdf';""",
    """    docLang=q.lang||'en'; const name=pdfFileName(pdfSafe(D(KIND_WORD[q.kind||'quote'])).replace(/[^A-Za-z]/g,'')||'Quote',q.job,q.customer.name||q.company.name)+'.pdf';""")
sub(".danger-zone{margin-top:18px;max-width:640px}", ".danger-zone{margin-top:18px;max-width:640px}\n.qpaid{display:inline-block;border:2px solid #15803d;color:#15803d;border-radius:6px;padding:0 6px;font-weight:800;transform:rotate(-4deg)}")

# ---- the text message and the email note, per kind and language
cut("function textMessage(q,o){", "  return L.join('\\n');\n}\n", r"""function textMessage(q,o){
  o=o||{}; docLang=q.lang||'en'; const es=docLang==='es', co=q.company, c=q.customer, usd=usd2.format.bind(usd2), K=q.kind||'quote';
  const hi=es?('Hola'+(c.name?' '+c.name:'')+', le saluda '+(co.name||'su contratista')+'.'):('Hi'+(c.name?' '+c.name:'')+', this is '+(co.name||'your contractor')+'.');
  const L=[hi,''];
  if(K==='quote'){
    L.push((es?'Cotización: ':'Quote: ')+q.job,'Total: '+usd(q.total));
    if(q.dep>0) L.push((es?'Depósito para programar: ':'Deposit to schedule: ')+usd(q.depAmt)+' ('+q.dep+'%)');
    L.push((es?'Válida hasta el ':'Valid until ')+q.until,'');
    if(o.link) L.push(es?'Vea su cotización completa aquí:':'See your full quote here:',o.link,'');
    else L.push(o.attached?'Your full quote, with the scope of work and terms, is attached.':'Your full written quote, with the scope of work and terms, is on its way as a PDF.');
    L.push(es?'Responda para aceptar, o si tiene preguntas.':'Reply to accept, or with any questions.');
  } else if(K==='bill'){
    L.push((es?'Aquí está su factura por: ':'Here is your bill for ')+q.job+(es?'':'.'),(es?'Total a pagar: ':'Amount due: ')+usd(q.total),'');
    if(o.link) L.push(es?'Vea su factura aquí:':'See your bill here:',o.link,'');
    if(q.pay) L.push((es?'Cómo pagar: ':'How to pay: ')+q.pay,'');
    L.push(es?'¡Gracias!':'Thank you!');
  } else {
    L.push(es?('Gracias por su pago de '+usd(q.total)+' por '+q.job+'.'):('Thank you for your payment of '+usd(q.total)+' for '+q.job+'.'),'');
    if(o.link) L.push(es?'Su factura pagada está aquí:':'Your paid invoice is here:',o.link,'');
    L.push(es?'¡Gracias por su preferencia!':'Thank you for your business!');
  }
  if(co.name||co.contact) L.push('',[co.name,co.contact].filter(Boolean).join('\n'));
  return L.join('\n');
}
""")
cut("function quoteMessage(q,o){", "  return L.join('\\n');\n}\n", r"""function quoteMessage(q,o){
  o=o||{}; docLang=q.lang||'en'; const es=docLang==='es', co=q.company, c=q.customer, usd=usd2.format.bind(usd2), K=q.kind||'quote';
  const L=[(es?'Hola':'Hello')+(c.name?' '+c.name:'')+',',''];
  if(K==='quote'){
    L.push(es?('Aquí está su cotización'+(co.name?' de '+co.name:'')+' para '+q.job+'.'):('Here is your quote'+(co.name?' from '+co.name:'')+' for '+q.job+'.'));
    L.push('Total: '+usd(q.total));
    if(q.dep>0) L.push(es?('Para programar el trabajo: depósito de '+usd(q.depAmt)+' ('+q.dep+'%). El saldo de '+usd(round2(q.total-q.depAmt))+' se paga al terminar.'):('To schedule the work: '+usd(q.depAmt)+' deposit ('+q.dep+'%). The balance of '+usd(round2(q.total-q.depAmt))+' is due on completion.'));
    L.push((es?'Válida hasta el ':'Valid until ')+q.until+'.');
    if(o.link) L.push('',es?'Vea su cotización completa, con el trabajo incluido y los términos, aquí:':'See your full quote, with the scope of work and terms, here:',o.link);
    else if(o.attached) L.push('','The full quote, with the scope of work and terms, is attached as a PDF.');
    L.push('',es?'Para aceptar, o si tiene preguntas, solo responda a este mensaje.':'To accept, or if you have any questions, just reply to this message.');
  } else if(K==='bill'){
    L.push(es?('Aquí está su factura'+(co.name?' de '+co.name:'')+' por '+q.job+'.'):('Here is your bill'+(co.name?' from '+co.name:'')+' for '+q.job+'.'));
    L.push((es?'Total a pagar: ':'Amount due: ')+usd(q.total));
    if(q.pay) L.push((es?'Cómo pagar: ':'How to pay: ')+q.pay);
    if(o.link) L.push('',es?'Vea su factura aquí:':'See your bill here:',o.link);
    L.push('',es?'Si tiene preguntas, solo responda a este mensaje.':'If you have any questions, just reply to this message.');
  } else {
    L.push(es?('Gracias por su pago de '+usd(q.total)+' por '+q.job+'.'):('Thank you for your payment of '+usd(q.total)+' for '+q.job+'.'));
    if(o.link) L.push('',es?'Su factura pagada está aquí:':'Your paid invoice is here:',o.link);
  }
  L.push('',(es?'Gracias,':'Thank you,')+(co.name?'\n'+co.name:'')+(co.contact?'\n'+co.contact:''));
  return L.join('\n');
}
""")
# the link and the email subject follow the kind and language
sub("""    body:JSON.stringify({pdf:await fileB64(f),company:q.company.name||'',job:q.job||'',total:usd2.format(q.total),until:q.until||''})});""",
    """    body:JSON.stringify({pdf:await fileB64(f),company:q.company.name||'',job:q.job||'',total:usd2.format(q.total),until:q.kind==='quote'?(q.until||''):'',kind:q.kind||'quote',lang:q.lang||'en',pay:q.kind==='bill'?(q.pay||''):''})});""")
sub("""    const q1=r0.q, url='mailto:'+(to0.indexOf('@')>0?encodeURIComponent(to0):'')+'?subject='+encodeURIComponent('Quote: '+q1.job+(q1.company.name?' from '+q1.company.name:''))+'&body='+encodeURIComponent(quoteMessage(q1,{link:link}));""",
    """    const q1=r0.q; docLang=q1.lang||'en';
    const url='mailto:'+(to0.indexOf('@')>0?encodeURIComponent(to0):'')+'?subject='+encodeURIComponent(D(KIND_WORD[q1.kind||'quote'])+': '+q1.job+(q1.company.name?(docLang==='es'?' de ':' from ')+q1.company.name:''))+'&body='+encodeURIComponent(quoteMessage(q1,{link:link}));""")

# ---- marking what was sent, and saving the customer for next time
cut("function markSent(){", "  return 'The bid is saved in Bids and marked as sent.';\n}\n", r"""function markSent(){
  saveCurrent();
  const b=bids.find(function(x){ return x.id===cur.id; });
  if(!b) return '';
  const now=Date.now();
  if(qKind==='bill'){ b.billedAt=now; b.billTotal=(lastN&&lastN.priced)?round2(lastN.rev):null; if(!b.sentAt) b.sentAt=now; }
  else if(qKind==='paid'){ b.invAt=now; }
  else { b.sentAt=now; b.billedAt=0; b.billTotal=null; }
  if(b.status==='lost') b.status='open';
  persist(); custRemember();
  try{ renderHome(); }catch(e){}
  return qKind==='bill'?'Bill sent. It is in Active quotes, waiting to be paid.':(qKind==='paid'?'Paid invoice sent.':'Quote sent. It is in Active quotes.');
}
""")

# ================================================================ the dialog: what are you sending?
sub('<div class="dlg-head"><h2 id="qTitle">Customer quote</h2><button type="button" class="ghost" id="qClose">Close</button></div>',
    '<div class="dlg-head"><h2 id="qTitle">Send a quote</h2><button type="button" class="ghost" id="qClose">Close</button></div>\n'
    '  <div class="qkinds" id="qKinds" role="radiogroup" aria-label="What are you sending?"><button type="button" class="qkind on" data-kind="quote" role="radio" aria-checked="true">Quote</button><button type="button" class="qkind" data-kind="bill" role="radio" aria-checked="false">Bill</button><button type="button" class="qkind" data-kind="paid" role="radio" aria-checked="false" hidden>Paid invoice</button></div>')
sub("""      <details class="qsecd" open><summary>Your customer</summary>""",
    """      <details class="qsecd" open><summary>Your customer</summary>
        <div class="field" id="qPickWrap" hidden><label for="qPickCust">Saved customer</label><select id="qPickCust"><option value="">Pick a saved customer</option></select></div>""")
sub("""$('quoteBtn').addEventListener('click',function(){""", r"""function curBid(){ return cur.id?bids.find(function(x){ return x.id===cur.id; }):null; }
function stageOf(b){ if(!b) return 'draft'; if(b.status==='lost') return 'lost'; if(b.paidAt) return 'paid'; if(b.billedAt) return 'billed'; if(b.sentAt) return 'quoted'; return 'draft'; }
const KIND_HEAD={quote:'Send a quote',bill:'Send a bill',paid:'Send a paid invoice'};
function setKind(k){
  const b=curBid(), paidOk=Boolean(b&&b.paidAt);
  if(k==='paid'&&!paidOk) k='bill';
  qKind=k; $('qTitle').textContent=KIND_HEAD[k];
  $('qKinds').querySelectorAll('[data-kind]').forEach(function(x){ const on=x.dataset.kind===k; x.classList.toggle('on',on); x.setAttribute('aria-checked',on?'true':'false'); if(x.dataset.kind==='paid') x.hidden=!paidOk; });
  $('qValid').closest('.field').hidden=k!=='quote'; $('qDep').closest('.field').hidden=k!=='quote'; $('qSign').closest('.field').hidden=k!=='quote';
  renderQuote();
}
$('qKinds').addEventListener('click',function(e){ const x=e.target.closest('[data-kind]'); if(x){ setKind(x.dataset.kind); $('qMsg').textContent=''; } });
function openSendDialog(kind){
  $('qJob').value=$('bidName').value.trim()||$('qJob').value;
  if(!quoteBuild()){ $('copyMsg').textContent='Type a cost in step 2 first.'; return false; }
  if(!cur.id||dirty) saveCurrent();
  if(!qIndSet) $('qInd').value=defaultIndFor(model,bizLoad().last);
  custFillPicker(); renderLibPick(); $('qMsg').textContent='';
  pdfLib().catch(function(){});
  const st=stageOf(curBid());
  setKind(kind||(st==='paid'?'paid':(st==='billed'?'bill':'quote')));
  $('quoteDlg').showModal(); return true;
}
$('quoteBtn').addEventListener('click',function(){ openSendDialog(); });
$('quoteBtnOld').addEventListener('click',function(){""")
sub('<button id="quoteBtn" type="button" class="primary bigbtn">Make the customer quote</button>',
    '<button id="quoteBtn" type="button" class="primary bigbtn">Send it to the customer</button><button id="quoteBtnOld" type="button" hidden></button>')

# ================================================================ Active quotes (replaces the Bids page)
cut('  <div id="viewSaved" hidden>', '  <!-- ===== My business ===== -->', '''  <div id="viewSaved" hidden>
    <div class="viewhead">
      <div><h1>Active quotes</h1><p class="lede" style="margin:6px 0 0">Every quote you sent. When the job is done, press Send bill. When they pay, press Mark as paid.</p></div>
      <div class="toolrow">
        <div hidden><select id="statusSel" aria-hidden="true" tabindex="-1"><option value="all">All bids</option></select></div>
        <button type="button" class="primary" data-new="bid">+ New quote</button>
      </div>
    </div>
    <div id="savedEmpty" class="card note-empty"><strong>Nothing here yet</strong><span>Make a quote and send it to your customer. It shows up here.</span><button type="button" class="primary" data-new="bid">+ New quote</button></div>
    <div id="savedTableWrap"><table hidden><tbody id="savedRows"></tbody></table>
      <section class="aqsec" id="aqQuoted"><h2>Quotes sent <small>waiting for an answer</small></h2><div class="aqlist"></div></section>
      <section class="aqsec" id="aqBilled"><h2>Bills sent <small>waiting to be paid</small></h2><div class="aqlist"></div></section>
      <section class="aqsec" id="aqDraft"><h2>Not sent yet</h2><div class="aqlist"></div></section>
      <details class="aqsec aqdone" id="aqPaid"><summary><h2>Paid</h2></summary><div class="aqlist"></div></details>
      <details class="aqsec aqdone" id="aqLost"><summary><h2>Customer said no</h2></summary><div class="aqlist"></div></details>
    </div>
    <p class="hint" id="savedMsg" role="status" style="margin-top:10px"></p>
  </div>

  <!-- ===== Customers ===== -->
  <div id="viewCustomers" hidden>
    <div class="viewhead">
      <div><h1>Customers</h1><p class="lede" style="margin:6px 0 0">People you send quotes to are saved here. Press New quote to start one for them.</p></div>
      <div class="toolrow"><button type="button" class="primary" id="custAdd">+ Add a customer</button></div>
    </div>
    <section class="card bzsimple" id="custForm" hidden>
      <h2 id="custFormH">New customer</h2>
      <div class="field"><label for="cuName">Name</label><input type="text" id="cuName" maxlength="80" autocomplete="off"></div>
      <div class="field"><label for="cuPhone">Phone</label><input type="tel" id="cuPhone" maxlength="40" autocomplete="off" inputmode="tel"></div>
      <div class="field"><label for="cuEmail">Email <em>(optional)</em></label><input type="email" id="cuEmail" maxlength="120" autocomplete="off"></div>
      <div class="field"><label for="cuAddr">Address <em>(optional)</em></label><input type="text" id="cuAddr" maxlength="160" autocomplete="off"></div>
      <div class="btnrow"><button type="button" class="primary" id="cuSave">Save</button><button type="button" class="ghost" id="cuCancel">Cancel</button></div>
      <p class="status" id="cuMsg" role="status"></p>
    </section>
    <div id="custList"></div>
  </div>

  <!-- ===== My business ===== -->''')

cut("// ===== Bids =====\nfunction renderSaved(){", "$('saveBtn').addEventListener('click',function(){ saveCurrent(); });", r"""// ===== Active quotes: quote -> bill -> paid =====
function aqCard(b){
  const st=stageOf(b), N=evaluate(b).N, who=(b.quote&&b.quote.cust)||'', amt=(st==='billed'||st==='paid')&&b.billTotal!==null?b.billTotal:(N.priced?N.rev:null);
  const when=st==='paid'?'Paid '+fmtDate(b.paidAt)+(b.invAt?' · paid invoice sent':''):(st==='billed'?'Bill sent '+fmtDate(b.billedAt):(st==='quoted'?'Quote sent '+fmtDate(b.sentAt):'Saved '+fmtDate(b.updatedAt)));
  const btn=function(act,label,cls){ return '<button type="button" class="'+(cls||'')+'" data-aq="'+act+'" data-id="'+esc(b.id)+'">'+label+'</button>'; };
  let acts='';
  if(st==='quoted') acts=btn('bill','Send bill','primary')+btn('change','Change the price')+btn('no','Customer said no','ghost');
  else if(st==='billed') acts=btn('paid','Mark as paid','primary')+btn('rebill','Send bill again')+btn('change','Change the bill','ghost');
  else if(st==='paid') acts=btn('invoice','Send paid invoice','primary')+btn('open','Open','ghost');
  else if(st==='draft') acts=btn('open','Finish and send','primary')+btn('rm','Delete','ghost');
  else acts=btn('open','Open')+btn('rm','Delete','ghost');
  return '<article class="aqcard"><div class="aqtop"><div><h3>'+esc(b.name)+'</h3><p>'+(who?esc(who)+' · ':'')+when+'</p></div><div class="aqamt">'+(amt!==null?usd0.format(amt):'—')+'</div></div><div class="aqacts">'+acts+'</div></article>';
}
function renderSaved(){
  const by={quoted:[],billed:[],draft:[],paid:[],lost:[]};
  bids.slice().sort(function(x,y){ return y.updatedAt-x.updatedAt; }).forEach(function(b){ by[stageOf(b)].push(b); });
  $('savedEmpty').hidden=bids.length>0; $('savedTableWrap').hidden=!bids.length;
  [['aqQuoted','quoted'],['aqBilled','billed'],['aqDraft','draft'],['aqPaid','paid'],['aqLost','lost']].forEach(function(r){
    const el=$(r[0]), list=by[r[1]]; el.hidden=!list.length; el.querySelector('.aqlist').innerHTML=list.map(aqCard).join('');
    const h=el.querySelector('h2'); if(h&&!h.dataset.base) h.dataset.base=h.innerHTML; if(h) h.innerHTML=h.dataset.base+' <span class="count">'+list.length+'</span>';
  });
  refreshStatus();
}
$('statusSel').addEventListener('change',renderSaved);
$('savedTableWrap').addEventListener('click',function(e){
  const t=e.target.closest('[data-aq]'); if(!t) return;
  const b=bids.find(function(z){ return z.id===t.dataset.id; }); if(!b) return;
  const a=t.dataset.aq;
  if(a==='rm'){ if(!confirm('Delete "'+b.name+'"? This cannot be undone.')) return; bids=bids.filter(function(z){ return z.id!==b.id; }); persist(); if(cur.id===b.id){ cur={id:null,createdAt:null}; dirty=true; } renderSaved(); $('savedMsg').textContent='Deleted.'; return; }
  if(a==='no'){ b.status='lost'; b.updatedAt=Date.now(); persist(); renderSaved(); return; }
  if(a==='paid'){ if(!confirm('Mark "'+b.name+'" as paid?')) return; b.paidAt=Date.now(); b.status='won'; b.updatedAt=Date.now(); persist(); renderSaved(); $('savedMsg').textContent='Marked as paid. You can send a paid invoice from the Paid list.'; return; }
  if(!confirmLeave()) return;
  loadIntoCalc(b);
  if(a==='open'||a==='change'){ showView('calc'); if(a==='change') $('copyMsg').textContent='Change the numbers, then press Send it to the customer to send a new quote or a bill.'; return; }
  if(a==='bill'||a==='rebill') openSendDialog('bill');
  if(a==='invoice') openSendDialog('paid');
});
$('quoteDlg').addEventListener('close',function(){ if(document.body.dataset.view==='saved') renderSaved(); if(document.body.dataset.view==='customers') renderCustomers(); });

// ===== Customers: saved when you send them something, or added by hand =====
function custList(){ return bizLoad().customers.slice().sort(function(a,b){ return a.name.localeCompare(b.name); }); }
function custRemember(){
  const name=$('qCust').value.trim(); if(!name) return;
  const b=bizLoad(), phone=$('qCPhone').value.trim(), email=$('qCEmail').value.trim(), addr=$('qCAddr').value.trim();
  const digits=function(x){ return String(x||'').replace(/\D/g,''); };
  let c=b.customers.find(function(x){ return x.name.toLowerCase()===name.toLowerCase()&&(!phone||!x.phone||digits(x.phone)===digits(phone)); });
  if(!c){ c={id:uid(),name:name,email:'',phone:'',address:'',notes:'',updated:0}; b.customers.push(c); }
  if(phone) c.phone=phone; if(email) c.email=email; if(addr) c.address=addr; c.updated=Date.now();
  bizSave(b);
}
function custFillPicker(){
  const list=custList(); $('qPickWrap').hidden=!list.length;
  $('qPickCust').innerHTML='<option value="">Pick a saved customer</option>'+list.map(function(c){ return '<option value="'+esc(c.id)+'">'+esc(c.name)+(c.phone?' · '+esc(c.phone):'')+'</option>'; }).join('');
}
$('qPickCust').addEventListener('change',function(){
  const c=bizLoad().customers.find(function(x){ return x.id===$('qPickCust').value; }); if(!c) return;
  $('qCust').value=c.name; $('qCPhone').value=c.phone; $('qCEmail').value=c.email; $('qCAddr').value=c.address; touch(); renderQuote();
});
let custEditing=null;
function renderCustomers(){
  const list=custList(), counts={};
  bids.forEach(function(b){ const n=((b.quote&&b.quote.cust)||'').toLowerCase(); if(n) counts[n]=(counts[n]||0)+1; });
  $('custList').innerHTML=list.length?list.map(function(c){
    const n=counts[c.name.toLowerCase()]||0;
    return '<article class="aqcard"><div class="aqtop"><div><h3>'+esc(c.name)+'</h3><p>'+[c.phone,c.email,c.address].filter(Boolean).map(esc).join(' · ')+(n?'<br>'+plural(n,'quote'):'')+'</p></div></div><div class="aqacts"><button type="button" class="primary" data-cu="new" data-id="'+esc(c.id)+'">New quote</button><button type="button" data-cu="edit" data-id="'+esc(c.id)+'">Edit</button><button type="button" class="ghost" data-cu="rm" data-id="'+esc(c.id)+'">Delete</button></div></article>';
  }).join(''):'<div class="card note-empty"><strong>No customers yet</strong><span>When you send someone a quote, they are saved here. You can also add one now.</span></div>';
}
function custShowForm(c){
  custEditing=c?c.id:null; $('custForm').hidden=false; $('custFormH').textContent=c?'Edit customer':'New customer';
  $('cuName').value=c?c.name:''; $('cuPhone').value=c?c.phone:''; $('cuEmail').value=c?c.email:''; $('cuAddr').value=c?c.address:''; $('cuMsg').textContent='';
  $('cuName').focus(); $('custForm').scrollIntoView({block:'nearest'});
}
$('custAdd').addEventListener('click',function(){ custShowForm(null); });
$('cuCancel').addEventListener('click',function(){ $('custForm').hidden=true; });
$('cuSave').addEventListener('click',function(){
  const name=$('cuName').value.trim(); if(!name){ $('cuMsg').textContent='Please type a name.'; $('cuName').focus(); return; }
  const b=bizLoad(); let c=custEditing&&b.customers.find(function(x){ return x.id===custEditing; });
  if(!c){ c={id:uid(),name:'',email:'',phone:'',address:'',notes:'',updated:0}; b.customers.push(c); }
  c.name=name; c.phone=$('cuPhone').value.trim(); c.email=$('cuEmail').value.trim(); c.address=$('cuAddr').value.trim(); c.updated=Date.now();
  bizSave(b); $('custForm').hidden=true; renderCustomers();
});
$('custList').addEventListener('click',function(e){
  const t=e.target.closest('[data-cu]'); if(!t) return;
  const b=bizLoad(), c=b.customers.find(function(x){ return x.id===t.dataset.id; }); if(!c) return;
  if(t.dataset.cu==='edit') return custShowForm(c);
  if(t.dataset.cu==='rm'){ if(!confirm('Delete '+c.name+' from your customers? Their quotes stay.')) return; b.customers=b.customers.filter(function(x){ return x.id!==c.id; }); bizSave(b); renderCustomers(); return; }
  if(!confirmLeave()) return;
  resetBid(); qSet({cust:c.name,phone:c.phone,email:c.email,addr:c.address}); showView('calc');
  $('copyMsg').textContent='New quote for '+c.name+'. Their details are filled in when you send it.';
});

$('saveBtn').addEventListener('click',function(){ saveCurrent(); });""")

# old Bids row handlers are gone; keep the list ids the rest of the app expects
sub("const VIEWS={home:'viewHome',calc:'viewCalc',saved:'viewSaved',biz:'viewBiz',account:'viewAccount'};",
    "const VIEWS={home:'viewHome',calc:'viewCalc',saved:'viewSaved',customers:'viewCustomers',biz:'viewBiz',account:'viewAccount'};")
sub("  if(name==='biz') renderBiz();\n", "  if(name==='biz') renderBiz();\n  if(name==='customers') renderCustomers();\n")

# ---- navigation: Active quotes and Customers
CUST_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5 6.5-5s5.5 1.5 6.5 5M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2 .7 3.2 2.3 3.8 5"/></svg>'
import re
m = re.search(r'(<button type="button" class="tab" data-view="saved">.*?)Bids <span class="count" id="savedCount"', s)
assert m
sub('Bids <span class="count" id="savedCount"', 'Active quotes <span class="count" id="savedCount"')
sub('</svg><span>Bids</span></button>', '</svg><span>Active quotes</span></button>')
sub('    <button type="button" class="tab" data-view="biz"><svg', '    <button type="button" class="tab" data-view="customers">' + CUST_ICON + 'Customers</button>\n    <button type="button" class="tab" data-view="biz"><svg')
sub('<span>Active quotes</span></button>\n  <button type="button" class="tab" data-view="biz"><svg', '<span>Active quotes</span></button>\n  <button type="button" class="tab" data-view="customers">' + CUST_ICON + '<span>Customers</span></button>\n  <button type="button" class="tab" data-view="biz"><svg')
sub("  .bnav{grid-template-columns:repeat(5,minmax(0,1fr))}", "  .bnav{grid-template-columns:repeat(6,minmax(0,1fr))}\n  .bnav .tab{font-size:10.5px}")
# the count on the tab is what is still open: quotes and bills waiting
sub("function updateNavCounts(){ const n=bids.length, el=$('savedCount'); el.textContent=n; el.dataset.n=n; }",
    "function updateNavCounts(){ const n=bids.filter(function(b){ const st=stageOf(b); return st==='quoted'||st==='billed'; }).length, el=$('savedCount'); el.textContent=n; el.dataset.n=n; }")
sub("function statusPill(b){ return b.status==='won'?'<span class=\"pill good\">Won</span>':(b.status==='lost'?'<span class=\"pill bad\">Lost</span>':''); }",
    "function statusPill(b){ const st=stageOf(b); return st==='paid'?'<span class=\"pill good\">Paid</span>':(st==='billed'?'<span class=\"pill warn\">Bill sent</span>':(st==='quoted'?'<span class=\"pill info\">Quote sent</span>':(st==='lost'?'<span class=\"pill bad\">Said no</span>':'<span class=\"pill\">Not sent</span>'))); }")

# Home: one line that says what is owed
sub('    <div id="homeSetup"></div>', '    <div id="homeSetup"></div>\n    <p class="homeowed" id="homeOwed" hidden></p>')
sub("  setupRefresh();\n  updateNavCounts();\n}", """  const owed=bids.filter(function(b){ return stageOf(b)==='billed'; }), sum=owed.reduce(function(a,b){ return a+(b.billTotal||evaluate(b).N.rev||0); },0);
  $('homeOwed').hidden=!owed.length;
  $('homeOwed').innerHTML=owed.length?'Waiting to be paid: <b>'+usd0.format(sum)+'</b> on '+plural(owed.length,'bill')+'. <button type="button" class="link" data-view="saved">See them</button>':'';
  setupRefresh();
  updateNavCounts();
}""")

# ================================================================ My business: how customers pay, and the language of customer papers
sub("  b.company={name:sstr(c.name,80),contact:sstr(c.contact,130),phone:sstr(c.phone,40),email:sstr(c.email,80),address:sstr(c.address,160),website:sstr(c.website,80),pay:sstr(c.pay,1500)};",
    "  b.company={name:sstr(c.name,80),contact:sstr(c.contact,130),phone:sstr(c.phone,40),email:sstr(c.email,80),address:sstr(c.address,160),website:sstr(c.website,80),pay:sstr(c.pay,300),docLang:c.docLang==='es'?'es':'en'};")
sub("function bizBlank(){ return {company:{name:'',contact:'',phone:'',email:'',address:'',website:'',pay:''},creds:[],clauses:[],customers:[],last:''}; }",
    "function bizBlank(){ return {company:{name:'',contact:'',phone:'',email:'',address:'',website:'',pay:'',docLang:'en'},creds:[],clauses:[],customers:[],last:''}; }")
sub("""      <div class="field"><label for="bzTerms">Your terms <em>(optional)</em></label>""",
    """      <div class="field"><label for="bzPay">How customers pay you <em>(optional)</em></label><input type="text" id="bzPay" maxlength="300" autocomplete="off"><small>Printed on every bill. For example your Zelle number, or who to make checks out to.</small></div>
      <div class="field"><label for="bzDocLang">Quotes and bills are written in</label><select id="bzDocLang"><option value="en">English</option><option value="es">Español (Spanish)</option></select></div>
      <div class="field"><label for="bzTerms">Your terms <em>(optional)</em></label>""")
sub("const BZ_IDS=['bzName','bzPhone','bzEmail','bzAddr','bzLic','bzTerms'];", "const BZ_IDS=['bzName','bzPhone','bzEmail','bzAddr','bzPay','bzDocLang','bzLic','bzTerms'];")
sub("  $('bzLic').value=lic?lic.number:''; $('bzTerms').value=tm?tm.text:'';", "  $('bzLic').value=lic?lic.number:''; $('bzTerms').value=tm?tm.text:''; $('bzPay').value=b.company.pay||''; $('bzDocLang').value=b.company.docLang==='es'?'es':'en';")
sub("  b.company=Object.assign({},b.company,{name:v('bzName'),phone:phone,email:email,address:v('bzAddr'),contact:[phone,email].filter(Boolean).join(' · ')});",
    "  b.company=Object.assign({},b.company,{name:v('bzName'),phone:phone,email:email,address:v('bzAddr'),pay:v('bzPay'),docLang:$('bzDocLang').value==='es'?'es':'en',contact:[phone,email].filter(Boolean).join(' · ')});")
sub("BZ_IDS.forEach(function(id){ $(id).addEventListener('input',function(){ bzWrite(); $('bzCoMsg').textContent=''; }); });",
    "BZ_IDS.forEach(function(id){ $(id).addEventListener('input',function(){ bzWrite(); $('bzCoMsg').textContent=''; }); $(id).addEventListener('change',function(){ bzWrite(); }); });")

# ---- styles for the new pieces
sub(".danger-zone{margin-top:18px;max-width:640px}", """.danger-zone{margin-top:18px;max-width:640px}
.qkinds{display:inline-grid;grid-auto-flow:column;gap:6px;background:var(--field);padding:5px;border-radius:12px;margin:0 0 12px}
.qkind{font-size:16px;font-weight:700;padding:10px 18px;border-radius:9px;border:0;background:transparent;color:var(--muted);box-shadow:none}
.qkind.on{background:var(--surface);color:var(--ink);box-shadow:0 1px 3px rgba(15,23,42,.18)}
.aqsec{margin:0 0 18px}.aqsec h2{font-size:19px;margin:0 0 10px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}.aqsec h2 small{font-weight:500;color:var(--muted);font-size:14px}
.aqdone summary{cursor:pointer;list-style:none}.aqdone summary::-webkit-details-marker{display:none}
.aqlist{display:grid;gap:10px}
.aqcard{background:var(--surface);border:1px solid var(--line2);border-radius:14px;padding:14px 16px}
.aqtop{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}.aqtop h3{margin:0;font-size:18px}.aqtop p{margin:3px 0 0;color:var(--muted);font-size:14px}
.aqamt{font-size:22px;font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums}
.aqacts{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.aqacts button{font-size:16px;padding:11px 16px}
.homeowed{font-size:17px;margin:0 0 14px}.homeowed .link{font-size:17px}""")

open(H + 'template.html', 'w', encoding='utf-8').write(s)
print('ok', len(s))
