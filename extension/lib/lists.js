// Personalização: listas de domínios a bloquear definidas pelo usuário;
'use strict';

const UserListsModule = (function () {
  const STORAGE_KEY = 'userBlockDomainsText';
  const ADVANCED_KEY =
    typeof ListsAdvancedModule !== 'undefined' && ListsAdvancedModule.STORAGE_KEY
      ? ListsAdvancedModule.STORAGE_KEY
      : 'advancedBlockListsV1';

  let domainSet = new Set();
  let quickDomainSet = new Set();

  function parseDomainsText(text) {
    const next = new Set();
    const lines = String(text || '').split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      let s = lines[i].trim().toLowerCase();
      if (!s || s.charAt(0) === '#') continue;
      s = s.split('#')[0].trim();
      if (!s) continue;
      s = s.replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
      if (!s || !/^[a-z0-9.-]+$/.test(s)) continue;
      next.add(s);
    }
    return next;
  }

  function reloadFromStorage() {
    const advReload =
      typeof ListsAdvancedModule !== 'undefined' && ListsAdvancedModule.reloadFromStorage
        ? ListsAdvancedModule.reloadFromStorage()
        : Promise.resolve();
    return advReload.then(function () {
      return browser.storage.local.get(STORAGE_KEY).then(function (obj) {
        quickDomainSet = parseDomainsText(obj[STORAGE_KEY]);
        domainSet = new Set(quickDomainSet);
        if (typeof ListsAdvancedModule !== 'undefined' && ListsAdvancedModule.getMergedDomainSet) {
          ListsAdvancedModule.getMergedDomainSet().forEach(function (d) {
            domainSet.add(d);
          });
        }
      });
    });
  }

  function isQuickListBlockedHostname(hostname) {
    const h = String(hostname || '').toLowerCase();
    if (!h) return false;
    if (quickDomainSet.has(h)) return true;
    const parts = h.split('.').filter(Boolean);
    for (let start = 0; start < parts.length; start++) {
      const candidate = parts.slice(start).join('.');
      if (candidate.indexOf('.') === -1) continue;
      if (quickDomainSet.has(candidate)) return true;
    }
    return false;
  }

  function isUserBlockedHostname(hostname) {
    const h = String(hostname || '').toLowerCase();
    if (!h) return false;
    if (domainSet.has(h)) return true;
    const parts = h.split('.').filter(Boolean);
    for (let start = 0; start < parts.length; start++) {
      const candidate = parts.slice(start).join('.');
      if (candidate.indexOf('.') === -1) continue;
      if (domainSet.has(candidate)) return true;
    }
    return false;
  }

  function getUserBlockCount() {
    return domainSet.size;
  }

  function init() {
    reloadFromStorage().catch(function () {
      domainSet = new Set();
      quickDomainSet = new Set();
    });
    browser.storage.onChanged.addListener(function (changes, area) {
      if (area !== 'local') return;
      if (
        Object.prototype.hasOwnProperty.call(changes, STORAGE_KEY) ||
        Object.prototype.hasOwnProperty.call(changes, ADVANCED_KEY)
      ) {
        reloadFromStorage().catch(function () {});
      }
    });
  }

  return {
    init,
    reloadFromStorage,
    isUserBlockedHostname,
    isQuickListBlockedHostname,
    getUserBlockCount,
  };
}());

globalThis.UserListsModule = UserListsModule;
