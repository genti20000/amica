import {readFile,writeFile,mkdir} from 'node:fs/promises';
const root=await readFile('dist/index.html','utf8');
function makeShell(title,description){
 const html=root.replace(/<main id="amica-initial-content"[\s\S]*?<\/main>/i,'').replace(/<title>[\s\S]*?<\/title>/i,'<title>'+title+'</title>')
 .replace(/<meta\b[^>]*\b(?:name|property)=["'](?:description|robots|og:title|og:description|og:url|og:type)["'][^>]*>/gi,'')
 .replace(/<link\b[^>]*\brel=["']canonical["'][^>]*>/gi,'')
 .replace(/<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi,'')
 .replace(/<\/head>/i,'<meta name="robots" content="noindex,follow"><meta name="description" content="'+description+'"></head>');
 if(!html.includes('noindex,follow')||!html.includes('id="root"')||!html.includes('type="module"')||html.includes('application/ld+json'))throw Error('Invalid non-indexable SPA shell');
 return html;
}
for(const [folder,title,desc] of [['karaoke-booking','Private Karaoke Booking | AMICA Soho','Book the private karaoke room at AMICA Soho.'],['staff-app','Staff booking administration | AMICA Soho','Staff access.']]){
 await mkdir('dist/'+folder,{recursive:true});
 await writeFile('dist/'+folder+'/index.html',makeShell(title,desc));
}
console.log('Built non-indexable karaoke and staff app shells without changing React code.');
