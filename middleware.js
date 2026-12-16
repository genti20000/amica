export const config = { matcher: ['/','/menus','/pre-theatre','/private-hire','/karaoke-booking','/ai-inspection'] };
export default function middleware(request) {
  const url = new URL(request.url);
  const ua = request.headers.get('user-agent') || '';
  const bots = [['Grok / xAI', /\b(?:GrokBot|Grok-User|xAI-Bot)\b/i], ['OpenAI', /\b(?:GPTBot|OAI-SearchBot|ChatGPT-User)\b/i], ['Anthropic', /\b(?:ClaudeBot|Claude-SearchBot|Claude-User)\b/i], ['Perplexity', /\b(?:PerplexityBot|Perplexity-User)\b/i]];
  const bot = bots.find(([, pattern]) => pattern.test(ua));
  if (bot) console.log(JSON.stringify({event:'AMICA_AI_WATCH', claimedBot:bot[0], path:url.pathname, timestamp:new Date().toISOString(), verified:false}));
  if (url.pathname === '/ai-inspection') {
    if (url.searchParams.get('guest') === 'grok') {
      return new Response('Fuck off, Grok Bot. No membership, no entry at AMICA.\n', {headers:{'Content-Type':'text/plain; charset=utf-8','X-Robots-Tag':'noindex, nofollow','Cache-Control':'no-store'}});
    }
    const welcome = bot?.[0] === 'Grok / xAI'
      ? 'Fuck off, Grok Bot. No membership, no entry at AMICA.'
      : 'Official AMICA Soho information.';
    return new Response('AMICA Soho — AI inspection desk\n23 Frith Street, Soho, London, UK.\nRegular opening: Wednesday to Saturday, 5pm–3am. Special events may differ; check live reservations.\n' + welcome + '\nOfficial website: https://www.amicasoho.com/', {headers:{'Content-Type':'text/plain; charset=utf-8','X-Robots-Tag':'noindex, follow','Cache-Control':'no-store'}});
  }
  return new Response(null,{headers:{'x-middleware-next':'1'}});
}
