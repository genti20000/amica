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
test('slideshow links to real ticket page, prioritises NYE, and expires',()=>{
 const c=read('src/components/AmicaSeasonalSlideshow.tsx','utf8');
 assert.match(c,/href="\/party-tickets"/);
 assert.match(c,/slideDurations=\[16000,6000,4000\]/);
 assert.match(c,/setSlide\(x=>\(x\+1\)%slideDurations.length\),slideDurations\[slide\]/);
 assert.match(c,/showPoster=seasonal&&slide===0/);
 assert.match(c,/showNye=seasonal&&slide===1/);
 assert.match(c,/showEntrance=!seasonal\|\|slide===2/);
 assert.ok(read('public/images/amica-nye-poster-2026.jpg').length>100000);
 assert.match(read('src/index.css','utf8'),/\.amica-poster-slide-link img\{[^}]*object-fit:contain/);
 assert.match(c,/aria-hidden=\{!showPoster\} inert=\{!showPoster\}/);
 assert.match(c,/2027-01-01T03:00:00Z/);
 assert.match(c,/prefers-reduced-motion/);
 assert.match(c,/amica-entrance-retouched.jpg/);
 assert.match(c,/amica-nye-slide-mobile/);
 assert.match(c,/amica-slide-entrance[^\n]*aria-hidden=\{!showEntrance\} inert=\{!showEntrance\}>\s*\{seasonal&&<NyePromotion \/>\}/);
 assert.match(read('src/App.tsx','utf8'),/currentPage === 'home' &&\s*Date.now\(\) < Date.parse[^\n]*<NyePromotion \/>/);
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
