import { randomUUID } from 'node:crypto';
import type { Express, Request, Response } from 'express';
import { db, transaction, createReservation, logAudit, BookingValidationError } from './db.js';
import { checkoutOriginAllowed, verifiedPartyCapacity, resolveDuePartySession } from './nyeCapacity.js';
import { isKaraokeRoom } from '../src/lib/bookingCapacity.js';

const event = 'nye-2026';
const eventDate = '2026-12-31';
const saleEnds = Date.parse('2026-12-31T21:30:00Z');
const origin = 'https://www.amicasoho.com';
const validId = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
const kindMap = {party:{price:2000,name:'AMICA Soho NYE 2026 – Party'}, dinner:{price:5500,name:'AMICA Soho NYE 2026 – Dinner'}};
type Kind = keyof typeof kindMap;
type Order = {id:string;kind:Kind;qty:number;unit_pence:number;email:string;buyer_name:string;booking_ref:string|null;table_time:string|null;state:string;stripe_id:string|null;expires_at:Date;emailed_at:Date|null};
type Session = {id?:string;livemode?:boolean;url?:string;status?:string;payment_status?:string;amount_total?:number;currency?:string;metadata?:Record<string,string>};
class TicketIssue extends Error { readonly status:number; constructor(status:number,message:string){super(message);this.status=status;} }
function checkoutKey() {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key || !/^(sk|rk)_live_/.test(key) || !process.env.STRIPE_WEBHOOK_SECRET?.startsWith('whsec_'))
    throw new TicketIssue(503,'Ticket checkout is temporarily unavailable.');
  return key;
}
async function stripe(path:string, body?:URLSearchParams, id?:string) {
  const key = checkoutKey();
  const h:Record<string,string> = {Authorization:'Bearer '+key};
  if(body) h['Content-Type']='application/x-www-form-urlencoded';
  if(id) h['Idempotency-Key']='amica-nye-2026-'+id;
  const r=await fetch('https://api.stripe.com/v1/checkout/sessions'+path,{method:body?'POST':'GET',headers:h,body:body?.toString(),signal:AbortSignal.timeout(8500)});
  const data=await r.json().catch(()=>null) as (Session & {error?:{type?:string;code?:string;param?:string}})|null;
  if (!r.ok) console.error('AMICA NYE Stripe request rejected', {status:r.status, requestId:r.headers.get('request-id'), type:data?.error?.type, code:data?.error?.code, parameter:data?.error?.param});
  return {r,data};
}
const dinnerRef = (id:string) => 'AMICA-NYE-'+id.toLowerCase();
async function expireOrder(c: Parameters<Parameters<typeof transaction>[0]>[0], o:Order, stripeId:string|null) {
  await c.query("update amica_tickets.orders set state='expired',stripe_id=coalesce(stripe_id,$2) where id=$1",[o.id,stripeId]);
  if(o.booking_ref===dinnerRef(o.id)){
    await c.query("update public.reservations set status='Cancelled',payment_status='expired',updated_at=now() where booking_id=$1 and status='Pending Payment' and payment_status='pending'",[o.booking_ref]);
  }
}
const orderSql = 'select * from amica_tickets.orders where id=$1 and event_key=$2';
function belongs(o:Order,s:Session) {
  return s.livemode===true && /^cs_live_[a-z0-9]+$/i.test(s.id||'') &&
    s.metadata?.booking_type==='amica_nye_ticket' && s.metadata.order_id===o.id &&
    s.metadata.event_key===event && s.metadata.ticket_kind===o.kind &&
    s.currency==='gbp' && s.amount_total===o.qty*o.unit_pence &&
    (o.stripe_id===null || o.stripe_id===s.id);
}
async function emailPaid(o:Order) {
  if (o.emailed_at || !process.env.RESEND_API_KEY) return;
  const url=origin+'/tickets/?order='+o.id;
  const r = await fetch('https://api.resend.com/emails',{method:'POST',headers:{
    Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'amica-nye-ticket/'+o.id
  },body:JSON.stringify({from:'AMICA Soho <reservations@amicasoho.com>',to:[o.email],
    subject:'Your AMICA Soho New Year’s Eve tickets',
    text:'Payment confirmed for '+o.qty+' '+o.kind+' ticket(s). Your individual entry passes: '+url+'\n31 December 2026, 23 Frith Street, London W1D 4RR.'+(o.table_time?'\nYour reserved table time: '+o.table_time+'.':'\nParty doors 10 pm. Last entry 1:30 am.')}),
    signal:AbortSignal.timeout(4500)}).catch(()=>null);
  if(r?.ok) await db.query('update amica_tickets.orders set emailed_at=now() where id=$1 and emailed_at is null',[o.id]);
}
export async function settleNyeStripe(s:Session) {
  const order=s.metadata?.order_id;
  if(!validId(order)) throw new TicketIssue(400,'Invalid ticket payment reference.');
  const paid=await transaction(async c=>{
    await c.query('SELECT pg_advisory_xact_lock(230017)');
    const o=(await c.query(orderSql+' for update',[order,event])).rows[0] as Order|undefined;
    if(!o || !belongs(o,s)) throw new TicketIssue(409,'Payment does not match the ticket order.');
    if(s.status==='expired' && o.state!=='paid'){
      await expireOrder(c,o,s.id??null);return null;
    }
    if(s.status!=='complete' || s.payment_status!=='paid') return null;
    if(o.state==='expired') throw new TicketIssue(409,'A paid order was previously released; staff review required.');
    if(o.state!=='paid'){
      if(o.booking_ref===dinnerRef(o.id)){
        const updated=await c.query("update public.reservations set status='Confirmed',payment_status='paid',payment_session_id=$2,updated_at=now() where booking_id=$1 and status='Pending Payment' and payment_status='pending' returning booking_id",[o.booking_ref,s.id]);
        if(!updated.rowCount) throw new TicketIssue(409,'Paid dinner table requires staff reconciliation.');
        await logAudit(o.booking_ref,'NYE_DINNER_PAYMENT_CONFIRMED','STRIPE','NYE dinner ticket payment verified.',c);
      }
      await c.query("update amica_tickets.orders set state='paid',stripe_id=$2,paid_at=now() where id=$1",[o.id,s.id]);
      await c.query('insert into amica_tickets.passes(code,order_id) select unnest($1::uuid[]),$2',[Array.from({length:o.qty},()=>randomUUID()),o.id]);
    }
    return o;
  });
  if(paid) await emailPaid(paid);
}
// A five-minute party holding period is shorter than Stripe's minimum hosted
// session lifetime. Never release inventory until Stripe confirms the exact
// session expired; a payment racing the expiration is settled as paid instead.
const partyHoldDue=(o:Order)=>o.kind==='party' && new Date(o.expires_at).getTime()<=Date.now();
const stripeHostedExpiry=(o:Order)=>new Date(o.expires_at).getTime()+(o.kind==='party'?35*60_000:0);
async function closeDueParty(o:Order,s:Session):Promise<Session|null>{
  const path='/'+encodeURIComponent(s.id||'');
  return resolveDuePartySession(s,partyHoldDue(o),x=>belongs(o,x),async()=>{
    const ended=await stripe(path+'/expire',new URLSearchParams(),o.id+'-expire');
    return ended.r.ok?ended.data:null;
  },async()=>{
    const latest=await stripe(path);
    return latest.r.ok?latest.data:null;
  });
}
async function reconcileDue(){
  const stale=(await db.query("select * from amica_tickets.orders where event_key=$1 and state='open' and expires_at<=now() and stripe_id is not null order by expires_at limit 5",[event])).rows as Order[];
  await Promise.allSettled(stale.map(async o=>{
    const {r,data}=await stripe('/'+encodeURIComponent(o.stripe_id!));
    if(!r.ok||!data||!belongs(o,data))return;
    const terminal=await closeDueParty(o,data);
    if(terminal && ['expired','complete'].includes(terminal.status||''))await settleNyeStripe(terminal);
  }));
}
const countSql = "select kind,coalesce(sum(qty),0)::int n from amica_tickets.orders where event_key=$1 and state in ('creating','open','paid') group by kind";
const rosterSql = `select md5(coalesce(string_agg(concat_ws('|',booking_id,guests,reservation_date,time_slot,duration_minutes,seating_area,status),chr(10) order by booking_id),'')) as fingerprint from public.reservations where (reservation_date='2026-12-31' or (reservation_date='2027-01-01' and time_slot<'04:00')) and status in ('Confirmed','Auto-Confirmed','Pending','Pending Payment','Seated')`;
function partyCapacity(a:any,counts:Array<{kind:Kind;n:number}>,stock:number,extra:number,roster:string) {
  const party=counts.find(c=>c.kind==='party')?.n??0, dinner=counts.find(c=>c.kind==='dinner')?.n??0;
  return verifiedPartyCapacity(stock,party+dinner+(a.legacy_party||0)+(a.legacy_dinner||0),extra,roster,party,dinner,a.legacy_party||0,a.legacy_dinner||0);
}
const occupancySql = `with ticketed as (
          select booking_ref,sum(qty)::int covers from amica_tickets.orders
          where event_key=$1 and state in ('creating','open','paid') group by booking_ref
        )
        select coalesce(sum(greatest(0,r.guests-coalesce(t.covers,0))),0)::int extra,
          coalesce(sum(greatest(0,r.guests-coalesce(t.covers,0))) filter (where r.booking_id=$3),0)::int covering
        from public.reservations r left join ticketed t on t.booking_ref=r.booking_id
        where r.reservation_date=$2 and r.status in ('Confirmed','Auto-Confirmed','Pending','Pending Payment','Seated')`;
