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

  SC.env = {
    TEST: TEST, CACHE: CACHE, key: function (k) { return TEST ? 'test.' + k : k; },
    keepStorage: keepStorage, storageState: storageState, installed: installed, version: version
  };
})();
