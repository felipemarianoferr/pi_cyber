// Capacidade de diferenciar rastreadores de primeira e de terceira parte;
'use strict';

const TrackerClassify = (function () {
  function registrable(host) {
    const h = String(host || '').toLowerCase();
    if (!h) return null;
    if (typeof getRegistrableDomain === 'function') return getRegistrableDomain(h) || h;
    return h;
  }

  function isListedTrackerHost(hostname) {
    try {
      if (typeof EasyListModule !== 'undefined' && typeof EasyListModule.isTrackerHost === 'function') {
        return EasyListModule.isTrackerHost(hostname);
      }
    } catch (e) {}
    return false;
  }

  function classifyEasyListTracker(requestHostname, pageRegistrable) {
    const reqHost = String(requestHostname || '').toLowerCase();
    const reqReg = registrable(reqHost);
    const pageReg = pageRegistrable ? String(pageRegistrable).toLowerCase() : null;

    const listed = isListedTrackerHost(reqHost);
    if (!listed) {
      return {
        listed: false,
        party: null,
        requestRegistrable: reqReg,
        pageRegistrable: pageReg,
      };
    }

    if (!pageReg) {
      return {
        listed: true,
        party: null,
        requestRegistrable: reqReg,
        pageRegistrable: null,
      };
    }

    const party = reqReg === pageReg ? 'first' : 'third';
    return {
      listed: true,
      party: party,
      requestRegistrable: reqReg,
      pageRegistrable: pageReg,
    };
  }

  return { classifyEasyListTracker, isListedTrackerHost, registrable };
}());

globalThis.TrackerClassify = TrackerClassify;
