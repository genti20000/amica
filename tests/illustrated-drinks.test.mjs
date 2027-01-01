import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {photos,subjects,photoGeometry,cocktailPhoto} from '../scripts/cocktail-photographs.mjs';
const dist=read('dist/menus/drinks/index.html','utf8');
const existing=read('dist/menus/index.html','utf8');
const simplify=html=>html.replace(/<svg class="glass-art"[\s\S]*?<\/svg>/g,'').replace('dish illustrated-dish','dish');
const cards=s=>Array.from(s.matchAll(/<article class="dish(?: illustrated-dish)?">[\s\S]*?<\/article>/g),x=>simplify(x[0]));
test('17 drink illustrations preserve approved prices and ingredients',()=>{
 const actual=cards(dist);
 assert.equal((dist.match(/class="glass-art"/g)||[]).length,17);
 for(const card of actual)assert.ok(existing.includes(card),card);
 assert.match(dist,/Patrón Silver<\/th><td>£9<\/td><td>£14/);
 assert.match(dist,/Prosecco Extra Dry[\s\S]{0,220}£35/);
 assert.match(dist,/Spritz Me Megan/); assert.match(dist,/Shirley Temple[\s\S]{0,180}£9.00/); assert.match(dist,/Basil Crush/); assert.match(dist,/Grapefruit Gloria/);
});
test('existing cover, official PDF, accessible HTML and navigational links preserved',()=>{
 assert.match(dist,/current-cover.jpg/);assert.match(dist,/amica-drinks-menu.pdf/);
 assert.match(existing,/href="\/menus\/drinks"/);
 assert.match(read('dist/sitemap.xml','utf8'),/https:\/\/www.amicasoho.com\/menus\/drinks/);
 assert.match(dist,/aria-label="Drinks menu sections"/);
});
test('homepage slideshow shows the Hatter greeting then Entrance, without NYE tickets',()=>{
 const c=read('src/components/AmicaSeasonalSlideshow.tsx','utf8');
 const home=read('src/pages/ComingSoonPage.tsx','utf8');
 const app=read('src/App.tsx','utf8');
 const html=read('index.html','utf8');
 assert.doesNotMatch(c,/party-tickets|NyePromotion|2027-01-01T03:00:00Z|NYE poster|Wonderland/);
 assert.match(c,/slideDurations = \[16000, 6000\]/);
 assert.match(c,/showHatter = slide === 0/);
 assert.match(c,/showEntrance = slide === 1/);
 assert.match(c,/Happy New Year/);
 assert.match(c,/from all of us at AMICA Soho/);
 assert.match(c,/prefers-reduced-motion/);
 assert.match(c,/playsInline/);
 assert.match(c,/muted/);
 assert.match(c,/paused=\{paused\}/);
 assert.match(c,/active && !paused/);
 assert.match(c,/amica-hatter-desktop/);
 assert.match(c,/amica-hatter-mobile/);
 assert.match(c,/amica-entrance-retouched.jpg/);
 assert.match(c,/aria-hidden=\{!showHatter\} inert=\{!showHatter\}/);
 assert.match(c,/aria-hidden=\{!showEntrance\} inert=\{!showEntrance\}/);
 assert.ok(read('public/videos/amica-hatter-desktop.mp4').length>100000);
 assert.ok(read('public/videos/amica-hatter-mobile.mp4').length>100000);
 assert.ok(read('public/images/amica-hatter-desktop.jpg').length>20000);
 assert.ok(read('public/images/amica-hatter-mobile.jpg').length>20000);
 assert.doesNotMatch(home,/party-tickets|NyePromotion|New Year’s Eve party tickets/);
 assert.doesNotMatch(app,/NyePromotion|2027-01-01T03:00:00Z/);
 assert.doesNotMatch(html,/party-tickets|Party tickets £20|NYE party tickets|amica-nye-2026/);
 assert.match(html,/Happy New Year|AMICA Soho/);
});

test('all glasses retain the original photo with a consistent frame and subtle pencil overlay',()=>{
 assert.equal((dist.match(/viewBox="0 0 180 150"/g)||[]).length,17);
 assert.equal((dist.match(/href="\/images\/drinks\/illustrated-glasses\.jpg"/g)||[]).length,17);
 assert.equal((dist.match(/<feConvolveMatrix/g)||[]).length,17);
 assert.equal((dist.match(/class="glass-art" aria-hidden="true"/g)||[]).length,17);
});

test('all original glass bounds are centered with one isotropic scale and full crop',()=>{
 for(const name of Object.keys(photos)){
  const {x,y,w,h,cx,cy,scale,tx,ty}=photoGeometry(name);
  const [gx,gy,gw,gh]=subjects[name];
  assert.ok(gx>=x&&gy>=y&&gx+gw<=x+w&&gy+gh<=y+h,name);
  assert.ok(Math.abs(cx*scale+tx-90)<1e-7,name);
  assert.ok(Math.abs(cy*scale+ty-75)<1e-7,name);
  assert.ok(x*scale+tx>=3.99 && (x+w)*scale+tx<=176.01,name);
  assert.ok(y*scale+ty>=3.99 && (y+h)*scale+ty<=146.01,name);
  assert.match(cocktailPhoto(name),/preserveAspectRatio="xMidYMid meet"/);
  assert.match(cocktailPhoto(name),/scale\([\d.]+\)/);
 }
});
