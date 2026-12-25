export const pages = new Set([
  '/', '/tickets', '/pre-theatre', '/pre-theatre/shows',
  '/pre-theatre/hadestown', '/pre-theatre/les-miserables',
  '/pre-theatre/moulin-rouge', '/pre-theatre/harry-potter-and-the-cursed-child',
  '/pre-theatre/matilda', '/pre-theatre/beetlejuice', '/menus',
  '/menus/drinks', '/menus/pre-theatre-set-menu', '/private-hire', '/wine-bar-soho',
  '/christmas', '/whats-on-near-amica', '/near-ronnie-scotts',
  '/near-soho-theatre', '/near-outernet-london', '/jazz-night-soho',
  '/pre-show-dining', '/after-show-drinks', '/comedy-night-soho', '/radio'
]);
export const channels = new Set(['google_business', 'google_search', 'other_search', 'social', 'ai',
  'email', 'internal', 'payment_return', 'other_referral', 'unknown']);
export const actions = new Set(['table_start','pre_theatre_start','table_confirmed','table_requested',
  'pre_theatre_confirmed','pre_theatre_requested','nye_dinner_checkout','nye_party_checkout','phone_click','whatsapp_click']);
const hosts = new Set(['amicasoho.com', 'www.amicasoho.com', 'tickets.amicasoho.com']);
export type AggregateEvent = {page: string; event: string; channel: string};
export function validateAggregate(body: unknown): AggregateEvent | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const b = body as Record<string, unknown>;
  if (Object.keys(b).length !== 3 || typeof b.page !== 'string' || typeof b.event !== 'string' ||
      typeof b.channel !== 'string' || !pages.has(b.page)) return null;
  if (b.event === 'page_view' ? !channels.has(b.channel) : !(actions.has(b.event) && b.channel === 'none')) return null;
  return {page:b.page,event:b.event,channel:b.channel};
}
export function originAllowed(host: unknown, origin: unknown, fetchSite: unknown): boolean {
  return typeof host === 'string' && hosts.has(host) && origin === 'https://' + host &&
    (fetchSite === undefined || fetchSite === 'same-origin');
}
// All values are validated categories, not request headers, customer data, IDs, or raw URLs.
export const incrementSql = `
INSERT INTO amica_analytics.daily_counts (day, page, event, channel, total)
VALUES ((now() AT TIME ZONE 'Europe/London')::date, $1, $2, $3, 1)
ON CONFLICT (day,page,event,channel) DO UPDATE
SET total = amica_analytics.daily_counts.total + 1
WHERE amica_analytics.daily_counts.total < 1000000
`;
