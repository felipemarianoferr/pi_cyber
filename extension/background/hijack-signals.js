'use strict';

const HijackSignalsAudit = (function () {
  const tabState = new Map();
  const MAX_SAMPLES = 18;

  function fresh() {
    return {
      pushState: 0,
      replaceState: 0,
      docWrite: 0,
      docWriteln: 0,
      windowOpen: 0,
      locationAssign: 0,
      locationReplace: 0,
      iframeAdded: 0,
      samples: [],
    };
  }

  function pushSample(s, line) {
    if (s.samples.length >= MAX_SAMPLES) return;
    s.samples.push(line);
  }

  function forgetTab(tabId) {
    tabState.delete(tabId);
  }

  function applyActivity(tabId, message) {
    const s = tabState.get(tabId);
    if (!s) return;
    const k = message.kind;
    const d = message.data || {};
    const frame = (message.isTop ? '[top]' : '[frame]') + ' ' + clipUrl(message.frameHref || '', 64);

    if (k === 'history') {
      if (d.action === 'pushState') {
        s.pushState += 1;
        pushSample(s, frame + ' history.pushState');
      } else if (d.action === 'replaceState') {
        s.replaceState += 1;
        pushSample(s, frame + ' history.replaceState');
      }
      return;
    }
    if (k === 'document') {
      if (d.action === 'write') {
        s.docWrite += 1;
        pushSample(s, frame + ' document.write');
      } else if (d.action === 'writeln') {
        s.docWriteln += 1;
        pushSample(s, frame + ' document.writeln');
      }
      return;
    }
    if (k === 'window' && d.action === 'open') {
      s.windowOpen += 1;
      pushSample(s, frame + ' window.open ' + (d.url || ''));
      return;
    }
    if (k === 'location') {
      if (d.action === 'assign') {
        s.locationAssign += 1;
        pushSample(s, frame + ' location.assign ' + (d.url || ''));
      } else if (d.action === 'replace') {
        s.locationReplace += 1;
        pushSample(s, frame + ' location.replace ' + (d.url || ''));
      }
      return;
    }
    if (k === 'iframe' && d.action === 'added') {
      s.iframeAdded += 1;
      pushSample(s, frame + ' iframe src=' + (d.src || ''));
    }
  }

  function clipUrl(u, n) {
    u = String(u || '');
    return u.length > n ? u.slice(0, n) + '…' : u;
  }

  function snapshotForTab(tabId) {
    const s = tabState.get(tabId);
    const disclaimer =
      'Indícios heurísticos de hijacking ou hooking (falsos positivos comuns); não constitui diagnóstico.';
    if (!s) {
      return {
        disclaimer,
        pushState: 0,
        replaceState: 0,
        docWrite: 0,
        docWriteln: 0,
        windowOpen: 0,
        locationAssign: 0,
        locationReplace: 0,
        iframeAdded: 0,
        samples: [],
      };
    }
    return {
      disclaimer,
      pushState: s.pushState,
      replaceState: s.replaceState,
      docWrite: s.docWrite,
      docWriteln: s.docWriteln,
      windowOpen: s.windowOpen,
      locationAssign: s.locationAssign,
      locationReplace: s.locationReplace,
      iframeAdded: s.iframeAdded,
      samples: s.samples.slice(),
    };
  }

  function onRuntimeMessage(message, sender, sendResponse) {
    if (!message) return false;

    if (message.type === 'hijackPageStart') {
      if (!sender.tab || sender.tab.id == null) return false;
      tabState.set(sender.tab.id, fresh());
      return false;
    }

    if (message.type === 'hijackActivity') {
      if (!sender.tab || sender.tab.id == null) return false;
      const tabId = sender.tab.id;
      if (!tabState.has(tabId)) tabState.set(tabId, fresh());
      applyActivity(tabId, message);
      return false;
    }

    if (message.type === 'getHijackSignalsState') {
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
    browser.tabs.onRemoved.addListener(forgetTab);
    browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
      return onRuntimeMessage(message, sender, sendResponse);
    });
  }

  return { init, forgetTab, snapshotForTab };
}());

globalThis.HijackSignalsAudit = HijackSignalsAudit;
