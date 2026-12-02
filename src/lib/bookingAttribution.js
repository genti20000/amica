export const CHANNELS=['Website','Walk-in','Telephone','WhatsApp','Instagram DM','Email','Third-party','Manual / unknown'];
export const SOURCES=['Google Search','Google Maps','Google Ads','Instagram','Facebook','TikTok','Bing Search','Other search','Referral','Word of mouth','Walk-in','Returning customer (reported)','Direct / unknown','Other'];
const pages=new Set(['/','/menus','/pre-theatre','/pre-theatre/shows','/pre-theatre/hadestown','/pre-theatre/les-miserables','/pre-theatre/moulin-rouge','/pre-theatre/harry-potter-and-the-cursed-child','/pre-theatre/matilda','/pre-theatre/beetlejuice','/wine-bar-soho','/private-hire','/whats-on-near-amica','/near-ronnie-scotts','/near-soho-theatre','/near-outernet-london','/jazz-night-soho','/pre-show-dining','/after-show-drinks','/comedy-night-soho','/radio','/karaoke-booking']);
const pathValue=p=>{const v=typeof p==='string'?p.replace(/\/+$/,'')||'/':'';return pages.has(v)?v:null;};
const token=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(v)?v:null;
export function sanitizeAttribution(raw,kind='Website'){
 const r=raw&&typeof raw==='object'?raw:{};
 const channel=kind==='Website'?'Website':CHANNELS.filter(v=>v!=='Website').includes(r.channel)?r.channel:'Manual / unknown';
 return {channel,source:SOURCES.includes(r.source)?r.source:'Direct / unknown',landingPage:channel==='Website'?pathValue(r.landingPage):null,campaign:channel==='Website'?token(r.campaign):null,medium:channel==='Website'?token(r.medium):null};
}
export function captureAttribution(href,referrer=''){
 const u=new URL(href),q=u.searchParams,s=(q.get('utm_source')||'').toLowerCase(),m=(q.get('utm_medium')||'').toLowerCase();
 let source=null,landing=null;
 if(['google_maps','google-maps','google_business_profile','gbp','gmb'].includes(s)||s==='google'&&['maps','local','gbp'].includes(m))source='Google Maps';
 else if((s==='google'&&['cpc','ppc','paid','paid_search'].includes(m))||q.has('gclid')||q.has('wbraid')||q.has('gbraid'))source='Google Ads';
 else source=({google:'Google Search',instagram:'Instagram',ig:'Instagram',facebook:'Facebook',fb:'Facebook',tiktok:'TikTok',bing:'Bing Search'})[s]||null;
 if(!source&&SOURCES.includes(q.get('amica_source')))source=q.get('amica_source');
 try{const r=new URL(referrer),h=r.hostname.toLowerCase();if(['amicasoho.com','www.amicasoho.com'].includes(h))landing=pathValue(r.pathname);
 else if(!source){if(/(^|\.)google\.(com|co\.uk|[a-z]{2})$/.test(h))source=h.startsWith('maps.')||r.pathname.startsWith('/maps')?'Google Maps':'Google Search';else if(/(^|\.)instagram\.com$/.test(h))source='Instagram';else if(/(^|\.)facebook\.com$/.test(h))source='Facebook';else if(/(^|\.)tiktok\.com$/.test(h))source='TikTok';else if(/(^|\.)bing\.com$/.test(h))source='Bing Search';else if(/(^|\.)duckduckgo\.com$|(^|\.)search\.yahoo\.com$/.test(h))source='Other search';else source='Referral';}}catch{}
 return sanitizeAttribution({source,landingPage:pathValue(q.get('amica_landing'))||landing||pathValue(u.pathname),campaign:q.get('utm_campaign')||q.get('amica_campaign'),medium:q.get('utm_medium')||q.get('amica_medium')});
}
export function decorateAttributionLink(href,current,attribution){
 const u=new URL(href,current),c=new URL(current);
 if(u.origin!==c.origin||!pathValue(u.pathname)||u.searchParams.has('admin')||u.searchParams.has('utm_source')||u.searchParams.has('payment')||(u.pathname===c.pathname&&u.hash&&!u.searchParams.has('book')))return href;
 const a=sanitizeAttribution(attribution);
 u.searchParams.set('amica_source',a.source);if(a.landingPage)u.searchParams.set('amica_landing',a.landingPage);if(a.campaign)u.searchParams.set('amica_campaign',a.campaign);if(a.medium)u.searchParams.set('amica_medium',a.medium);
 return u.pathname+u.search+u.hash;
}
