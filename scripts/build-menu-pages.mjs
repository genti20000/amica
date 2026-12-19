import { diningHero, diningStyle } from './dining.mjs';
import {readFile,writeFile,mkdir,access} from 'node:fs/promises';
const base='https://www.amicasoho.com',root='dist',menu=JSON.parse(await readFile('data/pre-theatre-set-menu.json','utf8'));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'£'+Number(n).toFixed(2);
const exists=async p=>{try{await access(p);return true}catch{return false}};
const pdf='/menus/amica-pre-theatre-set-menu.pdf',art='/menus/amica-pre-theatre-set-menu.jpg';
const hasPDF=await exists(root+pdf),hasArt=await exists(root+art);
const pdfLink=hasPDF?'<a href="'+pdf+'" target="_blank" rel="noopener">View original menu (PDF)</a>':'';
const printLink='<a href="/menus/pre-theatre-set-menu">Printable set menu</a>';
const prices='<div class="pt-prices"><div class="pt-price">Two courses<strong>'+money(menu.two)+'</strong><small>Starter &amp; main</small></div><div class="pt-price">Three courses<strong>'+money(menu.three)+'</strong><small>Starter, main &amp; dessert</small></div></div>';
const sections=menu.sections.map(s=>'<section class="pt-group'+(s.price?' pt-sides':'')+'"><p class="pt-eyebrow">'+esc(s.label)+'</p><h3>'+esc(s.heading)+(s.price?' · £'+s.price+' each':'')+'</h3>'+s.items.map(([n,d,diet,extra])=>'<article class="pt-item"><h4>'+esc(n)+(diet?' <small>'+esc(diet)+'</small>':'')+(extra?' <span class="pt-option">+£'+extra+' supplement</span>':'')+'</h4>'+(d?'<p>'+esc(d)+'</p>':'')+'</article>').join('')+'</section>').join('');
const artwork=hasArt?'<details><summary>View the original illustrated menu</summary><figure><img class="pt-artwork" loading="lazy" decoding="async" src="'+art+'" alt="AMICA Soho illustrated pre-theatre menu; two courses £14.90, three courses £19.90. Full accessible menu text follows."><figcaption>Original pre-theatre menu artwork.</figcaption></figure></details>':'';
const full=(id='pre-theatre-set-menu',withArt=true)=>'<section class="pt-card pt-theatre" id="'+id+'"><div class="pt-stage"><div class="pt-brand"><img src="/pre-theatre/assets/logo.webp" alt="AMICA Soho" width="66" height="68"></div><p class="pt-eyebrow">Aperitivo · Music · Late</p><h2>Pre-theatre set menu in Soho</h2><p>'+esc(menu.subtitle)+'. Our prix fixe theatre menu features Italian-inspired starters, mains and desserts near the West End theatres.</p>'+prices+'<p>Choose a starter and main, or add dessert. Selected mains and the cheese platter carry a £3 supplement. Sides are £4 each. Drinks are ordered separately.</p><div class="pt-actions"><a class="pt-primary" href="/?book=true&amp;occasion=pre-theatre">Book a pre-theatre table</a>'+pdfLink+(withArt?printLink:'')+'</div>'+'<div class="pt-sections">'+sections+'</div><p class="pt-fine">'+esc(menu.dietary)+'</p><p class="pt-fine">'+esc(menu.notice)+'</p><p class="pt-fine">23 Frith Street · Soho · London. Check availability for your chosen date and tell us your curtain time.</p>'+(withArt?artwork:'')+'</div></section>';
const short=(theatre='the West End theatres')=>'<section class="pt-card pt-mini"><p class="pt-eyebrow">Pre-show dinner · Post-theatre dining</p><h2>Pre-theatre set menu near '+esc(theatre)+'</h2><p>Choose AMICA’s prix fixe menu before or after the curtain, subject to service hours and availability.</p>'+prices+'<p>Try burrata salad, ravioli, gnocchi or penne arrabbiata. Sea bass, beef tagliata, lamb cutlets and the cheese platter carry a £3 supplement; sides are £4 each. Drinks are separate.</p><div class="pt-actions"><a class="pt-primary" href="/?book=true&amp;occasion=pre-theatre">Reserve a table</a><a href="/pre-theatre#pre-theatre-set-menu">View the full set menu</a>'+pdfLink+'<a href="/menus/amica-pre-theatre-set-menu.jpg">View illustrated menu</a></div></section>';
const cssLink='<link rel="stylesheet" href="/pre-theatre/assets/set-menu.css">';
const setSchema={'@type':'Menu','@id':base+'/pre-theatre#pre-theatre-set-menu',name:'AMICA Soho Pre-theatre Set Menu',url:base+'/pre-theatre#pre-theatre-set-menu',description:'Two courses £14.90 or three courses £19.90. Selected dishes carry a £3 supplement; sides £4 each.',hasMenuSection:menu.sections.map(s=>({'@type':'MenuSection',name:s.heading,hasMenuItem:s.items.map(([name,description,diet,extra])=>({'@type':'MenuItem',name,...(description?{description:description+(extra?' (£'+extra+' supplement with set menu).':'')}:{}),...(s.price?{offers:{'@type':'Offer',price:s.price,priceCurrency:'GBP'}}:{})}))}))};
const offers=[{name:'Two-course pre-theatre set menu',price:menu.two},{name:'Three-course pre-theatre set menu',price:menu.three}].map(x=>({'@type':'Offer',name:x.name,price:x.price.toFixed(2),priceCurrency:'GBP',url:base+'/pre-theatre#pre-theatre-set-menu'}));
const schemaTag=data=>'<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@graph':data}).replace(/</g,'\\u003c')+'</script>';
const insert=(h,a,b)=>{if(!h.includes(a))throw Error('Missing HTML anchor '+a.slice(0,100));return h.replace(a,b)};
let hub=await readFile(root+'/pre-theatre/index.html','utf8');
hub=insert(hub,'</head>',cssLink+'</head>');
hub=insert(hub,'</main>','<section class="wrap" style="padding:28px 0"><h2>More at AMICA Soho</h2><p><a href="/wine-bar-soho">Discover our Soho wine bar</a> · <a href="/private-hire">Private celebrations and venue hire</a> · <a href="/menus">All menus</a></p></section></main>');
hub=insert(hub,'<title>Pre-Theatre Dining &amp; Cocktails in Soho, London | AMICA Soho</title>','<title>Pre-Theatre Set Menu Soho | 2 Courses £14.90 | AMICA Soho</title>');
hub=hub.replace(/<meta content="[^"]*" name="description"\/>/,'<meta content="Pre-theatre set menu in Soho: two courses £14.90 or three £19.90 at AMICA, 23 Frith Street. Italian prix fixe dining before and after West End shows." name="description"/>');
hub=hub.replace(/<meta content="[^"]*" property="og:title"\/>/,'<meta content="Pre-Theatre Set Menu in Soho | AMICA Soho" property="og:title"/>').replace(/<meta content="[^"]*" property="og:description"\/>/,'<meta content="Two courses £14.90 or three £19.90. Plan your pre-show dinner at AMICA Soho." property="og:description"/>');
hub=insert(hub,'Italian small plates from £4, signature cocktails and a curated wine list. Your West End evening starts here.','A pre-theatre set menu from £14.90, Italian small plates, signature cocktails and a curated wine list. Your West End evening starts here.');
hub=insert(hub,'From 5pm · À la carte · In the heart of the West End','Usually from 5pm · Set menu &amp; à la carte · West End');
hub=insert(hub,'<span>Small plates <b>from £4</b></span>','<span>Pre-theatre set menu <b>from £14.90</b></span>');
hub=insert(hub,'Choose from our regular menu, with every dish individually priced.','Choose our two- or three-course theatre set menu, or order from the regular à la carte menu.');
hub=insert(hub,'Explore the full à la carte menus. No fixed theatre menu — just your favourites, at your own pace.','Choose a fixed-price pre-theatre dinner or explore the regular food, cocktail and wine menus.');
hub=insert(hub,'<nav aria-label="Menu sections" class="menu-nav">','<nav aria-label="Menu sections" class="menu-nav"><a href="#pre-theatre-set-menu">Pre-theatre set menu</a>');
hub=insert(hub,'<details class="menu-book" id="food-menu">',full()+'<details class="menu-book" id="food-menu">');
hub=insert(hub,'<a href="#food-menu">01 <strong>Food &amp; desserts</strong>','<a href="#pre-theatre-set-menu">00 <strong>Pre-theatre set menu</strong><span>↗</span></a><a href="#food-menu">01 <strong>Food &amp; desserts</strong>');
hub=insert(hub,'<a href="#menus">Menus</a><a href="#gallery">','<a href="/menus">Menus</a><a href="#pre-theatre-set-menu">Set menu</a><a href="#gallery">');
hub=insert(hub,'No. Theatre guests can order from our regular à la carte food and drinks menus. Italian small plates start at £4 and desserts are £5.','Yes. The pre-theatre prix fixe menu is £14.90 for two courses or £19.90 for three. Selected dishes have a £3 supplement, sides are £4 each, and drinks are separate. Our regular à la carte menu is also available.');
hub=hub.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/,(match,raw)=>{const s=JSON.parse(raw);const restaurant=s['@graph'].find(x=>x['@type']==='Restaurant');const web=s['@graph'].find(x=>x['@type']==='WebPage');restaurant.hasMenu=[restaurant.hasMenu,{'@id':setSchema['@id']}];restaurant.makesOffer=offers;web.name='Pre-Theatre Set Menu Soho | AMICA Soho';web.description='Two courses £14.90 or three £19.90 at 23 Frith Street, Soho, near West End theatres.';web.mainEntity={'@id':setSchema['@id']};s['@graph'].push(setSchema);return '<script type="application/ld+json">'+JSON.stringify(s).replace(/</g,'\\u003c')+'</script>'});

