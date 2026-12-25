/* AMICA first-party aggregate statistics. No visitor IDs, Google tags or tracking cookies. */
(function () {
  'use strict';
  var hosts = ['amicasoho.com', 'www.amicasoho.com', 'tickets.amicasoho.com'];
  var pages = [
    '/', '/tickets', '/nye', '/pre-theatre', '/pre-theatre/shows',
    '/pre-theatre/hadestown', '/pre-theatre/les-miserables',
    '/pre-theatre/moulin-rouge', '/pre-theatre/harry-potter-and-the-cursed-child',
    '/pre-theatre/matilda', '/pre-theatre/beetlejuice', '/menus',
    '/menus/drinks', '/menus/pre-theatre-set-menu', '/private-hire', '/wine-bar-soho',
    '/christmas', '/whats-on-near-amica', '/near-ronnie-scotts',
    '/near-soho-theatre', '/near-outernet-london', '/jazz-night-soho',
    '/pre-show-dining', '/after-show-drinks', '/comedy-night-soho', '/radio'
  ];
  var host = window.location.hostname.toLowerCase();
  var path = window.location.pathname.replace(/\/index\.html$/i, '/').replace(/\/+$/, '') || '/';
  function privateView() {
    try {
      var query = new URLSearchParams(window.location.search);
      return query.get('admin') === 'true' || query.has('order') ||
        ['#admin', '#admin-bookings'].indexOf(window.location.hash) >= 0 ||
        window.sessionStorage.getItem('amica_unlocked') === 'true';
    } catch (_) { return true; }
  }
  if (hosts.indexOf(host) < 0 || pages.indexOf(path) < 0 || privateView() ||
      (host === 'tickets.amicasoho.com' && ['/', '/nye', '/tickets'].indexOf(path) < 0) ||
      window.__amicaAnalyticsInitialized) return;
  window.__amicaAnalyticsInitialized = true;
  // One canonical category for public ticket landing pages, including the ticket subdomain.
  if (host === 'tickets.amicasoho.com' || path === '/nye') path = '/tickets';
  var key = 'amica_analytics_choice';
  var suspended = false, localDenied = false, sent = new Set();
  var preferences = null;
  // Existing refusals carry forward; an old accept is not needed to count anonymous statistics.
  function choice() {
    if (localDenied) return true;
    try {
      return document.cookie.split(';').map(function (v) {return v.trim();})
        .filter(function (v) {return v.indexOf(key + '=') === 0;})
        .some(function (v) {return v === key + '=denied';});
    } catch (_) { return true; }
  }
  function browserObjection() {
    return window.navigator.globalPrivacyControl === true || window.navigator.doNotTrack === '1' || window.doNotTrack === '1';
  }
  function allowed() { return !suspended && !privateView() && !choice() && !browserObjection(); }
  function save(denied) {
    localDenied = denied;
    // Preference, not a tracking identifier. Host-only legacy values are replaced too.
    try {
      document.cookie = key + '=; Max-Age=0; Path=/; SameSite=Lax; Secure';
      document.cookie = key + '=' + (denied ? 'denied' : 'granted') + '; Path=/; Domain=amicasoho.com; Max-Age=15552000; SameSite=Lax; Secure';
    } catch (_) {}
  }
  // Remove legacy GA cookies, checkout marker and per-order tracking keys without transmitting them.
  window['ga-disable-G-J0B1QPGFQJ'] = true;
  try {
    document.cookie.split(';').map(function (v) {return v.trim().split('=')[0];})
      .filter(function (v) {return /^_ga(?:_|$)/.test(v);})
      .forEach(function (v) {
        document.cookie = v + '=; Max-Age=0; Path=/; SameSite=Lax; Secure';
        document.cookie = v + '=; Max-Age=0; Path=/; Domain=amicasoho.com; SameSite=Lax; Secure';
      });
    window.sessionStorage.removeItem('amica_analytics_nye_checkout');
    // Only remove the exact obsolete analytics keys, never reservation/checkout state.
    for (var i = window.localStorage.length - 1; i >= 0; i--) {
      var k = window.localStorage.key(i);
      if (/^amica_ga_purchase_[a-f0-9]{64}$/i.test(k)) window.localStorage.removeItem(k);
    }
  } catch (_) {}
  function channel() {
    try {
      var q = new URLSearchParams(window.location.search);
      if (q.get('utm_source') === 'google' && ['gbp_website','gbp_menu','gbp_booking'].indexOf(q.get('utm_campaign')) >= 0) return 'google_business';
      if (q.get('utm_source') === 'newsletter' && q.get('utm_medium') === 'email') return 'email';
      var r = new URL(document.referrer);
      var d = r.hostname.toLowerCase();
      if (hosts.indexOf(d) >= 0) return 'internal';
      if (['checkout.stripe.com', 'stripe.com'].indexOf(d) >= 0) return 'payment_return';
      if (/^www\.google\.(com|co\.uk|it|de|fr|es|ie)$/.test(d)) return 'google_search';
      if (['www.bing.com','search.yahoo.com','duckduckgo.com'].indexOf(d) >= 0) return 'other_search';
      if (/(^|\.)(instagram\.com|facebook\.com|tiktok\.com)$/.test(d)) return 'social';
      if (/(^|\.)(chatgpt\.com|perplexity\.ai|claude\.ai)$/.test(d)) return 'ai';
      return r.protocol === 'https:' || r.protocol === 'http:' ? 'other_referral' : 'unknown';
    } catch (_) { return 'unknown'; }
  }
  function count(event, source) {
    if (!allowed()) return;
    // At most one count per event per document; not a user ID and not a unique visitor metric.
    var once = event + ':' + (source || 'none');
    if (sent.has(once)) return;
    sent.add(once);
    try {
      window.fetch('/api/analytics/aggregate', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({page: path, event: event, channel: source || 'none'}),
        credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', keepalive: true
      }).catch(function () {});
    } catch (_) {}
  }
  // Action counts are coarse, independent and uncoupled from traffic source. Actual orders
  // and payments are reported separately from the existing booking ledger, not browser beacons.
  window.amicaAnalytics = {
    bookingStart: function (preTheatre) { count(preTheatre === true ? 'pre_theatre_start' : 'table_start'); },
    bookingSaved: function (status, preTheatre) {
      if (status !== 'Confirmed' && status !== 'Auto-Confirmed' && status !== 'Pending') return;
      var p = preTheatre === true ? 'pre_theatre_' : 'table_';
      count(p + (status === 'Pending' ? 'requested' : 'confirmed'));
    },
    checkoutStarted: function (kind, quantity) {
      if ((kind !== 'dinner' && kind !== 'party') || !Number.isInteger(quantity) ||
          quantity < 1 || quantity > (kind === 'party' ? 10 : 20)) return;
      count('nye_' + kind + '_checkout');
    }
  };
  document.addEventListener('click', function (event) {
    var a = event.target && event.target.closest && event.target.closest('a[href]');
    if (!a) return;
    try {
      var u = new URL(a.href, window.location.origin);
      if (u.protocol === 'tel:') count('phone_click');
      else if (u.hostname === 'wa.me' || u.hostname === 'api.whatsapp.com') count('whatsapp_click');
    } catch (_) {}
  });
  function render() {
    if (suspended || privateView()) return;
    preferences = document.createElement('aside');
    preferences.setAttribute('aria-label', 'Website statistics and privacy');
    preferences.style.cssText = 'box-sizing:border-box;margin:0;padding:14px 20px calc(84px + env(safe-area-inset-bottom, 0px));text-align:center;font:12px/1.55 system-ui,sans-serif;background:#100d0d;color:#e2d5bb;';
    var notice = document.createElement('p');
    notice.textContent = 'We count anonymous page views, broad traffic sources and general website actions to improve AMICA’s website. We retain daily totals only, without analytics cookies, visitor IDs, Google Analytics or links to bookings or payments. Our hosting and database providers process technical requests to operate and secure the site. Your statistics preference is remembered for 180 days.';
    notice.style.cssText = 'max-width:700px;margin:0 auto 8px;';
    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.style.cssText = 'border:1px solid #b8a16d;border-radius:4px;padding:7px 12px;background:transparent;color:inherit;font:inherit;cursor:pointer;';
    function refresh() {
      toggle.textContent = browserObjection() ? 'Browser privacy preference respected' :
        choice() ? 'Statistics off · turn on' : 'Opt out of statistics';
      toggle.disabled = browserObjection();
      toggle.setAttribute('aria-pressed', String(choice() || browserObjection()));
    }
    toggle.addEventListener('click', function () { save(!choice()); refresh(); });
    preferences.appendChild(notice);
    preferences.appendChild(toggle);
    document.body.appendChild(preferences);
    refresh();
    count('page_view', channel());
  }
  window.addEventListener('amica:private-view', function () {
    suspended = true;
    if (preferences) preferences.hidden = true;
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render, {once:true});
  else render();
})();
