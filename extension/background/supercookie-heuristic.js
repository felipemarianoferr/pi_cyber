'use strict';

const SupercookieHeuristicAudit = (function () {
  const DISCLAIMER =
    'Supercookies no sentido amplo (persistência além do cookie clássico). ' +
    'Aqui só há indícios heurísticos; falsos positivos são esperados (ex.: nomes genéricos como "id").';

  const LIMITATIONS =
    'Limitações: (1) cruza apenas amostras já limitadas (cookies: até 60 alterações; chaves LS/SS: até 50). ' +
    '(2) Não vê ETag, cache HTTP, HSTS nem estado fora desta extensão. ' +
    '(3) Igualdade de nome não implica mesmo identificador nem intenção maliciosa.';

  function norm(s) {
    return String(s || '').toLowerCase();
  }

  function snapshotForTab(tabId) {
    let ck = null;
    let st = null;
    try {
      if (typeof CookieLoadAudit !== 'undefined' && CookieLoadAudit.snapshotForTab) {
        ck = CookieLoadAudit.snapshotForTab(tabId);
      }
    } catch (e) {}
    try {
      if (typeof PageStorageAudit !== 'undefined' && PageStorageAudit.snapshotForTab) {
        st = PageStorageAudit.snapshotForTab(tabId);
      }
    } catch (e) {}

    const empty = {
      disclaimer: DISCLAIMER,
      limitations: LIMITATIONS,
      overlapPersistentLocalStorage: [],
      overlapPersistentSessionStorage: [],
      overlapSessionCookieLocalStorage: [],
      multiChannelHint: false,
      multiChannelDetail: '',
    };

    if (!ck && !st) return empty;

    const persistentNames = new Set();
    const sessionCookieNames = new Set();
    const rows = (ck && ck.changesSample) || [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const n = norm(r.name);
      if (!n) continue;
      if (r.session) sessionCookieNames.add(n);
      else persistentNames.add(n);
    }

    const localKeys = new Set((st && st.localKeysTouched ? st.localKeysTouched : []).map(norm));
    const ssKeys = new Set((st && st.sessionKeysTouched ? st.sessionKeysTouched : []).map(norm));

    const overlapPL = [];
    persistentNames.forEach(function (n) {
      if (localKeys.has(n)) overlapPL.push(n);
    });
    overlapPL.sort();

    const overlapPS = [];
    persistentNames.forEach(function (n) {
      if (ssKeys.has(n)) overlapPS.push(n);
    });
    overlapPS.sort();

    const overlapSL = [];
    sessionCookieNames.forEach(function (n) {
      if (localKeys.has(n)) overlapSL.push(n);
    });
    overlapSL.sort();

    const persCkNew = Number(
      (ck && ck.byPersistence && ck.byPersistence.persistent && ck.byPersistence.persistent.new) || 0
    );
    const persCkCh = Number(
      (ck && ck.byPersistence && ck.byPersistence.persistent && ck.byPersistence.persistent.changed) ||
        0
    );
    const persCk = persCkNew + persCkCh;
    const lsKeys = Number((st && st.localSnapshotKeys) || 0) || 0;
    const idb = Number((st && st.idbOpen) || 0) || 0;
    const multiChannelHint = persCk >= 2 && lsKeys >= 4 && idb >= 1;
    const multiChannelDetail =
      'cookies persistentes (novo/alterado): ' +
      persCk +
      ' · chaves localStorage (snapshot): ' +
      lsKeys +
      ' · indexedDB.open: ' +
      idb;

    return {
      disclaimer: DISCLAIMER,
      limitations: LIMITATIONS,
      overlapPersistentLocalStorage: overlapPL,
      overlapPersistentSessionStorage: overlapPS,
      overlapSessionCookieLocalStorage: overlapSL,
      multiChannelHint: multiChannelHint,
      multiChannelDetail: multiChannelDetail,
    };
  }

  function onRuntimeMessage(message, sendResponse) {
    if (!message || message.type !== 'getSupercookieHeuristicState') return false;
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

  function init() {
    browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      return onRuntimeMessage(message, sendResponse);
    });
  }

  return { init, snapshotForTab };
}());

globalThis.SupercookieHeuristicAudit = SupercookieHeuristicAudit;
