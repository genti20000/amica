import assert from 'node:assert/strict';
import { createHmac,randomUUID } from 'node:crypto';
import { readFile,appendFile,mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const fixtureModule=process.env.TEST_EMBEDDED_POSTGRES_MODULE;
if(!fixtureModule)throw Error('Install embedded-postgres outside the repo and point TEST_EMBEDDED_POSTGRES_MODULE at its entry point.');
const {default:EmbeddedPostgres}=await import(fixtureModule);
const port=Number(process.env.TEST_POSTGRES_PORT||25441);
const root=await mkdtemp(join(tmpdir(),'amica-stripe-it-'));
const pg=new EmbeddedPostgres({databaseDir:join(root,'db'),port,user:'postgres',password:'fixture-only',persistent:false,autoRehydrateSymlinks:true});
await pg.initialise();
await appendFile(join(root,'db','postgresql.conf'),"\nunix_socket_directories = ''\n");
await pg.start();
let listener,db;
const originalFetch=globalThis.fetch;
try {
  const pre=pg.getPgClient();
  await pre.connect();
  await pre.query('CREATE ROLE anon; CREATE ROLE authenticated;');
  await pre.query(await readFile(new URL('../supabase/migrations/20261008222905_amica_booking_schema.sql',import.meta.url),'utf8'));
  await pre.query("ALTER TABLE blocked_dates ADD COLUMN scope text NOT NULL DEFAULT 'all';");
  await pre.end();
  Object.assign(process.env,{
    VERCEL:'1',VERCEL_ENV:'preview',AMICA_KARAOKE_STRIPE_MODE:'test',
    AMICA_STRIPE_TEST_POSTGRES_URL:'postgres://postgres:fixture-only@127.0.0.1:'+port+'/postgres',
    STRIPE_SECRET_KEY:'sk_test_fixture',STRIPE_WEBHOOK_SECRET:'whsec_fixture',
    PLAN_B_ENABLED:'true',PLAN_B_SHARED_SECRET:'fixture-only-secret-123456789012345',
    ADMIN_PASSWORD:'fixture-admin',NODE_ENV:'test'
  });
  ({db}=await import('../server/db.ts'));
  db.options.ssl=false; // Only on this throwaway loopback connection.
  const {app}=await import('../server.ts');
  listener=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  const base='http://127.0.0.1:'+listener.address().port;
  const sessions=new Map();
  globalThis.fetch=(url,options)=>{
    if(url!=='https://api.stripe.com/v1/checkout/sessions')return originalFetch(url,options);
    const form=new URLSearchParams(options.body),id='cs_test_fixture'+(sessions.size+1);
    assert.equal(form.get('allowed_payment_method_types[0]'),'card');
    const amount = Number(form.get('line_items[0][price_data][unit_amount]'));
    assert.ok([15000,23000].includes(amount));
    assert.equal(form.get('line_items[0][price_data][currency]'),'gbp');
    const row={id,metadata:{booking_type:form.get('metadata[booking_type]'),booking_id:form.get('metadata[booking_id]')},
      currency:'gbp',amount_total:amount,payment_status:'paid',status:'complete'};
    sessions.set(id,row);
    return Promise.resolve(Response.json({id,url:'https://checkout.stripe.com/c/pay/'+id}));
  };
  const next=new Date(Date.now()+7*86400000);
  while(next.getUTCDay()!==5)next.setUTCDate(next.getUTCDate()+1);
  const date=next.toISOString().slice(0,10);
  const form=(timeSlot,durationHours=1)=>({formData:{date,timeSlot,name:'Test guest',email:'test@example.invalid',phone:'0000000000',guests:10,durationHours,totalPricePence:1}});
  const post=async(path,body,headers={})=>{
    const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:typeof body==='string'?body:JSON.stringify(body)});
    return {status:r.status,body:await r.json()};
  };
  const checkoutPath='/api/bookings/karaoke/checkout';
  const hold=(slot,durationMinutes=120)=>post('/api/internal/plan-b/hold',{date,slot,guest_name:'Test LKC',email:'lkc@example.invalid',phone:'0000000000',guests:10,durationMinutes,amountPence:21000,requestId:randomUUID()},{Authorization:'Bearer '+process.env.PLAN_B_SHARED_SECRET});
  const notify=(type,object,secret=process.env.STRIPE_WEBHOOK_SECRET)=>{
    const raw=JSON.stringify({type,livemode:false,data:{object}});
    const t=Math.floor(Date.now()/1000), sig=createHmac('sha256',secret).update(t+'.').update(raw).digest('hex');
    return post('/api/stripe/webhook',raw,{'stripe-signature':'t='+t+',v1='+sig});
  };
  process.env.AMICA_KARAOKE_STRIPE_MODE='';
  assert.equal((await post(checkoutPath,form('17:00'))).status,503);
  process.env.AMICA_KARAOKE_STRIPE_MODE='test';
  const slots=await fetch(base+'/api/karaoke/availability?date='+date+'&hours=2').then(r=>r.json());
  assert.ok(slots.slots.includes('21:00'));
  assert.ok(!slots.slots.includes('21:30'));
  assert.match((await post(checkoutPath,form('22:00',2))).body.error,/finish by 11 pm/);
  assert.equal((await post(checkoutPath,form('22:30',1))).status,400);
  const started=await Promise.all([post(checkoutPath,form('17:00')),post(checkoutPath,form('17:00'))]);
  assert.deepEqual(started.map(x=>x.status).sort(),[201,400]);
  const checkout=started.find(x=>x.status===201).body;
  const session=sessions.get('cs_test_fixture1');
  assert.equal(checkout.totalPricePence,15000);
  assert.equal((await hold('17:30')).status,409);
  const status=async()=>fetch(base+'/api/bookings/payment-status?session_id='+session.id).then(r=>r.json());
  assert.equal((await status()).state,'pending');
  assert.equal((await notify('checkout.session.completed',{...session,amount_total:1})).status,400);
  assert.equal((await notify('checkout.session.completed',session,'incorrect fixture')).status,400);
  assert.equal((await status()).state,'pending');
  assert.equal((await notify('checkout.session.completed',session)).status,200);
  assert.equal((await notify('checkout.session.completed',session)).status,200);
  const paid=await status();
  assert.equal(paid.state,'paid');
  assert.equal(paid.booking.formData.email,'');
  assert.equal(paid.booking.status,'Confirmed');
  assert.equal((await db.query("SELECT count(*)::int n FROM booking_audit_logs WHERE booking_id=$1 AND action='KARAOKE_PAYMENT_CONFIRMED'",[checkout.bookingId])).rows[0].n,1);
  assert.equal((await hold('23:00',60)).status,200);
  assert.equal((await post(checkoutPath,form('22:30'))).status,400);
  const expire=await post(checkoutPath,form('20:00',2));
  assert.equal(expire.status,201);
  assert.equal(expire.body.totalPricePence,23000);
  assert.equal((await post(checkoutPath,form('20:00',3))).status,400);
  const second=sessions.get('cs_test_fixture2');
  assert.equal((await notify('checkout.session.expired',{...second,status:'expired',payment_status:'unpaid'})).status,200);
  assert.equal((await hold('20:00')).status,200);
  console.log('Passed checkout, calculated pricing, shared LKC holds, signed confirmation, duplicate delivery and expiry on isolated Postgres.');
} finally {
  globalThis.fetch=originalFetch;
  if(listener){listener.closeAllConnections();await new Promise(resolve=>listener.close(resolve));}
  if(db)await db.end();
  await pg.stop();
}
