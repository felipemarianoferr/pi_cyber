(function () {
  var CH = '__piCyberCanvas__';

  function post(method) {
    try {
      window.postMessage({ channel: CH, method: method }, '*');
    } catch (e) {}
  }

  if (typeof HTMLCanvasElement !== 'undefined' && HTMLCanvasElement.prototype) {
    if (!HTMLCanvasElement.prototype.__piCyberCanvasEl) {
      HTMLCanvasElement.prototype.__piCyberCanvasEl = true;
      var cep = HTMLCanvasElement.prototype;
      if (cep.toDataURL) {
        var td = cep.toDataURL;
        cep.toDataURL = function () {
          post('toDataURL');
          return td.apply(this, arguments);
        };
      }
      if (cep.toBlob) {
        var tb = cep.toBlob;
        cep.toBlob = function () {
          post('toBlob');
          return tb.apply(this, arguments);
        };
      }
    }
  }

  if (typeof CanvasRenderingContext2D !== 'undefined' && CanvasRenderingContext2D.prototype) {
    if (!CanvasRenderingContext2D.prototype.__piCyberCanvasCtx) {
      CanvasRenderingContext2D.prototype.__piCyberCanvasCtx = true;
      var ctxp = CanvasRenderingContext2D.prototype;
      if (ctxp.getImageData) {
        var gid = ctxp.getImageData;
        ctxp.getImageData = function () {
          post('getImageData');
          return gid.apply(this, arguments);
        };
      }
    }
  }
})();
