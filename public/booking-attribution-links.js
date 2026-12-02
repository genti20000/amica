import {captureAttribution,decorateAttributionLink} from './booking-attribution.js';
const a=captureAttribution(location.href,document.referrer);
function decorate(e){const el=e.target instanceof Element?e.target.closest('a[href]'):null;if(!el||el.hasAttribute('download'))return;const href=el.getAttribute('href');if(!href||href.startsWith('#'))return;try{el.setAttribute('href',decorateAttributionLink(href,location.href,a));}catch{}}
document.addEventListener('click',decorate,true);document.addEventListener('auxclick',decorate,true);
