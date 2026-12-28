import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {checkoutOriginAllowed,remainingPartyCapacity,verifiedPartyCapacity,verifiedNyeRoster,resolveDuePartySession} from '../server/nyeCapacity.ts';
test('only official checkout origins and non-browser requests accepted',()=>{
  for(const x of ['https://www.amicasoho.com','https://tickets.amicasoho.com',undefined])assert.equal(checkoutOriginAllowed(x),true);
  for(const x of ['https://evil.example','https://tickets.amicasoho.com.evil.example','http://tickets.amicasoho.com','null','https://members.amicasoho.com'])assert.equal(checkoutOriginAllowed(x),false);
});
test('party availability respects the unchanged occupancy ceiling as well as stock',()=>{
 assert.equal(remainingPartyCapacity(32,18,73),0);
 assert.equal(remainingPartyCapacity(32,18,42),20);
 assert.equal(remainingPartyCapacity(5,18,42),5);
 assert.equal(remainingPartyCapacity(32,18,62),0);
 assert.equal(remainingPartyCapacity(32,18,NaN),0);
});
test('availability and checkout use the same reservation occupancy SQL; price and ceiling unchanged',()=>{
 const s=readFileSync('server/nyeTickets.ts','utf8');
 assert.match(s,/available.party=partyCapacity\(a,counts,available.party,occupancy.extra,roster\)/);
 assert.match(s,/c.query\(occupancySql,/);
 assert.match(s,/soldOrHeld\+occupancy.extra\+quantity-Math.min\(quantity,occupancy.covering\)>80/);
 assert.match(s,/party:\{price:2000/);
});
test('Christmas menu links and promotion removed without replacing regular menus',()=>{
 for(const f of ['src/pages/ComingSoonPage.tsx','src/pages/DrinksFoodPage.tsx','scripts/build-menu-pages.mjs','scripts/build-local-events.mjs']) assert.doesNotMatch(readFileSync(f,'utf8'),/amica-christmas-set-menu\.pdf/);
 const page=readFileSync('public/tickets/index.html','utf8');
 assert.match(page,/From 10pm/);assert.doesNotMatch(page,/data-party-legacy/);
 assert.match(page,/Dinner ticket sales are closed/);
});

test('owner-verified late occupancy allows at most 20 new party tickets; changes fail closed',()=>{
 const f=verifiedNyeRoster;
 assert.equal(verifiedPartyCapacity(20,18,73,f,0,16,2,0),20);
 assert.equal(verifiedPartyCapacity(16,22,73,f,4,16,2,0),16);
 assert.equal(verifiedPartyCapacity(20,38,73,f,20,16,2,0),0);
 assert.equal(verifiedPartyCapacity(20,18,74,'changed',0,16,2,0),0);
 assert.equal(verifiedPartyCapacity(20,18,10,'changed',0,16,2,0),0);
 assert.equal(verifiedPartyCapacity(20,19,73,f,0,16,3,0),0);
 assert.equal(verifiedPartyCapacity(20,17,73,f,0,15,2,0),0);
});

test('public party checkout allows orders up to 20, but still respects remaining inventory and venue guard',()=>{
 const page=readFileSync('public/tickets/index.html','utf8');
 const js=readFileSync('public/tickets/reserve-group.js','utf8');
 const api=readFileSync('server/nyeTickets.ts','utf8');
 assert.match(page,/name="quantity" min="1" max="20"/);
 assert.ok(js.includes('Math.min(20,stock?.[mode.value]??0)'));
 assert.ok(api.includes('const checkoutLimit=20;'));
 assert.match(api,/quantity>20/);
 assert.ok(api.includes('if(quantity>stock(a,counts)[kind as Kind])'));
 assert.ok(api.includes('if(quantity>partyCapacity(a,counts,stock(a,counts).party,occupancy.extra,roster))'));
 assert.equal(verifiedPartyCapacity(20,28,73,verifiedNyeRoster,10,16,2,0),10);
});

test('due party hold releases only on verified Stripe expiry, never from time alone',async()=>{
 const open={id:'matched',status:'open',payment_status:'unpaid'};
 const expired={...open,status:'expired'};
 const paid={...open,status:'complete',payment_status:'paid'};
 const match=x=>x.id==='matched';
 let calls=0;
 assert.equal(await resolveDuePartySession(open,false,match,async()=>{calls++;return expired},async()=>null),open);
 assert.equal(calls,0);
 assert.equal(await resolveDuePartySession(open,true,match,async()=>expired,async()=>null),expired);
 assert.equal(await resolveDuePartySession(open,true,match,async()=>null,async()=>paid),paid);
 assert.equal(await resolveDuePartySession(open,true,match,async()=>({...expired,id:'wrong'}),async()=>open),null);
 assert.equal(await resolveDuePartySession(open,true,match,async()=>null,async()=>null),null);
 assert.equal(await resolveDuePartySession(paid,true,match,async()=>{throw Error('must not expire paid')},async()=>null),paid);
});
test('five-minute party hold is distinct from Stripe hosted checkout minimum; dinner untouched',()=>{
 const api=readFileSync('server/nyeTickets.ts','utf8');
 assert.ok(api.includes("when $3='party' then interval '5 minutes' else interval '40 minutes'"));
 assert.ok(api.includes("o.kind==='party'?35*60_000:0"));
 assert.ok(api.includes("stripe(path+'/expire',new URLSearchParams(),o.id+'-expire')"));
 assert.ok(api.includes("resolveDuePartySession(s,partyHoldDue(o),x=>belongs(o,x)"));
});
