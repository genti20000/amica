import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import vm from 'node:vm';

const code = readFileSync('public/analytics/amica-ga.js','utf8');
const tagId = 'G-J0B1QPGFQJ';
function simulate(host='www.amicasoho.com',path='/',cookie='',urlQuery='?email=private%40example.com&session_id=secret',referrer='https://www.google.com/search?q=private'){
  let writes = [];
  let buttons = [];
  let scripts = [];
  let children = [];
  function element(tag) {
    let e={tag,style:{},attrs:{},kids:[],handlers:{},hidden:false,textContent:'',setAttribute(k,v){this.attrs[k]=v},appendChild(c){this.kids.push(c)},addEventListener(k,f){this.handlers[k]=f},focus(){}};
    if(tag==='button')buttons.push(e);
    return e;
  }
  const document={addEventListener(){},head:{appendChild(s){scripts.push(s);}},body:{appendChild(el){children.push(el);}},readyState:'complete',referrer,createElement:element,get cookie(){return cookie;},set cookie(c){writes.push(c);}};
  let reloads=0;
  let listeners={};
  const window={addEventListener(k,f){listeners[k]=f},sessionStorage:{getItem(){return null}},location:{hostname:host,origin:'https://'+host,pathname:path,search:urlQuery,hash:'#private',reload(){reloads++}}};
  const context=vm.createContext({window,document,URL,URLSearchParams,Date});
  const run=()=>vm.runInContext(code,context);
  run();
  const click=label=>buttons.find(b=>b.textContent===label).handlers.click();
  const events=()=>Array.from(window.dataLayer||[],x=>Array.from(x));
  return {window,children,scripts,writes,buttons,click,events,run,listeners,get reloads(){return reloads;}};
}
test('no Google tag, cookies or events before visitor chooses',()=>{
  const s=simulate();
  assert.equal(s.scripts.length,0);
  assert.equal(s.events().length,0);
  assert.equal(s.writes.length,0);
  assert.equal(s.window['ga-disable-'+tagId],true);
});
test('reject only saves choice, sends no page view',()=>{
  const s=simulate();
  s.click('Essential only');
  assert.equal(s.scripts.length,0);
  assert.equal(s.events().length,0);
  assert.match(s.writes[0],/amica_analytics_choice=denied/);
});
test('consent installs correct tag once, sends one sanitised page view, no purchase claim',()=>{
  const s=simulate('tickets.amicasoho.com','/nye');
  s.click('Allow analytics'); s.run();
  assert.equal(s.scripts.length,1);
  assert.equal(s.scripts[0].src,'https://www.googletagmanager.com/gtag/js?id='+tagId);
  const event=s.events().filter(x=>x[0]==='event');
  assert.equal(event.length,1);
  assert.equal(event[0][1],'page_view');
  assert.equal(event[0][2].page_location,'https://tickets.amicasoho.com/nye');
  assert.equal(event[0][2].page_referrer,'https://www.google.com/');
  const payload=JSON.stringify(s.events());
  assert.doesNotMatch(payload,/secret|email|session_id|private|purchase|LKC/);
  assert.equal(s.events().find(x=>x[0]==='config')[2].send_page_view,false);
  assert.equal(s.events().find(x=>x[0]==='consent'&&x[1]==='default')[2].ad_storage,'denied');
});
test('consent remembered across hosts and revocation disables analytics',()=>{
  const s=simulate('www.amicasoho.com','/tickets','amica_analytics_choice=granted; _ga_TEST=X');
  assert.equal(s.scripts.length,1);
  assert.equal(s.events().filter(x=>x[0]==='event').length,1);
  s.click('Cookie settings');s.click('Essential only');
  assert.equal(s.window['ga-disable-'+tagId],true);
  assert.match(s.writes.join(' '),/_ga_TEST=; Max-Age=0/);
});
test('reject remembered; staff/admin/private hosts and paths never track',()=>{
  for(const [host,path] of [
    ['www.amicasoho.com','/admin'], ['www.amicasoho.com','/tickets/staff.html'],
    ['members.amicasoho.com','/'], ['www.amicasoho.com','/membership/pass'],
    ['www.amicasoho.com','/karaoke-booking'], ['example.vercel.app','/'],
    ['tickets.amicasoho.com','/admin'], ['www.amicasoho.com','/jobs/admin']
  ]){
    const s=simulate(host,path,'amica_analytics_choice=granted');
    assert.equal(s.scripts.length,0,host+path); assert.equal(s.children.length,0,host+path);
  }
  assert.equal(simulate('www.amicasoho.com','/','amica_analytics_choice=denied').scripts.length,0);
});
test('legacy admin query and internal SPA admin transition never track',()=>{
  assert.equal(simulate('www.amicasoho.com','/','amica_analytics_choice=granted','?admin=true').scripts.length,0);
  const s=simulate('www.amicasoho.com','/','amica_analytics_choice=granted');
  assert.equal(s.events().filter(x=>x[0]==='event').length,1);
  s.listeners['amica:private-view']();
  assert.equal(s.window['ga-disable-'+tagId],true);
  assert.equal(s.children[0].hidden,true);
  assert.equal(s.events().filter(x=>x[0]==='event').length,1);
});
test('production output tags all 26 public landing pages only; no robots/checkout changes',()=>{
  function walk(dir){ return readdirSync(dir,{withFileTypes:true}).flatMap(f=>f.isDirectory()?walk(join(dir,f.name)):[join(dir,f.name)]); }
  const tagged=walk('dist').filter(f=>f.endsWith('.html')&&readFileSync(f,'utf8').includes('/analytics/amica-ga.js'));
  assert.equal(tagged.length,26);
  assert.ok(tagged.includes('dist/index.html'));
  assert.ok(tagged.includes('dist/menus/drinks/index.html'));
  assert.ok(tagged.includes('dist/tickets/index.html'));
  assert.ok(tagged.includes('dist/tickets/party.html'));
  assert.ok(tagged.includes('dist/pre-theatre/matilda/index.html'));
  for(const f of tagged){ assert.doesNotMatch(f,/staff|admin|membership|karaoke-booking/); assert.equal(readFileSync(f,'utf8').match(/\/analytics\/amica-ga\.js/g).length,1); }
  assert.match(readFileSync('dist/staff-app/index.html','utf8'),/noindex,follow/);
  assert.match(readFileSync('dist/karaoke-booking/index.html','utf8'),/noindex,follow/);
});

