import {readFile,writeFile} from 'node:fs/promises';
// Preserve existing Menu, Offer, WebPage and BreadcrumbList nodes; one venue ID.
const pattern=/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
const id='https://www.amicasoho.com/#restaurant';
const root=await readFile('dist/index.html','utf8');
const source=[...root.matchAll(pattern)].map(m=>JSON.parse(m[1])).flatMap(g=>g['@graph']||[g]).find(n=>n['@id']===id);
if(!source||!source['@type'].includes('LocalBusiness'))throw Error('Missing canonical LocalBusiness');
const files=['menus','pre-theatre','wine-bar-soho','private-hire'];
for(const path of files){
 const file='dist/'+path+'/index.html';
 let html=await readFile(file,'utf8');
 const blocks=[...html.matchAll(pattern)];
 const nodes=blocks.flatMap(m=>{const g=JSON.parse(m[1]);return g['@graph']||[g];});
 const previous=nodes.find(n=>n['@id']===id);
 // Preserve detailed menu data and price offers from the pre-theatre page.
 const business={...previous,...source};
 if(previous?.hasMenu)business.hasMenu=previous.hasMenu;
 const rest=nodes.filter(n=>n['@id']!==id);
 if(!rest.some(n=>n['@type']==='WebPage')){
   rest.push({'@type':'WebPage','@id':source.url+path+'#webpage',url:source.url+path,name:html.match(/<title>([\s\S]*?)<\/title>/i)?.[1].replace(/&amp;/g,'&'),about:{'@id':id},inLanguage:'en-GB'});
 }
 const next=JSON.stringify({'@context':'https://schema.org','@graph':[business,...rest]}).replace(/</g,'\\u003c');
 html=html.replace(pattern,'').replace(/<\/head>/i,'<script type="application/ld+json">'+next+'</script>\n</head>');
 if(!html.includes('</head>'))throw Error('Invalid HTML '+file);
 await writeFile(file,html);
}
console.log('LocalBusiness JSON-LD synchronized on homepage and four commercial pages.');
