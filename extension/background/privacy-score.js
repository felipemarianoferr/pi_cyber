'use strict';

const PrivacyScoreAudit = (function () {
  function snap(mod, tabId) {
    try {
      if (mod && typeof mod.snapshotForTab === 'function') return mod.snapshotForTab(tabId);
    } catch (e) {}
    return null;
  }

  function buildInput(tabId) {
    return {
      thirdParty: snap(typeof ThirdPartyAudit !== 'undefined' ? ThirdPartyAudit : null, tabId),
      cookies: snap(typeof CookieLoadAudit !== 'undefined' ? CookieLoadAudit : null, tabId),
      storage: snap(typeof PageStorageAudit !== 'undefined' ? PageStorageAudit : null, tabId),
      supercookie: snap(
        typeof SupercookieHeuristicAudit !== 'undefined' ? SupercookieHeuristicAudit : null,
        tabId
      ),
      cookieSync: snap(typeof CookieSyncAudit !== 'undefined' ? CookieSyncAudit : null, tabId),
      hijack: snap(typeof HijackSignalsAudit !== 'undefined' ? HijackSignalsAudit : null, tabId),
      canvas: snap(typeof CanvasFingerprintAudit !== 'undefined' ? CanvasFingerprintAudit : null, tabId),
    };
  }

  function computeForTab(tabId) {
    const input = buildInput(tabId);
    if (typeof computePrivacyScore !== 'function') {
      return {
        score: null,
        band: null,
        methodology: 'Módulo de pontuação indisponível.',
        penalties: [],
        totalPenalty: null,
      };
    }
    return computePrivacyScore(input);
  }

  function onRuntimeMessage(message, sendResponse) {
    if (!message || message.type !== 'getPrivacyScoreState') return false;
    if (message.tabId != null) {
      sendResponse({ ok: true, tabId: message.tabId, privacy: computeForTab(message.tabId) });
      return true;
    }
    browser.tabs
      .query({ active: true, currentWindow: true })
      .then((tabs) => {
        const tab = tabs[0];
        const id = tab && tab.id != null ? tab.id : -1;
        sendResponse({ ok: true, tabId: id, privacy: computeForTab(id) });
      })
      .catch(() => {
        sendResponse({ ok: false, error: 'tabs' });
      });
    return true;
  }

  function init() {
    browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      return onRuntimeMessage(message, sendResponse);
    });
  }

  return { init, computeForTab, buildInput };
}());

globalThis.PrivacyScoreAudit = PrivacyScoreAudit;
