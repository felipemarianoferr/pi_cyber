// Lista de domínios de rastreamento conhecida (ex.: EasyList) comparada aos hosts das requisições;
'use strict';

const EasyListModule = (function () {
  const DEFAULT_URL = 'https://easylist.to/easylist/easylist.txt';

  const FALLBACK_TEXT =
    '||doubleclick.net^\n' +
    '||google-analytics.com^\n' +
    '||googlesyndication.com^\n' +
    '||googleadservices.com^\n' +
    '||facebook.net^\n' +
    '||scorecardresearch.com^\n' +
    '||amazon-adsystem.com^\n' +
    '||adsafeprotected.com^\n' +
    '||criteo.com^\n' +
    '||taboola.com^\n' +
    '||outbrain.com^\n' +
    '||hotjar.com^\n' +
    '||optimizely.com^\n';

  let domainSet = new Set();
  let lastLoadError = null;
  let lastLoadCount = 0;
  let lastLoadAt = 0;
  let lastUrlUsed = DEFAULT_URL;

  function parseDomainAnchorLine(line) {
    const t = String(line || '').trim();
    if (!t || t.charAt(0) === '!' || t.charAt(0) === '#') return null;
    if (t.indexOf('@@') === 0) return null;
    if (t.indexOf('||') !== 0) return null;
    let rest = t.slice(2);
    const cut = rest.split('^')[0];
    const domPart = cut.split('/')[0].split(':')[0].toLowerCase();
    if (!domPart || domPart.indexOf('*') !== -1) return null;
    if (!/^[a-z0-9.-]+$/.test(domPart)) return null;
    return domPart;
  }

  function ingestText(text) {
    const next = new Set();
    const lines = String(text || '').split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const d = parseDomainAnchorLine(lines[i]);
      if (d) next.add(d);
    }
    return next;
  }

  function isProbablyIpv4(host) {
    return /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
  }

  function isTrackerHost(hostname) {
    const h = String(hostname || '').toLowerCase();
    if (!h || isProbablyIpv4(h)) return false;
    if (domainSet.has(h)) return true;
    const parts = h.split('.').filter(Boolean);
    for (let start = 0; start < parts.length; start++) {
      const candidate = parts.slice(start).join('.');
      if (candidate.indexOf('.') === -1) continue;
      if (domainSet.has(candidate)) return true;
    }
    return false;
  }

  function getEasyListMeta() {
    return {
      url: lastUrlUsed,
      domainRuleCount: lastLoadCount,
      lastLoadAt: lastLoadAt,
      loadError: lastLoadError,
    };
  }

  async function refreshEasyList(url) {
    const u = url || DEFAULT_URL;
    lastUrlUsed = u;
    try {
      const res = await fetch(u, { credentials: 'omit', cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + String(res.status));
      const text = await res.text();
      domainSet = ingestText(text);
      lastLoadError = null;
      lastLoadCount = domainSet.size;
      lastLoadAt = Date.now();
    } catch (e) {
      lastLoadError = e && e.message ? String(e.message) : String(e);
      domainSet = ingestText(FALLBACK_TEXT);
      lastLoadCount = domainSet.size;
      lastLoadAt = Date.now();
    }
  }

  function init() {
    function kick() {
      refreshEasyList().catch(function () {});
    }
    if (typeof browser !== 'undefined' && browser.runtime && browser.runtime.onInstalled) {
      browser.runtime.onInstalled.addListener(kick);
    }
    if (typeof browser !== 'undefined' && browser.runtime && browser.runtime.onStartup) {
      browser.runtime.onStartup.addListener(kick);
    }
    kick();

    if (typeof browser !== 'undefined' && browser.runtime && browser.runtime.onMessage) {
      browser.runtime.onMessage.addListener(function (message, _sender, sendResponse) {
        if (!message) return false;
        if (message.type === 'getEasyListMeta') {
          sendResponse({ ok: true, meta: getEasyListMeta() });
          return true;
        }
        if (message.type === 'refreshEasyListNow') {
          refreshEasyList(message.url)
            .then(function () {
              sendResponse({ ok: true, meta: getEasyListMeta() });
            })
            .catch(function (e) {
              sendResponse({
                ok: false,
                error: e && e.message ? String(e.message) : String(e),
                meta: getEasyListMeta(),
              });
            });
          return true;
        }
        return false;
      });
    }
  }

  return {
    init,
    refreshEasyList,
    isTrackerHost,
    getEasyListMeta,
    ingestText,
    parseDomainAnchorLine,
  };
}());

globalThis.EasyListModule = EasyListModule;
