(function () {
  var CH = '__piCyberStorage__';
  if (window.Storage && Storage.prototype.__piCyberStoragePatched) {
    return;
  }

  function post(detail) {
    try {
      window.postMessage({ channel: CH, detail: detail }, '*');
    } catch (e) {}
  }

  function measure(st) {
    var keys = 0;
    var bytes = 0;
    var i;
    var k;
    var v;
    try {
      for (i = 0; i < st.length; i++) {
        k = st.key(i);
        keys++;
        v = st.getItem(k) || '';
        bytes += String(k).length + String(v).length;
      }
    } catch (e) {}
    return { keys: keys, approxBytes: bytes };
  }

  function snapshot() {
    post({
      kind: 'snapshot',
      local: measure(window.localStorage),
      session: measure(window.sessionStorage),
    });
  }

  var proto = Storage.prototype;
  var oSet = proto.setItem;
  var oRemove = proto.removeItem;
  var oClear = proto.clear;

  proto.setItem = function (key, val) {
    var name = this === window.sessionStorage ? 'session' : 'local';
    post({
      kind: name,
      action: 'setItem',
      key: String(key),
      valueLen: String(val).length,
    });
    return oSet.apply(this, arguments);
  };

  proto.removeItem = function (key) {
    var name = this === window.sessionStorage ? 'session' : 'local';
    post({ kind: name, action: 'removeItem', key: String(key) });
    return oRemove.apply(this, arguments);
  };

  proto.clear = function () {
    var name = this === window.sessionStorage ? 'session' : 'local';
    post({ kind: name, action: 'clear' });
    return oClear.apply(this, arguments);
  };

  proto.__piCyberStoragePatched = true;

  if (window.indexedDB && typeof IDBFactory !== 'undefined' && IDBFactory.prototype) {
    if (!IDBFactory.prototype.__piCyberIdbPatched) {
      var oOpen = IDBFactory.prototype.open;
      IDBFactory.prototype.open = function (dbName, version) {
        post({ kind: 'idb', action: 'open', name: String(dbName) });
        return oOpen.apply(this, arguments);
      };
      IDBFactory.prototype.__piCyberIdbPatched = true;
    }
  }

  if (typeof window.setTimeout === 'function') {
    window.setTimeout(snapshot, 0);
  } else {
    snapshot();
  }
})();
