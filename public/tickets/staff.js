(() => {
 const form=document.querySelector('#check-in'), status=document.querySelector('#status'), tbody=document.querySelector('tbody'), video=document.querySelector('video'), camera=document.querySelector('#camera');
 async function api(path,data){const r=await fetch('/api/nye/admin/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{cache:'no-store'});const x=await r.json();if(!r.ok)throw Error(r.status===401?'Sign in to AMICA Admin, then reload this page.':x.error);return x;}
 async function load(){
   const {orders}=await api('orders');
   const by={party:0,dinner:0,checked:0};tbody.replaceChildren();
   for(const o of orders){by[o.kind]+=o.qty;by.checked+=o.checked_in;const tr=document.createElement('tr');
     for(const value of [o.buyer_name,o.kind,o.qty,o.checked_in,[o.table_time,o.booking_ref].filter(Boolean).join(' · ')]){const td=document.createElement('td');td.textContent=value??'';tr.append(td);}tbody.append(tr);}
   document.querySelector('#summary').textContent='Party: '+by.party+' · Dinner: '+by.dinner+' · Checked in: '+by.checked+' · Sales: £'+(by.party*20+by.dinner*55);
 }
 form.addEventListener('submit',async e=>{e.preventDefault();try{const a=await api('check-in',{code:form.elements.code.value.trim().toLowerCase()});form.reset();status.textContent='Checked in: '+a.kind;await load();}catch(err){status.textContent=err.message;}});
 if('BarcodeDetector' in window && navigator.mediaDevices?.getUserMedia){
  camera.hidden=false;camera.addEventListener('click',async()=>{
    let stream;try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});video.srcObject=stream;video.hidden=false;await video.play();const detector=new BarcodeDetector({formats:['qr_code']});
      for(let tries=0;tries<120;tries++){const found=await detector.detect(video);if(found[0]){form.elements.code.value=found[0].rawValue;form.requestSubmit();return;}await new Promise(r=>setTimeout(r,200));}
      status.textContent='No QR code detected. Scan again or paste the code.';
    }catch{status.textContent='Camera unavailable. Paste the ticket code.';}finally{stream?.getTracks().forEach(t=>t.stop());video.hidden=true;video.srcObject=null;}
  });
 }
 load().catch(e=>status.textContent=e.message);
})();