test('one main cookie settings UI explains essential and optional usage, with equally visible choices',()=>{
  const s=simulate();
  assert.equal(s.children.length,1);
  assert.equal(s.children[0].attrs['aria-label'],'AMICA cookie preferences');
  const panel=s.children[0].kids[0];
  assert.equal(panel.kids[0].textContent,'Cookie preferences');
  assert.match(panel.kids[1].textContent,/Essential cookies.*Google Analytics/);
  assert.match(panel.kids[3].textContent,/180 days/);
  const reject=s.buttons.find(x=>x.textContent==='Essential only');
  const accept=s.buttons.find(x=>x.textContent==='Allow analytics');
  assert.equal(reject.style.cssText,accept.style.cssText);
  assert.equal(s.buttons.filter(x=>x.textContent==='Cookie settings').length,1);
  s.click('Essential only');
  assert.equal(panel.hidden,true);
  s.click('Cookie settings');
  assert.equal(panel.hidden,false);
  assert.equal(s.scripts.length,0);
});

test('new party-only page uses the existing consent and sanitisation on both official hosts',()=>{
 for(const host of ['www.amicasoho.com','tickets.amicasoho.com']){
  const no=simulate(host,'/party-tickets','amica_analytics_choice=denied');
  assert.equal(no.scripts.length,0);
  const yes=simulate(host,'/party-tickets','amica_analytics_choice=granted');
  assert.equal(yes.scripts.length,1);
  const events=yes.events().filter(x=>x[0]==='event');
  assert.equal(events.length,1);
  assert.equal(events[0][1],'page_view');
  assert.equal(events[0][2].page_location,'https://'+host+'/party-tickets');
  assert.doesNotMatch(JSON.stringify(events),/email|session_id|secret/);
 }
});

test('cookie choices and settings stay in the normal document flow on marketing, ticket and booking pages',()=>{
  for(const [path,query] of [['/',''],['/','?book=true'],['/tickets',''],['/party-tickets',''],['/pre-theatre','']]){
    const s=simulate('www.amicasoho.com',path,'',query);
    const wrap=s.children[0],panel=wrap.kids[0];
    assert.match(wrap.style.cssText,/position:static/);
    assert.doesNotMatch(wrap.style.cssText,/position:fixed|z-index|position:absolute|position:sticky/);
    assert.equal(panel.hidden,false);
    assert.equal(panel.kids[4].href,'https://policies.google.com/privacy');
    assert.equal(s.scripts.length,0);
    s.click('Essential only');
    assert.equal(panel.hidden,true);
    s.click('Cookie settings');
    assert.equal(panel.hidden,false);
    assert.equal(s.scripts.length,0);
  }
});
