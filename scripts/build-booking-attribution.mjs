import {readFile,writeFile} from 'node:fs/promises';
const routes=['','menus','pre-theatre','pre-theatre/shows','pre-theatre/hadestown','pre-theatre/les-miserables','pre-theatre/moulin-rouge','pre-theatre/harry-potter-and-the-cursed-child','pre-theatre/matilda','pre-theatre/beetlejuice','wine-bar-soho','private-hire','whats-on-near-amica','near-ronnie-scotts','near-soho-theatre','near-outernet-london','jazz-night-soho','pre-show-dining','after-show-drinks','comedy-night-soho','radio'];
await writeFile('dist/booking-attribution.js',await readFile('src/lib/bookingAttribution.js','utf8'));
for(const route of routes){const file='dist/'+(route?route+'/':'')+'index.html';const html=await readFile(file,'utf8');await writeFile(file,html.replace(/<\/head>/i,'<script type="module" src="/booking-attribution-links.js"></script>\n</head>'));}
console.log('Booking attribution links added to public pages.');
