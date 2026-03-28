// Personalização avançada: criação e gestão de listas de bloqueio (Conceito A);
'use strict';

const ListsAdvancedModule = (function () {
  const STORAGE_KEY = 'advancedBlockListsV1';
  const SCHEMA_VERSION = 1;

  let lists = [];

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

  function normalizePayload(raw) {
    if (!raw || typeof raw !== 'object') return { version: SCHEMA_VERSION, lists: [] };
    const ver = Number(raw.version) || SCHEMA_VERSION;
    const arr = Array.isArray(raw.lists) ? raw.lists : [];
    const out = [];
    for (let i = 0; i < arr.length; i++) {
      const e = arr[i];
      if (!e || typeof e !== 'object') continue;
      const id = String(e.id || '').trim() || newId();
      const name = String(e.name || 'Lista').trim() || 'Lista';
      const text = typeof e.text === 'string' ? e.text : '';
      out.push({ id: id, name: name, text: text });
    }
    return { version: ver, lists: out };
  }

  function newId() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return 'l-' + String(Date.now()) + '-' + String(Math.random()).slice(2, 10);
  }

  function reloadFromStorage() {
    return browser.storage.local.get(STORAGE_KEY).then(function (obj) {
      const raw = obj[STORAGE_KEY];
      let parsed = null;
      if (typeof raw === 'string') {
        try {
          parsed = JSON.parse(raw);
        } catch (e) {
          parsed = null;
        }
      } else if (raw && typeof raw === 'object') {
        parsed = raw;
      }
      lists = normalizePayload(parsed).lists;
    });
  }

  function hostnameMatchesDomainSet(h, set) {
    if (!h) return false;
    if (set.has(h)) return true;
    const parts = h.split('.').filter(Boolean);
    for (let start = 0; start < parts.length; start++) {
      const candidate = parts.slice(start).join('.');
      if (candidate.indexOf('.') === -1) continue;
      if (set.has(candidate)) return true;
    }
    return false;
  }

  function getMatchingListNames(hostname) {
    const h = String(hostname || '').toLowerCase();
    if (!h) return [];
    const names = [];
    for (let i = 0; i < lists.length; i++) {
      const set = parseDomainsText(lists[i].text);
      if (hostnameMatchesDomainSet(h, set)) names.push(String(lists[i].name || 'Lista').trim() || 'Lista');
    }
    return names;
  }

  function getMergedDomainSet() {
    const s = new Set();
    for (let i = 0; i < lists.length; i++) {
      parseDomainsText(lists[i].text).forEach(function (d) {
        s.add(d);
      });
    }
    return s;
  }

  function getSnapshot() {
    return {
      version: SCHEMA_VERSION,
      lists: lists.map(function (x) {
        return { id: x.id, name: x.name, text: x.text };
      }),
    };
  }

  function saveSnapshot(snapshot) {
    const norm = normalizePayload(snapshot);
    lists = norm.lists;
    const toStore = { version: SCHEMA_VERSION, lists: lists };
    return browser.storage.local.set({ [STORAGE_KEY]: toStore });
  }

  function exportJsonString() {
    return JSON.stringify(getSnapshot(), null, 2);
  }

  function importJsonString(jsonStr) {
    const j = JSON.parse(jsonStr);
    const norm = normalizePayload(j);
    return saveSnapshot(norm);
  }

  function init() {
    return reloadFromStorage().catch(function () {
      lists = [];
    });
  }

  return {
    STORAGE_KEY,
    init,
    reloadFromStorage,
    getMatchingListNames,
    getMergedDomainSet,
    getSnapshot,
    saveSnapshot,
    exportJsonString,
    importJsonString,
    newId,
  };
}());

globalThis.ListsAdvancedModule = ListsAdvancedModule;
