// The original supplied drink images are retained. All names, ingredients
// and prices are taken from the existing live menu, not from artwork text.
import { photos as glass, cocktailPhoto } from './cocktail-photographs.mjs';
const order=['The Ex Factor','Peachy Pamela','Little Miss Perfect','Dirty Diana','Izzy Picante','Deep Rum Debbie','Lucy Colada','Olivia Old Fashioned','Sophie in Soho','Espresso Emily','Basil Crush','Grapefruit Gloria','Clara Morgane’s 75','Cocktail of the Night','Holly Bloom','Rosa Sarti','Spritz Me Megan','Campari Carla','Shirley Temple','Minty Molly','Passionate Amy'];
const title=s=>s.match(/<h3>(.*?)<\/h3>/)?.[1]?.replace(/&#39;|&apos;/g,'’')||'';
const illustrations = html => html.replace(/<div class="menu-grid">(?:<article class="dish">[\s\S]*?<\/article>)+<\/div>/g, (match)=>{
 const cards=Array.from(match.matchAll(/<article class="dish">[\s\S]*?<\/article>/g),m=>m[0]);
 if(!cards.length||!cards.some(x=>glass[title(x)]))return match;
 const start=match.indexOf(cards[0]),end=match.lastIndexOf(cards[cards.length-1])+cards[cards.length-1].length;
 return match.slice(0,start)+cards.sort((a,b)=>order.indexOf(title(a))-order.indexOf(title(b))).map(card=>{
  const art=glass[title(card)]?cocktailPhoto(title(card)):"";
  return card.replace('<article class="dish">','<article class="dish illustrated-dish">'+art);
 }).join('')+match.slice(end);
});
const pageHeader=(number,label)=>'<div class="drinks-folio"><span>AMICA SOHO</span><span>0'+number+' / '+label+'</span></div>';
export function buildIllustratedDrinks(hub){
 const cocktail=hub.match(/<details class="menu-book" id="cocktail-menu">([\s\S]*?)<\/details>/)?.[1];
 const bar=hub.match(/<details class="menu-book" id="bar-menu">([\s\S]*?)<\/details>/)?.[1];
 const wine=hub.match(/<details class="menu-book" id="wine-menu">([\s\S]*?)<\/details>/)?.[1];
 if(!cocktail||!bar||!wine)throw Error('Existing drink menu sections not found');
 const lib=illustrations(cocktail.slice(cocktail.indexOf('<section'),cocktail.lastIndexOf('</div>')));
 const split=lib.indexOf('<section class="menu-category" id="spritz">');
 if(split<0)throw Error('Cannot find spritz section');
 const actualBar=bar.slice(bar.indexOf('<section'),bar.lastIndexOf('</div>'));
 const actualWine=wine.slice(wine.indexOf('<div class="book-body">'),wine.lastIndexOf('</div>')+6);
 return '<div class="drinks-book wrap"><section class="drinks-cover" aria-labelledby="drinks-title"><img src="/images/drinks/current-cover.jpg" width="900" height="1262" alt="AMICA’s existing burgundy menu cover, 23 Frith Street"><div class="drinks-cover-copy"><p class="drinks-kicker">23 Frith Street · Soho</p><h1 id="drinks-title">Drinks Menu</h1><p>Signature cocktails. Italian spritz. A little mischief, after dark.</p><nav aria-label="Drinks menu sections"><a href="#signature">Signature cocktails</a><a href="#aperitivo">Spritz &amp; zero</a><a href="#from-the-bar">From the bar</a><a href="#wine-list">Wine &amp; Champagne</a></nav><p class="drinks-cover-actions"><a class="drink-btn" href="/?book=true">Book a table</a><a href="/menus">All menus</a></p></div></section>'+
 '<section id="signature" class="drinks-sheet">'+pageHeader(2,'Signature cocktails')+lib.slice(0,split)+'</section>'+
 '<section id="aperitivo" class="drinks-sheet">'+pageHeader(3,'Spritz &amp; aperitivo')+lib.slice(split)+'</section>'+
 '<section id="from-the-bar" class="drinks-sheet drinks-bar">'+pageHeader(4,'The bar')+actualBar+'<p class="drinks-wine-link"><a href="#wine-list">Browse our full wine, Champagne &amp; sparkling list ↓</a></p></section>'+
 '<section id="wine-list" class="drinks-sheet drinks-wine">'+pageHeader(5,'Wine &amp; Champagne')+'<h2>Wine &amp; Champagne</h2>'+actualWine+'<p><a href="/menus/amica-wine-list.pdf">View wine list PDF</a></p></section>'+
 '<p class="drinks-note">Cocktail artwork is illustrative; garnishes and presentation may vary. Please confirm ingredients, allergens and availability with our team. <a href="/menus/amica-drinks-menu.pdf">Original drinks menu PDF</a>.</p></div>';
}
