/* Opt-in first-party preference + privacy-minimised AMICA public page views. */
(function () {
  'use strict';
  var id = 'G-J0B1QPGFQJ';
  var host = window.location.hostname.toLowerCase();
  var siteHosts = ['amicasoho.com', 'www.amicasoho.com', 'tickets.amicasoho.com'];
  var publicPaths = [
    '/', '/tickets', '/nye', '/pre-theatre', '/pre-theatre/shows',
    '/pre-theatre/hadestown', '/pre-theatre/les-miserables',
    '/pre-theatre/moulin-rouge', '/pre-theatre/harry-potter-and-the-cursed-child',
    '/pre-theatre/matilda', '/pre-theatre/beetlejuice', '/menus',
    '/menus/pre-theatre-set-menu', '/private-hire', '/wine-bar-soho',
    '/christmas', '/whats-on-near-amica', '/near-ronnie-scotts',
    '/near-soho-theatre', '/near-outernet-london', '/jazz-night-soho',
    '/pre-show-dining', '/after-show-drinks', '/comedy-night-soho', '/radio'
  ];
  var path = window.location.pathname.replace(/\/index\.html$/i, '/').replace(/\/+$/, '') || '/';
  // The existing React app also supports its private admin via query/hash and
  // can enter admin through an intra-page login without a new document.
  var privateView = false;
  try {
    privateView = new URLSearchParams(window.location.search).get('admin') === 'true' ||
      ['#admin', '#admin-bookings'].indexOf(window.location.hash) >= 0 ||
      window.sessionStorage.getItem('amica_unlocked') === 'true';
  } catch (_) {}
  if (privateView || siteHosts.indexOf(host) < 0 || publicPaths.indexOf(path) < 0 ||
      (host === 'tickets.amicasoho.com' && ['/', '/nye', '/tickets'].indexOf(path) < 0) ||
      window.__amicaAnalyticsInitialized) return;
  window.__amicaAnalyticsInitialized = true;
  var key = 'amica_analytics_choice';
  var disabled = 'ga-disable-' + id;
  var loaded = false;
  var suspended = false;
  var wrap = null;
  var choice = '';
  try {
    var match = document.cookie.split('; ').find(function (c) { return c.indexOf(key + '=') === 0; });
    choice = match ? match.slice(key.length + 1) : '';
  } catch (_) {}
  var getLocation = function () { return window.location.origin + path; };
  var getReferrer = function () {
    try {
      var r = new URL(document.referrer);
      if (r.protocol !== 'https:' && r.protocol !== 'http:') return '';
      return r.origin + '/';
    } catch (_) { return ''; }
  };
  var pageParams = {
    page_location: getLocation(),
    page_referrer: getReferrer(),
    page_title: 'AMICA Soho',
    allow_google_signals: false,
    allow_ad_personalization_signals: false
  };
  function save(value) {
    choice = value;
    try { document.cookie = key + '=' + value + '; Path=/; Domain=amicasoho.com; Max-Age=15552000; SameSite=Lax; Secure'; } catch (_) {}
  }
  function enable() {
    if (loaded || suspended) return;
    loaded = true;
    window[disabled] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', {
      analytics_storage: 'denied', ad_storage: 'denied',
      ad_user_data: 'denied', ad_personalization: 'denied'
    });
    window.gtag('consent', 'update', {analytics_storage: 'granted'});
    window.gtag('js', new Date());
    window.gtag('set', {ads_data_redaction: true, url_passthrough: false});
    window.gtag('config', id, Object.assign({send_page_view: false}, pageParams));
    window.gtag('event', 'page_view', Object.assign({send_to: id}, pageParams));
    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.appendChild(script);
  }
  function disable() {
    window[disabled] = true;
    if (loaded && typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {analytics_storage: 'denied'});
      // Remove the Analytics cookies on AMICA hosts when the visitor withdraws.
      try {
        document.cookie.split(';').map(function (s) { return s.trim().split('=')[0]; })
          .filter(function (k) { return /^_ga(?:_|$)/.test(k); }).forEach(function (k) {
            document.cookie = k + '=; Max-Age=0; Path=/; SameSite=Lax; Secure';
            document.cookie = k + '=; Max-Age=0; Path=/; Domain=amicasoho.com; SameSite=Lax; Secure';
          });
      } catch (_) {}
    }
  }
  function button(label, primary) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.style.cssText = 'border:1px solid #b8a16d;border-radius:5px;padding:8px 10px;font:inherit;cursor:pointer;color:' + (primary ? '#18130d' : '#fdfbf7') + ';background:' + (primary ? '#e0c894' : '#201d1b');
    return b;
  }
  function ui() {
    if (suspended) return;
    wrap = document.createElement('aside');
    wrap.setAttribute('aria-label', 'Analytics privacy preferences');
    wrap.style.cssText = 'position:fixed;z-index:2147483640;left:12px;bottom:calc(78px + env(safe-area-inset-bottom, 0px));max-width:calc(100vw - 24px);font:13px/1.45 system-ui,sans-serif;color:#fdfbf7;';
    var panel = document.createElement('div');
    panel.style.cssText = 'box-sizing:border-box;width:292px;max-width:100%;padding:14px;background:#161314;border:1px solid #b8a16d;border-radius:8px;box-shadow:0 10px 24px #0008;margin-bottom:8px;';
    var heading = document.createElement('strong');
    heading.textContent = 'Analytics preferences';
    var text = document.createElement('p');
    text.textContent = 'Allow optional analytics cookies to help us understand how our website is used? We do not send booking details to Google.';
    text.style.margin = '6px 0 12px';
    var actions = document.createElement('div');
    actions.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;';
    var no = button('No thanks', false);
    var yes = button('Allow analytics', true);
    var manage = button('Analytics privacy', false);
    manage.style.cssText += ';font-size:11px;padding:4px 7px;opacity:.88;';
    manage.setAttribute('aria-expanded', 'false');
    var show = function (visible) {
      panel.hidden = !visible;
      manage.setAttribute('aria-expanded', String(visible));
    };
    no.addEventListener('click', function () { save('denied'); disable(); show(false); manage.focus(); });
    yes.addEventListener('click', function () { save('granted'); if (loaded && window[disabled]) window.location.reload(); else enable(); show(false); manage.focus(); });
    manage.addEventListener('click', function () { show(panel.hidden); });
    panel.appendChild(heading);
    panel.appendChild(text);
    panel.appendChild(actions);
    actions.appendChild(no);
    actions.appendChild(yes);
    wrap.appendChild(panel);
    wrap.appendChild(manage);
    document.body.appendChild(wrap);
    show(choice !== 'granted' && choice !== 'denied');
  }
  window.addEventListener('amica:private-view', function () {
    suspended = true;
    window[disabled] = true;
    if (loaded && typeof window.gtag === 'function') window.gtag('consent', 'update', {analytics_storage: 'denied'});
    if (wrap) wrap.hidden = true;
  });
  if (choice === 'granted') enable();
  else window[disabled] = true;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ui, {once: true});
  else ui();
})();
