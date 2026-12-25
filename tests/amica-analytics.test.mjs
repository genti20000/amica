import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import vm from 'node:vm';
const code = readFileSync('public/analytics/amica-ga.js','utf8');
function simulate({url='https://www.amicasoho.com/',cookies='',referrer='https://www.google.com/search?q=private',gpc=false,dnt='',admin=false}={}) {
  const requests=[],nodes=[],listeners={},writes=[];
  const cookieMap=new Map(cookies.split(';').map(x=>x.trim().split('=')).filter(x=>x.length===2));
  const store=new Map([['amica_ga_purchase_'+ 'a'.repeat(64),'1'],['booking-data','KEEP']]);
  const storage={get length(){return store.size},key:i=>Array.from(store.keys())[i],getItem:k=>store.get(k)||null,removeItem:k=>store.delete(k)};
  const node=tag=>({tag,style:{},attrs:{},kids:[],handlers:{},hidden:false,textContent:'',setAttribute(k,v){this.attrs[k]=v},appendChild(c){this.kids.push(c);nodes.push(c)},addEventListener(k,f){this.handlers[k]=f}});
  const document={head:node('head'),body:node('body'),readyState:'complete',referrer,createElement:node,addEventListener(k,f){listeners[k]=f},
    get cookie(){return Array.from(cookieMap.entries()).map(([k,v])=>k+'='+v).join('; ')},
    set cookie(c){writes.push(c); const [p,...attrs]=c.split(';');const [k,v]=p.split('=');if(attrs.some(a=>a.trim()==='Max-Age=0'))cookieMap.delete(k);else cookieMap.set(k,v)}};
  const window={location:new URL(url),navigator:{globalPrivacyControl:gpc,doNotTrack:dnt},sessionStorage:{getItem(k){return k==='amica_unlocked'&&admin?'true':null},removeItem(){}},localStorage:storage,
    fetch(url,init){requests.push({url,...init,body:JSON.parse(init.body)});return Promise.resolve({ok:true})},addEventListener(k,f){listeners[k]=f}};
  const context=vm.createContext({window,document,URL,URLSearchParams,Set,Number,JSON});
  const run=()=>vm.runInContext(code,context);run();
  const toggle=()=>nodes.find(x=>x.tag==='button');
  return {window,document,nodes,writes,requests,listeners,run,toggle,store};
}
test('no popup, no third-party tag, one anonymous page-view by default',()=>{
  const s=simulate({url:'https://www.amicasoho.com/?email=private%40example.com&session_id=secret'});
  assert.deepEqual(s.requests[0].body,{page:'/',event:'page_view',channel:'google_search'});
  assert.equal(s.requests[0].url,'/api/analytics/aggregate');
  assert.equal(s.requests[0].credentials,'omit');
  assert.equal(s.requests[0].referrerPolicy,'no-referrer');
  assert.equal(s.requests[0].keepalive,true);
  assert.ok(s.nodes.find(x=>x.tag==='p').textContent.includes('We count anonymous'));
  assert.ok(s.nodes.every(x=>x.tag!=='script'&&!x.style.cssText?.includes('position:fixed')));
  assert.equal(s.window['ga-disable-G-J0B1QPGFQJ'],true);
  assert.equal(s.requests.length,1);
  s.run();assert.equal(s.requests.length,1);
  assert.equal(s.writes.length,0);
  assert.doesNotMatch(JSON.stringify(s.requests),/private|secret|email@|google\.com\/search/);
});
test('legacy denied carried over, opt-out stops all future actions and persists',()=>{
  let s=simulate({cookies:'amica_analytics_choice=denied'});
  assert.equal(s.requests.length,0);assert.match(s.toggle().textContent,/Statistics off/);
  s.window.amicaAnalytics.bookingStart(true);assert.equal(s.requests.length,0);
  s.toggle().handlers.click();s.window.amicaAnalytics.bookingStart(true);assert.equal(s.requests.length,1);
  s.toggle().handlers.click();s.window.amicaAnalytics.bookingSaved('Confirmed',true);assert.equal(s.requests.length,1);
  assert.match(s.document.cookie,/amica_analytics_choice=denied/);
  assert.match(s.writes.at(-1),/Domain=amicasoho.com/);
});
test('DNT and GPC stop collection without setting a cookie',()=>{
  for(const opts of [{gpc:true},{dnt:'1'}]){const s=simulate(opts);s.window.amicaAnalytics.bookingSaved('Confirmed',true);assert.equal(s.requests.length,0);assert.equal(s.toggle().disabled,true);assert.equal(s.writes.length,0)}
});
test('remove old GA cookies and tracking keys only',()=>{
  const s=simulate({cookies:'amica_analytics_choice=granted; _ga_TEST=X; essential=Y'});
  assert.doesNotMatch(s.document.cookie,/_ga_TEST/);
  assert.match(s.document.cookie,/essential=Y/);assert.equal(s.store.get('booking-data'),'KEEP');
  assert.equal(s.store.has('amica_ga_purchase_'+'a'.repeat(64)),false);
});
test('private views, staff, admin, membership and preview not tracked',()=>{
  for(const url of ['https://www.amicasoho.com/admin','https://www.amicasoho.com/tickets/staff.html','https://members.amicasoho.com/','https://www.amicasoho.com/membership/pass','https://www.amicasoho.com/karaoke-booking','https://example.vercel.app/','https://tickets.amicasoho.com/admin','https://www.amicasoho.com/?admin=true','https://www.amicasoho.com/#admin','https://www.amicasoho.com/tickets?order=private']){
    const s=simulate({url});assert.equal(s.requests.length,0,url);assert.equal(s.nodes.length,0,url);
  }
  const s=simulate({admin:true});assert.equal(s.requests.length,0);
  const t=simulate();t.listeners['amica:private-view']();t.window.amicaAnalytics.bookingStart(false);
  assert.equal(t.requests.length,1);assert.equal(t.nodes.find(n=>n.tag==='aside').hidden,true);
});
test('only fixed coarse source categories and canonical ticket page',()=>{
  const s=simulate({url:'https://tickets.amicasoho.com/nye?unrelated=secret&utm_source=google&utm_campaign=gbp_website'});
  assert.deepEqual(s.requests[0].body,{page:'/tickets',event:'page_view',channel:'google_business'});
  const t=simulate({url:'https://www.amicasoho.com/menus/drinks?utm_source=guest-name',referrer:'https://odd.example.com/private/123'});
  assert.deepEqual(t.requests[0].body,{page:'/menus/drinks',event:'page_view',channel:'other_referral'});
});
test('action data is independent of referrer and contains no raw checkout ID, amount or contact',()=>{
  const s=simulate();const a=s.window.amicaAnalytics;
  a.bookingStart(true);a.bookingStart(true);a.bookingSaved('Confirmed',true);a.bookingSaved('Pending',false);a.bookingSaved('Cancelled',false);
  a.checkoutStarted('dinner',2,'order-secret');a.checkoutStarted('party',11,'order-secret');
  a.checkoutStarted('party',3,'order-secret');a.checkoutStarted('party',3,'order-secret');
  s.listeners.click({target:{closest:()=>({href:'https://wa.me/+447000000?text=private'})}});
  s.listeners.click({target:{closest:()=>({href:'tel:+447000000'})}});
  assert.deepEqual(s.requests.map(r=>r.body.event),['page_view','pre_theatre_start','pre_theatre_confirmed','table_requested','nye_dinner_checkout','nye_party_checkout','whatsapp_click','phone_click']);
  for(const r of s.requests.slice(1)) assert.equal(r.body.channel,'none');
  assert.doesNotMatch(JSON.stringify(s.requests),/447000000|order-secret|private|transaction_id|quantity|currency|value/);
  assert.equal(a.paidOrder,undefined);
});
test('production output tags all 25 public landing pages only; no robots/checkout changes',()=>{
  function walk(dir){return readdirSync(dir,{withFileTypes:true}).flatMap(f=>f.isDirectory()?walk(join(dir,f.name)):[join(dir,f.name)])}
  const tagged=walk('dist').filter(f=>f.endsWith('.html')&&readFileSync(f,'utf8').includes('/analytics/amica-ga.js'));
  assert.equal(tagged.length,25);assert.ok(tagged.includes('dist/menus/drinks/index.html'));assert.ok(tagged.includes('dist/tickets/index.html'));
  for(const f of tagged){assert.doesNotMatch(f,/staff|admin|membership|karaoke-booking/);assert.equal(readFileSync(f,'utf8').match(/\/analytics\/amica-ga\.js/g).length,1)}
  assert.match(readFileSync('dist/staff-app/index.html','utf8'),/noindex,follow/);
  assert.match(readFileSync('dist/karaoke-booking/index.html','utf8'),/noindex,follow/);
});