function stock(a:any, counts:Array<{kind:Kind;n:number}>){
  const used=Object.fromEntries(counts.map(x=>[x.kind,x.n]));
  // Both ticket types include an admission. Dinner must never add seats on top of
  // the existing direct event allowance, even when both options are selling.
  const partyUsed=(a?.legacy_party||0)+(used.party||0), dinnerUsed=(a?.legacy_dinner||0)+(used.dinner||0);
  const shared=Math.max(0,Math.min(50,a?.party_limit||0)-partyUsed-dinnerUsed);
  return {party:a?.party_enabled?Math.min(shared,Math.max(0,a.party_limit-partyUsed)):0,
    dinner:a?.dinner_enabled?Math.min(shared,Math.max(0,a.dinner_limit-dinnerUsed)):0};
}
function replyError(res:Response,e:unknown){
  if(e instanceof TicketIssue) return res.status(e.status).json({error:e.message});
  if(e instanceof BookingValidationError) return res.status(409).json({error:e.message});
  console.error('AMICA NYE ticket request failed', e instanceof Error ? e.name : 'UnknownError');
  return res.status(503).json({error:'Ticket checkout is temporarily unavailable. Please try again.'});
}
function sameSite(req:Request) {
  if(!checkoutOriginAllowed(req.headers.origin)) throw new TicketIssue(403,'Invalid ticket checkout origin.');
  if(!req.is('application/json')) throw new TicketIssue(415,'Expected a JSON request.');
}
export function installNyeTickets(app:Express) {
  app.get('/api/nye/availability',async(_req,res)=>{
    try{
      const a=(await db.query('select * from amica_tickets.allocation where event_key=$1',[event])).rows[0];
      if(Date.now()<saleEnds && (a?.party_enabled||a?.dinner_enabled))await reconcileDue();
      let available={party:0,dinner:0};
      if(Date.now()<saleEnds){
        const counts=(await db.query(countSql,[event])).rows;
        available=stock(a,counts);
        if(available.party>0){
          const occupancy=(await db.query(occupancySql,[event,eventDate,''])).rows[0];
          const roster=(await db.query(rosterSql)).rows[0]?.fingerprint;
          available.party=partyCapacity(a,counts,available.party,occupancy.extra,roster);
        }
      }
      const payload:Record<string,unknown>={available,enabled:{party:Boolean(a?.party_enabled),dinner:Boolean(a?.dinner_enabled)}};
      if(process.env.VERCEL_ENV==='preview'){
        const counts=(await db.query(countSql,[event])).rows;
        const roster=(await db.query(rosterSql)).rows[0]?.fingerprint;
        const checks=(await db.query("select conname, pg_get_constraintdef(oid) def from pg_constraint where conrelid='amica_tickets.allocation'::regclass")).rows;
        const occupancy=(await db.query(occupancySql,[event,eventDate,''])).rows[0];
        payload.debug={party_limit:a?.party_limit,dinner_limit:a?.dinner_limit,legacy_party:a?.legacy_party,legacy_dinner:a?.legacy_dinner,counts,roster,checks,stock:stock(a,counts),extra:occupancy?.extra,capacity:partyCapacity(a,counts,stock(a,counts).party,occupancy?.extra,roster)};
      }
      res.set('Cache-Control','no-store').json(payload);
    }catch(e){replyError(res,e);}
  });
  app.post('/api/nye/checkout',async(req,res)=>{
    try{
      sameSite(req); checkoutKey();
      if(Date.now()>=saleEnds) throw new TicketIssue(409,'Online ticket sales are closed.');
      const {kind,quantity,requestId}=req.body ?? {};
      const email=typeof req.body?.email==='string'?req.body.email.trim().toLowerCase():'';
      const name=typeof req.body?.name==='string'?req.body.name.trim():'';
      const existingRef=typeof req.body?.bookingRef==='string'?req.body.bookingRef.trim():'';
      const slot=typeof req.body?.tableTime==='string'?req.body.tableTime:'';
      const phone=typeof req.body?.phone==='string'?req.body.phone.trim():'';
      const notes=typeof req.body?.dietaryNotes==='string'?req.body.dietaryNotes.trim():'';
      const newDinner=kind==='dinner' && !existingRef && !!slot && validId(requestId);
      const booking=newDinner?dinnerRef(requestId):existingRef;
      if(newDinner&&(!/^(?:17|18|19|20|21):(?:00|15|30|45)$/.test(slot)||slot>'21:30'||!phone||phone.length>30||notes.length>2000))
        throw new TicketIssue(400,'Choose a valid dinner time and enter your phone number.');
      if((kind!=='party'&&kind!=='dinner') || !Number.isSafeInteger(quantity) || quantity<1 || quantity>20 ||
         !validId(requestId) || name.length<2 || name.length>100 || email.length>128 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
         booking.length>95 || (kind==='dinner' && !booking)) throw new TicketIssue(400,'Check your name, email, ticket quantity and table reference.');
      await reconcileDue();
      const item=kindMap[kind as Kind];
      const checkoutLimit=20;
      if(quantity>checkoutLimit) throw new TicketIssue(400,'This exceeds the maximum order size.');
      const o=await transaction(async c=>{
        await c.query('SELECT pg_advisory_xact_lock(230017)');
        const a=(await c.query('select * from amica_tickets.allocation where event_key=$1 for update',[event])).rows[0];
        const existing=(await c.query(orderSql,[requestId,event])).rows[0] as Order|undefined;
        if(existing){
          if(existing.email!==email||existing.buyer_name!==name||existing.kind!==kind||existing.qty!==quantity||existing.booking_ref!==(kind==='dinner'?booking:null)||(newDinner&&existing.table_time!==slot))
            throw new TicketIssue(409,'Start a new checkout for the changed order.');
          return existing;
        }
        const activeForEmail=(await c.query("select count(*)::int n from amica_tickets.orders where event_key=$1 and email=$2 and state in ('creating','open')",[event,email])).rows[0].n;
        if(activeForEmail>=2)throw new TicketIssue(429,'You already have ticket checkouts in progress. Complete an existing one first.');
        if(a?.[kind+'_enabled']!==true) throw new TicketIssue(409,'This ticket option is not currently on sale.');
        const counts=(await c.query(countSql,[event])).rows;
        if(quantity>stock(a,counts)[kind as Kind]) throw new TicketIssue(409,'There are not enough tickets left for this order.');
        // Keep the existing shared ticket budget, and conservatively count all
        // current NYE reservations against the venue limit. Existing dinner
        // tables are counted only once when their tickets are purchased.
        const occupancy=(await c.query(occupancySql,
        [event,eventDate,kind==='dinner'&&!newDinner?booking:''])).rows[0];
        const soldOrHeld=counts.reduce((n,row)=>n+row.n,0)+(a.legacy_party||0)+(a.legacy_dinner||0);
        if(kind==='party'){
          const roster=(await c.query(rosterSql)).rows[0]?.fingerprint;
          if(quantity>partyCapacity(a,counts,stock(a,counts).party,occupancy.extra,roster))
            throw new TicketIssue(409,'There is not enough remaining event capacity for this order.');
        }else if(soldOrHeld+occupancy.extra+quantity-Math.min(quantity,occupancy.covering)>80)
          throw new TicketIssue(409,'There is not enough remaining event capacity for this order.');
        let tableTime:string|null=null;
        if(newDinner){
          const previous=(await c.query("select 1 from public.reservations where reservation_date=$1 and lower(email)=$2 and seating_area not like 'Karaoke%' and status in ('Confirmed','Auto-Confirmed','Pending Payment','Pending','Seated') limit 1",[eventDate,email])).rowCount;
          if(previous) throw new TicketIssue(409,'This email already has a table or a checkout in progress. Continue your existing checkout or use the “Already booked” dinner payment link.');
          await createReservation({booking_id:booking,guest_name:name,email,phone,guests:quantity,reservation_date:eventDate,time_slot:slot,seating_area:'Vault Dining',special_occasion:"New Year's Eve Dinner",dietary_notes:notes,total_price_pence:quantity*item.price,statusOverride:'Pending Payment',paymentStatus:'pending',actor:'GUEST_NYE_DINNER_CHECKOUT'},false,c);
          tableTime=slot;
        }else if(kind==='dinner'){
          const b=(await c.query("select guests,email,seating_area,status,time_slot,reservation_date::text as date from public.reservations where booking_id=$1 for update",[booking])).rows[0];
          if(!b||b.date!==eventDate||!['confirmed','auto-confirmed'].includes(String(b.status).toLowerCase())||String(b.email).toLowerCase()!==email||isKaraokeRoom(b.seating_area)||
             !/^\d\d:\d\d$/.test(b.time_slot)||b.time_slot<'17:00'||b.time_slot>'21:30')
            throw new TicketIssue(409,'Use a confirmed 31 December dinner table booking and the email on that reservation.');
          const used=(await c.query("select coalesce(sum(qty),0)::int n from amica_tickets.orders where booking_ref=$1 and state in ('creating','open','paid')",[booking])).rows[0].n;
          if(quantity+used>b.guests) throw new TicketIssue(409,'This exceeds the covers on your table reservation.');
          tableTime=b.time_slot;
        }
        return (await c.query("insert into amica_tickets.orders(id,event_key,kind,qty,unit_pence,email,buyer_name,booking_ref,table_time,state,expires_at) values($1,$2,$3,$4,$5,$6,$7,$8,$9,'creating',date_trunc('second',now())+case when $3='party' then interval '5 minutes' else interval '40 minutes' end) returning *",[requestId,event,kind,quantity,item.price,email,name,kind==='dinner'?booking:null,tableTime])).rows[0] as Order;
      });
      if(o.state==='paid') return res.json({url:origin+'/tickets/?order='+o.id});
      if(o.state==='expired') throw new TicketIssue(409,'This checkout expired. Start another order.');
      let sess:Session|null;
      if(o.stripe_id){
        const {r,data}=await stripe('/'+encodeURIComponent(o.stripe_id));
        if(!r.ok||!data||!belongs(o,data))throw new TicketIssue(503,'Unable to resume checkout.');
        sess=await closeDueParty(o,data);
        if(!sess)throw new TicketIssue(409,'The hold is expiring. Please refresh before trying again.');
        if(['expired','complete'].includes(sess.status||'')){
          await settleNyeStripe(sess);
          return res.json({url:origin+'/tickets/?order='+o.id});
        }
      }else{
        const args = new URLSearchParams({mode:'payment','allowed_payment_method_types[0]':'card',
          customer_email:o.email,'automatic_tax[enabled]':'false',
          success_url:origin+'/tickets/?order='+o.id,cancel_url:origin+'/tickets/?order='+o.id,
          expires_at:String(Math.floor(stripeHostedExpiry(o)/1000)),'line_items[0][quantity]':String(quantity),
          'line_items[0][price_data][currency]':'gbp','line_items[0][price_data][unit_amount]':String(o.unit_pence),
          'line_items[0][price_data][product_data][name]':item.name,
          'metadata[booking_type]':'amica_nye_ticket','metadata[order_id]':o.id,'metadata[event_key]':event,'metadata[ticket_kind]':kind,
          'payment_intent_data[metadata][event_key]':event,'payment_intent_data[metadata][order_id]':o.id
        });
        const {r,data}=await stripe('',args,o.id);
        if(!r.ok || !data || !belongs(o,data)){
          // Do not release on an ambiguous response. The same request ID can be retried safely.
          if(r.status===400 && Date.now()<stripeHostedExpiry(o)-31*60_000)
            await transaction(async c=>{
              await c.query('SELECT pg_advisory_xact_lock(230017)');
              const current=(await c.query(orderSql+' for update',[o.id,event])).rows[0] as Order|undefined;
              if(current?.state==='creating'&&!current.stripe_id) await expireOrder(c,current,null);
            });
          throw new TicketIssue(503,'Unable to open Stripe checkout. Please try again.');
        }
        sess=data;
        if(['expired','complete'].includes(sess.status||'')){
          await settleNyeStripe(sess);
          return res.json({url:origin+'/tickets/?order='+o.id});
        }
        await db.query("update amica_tickets.orders set state='open',stripe_id=$2 where id=$1 and state='creating'",[o.id,sess.id]);
        sess=await closeDueParty(o,sess);
        if(!sess)throw new TicketIssue(409,'The hold is expiring. Please refresh before trying again.');
        if(['expired','complete'].includes(sess.status||'')){
          await settleNyeStripe(sess);
          return res.json({url:origin+'/tickets/?order='+o.id});
        }
      }
      if(!sess?.url||!/^https:\/\/checkout\.stripe\.com\//.test(sess.url))throw new TicketIssue(503,'Unable to open Stripe checkout.');
      res.json({url:sess.url});
    }catch(e){replyError(res,e);}
  });
  app.post('/api/nye/order',async(req,res)=>{
    try{
      sameSite(req);
      if(!validId(req.body?.orderId))throw new TicketIssue(404,'Order not found.');
      const o=(await db.query(orderSql,[req.body.orderId,event])).rows[0] as Order|undefined;
      if(!o)throw new TicketIssue(404,'Order not found.');
      let resumeUrl:string|undefined;
      if(o.state==='open' && o.stripe_id){
        const {r,data}=await stripe('/'+encodeURIComponent(o.stripe_id));
        if(r.ok&&data&&belongs(o,data)){
          const session=await closeDueParty(o,data);
          if(session && ['expired','complete'].includes(session.status||'')) await settleNyeStripe(session);
          if(session?.status==='open' && /^https:\/\/checkout\.stripe\.com\//.test(session.url||'')) resumeUrl=session.url;
        }
      }
      const fresh=(await db.query(orderSql,[o.id,event])).rows[0] as Order;
      const passes=fresh.state==='paid'?(await db.query('select code from amica_tickets.passes where order_id=$1 order by code',[o.id])).rows.map(x=>x.code):[];
      res.json({state:fresh.state,kind:fresh.kind,quantity:fresh.qty,tableTime:fresh.table_time,passes,resumeUrl:fresh.state==='open'?resumeUrl:undefined});
    }catch(e){replyError(res,e);}
  });
  app.get('/api/nye/admin/orders',async(_req,res)=>{
    try{
      const orders=(await db.query("select o.id,o.buyer_name,o.email,o.kind,o.qty,o.booking_ref,o.table_time,o.paid_at,count(p.checked_in_at)::int checked_in from amica_tickets.orders o left join amica_tickets.passes p on p.order_id=o.id where o.event_key=$1 and o.state='paid' group by o.id order by o.paid_at desc",[event])).rows;
      res.json({orders});
    }catch(e){replyError(res,e);}
  });
  app.post('/api/nye/admin/check-in',async(req,res)=>{
    try{
      if(!validId(req.body?.code))throw new TicketIssue(400,'Invalid ticket code.');
      const result=await transaction(async c=>{
        const row=(await c.query("select p.code,p.checked_in_at,o.kind from amica_tickets.passes p join amica_tickets.orders o on p.order_id=o.id where p.code=$1 and o.event_key=$2 and o.state='paid' for update of p",[req.body.code,event])).rows[0];
        if(!row)throw new TicketIssue(404,'Ticket not found.');
        if(row.checked_in_at)throw new TicketIssue(409,'Ticket already checked in.');
        await c.query('update amica_tickets.passes set checked_in_at=now() where code=$1',[row.code]);return row.kind;
      });
      res.json({checkedIn:true,kind:result});
    }catch(e){replyError(res,e);}
  });
}
