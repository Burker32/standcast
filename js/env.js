/* Which copy of the app this is, and what the phone gives it. Loads first.
 * The test copy lives at /standcast-test/ on the same web address as the live app, and browsers share storage across
 * one address. So the test copy puts its own names on everything it stores, and can never touch live data. */
(function () {
  'use strict';
  var SC = window.SC = window.SC || {};
  var TEST = /^\/standcast-test(\/|$)/.test(location.pathname);

  if (TEST) {
    document.title = 'StandCast TEST';
    var t = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if (t) t.content = 'SC TEST';
    var r = document.createElement('meta'); r.name = 'robots'; r.content = 'noindex'; document.head.appendChild(r);
    document.documentElement.classList.add('is-test');
  }

  var CACHE = TEST ? 'sct-' : 'sc-';
  // Is the phone promising to keep our storage? Resolves 'kept', 'not' or 'unknown'.
  function storageState() {
    if (!navigator.storage || !navigator.storage.persisted) return Promise.resolve('unknown');
    return navigator.storage.persisted().then(function (p) { return p ? 'kept' : 'not'; }, function () { return 'unknown'; });
  }
  function keepStorage() {
    if (!navigator.storage || !navigator.storage.persist) return Promise.resolve('unknown');
    return storageState().then(function (s) {
      return s === 'kept' ? s : navigator.storage.persist().then(function (ok) { return ok ? 'kept' : 'not'; });
    }).catch(function () { return 'unknown'; });
  }
  function installed() {
    return navigator.standalone === true || !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  }
  // The installed version, read from the name of the app-files cache ('sc-shell-v48').
  function version() {
    if (!('caches' in window)) return Promise.resolve('unknown');
    return caches.keys().then(function (ks) {
      var v = ks.filter(function (k) { return k.indexOf(CACHE + 'shell-v') === 0; }).map(function (k) { return +k.split('-v')[1]; });
      return v.length ? 'v' + Math.max.apply(null, v) : 'unknown';
    }).catch(function () { return 'unknown'; });
  }

  /* Crash guard. A phone that kills the page gives no error, so each start leaves a flag up until the app has run for
   * 20 seconds or was put away normally. If the flag is still up at the next start, the last one died: start light
   * (heavy map layers off, nothing saved is changed) and remember how far it had got. */
  var BOOT = TEST ? 'test.standcast.boot.v1' : 'standcast.boot.v1', boot = {};
  try { boot = JSON.parse(localStorage.getItem(BOOT) || '{}') || {}; } catch (e) { boot = {}; }
  var light = !!boot.open && Date.now() - boot.at < 15 * 60000;
  if (light) boot.crash = { at: boot.at, step: boot.step, online: boot.online, n: ((boot.crash && boot.crash.n) || 0) + 1 };
  boot.open = true; boot.at = Date.now(); boot.online = navigator.onLine; boot.step = 'starting';
  function mark() { try { localStorage.setItem(BOOT, JSON.stringify(boot)); } catch (e) { /* storage full */ } }
  function step(s) { if (boot.open) { boot.step = s; mark(); } }
  function survived() { if (boot.open) { boot.open = false; mark(); } }
  mark();
  setTimeout(survived, 20000);
  window.addEventListener('pagehide', survived);
  document.addEventListener('visibilitychange', function () { if (document.hidden) survived(); });

  /* Only the map zooms. On an iPhone a pinch or double tap on the menus can zoom the whole page, and then the map
   * takes every pinch, so there is no way back out. Block it, and snap back if it happens anyway. */
  var iPhone = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var VIEW = 'width=device-width, initial-scale=1, viewport-fit=cover';
  function fixView() {
    var m = document.querySelector('meta[name="viewport"]');
    if (!m) return;
    m.content = VIEW + ', minimum-scale=1, maximum-scale=1.0001';      // a changed value makes the phone apply it again
    setTimeout(function () { m.content = VIEW + ', minimum-scale=1, maximum-scale=1'; }, 60);
  }
  if (iPhone) {
    fixView();
    ['gesturestart', 'gesturechange'].forEach(function (k) { document.addEventListener(k, function (e) { e.preventDefault(); }, { passive: false }); });
    window.addEventListener('pageshow', fixView);
    var zt = 0;
    if (window.visualViewport) window.visualViewport.addEventListener('resize', function () {
      clearTimeout(zt); zt = setTimeout(function () { if (window.visualViewport.scale > 1.02) { fixView(); window.scrollTo(0, 0); } }, 250);
    });
  }

  SC.env = {    get light() { return light; }, fullAgain: function () { light = false; }, step: step, get crash() { return boot.crash || null; },
    TEST: TEST, CACHE: CACHE, key: function (k) { return TEST ? 'test.' + k : k; },
    keepStorage: keepStorage, storageState: storageState, installed: installed, version: version
  };
})();
