// Glass artwork is from the supplied illustrated design. All names, ingredients
// and prices are taken from the existing live menu, not from artwork text.
const glass = {
 'The Ex Factor':[552,138,148,134], 'Peachy Pamela':[705,138,153,134],
 'Little Miss Perfect':[865,138,137,134], 'Dirty Diana':[551,302,146,98],
 'Izzy Picante':[710,302,144,98], 'Deep Rum Debbie':[864,302,140,98],
 'Lucy Colada':[550,435,150,148], 'Olivia Old Fashioned':[707,443,150,140],
 'Sophie in Soho':[865,435,140,148], 'Espresso Emily':[709,628,133,80],
 'Holly Bloom':[41,937,104,145], 'Rosa Sarti':[158,937,103,145],
 'Aperolita':[271,937,101,145], 'Aperol Olivia':[271,937,101,145],
 'Campari Carla':[386,937,100,145], 'Shirley Temple':[33,1256,146,124],
 'Minty Molly':[189,1256,143,124], 'Passionate Amy':[349,1256,146,124]
};
const order=['The Ex Factor','Peachy Pamela','Little Miss Perfect','Dirty Diana','Izzy Picante','Deep Rum Debbie','Lucy Colada','Olivia Old Fashioned','Sophie in Soho','Espresso Emily','Holly Bloom','Rosa Sarti','Aperolita','Aperol Olivia','Campari Carla','Shirley Temple','Minty Molly','Passionate Amy'];
const title=s=>s.match(/<h3>(.*?)<\/h3>/)?.[1]||'';
const illustrations = html => html.replace(/<div class="menu-grid">(?:<article class="dish">[\s\S]*?<\/article>)+<\/div>/g, (match)=>{
 const cards=Array.from(match.matchAll(/<article class="dish">[\s\S]*?<\/article>/g),m=>m[0]);
 if(!cards.length||!cards.every(x=>glass[title(x)]))return match;
 const start=match.indexOf(cards[0]),end=match.lastIndexOf(cards[cards.length-1])+cards[cards.length-1].length;
 return match.slice(0,start)+cards.sort((a,b)=>order.indexOf(title(a))-order.indexOf(title(b))).map(card=>{
  const [x,y,w,h]=glass[title(card)];
  const id='glass-clip-'+title(card).toLowerCase().replace(/[^a-z]+/g,'-');
  const art='<svg class="glass-art" aria-hidden="true" focusable="false" viewBox="'+[x,y,w,h].join(' ')+'"><defs><clipPath id="'+id+'"><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'"/></clipPath></defs><image clip-path="url(#'+id+')" href="/images/drinks/illustrated-glasses.jpg" width="1024" height="1536"/></svg>';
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
 '<p class="drinks-note">Cocktail artwork is illustrative. Please confirm ingredients, allergens and availability with our team. <a href="/menus/amica-drinks-menu.pdf">Original drinks menu PDF</a>.</p></div>';
}
