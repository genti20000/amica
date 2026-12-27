import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {checkoutOriginAllowed,remainingPartyCapacity,verifiedPartyCapacity,verifiedNyeRoster} from '../server/nyeCapacity.ts';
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
