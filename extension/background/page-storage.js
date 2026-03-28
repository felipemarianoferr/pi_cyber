'use strict';

const PageStorageAudit = (function () {
  const tabState = new Map();

  function empty() {
    return {
      localSnapshotKeys: 0,
      localSnapshotBytes: 0,
      sessionSnapshotKeys: 0,
      sessionSnapshotBytes: 0,
      localSet: 0,
      localRemove: 0,
      localClear: 0,
      sessionSet: 0,
      sessionRemove: 0,
      sessionClear: 0,
      idbOpen: 0,
      idbNames: new Set(),
      localKeysTouched: new Set(),
      sessionKeysTouched: new Set(),
    };
  }

  function forgetTab(tabId) {
    tabState.delete(tabId);
  }

  function onMessage(message, sender, sendResponse) {
    if (!message) return false;

    if (message.type === 'getPageStorageState') {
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

    if (!sender.tab || sender.tab.id == null) return false;
    const tabId = sender.tab.id;

    if (message.type === 'storagePageStart') {
      tabState.set(tabId, empty());
      return false;
    }

    if (message.type === 'storageActivity') {
      let s = tabState.get(tabId);
      if (!s) {
        s = empty();
        tabState.set(tabId, s);
      }
      const p = message.payload;
      if (!p || !p.kind) return false;

      if (p.kind === 'snapshot') {
        const loc = p.local || {};
        const ses = p.session || {};
        s.localSnapshotKeys = Math.max(s.localSnapshotKeys, loc.keys || 0);
        s.localSnapshotBytes = Math.max(s.localSnapshotBytes, loc.approxBytes || 0);
        s.sessionSnapshotKeys = Math.max(s.sessionSnapshotKeys, ses.keys || 0);
        s.sessionSnapshotBytes = Math.max(s.sessionSnapshotBytes, ses.approxBytes || 0);
        return false;
      }

      if (p.kind === 'idb' && p.action === 'open') {
        s.idbOpen += 1;
        if (p.name) s.idbNames.add(p.name);
        return false;
      }

      if (p.kind === 'local') {
        if (p.action === 'setItem') {
          s.localSet += 1;
          if (p.key) s.localKeysTouched.add(p.key);
        } else if (p.action === 'removeItem') {
          s.localRemove += 1;
          if (p.key) s.localKeysTouched.add(p.key);
        } else if (p.action === 'clear') {
          s.localClear += 1;
        }
        return false;
      }

      if (p.kind === 'session') {
        if (p.action === 'setItem') {
          s.sessionSet += 1;
          if (p.key) s.sessionKeysTouched.add(p.key);
        } else if (p.action === 'removeItem') {
          s.sessionRemove += 1;
          if (p.key) s.sessionKeysTouched.add(p.key);
        } else if (p.action === 'clear') {
          s.sessionClear += 1;
        }
        return false;
      }

      return false;
    }

    return false;
  }

  function snapshotForTab(tabId) {
    const s = tabState.get(tabId);
    if (!s) return null;
    const maxKeys = 50;
    return {
      localSnapshotKeys: s.localSnapshotKeys,
      localSnapshotBytes: s.localSnapshotBytes,
      sessionSnapshotKeys: s.sessionSnapshotKeys,
      sessionSnapshotBytes: s.sessionSnapshotBytes,
      localSet: s.localSet,
      localRemove: s.localRemove,
      localClear: s.localClear,
      sessionSet: s.sessionSet,
      sessionRemove: s.sessionRemove,
      sessionClear: s.sessionClear,
      idbOpen: s.idbOpen,
      idbNames: Array.from(s.idbNames).sort().slice(0, maxKeys),
      idbNamesTruncated: s.idbNames.size > maxKeys,
      localKeysTouched: Array.from(s.localKeysTouched).sort().slice(0, maxKeys),
      sessionKeysTouched: Array.from(s.sessionKeysTouched).sort().slice(0, maxKeys),
    };
  }

  function init() {
    browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
      return onMessage(message, sender, sendResponse);
    });
    browser.tabs.onRemoved.addListener(forgetTab);
  }

  return { init, forgetTab, snapshotForTab };
}());

globalThis.PageStorageAudit = PageStorageAudit;