// Create an independent crawlable general menu page while keeping regular food and drink prices distinct.
const hubHead=hub.slice(0,hub.indexOf('</head>')+7);
const headStyle=(hubHead.match(/<style>([\s\S]*?)<\/style>/)||[])[1]||'';
const menuStart=hub.indexOf('<section class="section rule" id="menus">'),menuEnd=hub.indexOf('<section class="section gallery landing-gallery"',menuStart);
if(menuStart<0||menuEnd<0)throw Error('Could not locate existing menus');
const menusContent = hub.slice(menuStart, menuEnd).replace(/<div class="menu-top">.*?<\/div><h2>.*?<\/div>/s, '');
const heroStart = hub.indexOf('<section class="hero landing-hero">');
const theatreStart = hub.indexOf('<section class="dark" id="theatres">');
if (heroStart < 0 || theatreStart < heroStart) throw Error('Missing dining sections');
const theatrePage = hub.slice(0, heroStart) + diningHero(true, menu) + menusContent
  + hub.slice(theatreStart, menuStart) + hub.slice(menuEnd);
await writeFile(root+'/pre-theatre/index.html', theatrePage.replace('</head>', diningStyle + '</head>'));
const regularHead='<header class="nav"><div class="wrap nav-inner"><a aria-label="AMICA Soho home" class="logo" href="/"><img src="/pre-theatre/assets/logo.webp" alt="AMICA Soho" width="66" height="68"></a><nav aria-label="Main navigation" class="navlinks"><a href="/menus">Menus</a><a href="/pre-theatre">Pre-theatre</a><a href="/pre-theatre/shows">Theatre guides</a><a href="/wine-bar-soho">Wine bar</a><a href="/private-hire">Private hire</a></nav><a class="btn gold" href="/?book=true">Book now</a></div></header>';
const footer='<footer><div class="wrap foot"><a href="/">AMICA Soho</a><div>23 Frith Street · Soho · London W1D 4RR</div><div><a href="/pre-theatre">Pre-theatre dining</a> · <a href="/?book=true">Reserve a table</a></div></div></footer>';
const page=(title,description,url,body,graph)=>'<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+'</title><meta name="description" content="'+esc(description)+'"><meta name="robots" content="index,follow"><link rel="canonical" href="'+base+url+'"><meta property="og:type" content="website"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(description)+'"><meta property="og:url" content="'+base+url+'"><meta property="og:image" content="'+base+'/pre-theatre/assets/amica-night-lounge.webp"><style>'+headStyle+' .menu-page-intro{padding:50px 0 10px}.menu-page-intro h1{font-size:clamp(36px,6vw,64px);letter-spacing:-.035em;margin-bottom:18px}.menu-page-intro p{max-width:70ch} @media(max-width:650px){.wrap{width:calc(100% - 32px)}}</style>'+cssLink+schemaTag(graph)+'</head><body>'+regularHead+'<main id="main">'+body+'</main>'+footer+'</body></html>';
await mkdir(root+'/menus/pre-theatre-set-menu',{recursive:true});
const generalTitle='AMICA Soho Menus | Food, Cocktails, Wine & Pre-Theatre Set Menu';
const generalDesc='Explore AMICA Soho’s menus at 23 Frith Street: Italian small plates, signature cocktails, wines, desserts and a two-course £14.90 pre-theatre set menu.';
const regularLinks='<div class="pt-actions"><a href="/menus/amica-food-menu.pdf">Food menu PDF</a><a href="/menus/amica-drinks-menu.pdf">Drinks menu PDF</a><a href="/menus/amica-wine-list.pdf">Wine list PDF</a><a href="/menus/amica-christmas-set-menu.pdf">Christmas set menu PDF</a></div>';
const graph=[{'@type':'WebPage',name:generalTitle,url:base+'/menus',about:{'@id':base+'/#restaurant'},inLanguage:'en-GB'},{'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'AMICA Soho',item:base+'/'},{'@type':'ListItem',position:2,name:'Menus',item:base+'/menus'}]}];
const foodFirst = menusContent.replace(full(), '')
  .replace('<details class="menu-book" id="food-menu">', '<details class="menu-book" id="food-menu" open>')
  .replace('<details class="menu-book" id="cocktail-menu">', full() + '<details class="menu-book" id="cocktail-menu">');
if (!foodFirst.includes('id="pre-theatre-set-menu"')) throw Error('Missing set menu');
const menuBody = diningHero(false, menu) + foodFirst + '<div class="wrap">' + regularLinks + '</div>';
const menuPage = page(generalTitle, generalDesc, '/menus', menuBody, graph);
await writeFile(root+'/menus/index.html', menuPage.replace('</head>', diningStyle + '</head>'));
// A readable print view of the same approved menu. Canonical to the primary pre-theatre page, not an extra competing SEO landing page.
let printable=page('AMICA Soho | Printable Pre-Theatre Set Menu','Two courses £14.90 or three courses £19.90. Full pre-theatre menu.','/pre-theatre','<div class="wrap">'+full('pre-theatre-set-menu',false)+'</div>',[setSchema]);
printable=printable.replace('content="index,follow"','content="noindex,follow"');
await writeFile(root+'/menus/pre-theatre-set-menu/index.html',printable);
const theatreNames={'hadestown':'the Lyric Theatre','les-miserables':'the Sondheim Theatre','moulin-rouge':'the Piccadilly Theatre','harry-potter-and-the-cursed-child':'the Palace Theatre','matilda':'the Cambridge Theatre','beetlejuice':'the Prince Edward Theatre','shows':'West End theatres'};
for(const [slug,theatre] of Object.entries(theatreNames)){
 const path=root+'/pre-theatre/'+slug+'/index.html';let h=await readFile(path,'utf8');
 h=insert(h,'</head>',cssLink+'</head>');
 const anchor=slug==='shows'?'<section class="section"><div class="grid">':'<section class="section"><h2>What to eat and drink</h2>';
 h=insert(h,anchor,short(theatre)+anchor);
 h=h.replaceAll('href="/pre-theatre#menus">Menus','href="/menus">Menus').replaceAll('href="/pre-theatre#menus"><strong>All menus','href="/menus"><strong>All menus');
 h=h.replaceAll('href="/pre-theatre#menus">Explore food &amp; drinks','href="/pre-theatre#pre-theatre-set-menu">Pre-theatre set menu');
 h=h.replaceAll('The regular à la carte menu is available instead of a compulsory theatre set menu.','Choose our two- or three-course pre-theatre set menu, or order from the regular à la carte menu.');
 h=h.replaceAll('No. Choose from our regular food and drinks menus.','No. The fixed-price pre-theatre menu is optional; our regular food and drinks menus are also available.');
 h=h.replace(/<meta name="description" content="([^"]*)">/,(m,d)=>'<meta name="description" content="'+esc(d.replace(/&amp;/g,'&').split('. Plan your West End')[0].replace(/\\.$/,'') )+'. Two courses £14.90 or three £19.90 at AMICA Soho.">');
 await writeFile(path,h);
}
let sitemap=await readFile(root+'/sitemap.xml','utf8');if(!sitemap.includes('<loc>'+base+'/menus</loc>'))sitemap=insert(sitemap,'</urlset>','  <url><loc>'+base+'/menus</loc></url>\n</urlset>');
await writeFile(root+'/sitemap.xml',sitemap);
if(!hasPDF||!hasArt)console.log('Original menu assets optional: PDF='+hasPDF+', artwork='+hasArt+'. Full HTML menu rendered regardless.');
console.log('Built approved set menu on pre-theatre hub, menus page, print view and all 7 theatre guide pages.');
