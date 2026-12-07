$('qSend').addEventListener('click',async function(){
  const q0=renderQuote(); if(!q0) return;
  let q=q0, f=(qPdf.file&&qPdf.key===qPdfKey(q0))?qPdf.file:null;
  if(!f){ const r=await qMakePdf(); if(!r) return; q=r.q; f=r.f; }
  if(navigator.canShare&&navigator.canShare({files:[f]})){
    try{ await navigator.share({files:[f],title:'Quote: '+q.job,text:quoteMessage(q,{attached:true})}); $('qMsg').textContent='Shared. '+markSent(); }
    catch(e){
      if(e&&e.name==='AbortError') $('qMsg').textContent='Cancelled. Nothing was sent.';
      else if(e&&e.name==='NotAllowedError') $('qMsg').textContent='Your PDF is ready. Tap Send quote once more to share it.';
      else { downloadFile(f); $('qMsg').textContent='Sharing did not work here, so the PDF was saved to your device. Attach it to your message.'; }
    }
  } else {
    downloadFile(f);
    $('qMsg').textContent='Saved '+f.name+' to your device. Attach it to an email or text. Email it opens a draft for you.';
  }
});
$('qPdf').addEventListener('click',async function(){
  const r=await qMakePdf(); if(!r) return;
  downloadFile(r.f); $('qMsg').textContent='Saved '+r.f.name+' to your device.';
});
$('qEmail').addEventListener('click',async function(){
  const q=renderQuote(); if(!q) return; const to=q.customer.email;
  openExternal('mailto:'+(to.indexOf('@')>0?encodeURIComponent(to):'')+'?subject='+encodeURIComponent('Quote: '+q.job+(q.company.name?' from '+q.company.name:''))+'&body='+encodeURIComponent(quoteMessage(q,{attached:true})));
  $('qMsg').textContent='Opening your email app. '+markSent();
  const r=await qMakePdf(); if(!r) return;
  downloadFile(r.f); $('qMsg').textContent='Your email draft is open and the PDF ('+r.f.name+') was saved to your device. Attach it, then press send.';
});
// Text it: the customer gets the quote itself (the PDF page, like the paper you see here) plus a short note.
$('qText').addEventListener('click',async function(){
  const q0=renderQuote(); if(!q0) return;
  let q=q0, f=(qPdf.file&&qPdf.key===qPdfKey(q0))?qPdf.file:null;
  if(!f){ const r=await qMakePdf(); if(!r) return; q=r.q; f=r.f; }
  const note=textMessage(q,{attached:true});
  if(navigator.canShare&&navigator.canShare({files:[f]})){
    try{ await navigator.share({files:[f],text:note}); $('qMsg').textContent='Sent. Your customer sees the full quote as a PDF page in the text. '+markSent(); return; }
    catch(e){
      if(e&&e.name==='AbortError'){ $('qMsg').textContent='Cancelled. Nothing was sent.'; return; }
      if(e&&e.name==='NotAllowedError'){ $('qMsg').textContent='Your quote is ready. Tap Text it once more, then pick Messages and your customer.'; return; }
    }
  }
  // This device cannot attach files from a web page (most computers): save the PDF and open Messages with the note.
  downloadFile(f);
  const to=q.customer.phone.replace(/[^\d+]/g,'');
  openExternal('sms:'+to+'?&body='+encodeURIComponent(note));
  $('qMsg').textContent='Saved '+f.name+'. Drag it into the text so your customer gets the full quote, then press send. '+markSent();
});
