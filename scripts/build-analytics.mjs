import {readFile, writeFile} from 'node:fs/promises';

// Run after all HTML/page builders. Do not add tracking to staff, membership,
// private karaoke, checkout passes or other non-public HTML.
export const pages = [
  'index.html', 'tickets/index.html', 'tickets/party.html', 'pre-theatre/index.html',
  'pre-theatre/shows/index.html', 'pre-theatre/hadestown/index.html',
  'pre-theatre/les-miserables/index.html', 'pre-theatre/moulin-rouge/index.html',
  'pre-theatre/harry-potter-and-the-cursed-child/index.html',
  'pre-theatre/matilda/index.html', 'pre-theatre/beetlejuice/index.html',
  'menus/index.html', 'menus/drinks/index.html', 'menus/pre-theatre-set-menu/index.html',
  'private-hire/index.html', 'wine-bar-soho/index.html',
  'christmas/index.html', 'whats-on-near-amica/index.html',
  'near-ronnie-scotts/index.html', 'near-soho-theatre/index.html',
  'near-outernet-london/index.html', 'jazz-night-soho/index.html',
  'pre-show-dining/index.html', 'after-show-drinks/index.html',
  'comedy-night-soho/index.html', 'radio/index.html'
];
const tag = '<script defer src="/analytics/amica-ga.js"></script>';
for (const page of pages) {
  const file = 'dist/' + page;
  const html = await readFile(file, 'utf8');
  if (html.includes(tag)) continue;
  if (!/<\/body>/i.test(html)) throw new Error('Analytics build cannot find body in ' + page);
  await writeFile(file, html.replace(/<\/body>/i, tag + '\n</body>'));
}
console.log('Added consent-first AMICA analytics to ' + pages.length + ' public HTML pages.');
