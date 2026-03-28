// Pontuação de privacidade por metodologia documentada;
'use strict';

(function () {
  function clamp(n, lo, hi) {
    return Math.max(lo, Math.min(hi, n));
  }

  function computePrivacyScore(input) {
    const methodology =
      'Partimos de 100 (melhor). Cada dimensão aplica penalização com teto próprio, ' +
      'para evitar que um único sinal domine. Inclui indícios leves de supercookie (cruzamento cookie/storage). ' +
      'Pesos são heurísticos e calibráveis; não substituem análise manual nem políticas do navegador.';

    const penalties = [];
    let sum = 0;

    function penalize(label, points, detail) {
      const p = Math.max(0, points);
      if (p <= 0) return;
      penalties.push({ label, points: p, detail: detail || '' });
      sum += p;
    }

    const tp = input.thirdParty || {};
    const tpReq = Number(tp.thirdPartyRequestCount || 0) || 0;
    const tpHosts = Array.isArray(tp.thirdPartyHosts) ? tp.thirdPartyHosts.length : 0;
    penalize(
      'Rede: pedidos a domínios de terceira parte',
      clamp(Math.floor(tpReq / 3), 0, 22),
      String(tpReq) + ' pedidos'
    );
    penalize(
      'Rede: hosts terceiros distintos',
      clamp(tpHosts, 0, 14),
      String(tpHosts) + ' hosts'
    );

    const ck = input.cookies || {};
    const ckDelta = Number(ck.totalNewOrChanged || 0) || 0;
    penalize(
      'Cookies: novos ou alterados no último carregamento',
      clamp(Math.ceil(ckDelta * 0.9), 0, 18),
      String(ckDelta) + ' ocorrências'
    );
    const ckThird =
      Number((ck.byParty && ck.byParty.third && ck.byParty.third.new) || 0) +
      Number((ck.byParty && ck.byParty.third && ck.byParty.third.changed) || 0);
    penalize(
      'Cookies: parte terceira (novo/alterado)',
      clamp(Math.ceil(ckThird * 1.1), 0, 14),
      String(ckThird) + ' ocorrências'
    );

    const st = input.storage || {};
    const writes =
      Number(st.localSet || 0) +
      Number(st.sessionSet || 0) +
      Number(st.localRemove || 0) +
      Number(st.sessionRemove || 0) +
      Number(st.localClear || 0) +
      Number(st.sessionClear || 0);
    const idb = Number(st.idbOpen || 0) || 0;
    penalize(
      'Storage HTML5: operações observadas',
      clamp(Math.floor(writes / 2) + Math.min(6, idb), 0, 16),
      writes + ' ops · idb.open ' + idb
    );

    const sup = input.supercookie || {};
    const opl = Array.isArray(sup.overlapPersistentLocalStorage)
      ? sup.overlapPersistentLocalStorage.length
      : 0;
    if (opl > 0) {
      penalize(
        'Supercookie (indício): cookie persistente e mesma chave em localStorage',
        clamp(opl * 4, 0, 12),
        (sup.overlapPersistentLocalStorage || []).join(', ')
      );
    }
    const opss = Array.isArray(sup.overlapPersistentSessionStorage)
      ? sup.overlapPersistentSessionStorage.length
      : 0;
    if (opss > 0) {
      penalize(
        'Supercookie (indício): cookie persistente e mesma chave em sessionStorage',
        clamp(opss * 3, 0, 10),
        (sup.overlapPersistentSessionStorage || []).join(', ')
      );
    }
    const osl = Array.isArray(sup.overlapSessionCookieLocalStorage)
      ? sup.overlapSessionCookieLocalStorage.length
      : 0;
    if (osl > 0) {
      penalize(
        'Supercookie (indício): cookie de sessão e mesma chave em localStorage',
        clamp(osl * 2, 0, 8),
        (sup.overlapSessionCookieLocalStorage || []).join(', ')
      );
    }
    if (sup.multiChannelHint) {
      penalize(
        'Supercookie (indício): vários canais persistentes (cookie + LS + IDB)',
        5,
        sup.multiChannelDetail || ''
      );
    }

    const cs = input.cookieSync || {};
    const setCk = Number(cs.thirdPartySetCookieHeaders || 0) || 0;
    const rep = Array.isArray(cs.repeatedCookieNamesAcrossThirdParties)
      ? cs.repeatedCookieNamesAcrossThirdParties.length
      : 0;
    penalize(
      'Sincronismo (indício): Set-Cookie terceiros',
      clamp(Math.floor(setCk / 4), 0, 12),
      String(setCk) + ' cabeçalhos'
    );
    penalize(
      'Sincronismo (indício): mesmo nome em vários terceiros',
      clamp(rep * 3, 0, 12),
      String(rep) + ' nomes'
    );
    if (cs.crossOriginReferrer) penalize('Sincronismo (indício): referrer cross-site', 4, 'sim');

    const hj = input.hijack || {};
    const hijackRaw =
      Number(hj.docWrite || 0) * 3 +
      Number(hj.docWriteln || 0) * 3 +
      Number(hj.windowOpen || 0) * 2 +
      Number(hj.locationAssign || 0) * 2 +
      Number(hj.locationReplace || 0) * 2 +
      Number(hj.iframeAdded || 0) +
      Number(hj.pushState || 0) +
      Number(hj.replaceState || 0);
    penalize(
      'Hijacking/hooks (indício): atividade suspeita agregada',
      clamp(Math.floor(hijackRaw / 2), 0, 18),
      'peso combinado ' + hijackRaw
    );

    const cv = input.canvas || {};
    const canvasReads = Number(cv.totalReads != null ? cv.totalReads : 0) || 0;
    const c =
      Number(cv.toDataURL || 0) + Number(cv.toBlob || 0) + Number(cv.getImageData || 0);
    const canvasTotal = canvasReads || c;
    penalize(
      'Canvas: leituras que podem fingerprintar',
      clamp(Math.floor(canvasTotal * 1.2), 0, 20),
      String(canvasTotal) + ' chamadas'
    );

    const totalPenalty = clamp(sum, 0, 92);
    const score = clamp(Math.round(100 - totalPenalty), 0, 100);
    let band = 'frágil';
    if (score >= 78) band = 'favorável';
    else if (score >= 55) band = 'médio';

    return {
      score,
      band,
      methodology,
      penalties,
      totalPenalty,
    };
  }

  globalThis.computePrivacyScore = computePrivacyScore;
}());
