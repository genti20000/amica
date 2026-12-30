(() => {
 const box=document.querySelector('#amica-group-tickets');
 if(!box)return;
 const form=box.querySelector('form'), msg=box.querySelector('[role="status"]'), fields=box.querySelector('[data-dinner]'), output=box.querySelector('output'), submit=form.querySelector('button');
 const mode=form.elements.kind, amount=form.elements.quantity;
 const params=new URLSearchParams(location.search); const order=params.get('order'); const preferred=box.hasAttribute('data-party-only')?'party':params.get('kind');
 let stock=null, key='', signature='';
 function set(text){msg.textContent=text;}
 function update(){
   const dinner=mode.value==='dinner';
   fields.hidden=!dinner;form.elements.bookingRef.required=dinner;
   const max=Math.min(20,stock?.[mode.value]??0);
   amount.max=String(Math.max(max,1));
   if(max&&Number(amount.value)>max)amount.value=String(max);
   const q=Number(amount.value);
   output.textContent=q>0?'£'+(q*(dinner?55:20)).toFixed(2):'';
   submit.disabled=max===0;
   if(!max && stock) set('No tickets are available for this option right now.');
   else if(msg.textContent==='No tickets are available for this option right now.')set('');
 }
 async function api(path,data){
   const r=await fetch(path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{cache:'no-store'});
   const s=await r.json();if(!r.ok)throw Error(s.error||'Please try again.');return s;
 }
 async function refresh(){
   try{
     const a=await api('/api/nye/availability');
     stock=a.available;
     const ep=a.enabled||{};
     const eventNode=document.getElementById('nye-event');
     if(eventNode && typeof ep.party==='boolean' && Number.isInteger(stock.party)){
       const eventData=JSON.parse(eventNode.textContent);
       eventData.offers[0].availability='https://schema.org/'+(ep.party && stock.party>0?'InStock':'OutOfStock');
       eventNode.textContent=JSON.stringify(eventData);
     }
     const partyStatus=document.querySelector('[data-party-status]');
     const partyGroup=document.querySelector('[data-party-group]');
     if(partyGroup)partyGroup.hidden=!ep.party || stock.party===0;
     if(partyStatus)partyStatus.textContent=ep.party&&stock.party>0?'£20 party tickets available.':'No further party tickets are currently available online.';
     if(!ep.party&&!ep.dinner&&!order){
       if(preferred){box.hidden=false;form.hidden=true;set('Group ticket checkout is not currently available.');}
       return;
     }
     box.hidden=!preferred&&!order;
     for(const o of mode.options)o.disabled=!ep[o.value];
     if(preferred==='dinner'&&ep.dinner)mode.value='dinner';
     else if(preferred==='party'&&ep.party)mode.value='party';
     else if(mode.selectedOptions[0]?.disabled && !box.hasAttribute('data-party-only'))mode.value=ep.party?'party':'dinner';
     if(preferred==='dinner'&&!ep.dinner){const d=box.querySelector('[data-dinner-off]');if(d)d.hidden=false;}
     set('');update();
     if(preferred&&location.hash==='#amica-group-tickets')requestAnimationFrame(()=>box.scrollIntoView({block:'start'}));
   }catch{
     if(order)set('We cannot check your order yet. Keep this link and try again.');
     else if(preferred){box.hidden=false;submit.disabled=true;set('We cannot check ticket availability right now. Please refresh this page and try again.');requestAnimationFrame(()=>box.scrollIntoView({block:'start'}));}
   }
 }
 mode.addEventListener('change',update);amount.addEventListener('input',update);
 form.addEventListener('submit',async(ev)=>{
   ev.preventDefault();
   const data={kind:mode.value,quantity:Number(amount.value),name:form.elements.name.value.trim(),email:form.elements.email.value.trim(),bookingRef:fields.hidden?'':form.elements.bookingRef.value.trim()};
   const fp=JSON.stringify(data);
   if(fp!==signature){signature=fp;key=crypto.randomUUID();}
   submit.disabled=true;set('Holding your tickets and opening Stripe…');
   try{const a=await api('/api/nye/checkout',{...data,requestId:key}); try { if (new URL(a.url,location.origin).origin==='https://checkout.stripe.com') window.amicaAnalytics?.checkoutStarted(data.kind,data.quantity,key); } catch (_) {} location.assign(a.url);}
   catch(e){set(e.message);update();}
 });
 async function showOrder(){
   box.hidden=false;form.hidden=true;
   box.querySelector('#checkout-heading').textContent='Your AMICA tickets';
   box.querySelector('.checkout-title p').textContent='Check your payment status and view your tickets.';
   requestAnimationFrame(()=>box.scrollIntoView({block:'start'}));
   set('Checking your payment…');
   for(let i=0;i<6;i++){
     try{
       const a=await api('/api/nye/order',{orderId:order});
       if(a.state==='paid'){
         try { void window.amicaAnalytics?.paidOrder(a.state,a.kind,a.quantity,order); } catch (_) {}
         set('Payment confirmed. Save this page or show each pass at the door.'+(a.tableTime?' Your table: '+a.tableTime+'.':''));
         const list=box.querySelector('[data-passes]');
         for(const [i,code] of a.passes.entries()){
           const card=document.createElement('div');card.className='nye-pass';
           const title=document.createElement('strong');title.textContent='AMICA '+a.kind+' ticket '+(i+1)+' of '+a.quantity;card.append(title);
           if(typeof qrcode==='function'){
             const qr=qrcode(0,'M');qr.addData(code);qr.make();const svg=qr.createSvgTag({cellSize:4,margin:12,scalable:true});
             const doc=new DOMParser().parseFromString(svg,'image/svg+xml');card.append(document.importNode(doc.documentElement,true));
           }
           const label=document.createElement('code');label.textContent=code;card.append(label);list.append(card);
         }
         return;
       }
       if(a.state==='expired'){set('This checkout expired. No tickets were issued.');return;}
       if(a.state==='open' && typeof a.resumeUrl==='string' && /^https:\/\/checkout\.stripe\.com\//.test(a.resumeUrl)){
         set('Payment has not been received. Your checkout is still open. ');
         const retry=document.createElement('a');retry.href=a.resumeUrl;retry.textContent='Resume Stripe payment';msg.append(retry);
         return;
       }
     }catch(e){if(i===5){set(e.message);return;}}
     await new Promise(r=>setTimeout(r,1400));
   }
   set('No payment confirmed yet. If you paid, keep this link and refresh in a moment. If you cancelled, start a new order after this hold expires.');
 }
 if(order)void showOrder();else void refresh();
})();
