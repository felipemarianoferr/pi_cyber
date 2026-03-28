// Detecção de canvas fingerprint;
(function () {
  'use strict';

  var CH = '__piCyberCanvas__';
  var ATTR = 'data-pi-cyber-canvas-hook';

  function notifyStart() {
    if (window !== window.top) return;
    if (typeof browser === 'undefined' || !browser.runtime || !browser.runtime.sendMessage) return;
    browser.runtime.sendMessage({ type: 'canvasPageStart' }).catch(function () {});
  }

  function relay(ev) {
    if (ev.source !== window || !ev.data || ev.data.channel !== CH) return;
    if (typeof browser === 'undefined' || !browser.runtime || !browser.runtime.sendMessage) return;
    browser.runtime
      .sendMessage({
        type: 'canvasFingerprintActivity',
        frameHref: location.href,
        isTop: window === window.top,
        method: ev.data.method,
      })
      .catch(function () {});
  }

  function inject() {
    var root = document.documentElement || document.head;
    if (!root) return false;
    if (root.getAttribute(ATTR)) return true;
    try {
      // Inline síncrono (evita race com scripts da página; script com src é assíncrono).
      // Manter alinhado a content/injected-canvas-hook.js
      var hook =
        '(function () {\n' +
        "  var CH = '__piCyberCanvas__';\n" +
        '  function post(method) {\n' +
        '    try {\n' +
        "      window.postMessage({ channel: CH, method: method }, '*');\n" +
        '    } catch (e) {}\n' +
        '  }\n' +
        '  if (typeof HTMLCanvasElement !== "undefined" && HTMLCanvasElement.prototype) {\n' +
        '    if (!HTMLCanvasElement.prototype.__piCyberCanvasEl) {\n' +
        '      HTMLCanvasElement.prototype.__piCyberCanvasEl = true;\n' +
        '      var cep = HTMLCanvasElement.prototype;\n' +
        '      if (cep.toDataURL) {\n' +
        '        var td = cep.toDataURL;\n' +
        '        cep.toDataURL = function () {\n' +
        "          post('toDataURL');\n" +
        '          return td.apply(this, arguments);\n' +
        '        };\n' +
        '      }\n' +
        '      if (cep.toBlob) {\n' +
        '        var tb = cep.toBlob;\n' +
        '        cep.toBlob = function () {\n' +
        "          post('toBlob');\n" +
        '          return tb.apply(this, arguments);\n' +
        '        };\n' +
        '      }\n' +
        '    }\n' +
        '  }\n' +
        '  if (typeof CanvasRenderingContext2D !== "undefined" && CanvasRenderingContext2D.prototype) {\n' +
        '    if (!CanvasRenderingContext2D.prototype.__piCyberCanvasCtx) {\n' +
        '      CanvasRenderingContext2D.prototype.__piCyberCanvasCtx = true;\n' +
        '      var ctxp = CanvasRenderingContext2D.prototype;\n' +
        '      if (ctxp.getImageData) {\n' +
        '        var gid = ctxp.getImageData;\n' +
        '        ctxp.getImageData = function () {\n' +
        "          post('getImageData');\n" +
        '          return gid.apply(this, arguments);\n' +
        '        };\n' +
        '      }\n' +
        '    }\n' +
        '  }\n' +
        '})();';
      var s = document.createElement('script');
      s.textContent = hook;
      root.appendChild(s);
      try {
        s.remove();
      } catch (e2) {}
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
