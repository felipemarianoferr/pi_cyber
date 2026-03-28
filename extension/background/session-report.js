'use strict';

const SessionBlockReport = (function () {
  const byTab = new Map();

  function forgetTab(tabId) {
    byTab.delete(tabId);
  }

  function record(tabId, hostname, meta) {
    if (tabId == null || tabId < 0) return;
    const h = String(hostname || '').toLowerCase();
    if (!h) return;
    let o = byTab.get(tabId);
    if (!o) {
      o = {
        total: 0,
        hosts: new Map(),
        bySource: { easylistThird: 0, userQuick: 0, userAdvanced: 0 },
        advancedByName: new Map(),
      };
      byTab.set(tabId, o);
    }
    o.total += 1;
    o.hosts.set(h, (o.hosts.get(h) || 0) + 1);

    const src = meta && meta.source;
    if (src === 'easylistThird') o.bySource.easylistThird += 1;
    else if (src === 'quick') o.bySource.userQuick += 1;
    else if (src === 'advanced') {
      o.bySource.userAdvanced += 1;
      const al = meta.advancedLists || [];
      for (let i = 0; i < al.length; i++) {
        const n = String(al[i] || 'Lista').trim() || 'Lista';
        o.advancedByName.set(n, (o.advancedByName.get(n) || 0) + 1);
      }
    } else {
      o.bySource.userQuick += 1;
    }
  }

  function snapshotForTab(tabId) {
    const o = byTab.get(tabId);
    if (!o) {
      return {
        totalBlocked: 0,
        byHost: [],
        bySource: { easylistThird: 0, userQuick: 0, userAdvanced: 0 },
        advancedByList: [],
      };
    }
    const pairs = Array.from(o.hosts.entries()).sort(function (a, b) {
      return b[1] - a[1];
    });
    const max = 35;
    const byHost = [];
    for (let i = 0; i < pairs.length && i < max; i++) {
      byHost.push({ host: pairs[i][0], count: pairs[i][1] });
    }

    const bySource = o.bySource
      ? {
          easylistThird: o.bySource.easylistThird || 0,
          userQuick: o.bySource.userQuick || 0,
          userAdvanced: o.bySource.userAdvanced || 0,
        }
      : { easylistThird: 0, userQuick: 0, userAdvanced: 0 };

    const advPairs = o.advancedByName
      ? Array.from(o.advancedByName.entries()).sort(function (a, b) {
          return b[1] - a[1];
        })
      : [];
    const advancedByList = [];
    for (let j = 0; j < advPairs.length; j++) {
      advancedByList.push({ name: advPairs[j][0], count: advPairs[j][1] });
    }

    return {
      totalBlocked: o.total,
      byHost: byHost,
      truncated: pairs.length > max,
      bySource: bySource,
      advancedByList: advancedByList,
    };
  }

  function onMessage(message, sendResponse) {
    if (!message || message.type !== 'getBlockedReportState') return false;
    if (message.tabId != null) {
      sendResponse({ ok: true, tabId: message.tabId, snapshot: snapshotForTab(message.tabId) });
      return true;
    }
    browser.tabs
      .query({ active: true, currentWindow: true })
      .then(function (tabs) {
        const tab = tabs[0];
        const id = tab && tab.id != null ? tab.id : -1;
        sendResponse({ ok: true, tabId: id, snapshot: snapshotForTab(id) });
      })
      .catch(function () {
        sendResponse({ ok: false, error: 'tabs' });
      });
    return true;
  }

  function init() {
    browser.tabs.onRemoved.addListener(forgetTab);
    browser.runtime.onMessage.addListener(function (message, _sender, sendResponse) {
      return onMessage(message, sendResponse);
    });
  }

  return { init, record, snapshotForTab, forgetTab };
}());

globalThis.SessionBlockReport = SessionBlockReport;
