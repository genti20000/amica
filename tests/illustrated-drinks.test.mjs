import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
const dist=read('dist/menus/drinks/index.html','utf8');
const existing=read('dist/menus/index.html','utf8');
const simplify=html=>html.replace(/<svg class="glass-art"[\s\S]*?<\/svg><\/svg>/g,'').replace('dish illustrated-dish','dish');
const cards=s=>Array.from(s.matchAll(/<article class="dish(?: illustrated-dish)?">[\s\S]*?<\/article>/g),x=>simplify(x[0]));
test('17 drink illustrations preserve current prices and ingredients',()=>{
 const actual=cards(dist);
 assert.equal((dist.match(/class="glass-art"/g)||[]).length,17);
 for(const card of actual)assert.ok(existing.includes(card),card);
 assert.match(dist,/Patrón Silver<\/th><td>£9<\/td><td>£14/);
 assert.match(dist,/Prosecco Extra Dry[\s\S]{0,220}£35/);
 assert.match(dist,/Aperolita/);
});
test('existing cover, official PDF, accessible HTML and navigational links preserved',()=>{
 assert.match(dist,/current-cover.jpg/);assert.match(dist,/amica-drinks-menu.pdf/);
 assert.match(existing,/href="\/menus\/drinks"/);
 assert.match(read('dist/sitemap.xml','utf8'),/https:\/\/www.amicasoho.com\/menus\/drinks/);
 assert.match(dist,/aria-label="Drinks menu sections"/);
});
test('slideshow links to real ticket page, prioritises NYE, and expires',()=>{
 const c=read('src/components/AmicaSeasonalSlideshow.tsx','utf8');
 assert.match(c,/href="\/tickets"/);
 assert.match(c,/slide===0\?10000:5000/);
 assert.match(c,/2027-01-01T03:00:00Z/);
 assert.match(c,/prefers-reduced-motion/);
 assert.match(c,/amica-entrance-retouched.jpg/);
 assert.match(c,/amica-nye-slide-mobile/);
});

test('all glasses retain the original photo with a consistent frame and subtle pencil overlay',()=>{
 assert.equal((dist.match(/viewBox="0 0 180 150"/g)||[]).length,17);
 assert.equal((dist.match(/href="\/images\/drinks\/illustrated-glasses\.jpg"/g)||[]).length,17);
 assert.equal((dist.match(/<feConvolveMatrix/g)||[]).length,17);
 assert.equal((dist.match(/class="glass-art" aria-hidden="true"/g)||[]).length,17);
});
