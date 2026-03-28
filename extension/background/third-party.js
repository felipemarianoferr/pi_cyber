// As conexões a domínios de terceira parte em uma navegação web;
'use strict';

const ThirdPartyAudit = (function () {
  const tabState = new Map();

  function emptyState() {
    return {
      pageRegistrable: null,
      pageHostname: null,
      thirdPartyRequestCount: 0,
      thirdPartyHosts: new Set(),
      easyListFirstPartyHits: 0,
      easyListThirdPartyHits: 0,
      easyListListedFirstHosts: new Set(),
      easyListListedThirdHosts: new Set(),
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

  function resetTabFromNavigation(tabId, pageUrl) {
    const u = parseHttpUrl(pageUrl);
    if (!u) {
      tabState.set(tabId, emptyState());
      return;
    }
    const host = u.hostname.toLowerCase();
    const reg = typeof getRegistrableDomain === 'function' ? getRegistrableDomain(host) : host;
    tabState.set(tabId, {
      pageRegistrable: reg || null,
      pageHostname: host || null,
      thirdPartyRequestCount: 0,
      thirdPartyHosts: new Set(),
      easyListFirstPartyHits: 0,
      easyListThirdPartyHits: 0,
      easyListListedFirstHosts: new Set(),
      easyListListedThirdHosts: new Set(),
    });
  }

  function onBeforeRequest(details) {
    if (details.tabId < 0) return;
    const u = parseHttpUrl(details.url);
    if (!u) return;

    if (details.type === 'main_frame') {
      resetTabFromNavigation(details.tabId, details.url);
      return;
    }

    const state = tabState.get(details.tabId);
    if (!state || !state.pageRegistrable) return;

    const reqHost = u.hostname.toLowerCase();
    const reqReg = typeof getRegistrableDomain === 'function' ? getRegistrableDomain(reqHost) : reqHost;

    if (
      typeof TrackerClassify !== 'undefined' &&
      typeof TrackerClassify.classifyEasyListTracker === 'function'
    ) {
      const tc = TrackerClassify.classifyEasyListTracker(reqHost, state.pageRegistrable);
      if (tc.listed && tc.party === 'first') {
        state.easyListFirstPartyHits += 1;
        state.easyListListedFirstHosts.add(reqHost);
      } else if (tc.listed && tc.party === 'third') {
        state.easyListThirdPartyHits += 1;
        state.easyListListedThirdHosts.add(reqHost);
      }
    }

    if (!reqReg || reqReg === state.pageRegistrable) return;

    state.thirdPartyRequestCount += 1;
    state.thirdPartyHosts.add(reqHost);
  }

  function forgetTab(tabId) {
    tabState.delete(tabId);
  }

  function snapshotForTab(tabId) {
    const state = tabState.get(tabId);
    if (!state) {
      return {
        pageRegistrable: null,
        pageHostname: null,
        thirdPartyRequestCount: 0,
        thirdPartyHosts: [],
        easyListFirstPartyHits: 0,
        easyListThirdPartyHits: 0,
        easyListListedFirstHosts: [],
        easyListListedThirdHosts: [],
      };
    }
    return {
      pageRegistrable: state.pageRegistrable,
      pageHostname: state.pageHostname,
      thirdPartyRequestCount: state.thirdPartyRequestCount,
      thirdPartyHosts: Array.from(state.thirdPartyHosts).sort(),
      easyListFirstPartyHits: state.easyListFirstPartyHits,
      easyListThirdPartyHits: state.easyListThirdPartyHits,
      easyListListedFirstHosts: Array.from(state.easyListListedFirstHosts).sort(),
      easyListListedThirdHosts: Array.from(state.easyListListedThirdHosts).sort(),
    };
  }

  function bootstrapOpenTabs() {
    browser.tabs.query({}).then((tabs) => {
      for (const tab of tabs) {
        if (tab.id == null) continue;
        if (tab.url && /^https?:/i.test(tab.url)) {
          resetTabFromNavigation(tab.id, tab.url);
        } else {
          tabState.set(tab.id, emptyState());
        }
      }
    });
  }

  function init() {
    browser.webRequest.onBeforeRequest.addListener(onBeforeRequest, { urls: ['<all_urls>'] }, []);
    browser.tabs.onRemoved.addListener(forgetTab);
    browser.runtime.onInstalled.addListener(bootstrapOpenTabs);
    browser.runtime.onStartup.addListener(bootstrapOpenTabs);
    bootstrapOpenTabs();
  }

  browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message && message.type === 'getThirdPartyState') {
      const respond = (tabId) => {
        sendResponse({ ok: true, tabId, snapshot: snapshotForTab(tabId) });
      };
      if (message.tabId != null) {
        respond(message.tabId);
        return true;
      }
      browser.tabs
        .query({ active: true, currentWindow: true })
        .then((tabs) => {
          const tab = tabs[0];
          respond(tab && tab.id != null ? tab.id : -1);
        })
        .catch(() => {
          sendResponse({ ok: false, error: 'tabs' });
        });
      return true;
    }
    return false;
  });

  function getPageContextForTab(tabId) {
    const state = tabState.get(tabId);
    if (!state) return { pageRegistrable: null, pageHostname: null };
    return { pageRegistrable: state.pageRegistrable, pageHostname: state.pageHostname };
  }

  return { init, forgetTab, snapshotForTab, getPageContextForTab };
}());

globalThis.ThirdPartyAudit = ThirdPartyAudit;
