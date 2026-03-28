'use strict';

const CookieSyncAudit = (function () {
  const live = new Map();
  const lastCompleted = new Map();

  function fresh() {
    return {
      mainFrame3xx: 0,
      navRedirectMarks: 0,
      thirdPartySetCookieHeaders: 0,
      nameToThirdPartyRegs: new Map(),
      topHref: null,
      referrer: null,
      seenAnything: false,
    };
  }

  function parseHttpUrl(url) {
    if (!url || typeof url !== 'string') return null;
    if (!/^https?:/i.test(url)) return null;
    try {
      return new URL(url);
    } catch (e) {
      return null;
    }
  }

  function parseSetCookieName(headerValue) {
    if (!headerValue || typeof headerValue !== 'string') return null;
    const first = headerValue.split(';')[0];
    const eq = first.indexOf('=');
    if (eq <= 0) return null;
    const name = first.slice(0, eq).trim();
    return name || null;
  }

  function ensureLive(tabId) {
    if (!live.has(tabId)) live.set(tabId, fresh());
    return live.get(tabId);
  }

  function onHeadersReceived(details) {
    if (details.tabId < 0) return;
    const u = parseHttpUrl(details.url);
    if (!u) return;

    const ctx =
      typeof ThirdPartyAudit !== 'undefined' && ThirdPartyAudit.getPageContextForTab
        ? ThirdPartyAudit.getPageContextForTab(details.tabId)
        : { pageRegistrable: null, pageHostname: null };
    if (!ctx || !ctx.pageRegistrable) return;

    const s = ensureLive(details.tabId);
    s.seenAnything = true;

    const respHost = u.hostname.toLowerCase();
    const respReg =
      typeof getRegistrableDomain === 'function' ? getRegistrableDomain(respHost) : respHost;
    const thirdParty = !!respReg && respReg !== ctx.pageRegistrable;

    if (details.type === 'main_frame' && details.statusCode >= 300 && details.statusCode < 400) {
      s.mainFrame3xx += 1;
    }

    const headers = details.responseHeaders;
    if (!headers || !headers.length) return;

    for (let i = 0; i < headers.length; i++) {
      const h = headers[i];
      if (!h || !h.name || h.name.toLowerCase() !== 'set-cookie') continue;
      const nm = parseSetCookieName(h.value || '');
      if (!nm) continue;
      if (thirdParty) {
        s.thirdPartySetCookieHeaders += 1;
        if (!s.nameToThirdPartyRegs.has(nm)) s.nameToThirdPartyRegs.set(nm, new Set());
        s.nameToThirdPartyRegs.get(nm).add(respReg);
      }
    }
  }

  function onNavCommitted(details) {
    if (details.frameId !== 0) return;
    if (details.tabId < 0) return;
    const s = ensureLive(details.tabId);
    const q = details.transitionQualifiers || [];
    if (q.includes('server_redirect') || q.includes('client_redirect')) {
      s.seenAnything = true;
      if (q.includes('server_redirect')) s.navRedirectMarks += 1;
      if (q.includes('client_redirect')) s.navRedirectMarks += 1;
    }
  }

  function buildSnapshot(s, tabId) {
    const disclaimer =
      'Indícios heurísticos apenas (possíveis falsos positivos); não prova sincronismo ou rastreio.';
    if (!s) {
      return {
        disclaimer,
        mainFrame3xx: 0,
        navRedirectMarks: 0,
        thirdPartySetCookieHeaders: 0,
        repeatedCookieNamesAcrossThirdParties: [],
        repeatedTruncated: false,
        topHref: null,
        referrer: null,
        crossOriginReferrer: false,
      };
    }

    const repeated = [];
    for (const [name, regs] of s.nameToThirdPartyRegs) {
      if (regs.size >= 2) {
        repeated.push({ name, registrables: Array.from(regs).sort() });
      }
    }
    repeated.sort((a, b) => a.name.localeCompare(b.name));

    let crossOriginReferrer = false;
    if (s.referrer && /^https?:\/\//i.test(s.referrer)) {
      try {
        const refHost = new URL(s.referrer).hostname.toLowerCase();
        const refReg =
          typeof getRegistrableDomain === 'function' ? getRegistrableDomain(refHost) : refHost;
        const pageReg =
          typeof ThirdPartyAudit !== 'undefined' && ThirdPartyAudit.getPageContextForTab
            ? ThirdPartyAudit.getPageContextForTab(tabId).pageRegistrable
            : null;
        crossOriginReferrer = !!refReg && !!pageReg && refReg !== pageReg;
      } catch (e) {
        crossOriginReferrer = false;
      }
    }

    return {
      disclaimer,
      mainFrame3xx: s.mainFrame3xx,
      navRedirectMarks: s.navRedirectMarks,
      thirdPartySetCookieHeaders: s.thirdPartySetCookieHeaders,
      repeatedCookieNamesAcrossThirdParties: repeated.slice(0, 40),
      repeatedTruncated: repeated.length > 40,
      topHref: s.topHref,
      referrer: s.referrer,
      crossOriginReferrer,
    };
  }

  function onNavCompleted(details) {
    if (details.frameId !== 0) return;
    if (details.tabId < 0) return;
    if (!/^https?:/i.test(details.url)) {
      live.delete(details.tabId);
      return;
    }
    const s = live.get(details.tabId);
    if (s && s.seenAnything) {
      lastCompleted.set(details.tabId, buildSnapshot(s, details.tabId));
    }
    live.set(details.tabId, fresh());
  }

  function forgetTab(tabId) {
    live.delete(tabId);
    lastCompleted.delete(tabId);
  }

  function snapshotForTab(tabId) {
    const s = live.get(tabId);
    if (s && s.seenAnything) return buildSnapshot(s, tabId);
    const d = lastCompleted.get(tabId);
    if (d) return d;
    return buildSnapshot(null, tabId);
  }

  function onRuntimeMessage(message, sender, sendResponse) {
    if (!message) return false;

    if (message.type === 'cookieSyncPageContext') {
      if (!sender.tab || sender.tab.id == null) return false;
      if (!message.isTop) return false;
      const tabId = sender.tab.id;
      const s = ensureLive(tabId);
      s.seenAnything = true;
      s.topHref = message.href || null;
      s.referrer = message.referrer || null;
      return false;
    }

    if (message.type === 'getCookieSyncState') {
      if (message.tabId != null) {
        sendResponse({ ok: true, tabId: message.tabId, snapshot: snapshotForTab(message.tabId) });
        return true;
      }
      browser.tabs
        .query({ active: true, currentWindow: true })
        .then((tabs) => {
          const tab = tabs[0];
          const id = tab && tab.id != null ? tab.id : -1;
          sendResponse({ ok: true, tabId: id, snapshot: snapshotForTab(id) });
        })
        .catch(() => {
          sendResponse({ ok: false, error: 'tabs' });
        });
      return true;
    }

    return false;
  }

  function init() {
    browser.webRequest.onHeadersReceived.addListener(onHeadersReceived, { urls: ['<all_urls>'] }, [
      'responseHeaders',
    ]);
    browser.webNavigation.onCommitted.addListener(onNavCommitted);
    browser.webNavigation.onCompleted.addListener(onNavCompleted);
    browser.tabs.onRemoved.addListener(forgetTab);
    browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
      return onRuntimeMessage(message, sender, sendResponse);
    });
  }

  return { init, forgetTab, snapshotForTab };
}());

globalThis.CookieSyncAudit = CookieSyncAudit;
