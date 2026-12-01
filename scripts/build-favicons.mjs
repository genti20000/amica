import {readFile,writeFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
const png=await readFile('dist/favicon-48.png');
if(png.readUInt32BE(16)!==48||png.readUInt32BE(20)!==48)throw Error('Invalid favicon dimensions');
const hdr=Buffer.alloc(22);
hdr.writeUInt16LE(1,2); hdr.writeUInt16LE(1,4); hdr[6]=48;hdr[7]=48;
hdr.writeUInt16LE(1,10);hdr.writeUInt16LE(32,12);hdr.writeUInt32LE(png.length,14);hdr.writeUInt32LE(22,18);
await writeFile('dist/favicon.ico',Buffer.concat([hdr,png]));
const links="<link rel=\"icon\" type=\"image/png\" sizes=\"48x48\" href=\"/favicon-48.png\">\n    <link rel=\"icon\" type=\"image/jpeg\" sizes=\"192x192\" href=\"/favicon-192.jpg\">\n    <link rel=\"shortcut icon\" href=\"/favicon.ico\">";
let count=0;
async function apply(dir){
 for(const ent of await readdir(dir,{withFileTypes:true})){
  const file=join(dir,ent.name);
  if(ent.isDirectory()){await apply(file);continue;}
  if(!ent.name.endsWith('.html'))continue;
  let html=await readFile(file,'utf8');
  if(!/<\/head>/i.test(html))continue;
  html=html.replace(/<link\b[^>]*\brel\s*=\s*["'](?:shortcut\s+)?icon["'][^>]*>/gi,'');
  html=html.replace(/<\/head>/i,links+'\n</head>');
  await writeFile(file,html);count++;
 }
}
await apply('dist');console.log('AMICA favicons applied to '+count+' HTML pages.');
