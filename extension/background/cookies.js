// Cookies e supercookies no carregamento, primeira e terceira parte, sessão e navegação;
'use strict';

const CookieLoadAudit = (function () {
  const pending = new Map();
  const reportByTab = new Map();

  function cookieKey(c) {
    const dom = (c.domain || '').replace(/^\./, '').toLowerCase();
    const path = c.path || '/';
    return c.name + '|' + dom + '|' + path;
  }

  function mapFromCookieList(list) {
    const m = new Map();
    for (const c of list) {
      m.set(cookieKey(c), { value: c.value, raw: c });
    }
    return m;
  }

  function classify(cookie, pageRegistrable) {
    const dom = (cookie.domain || '').replace(/^\./, '').toLowerCase();
    const cookieReg =
      typeof getRegistrableDomain === 'function' ? getRegistrableDomain(dom) : dom;
    const party = cookieReg === pageRegistrable ? 'first' : 'third';
    const persistence = cookie.session ? 'session' : 'persistent';
    return { party, persistence, cookieReg: cookieReg || dom };
  }

  function summarizeChange(kind, cookie, pageRegistrable) {
    const { party, persistence, cookieReg } = classify(cookie, pageRegistrable);
    return {
      kind,
      name: cookie.name,
      domain: (cookie.domain || '').replace(/^\./, '').toLowerCase(),
      cookieRegistrable: cookieReg,
      party,
      persistence,
      session: !!cookie.session,
    };
  }

  function onMainFrameBefore(details) {
    if (details.tabId < 0) return;
    if (!/^https?:/i.test(details.url)) return;
    const tabId = details.tabId;
    const startUrl = details.url;
    pending.set(tabId, { startUrl, beforeMap: null });
    browser.cookies
      .getAll({ url: startUrl })
      .then((list) => {
        const cur = pending.get(tabId);
        if (!cur || cur.startUrl !== startUrl) return;
        cur.beforeMap = mapFromCookieList(list);
      })
      .catch(() => {});
  }

  function finalizeDiff(tabId, finalUrl) {
    let tries = 0;
    function attempt() {
      tries += 1;
      const p = pending.get(tabId);
      if (!p) return;
      if (!p.beforeMap) {
        if (tries < 30) {
          setTimeout(attempt, 40);
        } else {
          pending.delete(tabId);
        }
        return;
      }
      browser.cookies
        .getAll({ url: finalUrl })
        .then((afterList) => {
          if (pending.get(tabId) !== p) return;
          const afterMap = mapFromCookieList(afterList);
          let pageHost;
          let pageRegistrable;
          try {
            pageHost = new URL(finalUrl).hostname.toLowerCase();
            pageRegistrable =
              typeof getRegistrableDomain === 'function'
                ? getRegistrableDomain(pageHost)
                : pageHost;
          } catch (e) {
            pending.delete(tabId);
            return;
          }

          const changes = [];
          for (const [key, afterEntry] of afterMap) {
            const beforeEntry = p.beforeMap.get(key);
            if (!beforeEntry) {
              changes.push(summarizeChange('new', afterEntry.raw, pageRegistrable));
            } else if (beforeEntry.value !== afterEntry.value) {
              changes.push(summarizeChange('changed', afterEntry.raw, pageRegistrable));
            }
          }

          let newCount = 0;
          let changedCount = 0;
          const byParty = {
            first: { new: 0, changed: 0 },
            third: { new: 0, changed: 0 },
          };
          const byPersistence = {
            session: { new: 0, changed: 0 },
            persistent: { new: 0, changed: 0 },
          };

          for (const ch of changes) {
            if (ch.kind === 'new') newCount += 1;
            else changedCount += 1;
            const pk = ch.party === 'first' ? 'first' : 'third';
            if (ch.kind === 'new') byParty[pk].new += 1;
            else byParty[pk].changed += 1;
            const pers = ch.persistence === 'session' ? 'session' : 'persistent';
            if (ch.kind === 'new') byPersistence[pers].new += 1;
            else byPersistence[pers].changed += 1;
          }

          let absoluteTotal = 0;
          const absoluteByParty = { first: 0, third: 0 };
          const absoluteByPersistence = { session: 0, persistent: 0 };
          for (const cookie of afterList) {
            absoluteTotal += 1;
            const { party, persistence } = classify(cookie, pageRegistrable);
            if (party === 'first') absoluteByParty.first += 1;
            else absoluteByParty.third += 1;
            if (persistence === 'session') absoluteByPersistence.session += 1;
            else absoluteByPersistence.persistent += 1;
          }

          const maxList = 60;
          reportByTab.set(tabId, {
            finalUrl,
            pageRegistrable,
            pageHostname: pageHost,
            newCount,
            changedCount,
            totalNewOrChanged: changes.length,
            byParty,
            byPersistence,
            absoluteTotal,
            absoluteByParty,
            absoluteByPersistence,
            changesSample: changes.slice(0, maxList),
            truncated: changes.length > maxList,
          });
          pending.delete(tabId);
        })
        .catch(() => {
          pending.delete(tabId);
        });
    }
    attempt();
  }

  function onNavCompleted(details) {
    if (details.frameId !== 0) return;
    if (!/^https?:/i.test(details.url)) {
      pending.delete(details.tabId);
      return;
    }
    finalizeDiff(details.tabId, details.url);
  }

  function forgetTab(tabId) {
    pending.delete(tabId);
    reportByTab.delete(tabId);
  }

  function snapshotForTab(tabId) {
    return reportByTab.get(tabId) || null;
  }

  function init() {
    browser.webRequest.onBeforeRequest.addListener(
      onMainFrameBefore,
      { urls: ['<all_urls>'], types: ['main_frame'] },
      []
    );
    browser.webNavigation.onCompleted.addListener(onNavCompleted);
    browser.tabs.onRemoved.addListener(forgetTab);
    browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message && message.type === 'getCookieLoadState') {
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
    });
  }

  return { init, forgetTab, snapshotForTab };
}());

globalThis.CookieLoadAudit = CookieLoadAudit;
