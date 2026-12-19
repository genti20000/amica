const dishes = {
  calamari: 'Calamari fritti',
  fish: 'Sea bass fillet',
  cheese: 'Cheese platter',
  bruschetta: 'Classic bruschetta',
  salad: 'Beetroot and rocket salad'
};

export const diningStyle = '<link rel="stylesheet" href="/pre-theatre/assets/dining.css">';

export function diningHero(theatre, prices) {
  const selection = theatre ? ['calamari', 'fish', 'cheese'] : ['salad', 'bruschetta', 'calamari', 'cheese'];
  const photos = selection.map((key, index) => `
    <figure ${index ? 'hidden' : ''}>
      <img src="/pre-theatre/assets/${key}.webp" alt="${dishes[key]}" ${index ? 'loading="lazy"' : 'fetchpriority="high"'}>
      <figcaption>${dishes[key]}${theatre && index ? ' · £3 supplement' : ''}</figcaption>
    </figure>`).join('');
  return `<section class="dining">
    <div class="dining-copy">
      <p class="eyebrow">AMICA SOHO · 23 FRITH STREET</p>
      <h1>${theatre ? 'Pre-theatre <em>dining in Soho</em>' : 'Italian <em>small plates</em>'}</h1>
      <p>${theatre ? 'Start with calamari fritti, then choose a main. Leave time for tiramisu before the curtain rises.' : 'Share tomato bruschetta, burrata and crisp calamari. Follow with gnocchi or sea bass and a glass of wine.'}</p>
      ${theatre ? `<div class="course-cost">Two courses <b>£${prices.two.toFixed(2)}</b> &nbsp; Three courses <b>£${prices.three.toFixed(2)}</b></div><small>Per person · Selected dishes carry a £3 supplement</small>` : ''}
      <div class="dining-links">
        <a href="#${theatre ? 'pre-theatre-set-menu' : 'food-menu'}">View ${theatre ? 'set' : 'food'} menu</a>
        <a href="/?book=true${theatre ? '&amp;occasion=pre-theatre' : ''}">Book a table</a>
      </div>
    </div>
    <div class="plates" aria-label="Featured dishes" role="group">
      <div aria-live="polite">${photos}</div>
      <div class="plate-controls" hidden>
        <button type="button" aria-label="Previous dish">←</button>
        <button type="button" aria-label="Next dish">→</button>
      </div>
    </div>
  </section><script defer src="/pre-theatre/assets/dining.js"></script>`;
}
