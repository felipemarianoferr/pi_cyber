// Potenciais ameaças de sequestro de navegador (hijacking e hook);
(function () {
  'use strict';

  var CH = '__piCyberHijack__';
  var ATTR = 'data-pi-cyber-hijack-hook';

  // Inline síncrono — manter alinhado a content/injected-hijack-hook.js (script com src era assíncrono).
  var INJECTED_HIJACK_HOOK = `(function () {
  var CH = '__piCyberHijack__';

  function post(kind, data) {
    try {
      window.postMessage({ channel: CH, kind: kind, data: data || {} }, '*');
    } catch (e) {}
  }

  function clip(s, n) {
    s = String(s || '');
    return s.length > n ? s.slice(0, n) + '…' : s;
  }

  if (!History.prototype.__piCyberHijackHistory) {
    History.prototype.__piCyberHijackHistory = true;
    var hp = History.prototype;
    if (hp.pushState) {
      var ps = hp.pushState;
      hp.pushState = function () {
        post('history', { action: 'pushState' });
        return ps.apply(this, arguments);
      };
    }
    if (hp.replaceState) {
      var rs = hp.replaceState;
      hp.replaceState = function () {
        post('history', { action: 'replaceState' });
        return rs.apply(this, arguments);
      };
    }
  }

  if (!Document.prototype.__piCyberHijackDoc) {
    Document.prototype.__piCyberHijackDoc = true;
    var doc = Document.prototype;
    if (doc.write) {
      var dw = doc.write;
      doc.write = function () {
        post('document', { action: 'write' });
        return dw.apply(this, arguments);
      };
    }
    if (doc.writeln) {
      var dwl = doc.writeln;
      doc.writeln = function () {
        post('document', { action: 'writeln' });
        return dwl.apply(this, arguments);
      };
    }
  }

  if (!Window.prototype.__piCyberHijackOpen) {
    Window.prototype.__piCyberHijackOpen = true;
    var wo = Window.prototype.open;
    if (typeof wo === 'function') {
      Window.prototype.open = function (url) {
        post('window', { action: 'open', url: clip(url, 240) });
        return wo.apply(this, arguments);
      };
    }
  }

  try {
    if (!Location.prototype.__piCyberHijackLoc) {
      Location.prototype.__piCyberHijackLoc = true;
      var lp = Location.prototype;
      if (lp.assign) {
        var la = lp.assign;
        lp.assign = function (u) {
          post('location', { action: 'assign', url: clip(u, 240) });
          return la.apply(this, arguments);
        };
      }
      if (lp.replace) {
        var lr = lp.replace;
        lp.replace = function (u) {
          post('location', { action: 'replace', url: clip(u, 240) });
          return lr.apply(this, arguments);
        };
      }
    }
  } catch (e1) {}

  function watchIframes() {
    if (document.__piCyberHijackMo) return;
    document.__piCyberHijackMo = true;
    var mo = new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        for (var j = 0; j < m.addedNodes.length; j++) {
          var n = m.addedNodes[j];
          if (n && n.nodeType === 1 && n.tagName === 'IFRAME') {
            var src = n.getAttribute('src') || '';
            post('iframe', { action: 'added', src: clip(src, 320) });
          }
        }
      }
    });
    try {
      mo.observe(document.documentElement || document, { childList: true, subtree: true });
    } catch (e2) {}
  }

  if (document.documentElement) watchIframes();
  else {
    document.addEventListener('DOMContentLoaded', watchIframes, { once: true });
  }
})();`;

  function notifyStart() {
    if (window !== window.top) return;
    if (typeof browser === 'undefined' || !browser.runtime || !browser.runtime.sendMessage) return;
    browser.runtime.sendMessage({ type: 'hijackPageStart' }).catch(function () {});
  }

  function relay(ev) {
    if (ev.source !== window || !ev.data || ev.data.channel !== CH) return;
    if (typeof browser === 'undefined' || !browser.runtime || !browser.runtime.sendMessage) return;
    browser.runtime
      .sendMessage({
        type: 'hijackActivity',
        frameHref: location.href,
        isTop: window === window.top,
        kind: ev.data.kind,
        data: ev.data.data || {},
      })
      .catch(function () {});
  }

  function inject() {
    var root = document.documentElement || document.head;
    if (!root) return false;
    if (root.getAttribute(ATTR)) return true;
    try {
      var s = document.createElement('script');
      s.textContent = INJECTED_HIJACK_HOOK;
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
