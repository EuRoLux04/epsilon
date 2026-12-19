/* BLEACH — раннее применение темы (без FOUC). Загружается в <head> до CSS. */
(function () {
  'use strict';
  var KNOWN = ['crimson', 'graphite', 'amethyst', 'emerald', 'ocean'];
  var USER_KEY = 'bleach_theme_v1';
  var DEFAULT_KEY = 'bleach_default_theme_v1';
  function pick() {
    try {
      var explicit = localStorage.getItem(USER_KEY);
      if (explicit && KNOWN.indexOf(explicit) !== -1) return explicit;
      var def = localStorage.getItem(DEFAULT_KEY);
      if (def && KNOWN.indexOf(def) !== -1) return def;
    } catch (e) {}
    return 'crimson';
  }
  var theme = pick();
  document.documentElement.setAttribute('data-theme', theme);
  window.__BL_EARLY_THEME__ = theme;
})();
