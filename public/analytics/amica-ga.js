/* Opt-in first-party preference + privacy-minimised AMICA public page views. */
(function () {
  'use strict';
  var id = 'G-J0B1QPGFQJ';
  var host = window.location.hostname.toLowerCase();
  var siteHosts = ['amicasoho.com', 'www.amicasoho.com', 'tickets.amicasoho.com'];
  var publicPaths = [
    '/', '/tickets', '/party-tickets', '/nye', '/pre-theatre', '/pre-theatre/shows',
    '/pre-theatre/hadestown', '/pre-theatre/les-miserables',
    '/pre-theatre/moulin-rouge', '/pre-theatre/harry-potter-and-the-cursed-child',
    '/pre-theatre/matilda', '/pre-theatre/beetlejuice', '/menus',
    '/menus/drinks', '/menus/pre-theatre-set-menu', '/private-hire', '/wine-bar-soho',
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
      (host === 'tickets.amicasoho.com' && ['/', '/nye', '/tickets', '/party-tickets'].indexOf(path) < 0) ||
      window.__amicaAnalyticsInitialized) return;
  window.__amicaAnalyticsInitialized = true;
  var key = 'amica_analytics_choice';
  var disabled = 'ga-disable-' + id;
  var loaded = false;
  var once = new Set();
  var checkoutKey = 'amica_analytics_nye_checkout';
  var suspended = false;
  var wrap = null;
  var choice = '';
  try {
    var match = document.cookie.split('; ').find(function (c) { return c.indexOf(key + '=') === 0; });
    choice = match ? match.slice(key.length + 1) : '';
  } catch (_) {}
  // Only known campaign labels are retained; order IDs, contact and all free-text parameters stay out of GA.
  var allowedCampaigns = {
    utm_source: ['google', 'instagram', 'facebook', 'tiktok', 'newsletter', 'chatgpt'],
    utm_medium: ['organic', 'social', 'referral', 'email', 'cpc'],
    utm_campaign: ['gbp_website', 'gbp_menu', 'gbp_booking', 'nye_2026', 'pre_theatre', 'private_hire']
  };
  var getLocation = function () {
    var loc = new URL(window.location.origin + path);
    var query = new URLSearchParams(window.location.search);
    Object.keys(allowedCampaigns).forEach(function (key) {
      var value = query.get(key);
      if (allowedCampaigns[key].indexOf(value) >= 0) loc.searchParams.set(key, value);
    });
    return loc.toString();
  };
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
    ignore_referrer: getReferrer() === 'https://checkout.stripe.com/' || getReferrer() === 'https://stripe.com/',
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
  // All events use fixed labels, never form data or raw references.
  function canTrack() {
    return choice === 'granted' && loaded && !suspended && !window[disabled] &&
      typeof window.gtag === 'function';
  }
  function send(name, fields) {
    if (!canTrack()) return false;
    window.gtag('event', name, Object.assign({send_to: id}, pageParams, fields || {}));
    return true;
  }
  function ticket(kind, quantity) {
    if (kind !== 'party' && kind !== 'dinner') return null;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > (kind === 'party' ? 10 : 20)) return null;
    var price = kind === 'dinner' ? 55 : 20;
    return {currency: 'GBP', value: quantity * price, items: [{
      item_id: kind === 'dinner' ? 'nye_dinner_2026' : 'nye_party_2026',
      item_name: kind === 'dinner' ? 'NYE dinner ticket' : 'NYE party ticket',
      price: price, quantity: quantity
    }]};
  }
  function marker() {
    try { return JSON.parse(window.sessionStorage.getItem(checkoutKey) || 'null'); } catch (_) { return null; }
  }
  window.amicaAnalytics = {
    bookingStart: function (preTheatre) {
      if (once.has('booking_start')) return;
      if (send('booking_start', {booking_type: preTheatre === true ? 'pre_theatre' : 'table'})) once.add('booking_start');
    },
    bookingSaved: function (status, preTheatre) {
      if (status !== 'Confirmed' && status !== 'Auto-Confirmed' && status !== 'Pending') return;
      // Called only after the reservation endpoint has accepted the booking.
      send(status === 'Pending' ? 'booking_requested' : 'booking_confirmed',
        {booking_type: preTheatre === true ? 'pre_theatre' : 'table'});
    },
    checkoutStarted: function (kind, quantity, orderId) {
      var fields = ticket(kind, quantity);
      if (!fields || !canTrack() || typeof orderId !== 'string' || !/^[a-f0-9-]{36}$/i.test(orderId)) return;
      try {
        var previous = marker();
        if (previous && previous.orderId === orderId) return;
        window.sessionStorage.setItem(checkoutKey, JSON.stringify({kind: kind, quantity: quantity, orderId: orderId, time: Date.now()}));
      } catch (_) {}
      send('begin_checkout', fields);
    },
    paidOrder: async function (state, kind, quantity, orderId) {
      // Require both a recent same-tab checkout and a server-confirmed paid state.
      // Opening an old paid pass or an emailed link must not generate a new sale.
      if (state !== 'paid' || !canTrack() || typeof orderId !== 'string' ||
          !/^[a-z0-9-]{16,80}$/i.test(orderId)) return;
      var fields = ticket(kind, quantity), m = marker();
      if (!fields || !m || m.kind !== kind || m.quantity !== quantity || m.orderId !== orderId ||
          !Number.isFinite(m.time) || Date.now() - m.time < 0 || Date.now() - m.time > 86400000) return;
      try {
        var bytes = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode('amica-ga-nye:' + orderId));
        var transaction = Array.from(new Uint8Array(bytes)).map(function (n) {return n.toString(16).padStart(2, '0');}).join('');
        var k = 'amica_ga_purchase_' + transaction;
        if (!canTrack() || once.has(k) || window.localStorage.getItem(k)) return;
        // Fail closed if persistent deduplication is unavailable.
        window.localStorage.setItem(k, '1');
        once.add(k);
        window.sessionStorage.removeItem(checkoutKey);
        send('purchase', Object.assign({transaction_id: transaction}, fields));
      } catch (_) {}
    }
  };
  document.addEventListener('click', function (event) {
    var a = event.target && event.target.closest && event.target.closest('a[href]');
    if (!a || !canTrack()) return;
    try {
      var u = new URL(a.href, window.location.origin);
      if (u.protocol === 'tel:') send('contact_click', {contact_method: 'phone'});
      else if (u.hostname === 'wa.me' || u.hostname === 'api.whatsapp.com') send('contact_click', {contact_method: 'whatsapp'});
    } catch (_) {}
  });
  function disable() {
    try { window.sessionStorage.removeItem(checkoutKey); } catch (_) {}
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
    b.style.cssText = 'border:1px solid #b8a16d;border-radius:5px;padding:5px 8px;min-height:32px;font:inherit;cursor:pointer;color:' + (primary ? '#18130d' : '#fdfbf7') + ';background:' + (primary ? '#e0c894' : '#201d1b');
    return b;
  }
  function ui() {
    if (suspended) return;
    wrap = document.createElement('aside');
    wrap.setAttribute('aria-label', 'AMICA cookie preferences');
    wrap.style.cssText = 'box-sizing:border-box;position:static;width:100%;max-width:960px;margin:0 auto;padding:6px 12px calc(92px + env(safe-area-inset-bottom, 0px));font:12px/1.4 system-ui,sans-serif;color:#fdfbf7;text-align:center;';
    var panel = document.createElement('div');
    panel.style.cssText = 'box-sizing:border-box;width:100%;padding:7px 8px;background:#161314;border:1px solid #6e5d44;border-radius:5px;margin:0 auto 4px;text-align:center;';
    var heading = document.createElement('strong');
    heading.textContent = 'Cookie preferences';
    var text = document.createElement('p');
    text.textContent = 'Essential cookies keep AMICA working. Optional Google Analytics measures visits and booking activity. No advertising cookies or contact details.';
    text.style.margin = '2px 0 5px';
    var actions = document.createElement('div');
    actions.style.cssText = 'display:flex;flex-wrap:wrap;gap:5px;justify-content:center;max-width:320px;margin:0 auto;';
    var no = button('Essential only', true);
    var yes = button('Allow analytics', true);
    no.style.cssText += ';flex:1;white-space:nowrap';
    yes.style.cssText += ';flex:1;white-space:nowrap';
    var manage = button('Cookie settings', false);
    manage.style.cssText += ';font-size:11px;padding:3px 7px;min-height:32px;opacity:.88;';
    manage.setAttribute('aria-expanded', 'false');
    manage.setAttribute('aria-controls', 'amica-cookie-panel');
    panel.setAttribute('id', 'amica-cookie-panel');
    var note = document.createElement('small');
    note.textContent = 'Your choice is remembered for 180 days. Change it at any time in Cookie settings.';
    note.style.cssText = 'display:block;margin-top:4px;color:#d0c5b0;font-size:11px';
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
    panel.appendChild(note);
    var privacy = document.createElement('a');
    privacy.href = 'https://policies.google.com/privacy';
    privacy.textContent = 'Google privacy policy';
    privacy.target = '_blank';
    privacy.rel = 'noopener noreferrer';
    privacy.style.cssText = 'display:inline-block;margin:3px 0 0;color:#e0c894;text-decoration:underline;font-size:11px;';
    panel.appendChild(privacy);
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
