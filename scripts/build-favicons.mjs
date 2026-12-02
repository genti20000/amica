import {readFile,writeFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
const files={'site.webmanifest':JSON.stringify({name:'AMICA Soho',short_name:'AMICA',id:'/',start_url:'/',scope:'/',display:'browser',background_color:'#650B23',theme_color:'#650B23',icons:[{src:'/web-app-manifest-192x192.png',sizes:'192x192',type:'image/png',purpose:'any'},{src:'/web-app-manifest-512x512.png',sizes:'512x512',type:'image/png',purpose:'any'},{src:'/web-app-manifest-maskable-512x512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]},null,2)+'\n'};
for(const [name,data] of Object.entries(files))await writeFile(join('dist',name),data);
const links="<link rel=\"icon\" href=\"/favicon.ico\" sizes=\"16x16 32x32 48x48\">\n<link rel=\"icon\" type=\"image/png\" sizes=\"96x96\" href=\"/favicon-96x96.png\">\n<link rel=\"icon\" type=\"image/webp\" sizes=\"128x128\" href=\"/images/amica-favicon-red.webp\">\n<link rel=\"apple-touch-icon\" sizes=\"180x180\" href=\"/apple-touch-icon.png\">\n<meta name=\"apple-mobile-web-app-title\" content=\"AMICA Soho\">\n<link rel=\"manifest\" href=\"/site.webmanifest\">";
let count=0;
async function apply(dir){for(const ent of await readdir(dir,{withFileTypes:true})){const file=join(dir,ent.name);if(ent.isDirectory()){await apply(file);continue;}if(!ent.name.endsWith('.html'))continue;let html=await readFile(file,'utf8');if(!/<\/head>/i.test(html))continue;
// Keep any distinct application manifest and title, notably membership, if already configured.
const ownManifest=/<link\b[^>]*\brel\s*=\s*["']manifest["'][^>]*>/i.test(html)&&!html.includes('href="/site.webmanifest"');
const ownTitle=/<meta\b[^>]*\bname\s*=\s*["']apple-mobile-web-app-title["'][^>]*>/i.test(html)&&!html.includes('content="AMICA Soho"');
html=html.replace(/<link\b[^>]*\brel\s*=\s*["'](?:shortcut\s+icon|icon|apple-touch-icon(?:-precomposed)?)["'][^>]*>/gi,'');
if(!ownManifest)html=html.replace(/<link\b[^>]*\brel\s*=\s*["']manifest["'][^>]*>/gi,'');
if(!ownTitle)html=html.replace(/<meta\b[^>]*\bname\s*=\s*["']apple-mobile-web-app-title["'][^>]*>/gi,'');
let tags=links;if(ownManifest)tags=tags.replace(/<link rel="manifest"[^>]*>/,'');if(ownTitle)tags=tags.replace(/<meta name="apple-mobile-web-app-title"[^>]*>/,'');
await writeFile(file,html.replace(/<\/head>/i,tags+'\n</head>'));count++;}}
await apply('dist');console.log('AMICA complete favicon package: '+Object.keys(files).length+' assets, '+count+' HTML pages.');
