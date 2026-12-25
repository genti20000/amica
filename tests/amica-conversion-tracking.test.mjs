import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateAggregate,originAllowed,incrementSql,pages,actions,channels} from '../server/aggregateAnalytics.ts';
import handler from '../api/aggregate-analytics.ts';
const valid={page:'/',event:'page_view',channel:'google_search'};
test('strict server validation rejects PII, raw URLs, unknown event values and individual IDs',()=>{
  assert.deepEqual(validateAggregate(valid),valid);
  for(const b of [null,[],{}, {...valid,name:'Guest'}, {...valid,transaction_id:'123'}, {...valid,page:'/?email=guest@example.com'}, {...valid,event:'purchase'}, {...valid,channel:'guest@example.com'}, {...valid,event:'table_start'}]) assert.equal(validateAggregate(b),null);
  assert.deepEqual(validateAggregate({page:'/tickets',event:'nye_dinner_checkout',channel:'none'}),{page:'/tickets',event:'nye_dinner_checkout',channel:'none'});
});
test('exact origin and public host allowlist',()=>{
  assert.equal(originAllowed('www.amicasoho.com','https://www.amicasoho.com','same-origin'),true);
  assert.equal(originAllowed('tickets.amicasoho.com','https://tickets.amicasoho.com',undefined),true);
  for(const args of [['www.amicasoho.com','https://evil.example','cross-site'],['www.amicasoho.com',undefined,'same-origin'],['members.amicasoho.com','https://members.amicasoho.com','same-origin'],['www.amicasoho.com','https://www.amicasoho.com','cross-site']]) assert.equal(originAllowed(...args),false);
});
test('aggregate SQL only updates whitelisted daily bins, no personal identifiers or bookings',()=>{
  const migration=readFileSync('database-changes/amica-anonymous-aggregate-analytics.sql','utf8');
  for(const v of [...pages,...actions,...channels]) assert.ok(migration.includes("'"+v+"'"));
  assert.match(migration,/ENABLE ROW LEVEL SECURITY/);assert.match(migration,/REVOKE ALL ON TABLE .* FROM PUBLIC, anon, authenticated/);
  assert.match(incrementSql,/ON CONFLICT \(day,page,event,channel\) DO UPDATE/);
  assert.match(incrementSql,/total < 1000000/);
  assert.doesNotMatch(incrementSql,/reservations|orders|booking_id|visitor_id|email|ip_address/);
});
test('preview, opt-out headers, wrong origin, invalid events and GET never enter persistence',async()=>{
  const old=process.env.VERCEL_ENV;
  function res(){return {code:0,setHeader(){},status(n){this.code=n;return this},end(){return this}}}
  const req={method:'POST',headers:{host:'www.amicasoho.com',origin:'https://www.amicasoho.com','sec-fetch-site':'same-origin','content-type':'application/json'},body:valid};
  try {
    process.env.VERCEL_ENV='preview';let r=res();await handler(req,r);assert.equal(r.code,204);
    process.env.VERCEL_ENV='production';
    for(const [patch,expected] of [[{method:'GET'},405],[{headers:{...req.headers,origin:'https://evil.example'}},403],[{headers:{...req.headers,'sec-gpc':'1'}},204],[{headers:{...req.headers,dnt:'1'}},204],[{body:{...valid,id:'secret'}},400],[{headers:{...req.headers,'content-length':'1000'}},400]]){
      r=res();await handler({...req,...patch},r);assert.equal(r.code,expected);
    }
  } finally {if(old===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=old}
});
