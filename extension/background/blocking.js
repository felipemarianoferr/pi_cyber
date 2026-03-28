// Bloqueio de conteúdo: interceptar e cancelar requisições a rastreadores;
'use strict';

const BlockingAudit = (function () {
  const STORAGE_KEY = 'blockingEnabled';

  let blockingEnabled = true;

  function parseHttpUrl(url) {
    if (!url || typeof url !== 'string') return null;
    if (!/^https?:/i.test(url)) return null;
    try {
      return new URL(url);
    } catch (e) {
      return null;
    }
  }

  function loadBlockingSwitch() {
    return browser.storage.local.get(STORAGE_KEY).then(function (obj) {
      blockingEnabled = obj[STORAGE_KEY] !== false;
    });
  }

  function classifyUserBlock(host) {
    try {
      if (typeof UserListsModule === 'undefined' || !UserListsModule.isUserBlockedHostname) return null;
      if (!UserListsModule.isUserBlockedHostname(host)) return null;
      let adv = [];
      try {
        if (typeof ListsAdvancedModule !== 'undefined' && ListsAdvancedModule.getMatchingListNames) {
          adv = ListsAdvancedModule.getMatchingListNames(host);
        }
      } catch (e0) {}
      if (adv.length) return { source: 'advanced', advancedLists: adv };
      if (UserListsModule.isQuickListBlockedHostname && UserListsModule.isQuickListBlockedHostname(host)) {
        return { source: 'quick' };
      }
      return { source: 'quick' };
    } catch (e) {
      return null;
    }
  }

  function analyzeBlock(details) {
    if (!blockingEnabled) return null;
    if (details.tabId == null || details.tabId < 0) return null;

    const u = parseHttpUrl(details.url);
    if (!u) return null;

    const host = u.hostname.toLowerCase();

    const userMeta = classifyUserBlock(host);
    if (userMeta) return { hostname: u.hostname, meta: userMeta };

    const ctx =
      typeof ThirdPartyAudit !== 'undefined' && ThirdPartyAudit.getPageContextForTab
        ? ThirdPartyAudit.getPageContextForTab(details.tabId)
        : { pageRegistrable: null };
    if (!ctx || !ctx.pageRegistrable) return null;

    try {
      if (
        typeof TrackerClassify !== 'undefined' &&
        TrackerClassify.classifyEasyListTracker
      ) {
        const tc = TrackerClassify.classifyEasyListTracker(host, ctx.pageRegistrable);
        if (tc.listed && tc.party === 'third') {
          return { hostname: u.hostname, meta: { source: 'easylistThird' } };
        }
      }
    } catch (e2) {}

    return null;
  }

  function onBeforeRequest(details) {
    const decision = analyzeBlock(details);
    if (!decision) return;
    try {
      if (typeof SessionBlockReport !== 'undefined' && SessionBlockReport.record) {
        SessionBlockReport.record(details.tabId, decision.hostname, decision.meta);
      }
    } catch (e) {}
    return { cancel: true };
  }

  function init() {
    loadBlockingSwitch().catch(function () {});
    browser.storage.onChanged.addListener(function (changes, area) {
      if (area === 'local' && Object.prototype.hasOwnProperty.call(changes, STORAGE_KEY)) {
        const v = changes[STORAGE_KEY];
        if (v && Object.prototype.hasOwnProperty.call(v, 'newValue')) {
          blockingEnabled = v.newValue !== false;
        }
      }
    });

    browser.webRequest.onBeforeRequest.addListener(
      onBeforeRequest,
      { urls: ['<all_urls>'] },
      ['blocking']
    );
  }

  return { init };
}());

globalThis.BlockingAudit = BlockingAudit;
