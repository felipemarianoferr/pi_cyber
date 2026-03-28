'use strict';

const CanvasFingerprintAudit = (function () {
  const tabState = new Map();
  const MAX_SAMPLES = 14;

  function fresh() {
    return {
      toDataURL: 0,
      toBlob: 0,
      getImageData: 0,
      samples: [],
    };
  }

  function forgetTab(tabId) {
    tabState.delete(tabId);
  }

  function pushSample(s, line) {
    if (s.samples.length >= MAX_SAMPLES) return;
    s.samples.push(line);
  }

  function applyActivity(tabId, message) {
    const s = tabState.get(tabId);
    if (!s) return;
    const m = message.method;
    const frame = (message.isTop ? '[top]' : '[frame]') + ' ' + clipUrl(message.frameHref || '', 56);
    if (m === 'toDataURL') {
      s.toDataURL += 1;
      pushSample(s, frame + ' canvas.toDataURL');
    } else if (m === 'toBlob') {
      s.toBlob += 1;
      pushSample(s, frame + ' canvas.toBlob');
    } else if (m === 'getImageData') {
      s.getImageData += 1;
      pushSample(s, frame + ' getImageData');
    }
  }

  function clipUrl(u, n) {
    u = String(u || '');
    return u.length > n ? u.slice(0, n) + '…' : u;
  }

  function snapshotForTab(tabId) {
    const s = tabState.get(tabId);
    const disclaimer =
      'Leituras de canvas podem servir a fingerprinting; uso legítimo (gráficos, PDF) também ocorre.';
    if (!s) {
      return {
        disclaimer,
        toDataURL: 0,
        toBlob: 0,
        getImageData: 0,
        samples: [],
        totalReads: 0,
      };
    }
    const total = s.toDataURL + s.toBlob + s.getImageData;
    return {
      disclaimer,
      toDataURL: s.toDataURL,
      toBlob: s.toBlob,
      getImageData: s.getImageData,
      samples: s.samples.slice(),
      totalReads: total,
    };
  }

  function onRuntimeMessage(message, sender, sendResponse) {
    if (!message) return false;

    if (message.type === 'canvasPageStart') {
      if (!sender.tab || sender.tab.id == null) return false;
      tabState.set(sender.tab.id, fresh());
      return false;
    }

    if (message.type === 'canvasFingerprintActivity') {
      if (!sender.tab || sender.tab.id == null) return false;
      const tabId = sender.tab.id;
      if (!tabState.has(tabId)) tabState.set(tabId, fresh());
      applyActivity(tabId, message);
      return false;
    }

    if (message.type === 'getCanvasFingerprintState') {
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

globalThis.CanvasFingerprintAudit = CanvasFingerprintAudit;
