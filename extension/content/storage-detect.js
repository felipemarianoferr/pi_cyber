// Armazenamento de dados (storage local HTML5) no cliente;
(function () {
  'use strict';

  var CH = '__piCyberStorage__';
  var ATTR = 'data-pi-cyber-storage-hook';

  function notifyStart() {
    if (window !== window.top) return;
    if (typeof browser === 'undefined' || !browser.runtime || !browser.runtime.sendMessage) return;
    browser.runtime.sendMessage({ type: 'storagePageStart' }).catch(function () {});
  }

  function relay(ev) {
    if (ev.source !== window || !ev.data || ev.data.channel !== CH) return;
    if (typeof browser === 'undefined' || !browser.runtime || !browser.runtime.sendMessage) return;
    browser.runtime
      .sendMessage({
        type: 'storageActivity',
        payload: ev.data.detail,
        frameHref: location.href,
        isTop: window === window.top,
      })
      .catch(function () {});
  }

  function inject() {
    var root = document.documentElement || document.head;
    if (!root) return false;
    if (root.getAttribute(ATTR)) return true;
    try {
      var s = document.createElement('script');
      s.src = browser.runtime.getURL('content/injected-storage-hook.js');
      s.onload = function () {
        try {
          s.remove();
        } catch (e2) {}
      };
      root.appendChild(s);
      root.setAttribute(ATTR, '1');
      return true;
    } catch (e) {
      return false;
    }
  }

  notifyStart();
  window.addEventListener('message', relay, false);

  if (!inject()) {
    document.addEventListener(
      'DOMContentLoaded',
      function () {
        inject();
      },
      { once: true }
    );
  }
}());
