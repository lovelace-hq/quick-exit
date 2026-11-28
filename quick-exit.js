/*! Quick Exit | MIT | https://github.com/lovelace-hq/quick-exit */
(function () {
  'use strict';
  if (window.__quickExitInstalled) return;
  window.__quickExitInstalled = true;
  var script = document.currentScript, data = script ? script.dataset : {};
  var config = window.QuickExit || {};
  function option(key, fallback) {
    return data[key] !== undefined ? data[key] : config[key] !== undefined ? config[key] : fallback;
  }
  function external(key, fallback) {
    try {
      var u = new URL(option(key, fallback));
      if (u.protocol === 'https:' && !u.username && !u.password) return u.href;
    } catch (e) {}
    return fallback;
  }
  var NEW = external('newTabUrl', 'https://weather.com/');
  var OLD = external('oldTabUrl', 'https://www.wikipedia.org/');
  var PATH = '/exit';
  try {
    var path = new URL(option('exitPath', PATH), location.href);
    if (path.origin === location.origin && path.pathname !== location.pathname) PATH = path.pathname + path.search;
  } catch (e) {}
  // /exit is only used once a same-origin probe proves it is a real exit route.
  // Until then (or if the probe fails, 404s or times out) go straight to the destination.
  var verified = false, routeVerified = false, exitTarget = null, probeAbort = null, probeTimer = null;
  function target(popOpened) {
    if (routeVerified) return PATH + (popOpened ? (PATH.indexOf('?') < 0 ? '?' : '&') + 'destination=other' : '');
    return popOpened ? OLD : NEW;
  }
  function trusted(res) {
    if (!res) return false;
    if (res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400)) return true;
    if (res.status !== 200 || !res.headers) return false;
    if (res.headers.get('x-quick-exit') !== '1') return false;
    var csd = res.headers.get('clear-site-data');
    return csd === null || csd.length > 0; // null means the browser hides it
  }
  function probe() {
    try {
      if (fired || verified || !window.fetch || !/^https?:$/.test(location.protocol)) return;
      if (typeof AbortController === 'function') probeAbort = new AbortController();
      var signal = probeAbort ? probeAbort.signal : undefined;
      function attempt(method) {
        return fetch(PATH, { method: method, redirect: 'manual', cache: 'no-store', credentials: 'omit', signal: signal });
      }
      function settle(ok) {
        if (probeTimer) { window.clearTimeout(probeTimer); probeTimer = null; }
        if (!ok || fired || verified) return;
        verified = true;
        try { if (window.QuickExit) window.QuickExit.verified = true; } catch (e) {}
        setHrefs();
      }
      probeTimer = window.setTimeout(function () { try { if (probeAbort) probeAbort.abort(); } catch (e) {} }, 4000);
      attempt('HEAD').then(function (res) {
        if (res.status === 405 || res.status === 501) return attempt('GET');
        return res;
      }, function () { return signal && signal.aborted ? null : attempt('GET'); })
        .then(function (res) { settle(trusted(res)); }, function () { settle(false); });
    } catch (e) {}
  }
  function startProbe() {
    var run = function () { window.setTimeout(probe, 0); };
    try { if (window.requestIdleCallback) window.requestIdleCallback(probe, { timeout: 2000 }); else run(); } catch (e) { run(); }
  }
  var enabledEsc = option('escape', true);
  enabledEsc = enabledEsc !== false && enabledEsc !== 'false';
  var fired = false, lastEsc = null;
  // Fenix can keep the image captured at load-complete rather than recapture
  // when a tab backgrounds. Start white before that first capture, not at Exit.
  var initialEnabled = option('initialCover', true);
  initialEnabled = initialEnabled !== false && initialEnabled !== 'false';
  var initialDelay = Number(option('initialCoverDelay', 0));
  if (!Number.isFinite(initialDelay) || initialDelay < 0) initialDelay = 0;
  initialDelay = Math.min(initialDelay, 5000);
  var initialLayer = null, initialDone = !initialEnabled;
  function positionInitialCover() {
    if (initialDone || !initialLayer) return;
    try {
      // Keep the white surface above body content added by the HTML parser.
      if (document.documentElement.lastElementChild !== initialLayer) document.documentElement.appendChild(initialLayer);
    } catch (e) {}
  }
  function releaseInitialCover() {
    if (initialDone) return;
    initialDone = true;
    try { if (initialLayer) initialLayer.remove(); } catch (e) {}
  }
  if (initialEnabled) {
    try {
      initialLayer = document.createElement('div');
      initialLayer.id = 'qx-initial-cover';
      initialLayer.setAttribute('aria-hidden', 'true');
      var initialStyle = initialLayer.style;
      initialStyle.setProperty('position', 'fixed', 'important');
      initialStyle.setProperty('inset', '0', 'important');
      initialStyle.setProperty('z-index', '2147483647', 'important');
      initialStyle.setProperty('background', '#ffffff', 'important');
      initialStyle.setProperty('pointer-events', 'none', 'important');
      initialStyle.setProperty('display', 'block', 'important');
      initialStyle.setProperty('margin', '0', 'important');
      initialStyle.setProperty('padding', '0', 'important');
      initialStyle.setProperty('border', '0', 'important');
      positionInitialCover();
      // A stalled resource must not leave the page visually blank forever.
      window.setTimeout(releaseInitialCover, 10000);
      function loadedForCover() { window.setTimeout(releaseInitialCover, initialDelay); }
      if (document.readyState === 'complete') loadedForCover();
      else window.addEventListener('load', loadedForCover, { once: true });
    } catch (e) { releaseInitialCover(); }
  }

  var FAV = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#4a90d9"/><circle cx="32" cy="32" r="12" fill="#ffd54a"/><g stroke="#ffd54a" stroke-width="4" stroke-linecap="round"><path d="M32 8v6M32 50v6M8 32h6M50 32h6M15 15l4 4M45 45l4 4M49 15l-4 4M19 45l-4 4"/></g></svg>');
  function noop() {}
  function swallow(p) { try { if (p && typeof p.then === 'function') p.then(noop, noop); } catch (e) {} }
  var overlay;
  function cover() {
    // Hide the sensitive DOM too: a composited overlay alone may not make it
    // into a tab-switcher snapshot before another tab receives focus.
    try { document.documentElement.style.setProperty('background', '#ffffff', 'important'); } catch (e) {}
    try { if (document.body) document.body.style.setProperty('display', 'none', 'important'); } catch (e) {}
    try {
      if (!overlay) {
        overlay = document.getElementById('qx-cover') || document.createElement('div');
        overlay.id = 'qx-cover';
        overlay.setAttribute('role', 'status');
        overlay.setAttribute('aria-label', 'Weather');
        overlay.textContent = '';
        // Individual CSSOM properties require neither an inline style block nor eval.
        var st = overlay.style;
        st.position = 'fixed'; st.inset = '0'; st.zIndex = '2147483647';
        st.background = '#ffffff'; st.color = '#1b2b3a';
        st.font = '18px/1.5 sans-serif'; st.padding = '32px 20px';
        document.documentElement.appendChild(overlay);
      }
      overlay.removeAttribute('hidden');
      overlay.style.setProperty('display', 'block', 'important');
    } catch (e) {}
  }
  function go() {
    if (!fired) {
      routeVerified = verified;
      try { if (probeAbort) probeAbort.abort(); } catch (e) {}
    }
    cover();
    try { document.title = 'Weather'; } catch (e) {}
    try {
      var links = document.querySelectorAll('link[rel~="icon"]');
      if (links.length) { for (var i = 0; i < links.length; i++) { links[i].setAttribute('href', FAV); links[i].setAttribute('type', 'image/svg+xml'); } }
      else { var l = document.createElement('link'); l.rel = 'icon'; l.href = FAV; document.head.appendChild(l); }
    } catch (e) {}
    if (fired) return;
    fired = true;
    var continued = false;
    function leaveAfterPaint() {
    if (continued) return;
    continued = true;
    var pop = null, EXIT = target(false);
    try {
      pop = window.open('about:blank', '_blank');
      if (pop) { try { pop.opener = null; } catch (e) {} try { pop.location.replace(NEW); } catch (e) { try { pop.location.href = NEW; } catch (e2) { pop = null; } } }
    } catch (e) { pop = null; }
    EXIT = exitTarget = target(!!pop);
    try { window.setTimeout(function () { try { window.location.replace(EXIT); } catch (e) {} }, 300); } catch (e) {}
    try { window.localStorage.clear(); } catch (e) {}
    try { window.sessionStorage.clear(); } catch (e) {}
    try { if (window.indexedDB && indexedDB.databases) indexedDB.databases().then(function (dbs) { dbs.forEach(function (d) { try { indexedDB.deleteDatabase(d.name); } catch (e) {} }); }, noop); } catch (e) {}
    try { if (window.caches) caches.keys().then(function (ks) { ks.forEach(function (k) { try { swallow(caches.delete(k)); } catch (e) {} }); }, noop); } catch (e) {}
    try { if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) navigator.serviceWorker.getRegistrations().then(function (rs) { rs.forEach(function (r) { try { swallow(r.unregister()); } catch (e) {} }); }, noop); } catch (e) {}
    try {
      var names = document.cookie.split(';'), host = location.hostname.split('.'), paths = ['/'], segs = location.pathname.split('/').filter(Boolean), acc = '';
      segs.forEach(function (s) { acc += '/' + s; paths.push(acc); });
      var domains = [''];
      for (var j = 0; j < host.length - 1; j++) domains.push('; domain=' + host.slice(j).join('.'));
      names.forEach(function (c) {
        var n = c.split('=')[0].trim(); if (!n) return;
        paths.forEach(function (p) { domains.forEach(function (d) { try { document.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; path=' + p + d; } catch (e) {} }); });
      });
    } catch (e) {}
    try { var hu = routeVerified ? EXIT : location.href; history.replaceState({ qx: 1 }, '', hu); for (var k = 0; k < 4; k++) history.pushState({ qx: 1 }, '', hu); } catch (e) {}
    try {
      if (window.navigation && typeof navigation.navigate === 'function') {
        var r = navigation.navigate(EXIT, { history: 'replace' });
        if (r) { swallow(r.committed); swallow(r.finished); }
      }
    } catch (e) {}
    try { window.location.replace(EXIT); } catch (e) {}
    }
    // Two frames give the neutral DOM a rendering opportunity before opening
    // another tab. The cap handles throttled/background rAF, and keeps us well
    // inside transient user activation. Neither path can open twice.
    try { window.setTimeout(leaveAfterPaint, 50); } catch (e) { leaveAfterPaint(); }
    try { window.requestAnimationFrame(function () { window.requestAnimationFrame(leaveAfterPaint); }); } catch (e) {}
  }
  window.__quickExit = go;
  window.QuickExit = Object.assign({}, config, { verified: false, newTabUrl: NEW, oldTabUrl: OLD, exitPath: PATH, initialCover: initialEnabled, initialCoverDelay: initialDelay, go: go });
  var injected = null;
  function setHrefs() {
    try {
      var list = document.querySelectorAll('a[data-quick-exit]');
      for (var i = 0; i < list.length; i++) if (list[i].__quickExitOwned) list[i].href = PATH;
    } catch (e) {}
  }
  function bind() {
    positionInitialCover();
    if (fired) { cover(); return; }
    try {
      if (!document.body) return;
      var anchors = document.querySelectorAll('a[data-quick-exit]');
      // Prefer a host link that arrives later in the HTML over our temporary one.
      if (injected && anchors.length > 1) {
        injected.remove(); injected = null;
        anchors = document.querySelectorAll('a[data-quick-exit]');
      }
      if (!anchors.length) {
        var a = document.createElement('a');
        a.setAttribute('data-quick-exit', '');
        a.textContent = option('label', 'Exit');
        injected = a;
        document.body.appendChild(a);
        anchors = [a];
      }
      for (var i = 0; i < anchors.length; i++) {
        var el = anchors[i];
        if (el.__quickExitBound) continue;
        el.__quickExitBound = true;
        el.href = verified ? PATH : NEW;
        el.__quickExitOwned = true;
        el.rel = 'noreferrer';
        if (enabledEsc && !el.getAttribute('aria-description')) el.setAttribute('aria-description', 'Press Escape twice quickly to leave this page.');
        if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', option('label', 'Exit') + '. Leave this page quickly');
        // Existing anchors keep their host styling. Injected anchor is fixed and keyboard usable.
        if (anchors.length === 1 && !el.className && !el.id) {
          el.id = 'quick-exit';
          var st = el.style;
          st.position = 'fixed'; st.zIndex = '2147483646';
          var pos = option('position', 'top-right');
          var vertical = pos.indexOf('bottom') === 0 ? 'bottom' : 'top';
          st[vertical] = 'max(16px, env(safe-area-inset-' + vertical + '))';
          var horizontal = pos.indexOf('left') > -1 ? 'left' : 'right';
          st[horizontal] = 'max(16px, env(safe-area-inset-' + horizontal + '))';
          var colours = config.colours || {};
          st.background = option('background', colours.background || '#172b24');
          st.color = option('color', colours.color || '#ffffff');
          st.font = 'bold 18px/1.3 sans-serif'; st.padding = '14px 22px';
          st.minHeight = '44px'; st.minWidth = '44px'; st.boxSizing = 'border-box';
          st.textDecoration = 'underline'; st.border = '2px solid currentColor';
        }
        el.addEventListener('click', function (ev) {
          // Always exit the original tab, even with Ctrl/Cmd pressed.
          go(); try { ev.preventDefault(); } catch (e) {}
        }, true);
      }
    } catch (e) {}
  }
  document.addEventListener('keydown', function (ev) {
    try {
      if (!enabledEsc || ev.key !== 'Escape' || ev.repeat) return;
      var now = ev.timeStamp || Date.now();
      if (lastEsc !== null && now - lastEsc < 700) { lastEsc = null; go(); } else lastEsc = now;
    } catch (e) {}
  }, true);
  function escaped() {
    try { if (fired || location.pathname === PATH.split('?')[0] || (history.state && history.state.qx)) { cover(); try { document.title = 'Weather'; } catch (e) {} window.location.replace(exitTarget || (verified ? PATH : NEW)); } } catch (e) {}
  }
  window.addEventListener('pageshow', function (ev) { if (ev && ev.persisted) escaped(); });
  window.addEventListener('popstate', escaped);
  // Arm keys immediately, even in a synchronous head script before body exists.
  // Observe parsing so the link appears at the first body, not only at DOM ready.
  var observer;
  if (document.readyState === 'loading') {
    try {
      observer = new MutationObserver(bind);
      observer.observe(document.documentElement, { childList: true, subtree: true });
    } catch (e) {}
    document.addEventListener('DOMContentLoaded', function () {
      bind();
      if (observer) observer.disconnect();
    }, { once: true });
  }
  bind();
  if (document.readyState === 'complete') startProbe();
  else window.addEventListener('load', startProbe, { once: true });
})();
