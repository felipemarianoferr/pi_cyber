// Detecção de sincronismo de cookies por heurística (indício, possíveis falsos positivos);
(function () {
  'use strict';

  if (window !== window.top) return;
  if (typeof browser === 'undefined' || !browser.runtime || !browser.runtime.sendMessage) return;

  browser.runtime
    .sendMessage({
      type: 'cookieSyncPageContext',
      isTop: true,
      href: location.href,
      referrer: typeof document !== 'undefined' && document.referrer ? document.referrer : '',
    })
    .catch(function () {});
}());
