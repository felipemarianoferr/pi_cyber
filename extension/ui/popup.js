'use strict';

function renderThirdParty(snapshot) {
  const baseEl = document.getElementById('tp-base');
  const countEl = document.getElementById('tp-count');
  const hostsEl = document.getElementById('tp-hosts');
  if (!baseEl || !countEl || !hostsEl) return;

  if (!snapshot || !snapshot.pageRegistrable) {
    baseEl.textContent = 'Domínio base (registrável): —';
    countEl.textContent = 'Pedidos a terceiros: —';
    hostsEl.replaceChildren();
    const ezEl = document.getElementById('tp-easylist');
    const lfEl = document.getElementById('tp-listed-first');
    const ltEl = document.getElementById('tp-listed-third');
    if (ezEl) ezEl.textContent = '';
    if (lfEl) lfEl.replaceChildren();
    if (ltEl) ltEl.replaceChildren();
    return;
  }

  baseEl.textContent =
    'Domínio base (registrável): ' +
    snapshot.pageRegistrable +
    (snapshot.pageHostname ? ' · host: ' + snapshot.pageHostname : '');
  countEl.textContent =
    'Pedidos a terceiros: ' + String(snapshot.thirdPartyRequestCount ?? 0);
  hostsEl.replaceChildren();
  const hosts = snapshot.thirdPartyHosts || [];
  for (const h of hosts) {
    const li = document.createElement('li');
    li.textContent = h;
    hostsEl.appendChild(li);
  }

  const ezEl = document.getElementById('tp-easylist');
  const lfEl = document.getElementById('tp-listed-first');
  const ltEl = document.getElementById('tp-listed-third');
  if (ezEl) {
    ezEl.textContent =
      'EasyList: pedidos a hosts listados — 1ª parte: ' +
      String(snapshot.easyListFirstPartyHits ?? 0) +
      ' · 3ª parte: ' +
      String(snapshot.easyListThirdPartyHits ?? 0);
  }
  if (lfEl) {
    lfEl.replaceChildren();
    for (const h of snapshot.easyListListedFirstHosts || []) {
      const li = document.createElement('li');
      li.textContent = h;
      lfEl.appendChild(li);
    }
  }
  if (ltEl) {
    ltEl.replaceChildren();
    for (const h of snapshot.easyListListedThirdHosts || []) {
      const li = document.createElement('li');
      li.textContent = h;
      ltEl.appendChild(li);
    }
  }
}

function renderCookieLoad(snapshot) {
  const sumEl = document.getElementById('ck-summary');
  const absEl = document.getElementById('ck-absolute');
  const partyEl = document.getElementById('ck-party');
  const persistEl = document.getElementById('ck-persist');
  const sampleEl = document.getElementById('ck-sample');
  if (!sumEl || !partyEl || !persistEl || !sampleEl) return;

  if (!snapshot || !snapshot.pageRegistrable) {
    sumEl.textContent = 'Navegue numa página HTTP(S) e recarregue para ver o último carregamento.';
    if (absEl) absEl.textContent = '';
    partyEl.textContent = '';
    persistEl.textContent = '';
    sampleEl.replaceChildren();
    return;
  }

  sumEl.textContent =
    'Novos: ' +
    String(snapshot.newCount ?? 0) +
    ' · Alterados: ' +
    String(snapshot.changedCount ?? 0) +
    ' · Total (novo ou valor alterado): ' +
    String(snapshot.totalNewOrChanged ?? 0) +
    (snapshot.truncated ? ' (amostra truncada)' : '');

  if (absEl) {
    const abp = snapshot.absoluteByParty || { first: 0, third: 0 };
    const abe = snapshot.absoluteByPersistence || { session: 0, persistent: 0 };
    absEl.textContent =
      'Após o carregamento (totais visíveis para este URL na API de cookies): ' +
      String(snapshot.absoluteTotal ?? 0) +
      ' · 1ª parte: ' +
      String(abp.first ?? 0) +
      ' · 3ª parte: ' +
      String(abp.third ?? 0) +
      ' · sessão: ' +
      String(abe.session ?? 0) +
      ' · persistentes: ' +
      String(abe.persistent ?? 0);
  }

  const bp = snapshot.byParty || { first: {}, third: {} };
  partyEl.textContent =
    '1ª parte — novos: ' +
    String(bp.first.new ?? 0) +
    ', alterados: ' +
    String(bp.first.changed ?? 0) +
    ' · 3ª parte — novos: ' +
    String(bp.third.new ?? 0) +
    ', alterados: ' +
    String(bp.third.changed ?? 0);

  const pers = snapshot.byPersistence || { session: {}, persistent: {} };
  persistEl.textContent =
    'Sessão — novos: ' +
    String(pers.session.new ?? 0) +
    ', alterados: ' +
    String(pers.session.changed ?? 0) +
    ' · Persistentes — novos: ' +
    String(pers.persistent.new ?? 0) +
    ', alterados: ' +
    String(pers.persistent.changed ?? 0);

  sampleEl.replaceChildren();
  const rows = snapshot.changesSample || [];
  for (const ch of rows) {
    const li = document.createElement('li');
    li.textContent =
      (ch.kind === 'new' ? '[novo] ' : '[alterado] ') +
      ch.name +
      ' @ ' +
      ch.domain +
      ' · ' +
      (ch.party === 'first' ? '1ª' : '3ª') +
      ' · ' +
      (ch.session ? 'sessão' : 'persistente');
    sampleEl.appendChild(li);
  }
}

function renderSupercookieHeuristic(snapshot) {
  const discEl = document.getElementById('sc-disclaimer');
  const ovEl = document.getElementById('sc-overlaps');
  const mcEl = document.getElementById('sc-multichannel');
  const limEl = document.getElementById('sc-limitations');
  if (!discEl || !ovEl || !mcEl || !limEl) return;

  if (!snapshot) {
    discEl.textContent = '';
    ovEl.textContent = '';
    mcEl.textContent = '';
    limEl.textContent = '';
    return;
  }

  discEl.textContent = snapshot.disclaimer || '';
  const pl = snapshot.overlapPersistentLocalStorage || [];
  const ps = snapshot.overlapPersistentSessionStorage || [];
  const sl = snapshot.overlapSessionCookieLocalStorage || [];
  ovEl.textContent =
    'Mesmo nome: persistente ∩ localStorage: ' +
    (pl.length ? pl.join(', ') : '—') +
    ' · persistente ∩ sessionStorage: ' +
    (ps.length ? ps.join(', ') : '—') +
    ' · sessão ∩ localStorage: ' +
    (sl.length ? sl.join(', ') : '—');
  mcEl.textContent = snapshot.multiChannelHint
    ? 'Vários canais persistentes (indício): sim · ' + (snapshot.multiChannelDetail || '')
    : 'Vários canais persistentes (indício): não';
  limEl.textContent = snapshot.limitations || '';
}

function renderPageStorage(snapshot) {
  const snapEl = document.getElementById('st-snapshot');
  const opsEl = document.getElementById('st-ops');
  const idbEl = document.getElementById('st-idb');
  const keysEl = document.getElementById('st-keys');
  if (!snapEl || !opsEl || !idbEl || !keysEl) return;

  if (!snapshot) {
    snapEl.textContent = 'Sem dados ainda — abra ou recarregue uma página.';
    opsEl.textContent = '';
    idbEl.textContent = '';
    keysEl.replaceChildren();
    return;
  }

  snapEl.textContent =
    'localStorage — chaves: ' +
    String(snapshot.localSnapshotKeys ?? 0) +
    ', bytes ~: ' +
    String(snapshot.localSnapshotBytes ?? 0) +
    ' · sessionStorage — chaves: ' +
    String(snapshot.sessionSnapshotKeys ?? 0) +
    ', bytes ~: ' +
    String(snapshot.sessionSnapshotBytes ?? 0);

  opsEl.textContent =
    'localStorage — setItem: ' +
    String(snapshot.localSet ?? 0) +
    ', removeItem: ' +
    String(snapshot.localRemove ?? 0) +
    ', clear: ' +
    String(snapshot.localClear ?? 0) +
    ' · sessionStorage — setItem: ' +
    String(snapshot.sessionSet ?? 0) +
    ', removeItem: ' +
    String(snapshot.sessionRemove ?? 0) +
    ', clear: ' +
    String(snapshot.sessionClear ?? 0);

  const names = snapshot.idbNames || [];
  idbEl.textContent =
    'indexedDB.open: ' +
    String(snapshot.idbOpen ?? 0) +
    (names.length ? ' · bases: ' + names.join(', ') : '') +
    (snapshot.idbNamesTruncated ? ' …' : '');

  keysEl.replaceChildren();
  const lk = snapshot.localKeysTouched || [];
  const sk = snapshot.sessionKeysTouched || [];
  for (const k of lk) {
    const li = document.createElement('li');
    li.textContent = '[local] ' + k;
    keysEl.appendChild(li);
  }
  for (const k of sk) {
    const li = document.createElement('li');
    li.textContent = '[session] ' + k;
    keysEl.appendChild(li);
  }
}

function renderCookieSync(snapshot) {
  const discEl = document.getElementById('cs-disclaimer');
  const redEl = document.getElementById('cs-redirects');
  const tpEl = document.getElementById('cs-thirdparty');
  const refEl = document.getElementById('cs-referrer');
  const repEl = document.getElementById('cs-repeated');
  if (!discEl || !redEl || !tpEl || !refEl || !repEl) return;

  if (!snapshot) {
    discEl.textContent = '';
    redEl.textContent = 'Sem dados — carregue uma página HTTP(S).';
    tpEl.textContent = '';
    refEl.textContent = '';
    repEl.replaceChildren();
    return;
  }

  discEl.textContent = snapshot.disclaimer || '';
  redEl.textContent =
    'Redirecionamentos (indício): respostas 3xx no documento principal: ' +
    String(snapshot.mainFrame3xx ?? 0) +
    ' · marcas de redirect na navegação: ' +
    String(snapshot.navRedirectMarks ?? 0);

  tpEl.textContent =
    'Cabeçalhos Set-Cookie em respostas de terceiros (contagem): ' +
    String(snapshot.thirdPartySetCookieHeaders ?? 0);

  refEl.textContent =
    'Referrer de outro site (indício): ' + (snapshot.crossOriginReferrer ? 'sim' : 'não');

  repEl.replaceChildren();
  const rows = snapshot.repeatedCookieNamesAcrossThirdParties || [];
  for (const row of rows) {
    const li = document.createElement('li');
    li.textContent =
      row.name + ' → domínios registráveis terceiros: ' + (row.registrables || []).join(', ');
    repEl.appendChild(li);
  }
  if (snapshot.repeatedTruncated) {
    const li = document.createElement('li');
    li.textContent = '… lista truncada';
    repEl.appendChild(li);
  }
}

function renderHijackSignals(snapshot) {
  const discEl = document.getElementById('hj-disclaimer');
  const cntEl = document.getElementById('hj-counts');
  const sampEl = document.getElementById('hj-samples');
  if (!discEl || !cntEl || !sampEl) return;

  if (!snapshot) {
    discEl.textContent = '';
    cntEl.textContent = 'Sem dados — carregue uma página.';
    sampEl.replaceChildren();
    return;
  }

  discEl.textContent = snapshot.disclaimer || '';
  cntEl.textContent =
    'pushState: ' +
    String(snapshot.pushState ?? 0) +
    ' · replaceState: ' +
    String(snapshot.replaceState ?? 0) +
    ' · document.write: ' +
    String(snapshot.docWrite ?? 0) +
    ' · writeln: ' +
    String(snapshot.docWriteln ?? 0) +
    ' · window.open: ' +
    String(snapshot.windowOpen ?? 0) +
    ' · location.assign: ' +
    String(snapshot.locationAssign ?? 0) +
    ' · location.replace: ' +
    String(snapshot.locationReplace ?? 0) +
    ' · iframes adicionados: ' +
    String(snapshot.iframeAdded ?? 0);

  sampEl.replaceChildren();
  const rows = snapshot.samples || [];
  for (const line of rows) {
    const li = document.createElement('li');
    li.textContent = line;
    sampEl.appendChild(li);
  }
}

function renderCanvasFingerprint(snapshot) {
  const discEl = document.getElementById('cv-disclaimer');
  const cntEl = document.getElementById('cv-counts');
  const sampEl = document.getElementById('cv-samples');
  if (!discEl || !cntEl || !sampEl) return;

  if (!snapshot) {
    discEl.textContent = '';
    cntEl.textContent = 'Sem dados — carregue uma página.';
    sampEl.replaceChildren();
    return;
  }

  discEl.textContent = snapshot.disclaimer || '';
  cntEl.textContent =
    'toDataURL: ' +
    String(snapshot.toDataURL ?? 0) +
    ' · toBlob: ' +
    String(snapshot.toBlob ?? 0) +
    ' · getImageData: ' +
    String(snapshot.getImageData ?? 0) +
    ' · total: ' +
    String(snapshot.totalReads ?? 0);

  sampEl.replaceChildren();
  const rows = snapshot.samples || [];
  for (const line of rows) {
    const li = document.createElement('li');
    li.textContent = line;
    sampEl.appendChild(li);
  }
}

function renderPrivacyScore(privacy) {
  const methEl = document.getElementById('pr-method');
  const scoreEl = document.getElementById('pr-score');
  const penEl = document.getElementById('pr-penalties');
  if (!methEl || !scoreEl || !penEl) return;

  if (!privacy || privacy.score == null) {
    methEl.textContent = privacy && privacy.methodology ? privacy.methodology : 'Pontuação indisponível.';
    scoreEl.textContent = '';
    penEl.replaceChildren();
    return;
  }

  methEl.textContent = privacy.methodology || '';
  scoreEl.textContent =
    'Nota: ' +
    String(privacy.score) +
    ' / 100 · Classificação: ' +
    String(privacy.band || '—') +
    (privacy.totalPenalty != null ? ' · Penalização total: ' + String(privacy.totalPenalty) : '');

  penEl.replaceChildren();
  const rows = privacy.penalties || [];
  if (!rows.length) {
    const li = document.createElement('li');
    li.textContent = 'Nenhuma penalização aplicada neste agregado.';
    penEl.appendChild(li);
    return;
  }
  for (const row of rows) {
    const li = document.createElement('li');
    li.textContent =
      '−' + String(row.points) + ' · ' + row.label + (row.detail ? ' (' + row.detail + ')' : '');
    penEl.appendChild(li);
  }
}

function loadState() {
  Promise.all([
    browser.runtime.sendMessage({ type: 'getThirdPartyState' }),
    browser.runtime.sendMessage({ type: 'getCookieLoadState' }),
    browser.runtime.sendMessage({ type: 'getSupercookieHeuristicState' }),
    browser.runtime.sendMessage({ type: 'getPageStorageState' }),
    browser.runtime.sendMessage({ type: 'getCookieSyncState' }),
    browser.runtime.sendMessage({ type: 'getHijackSignalsState' }),
    browser.runtime.sendMessage({ type: 'getCanvasFingerprintState' }),
    browser.runtime.sendMessage({ type: 'getPrivacyScoreState' }),
    browser.runtime.sendMessage({ type: 'getBlockedReportState' }),
  ])
    .then(([tp, ck, sc, st, cs, hj, cv, pr, br]) => {
      if (tp && tp.ok && tp.snapshot) renderThirdParty(tp.snapshot);
      else renderThirdParty(null);
      if (ck && ck.ok && ck.snapshot) renderCookieLoad(ck.snapshot);
      else renderCookieLoad(null);
      if (sc && sc.ok && sc.snapshot) renderSupercookieHeuristic(sc.snapshot);
      else renderSupercookieHeuristic(null);
      if (st && st.ok && st.snapshot) renderPageStorage(st.snapshot);
      else renderPageStorage(null);
      if (cs && cs.ok && cs.snapshot) renderCookieSync(cs.snapshot);
      else renderCookieSync(null);
      if (hj && hj.ok && hj.snapshot) renderHijackSignals(hj.snapshot);
      else renderHijackSignals(null);
      if (cv && cv.ok && cv.snapshot) renderCanvasFingerprint(cv.snapshot);
      else renderCanvasFingerprint(null);
      if (pr && pr.ok && pr.privacy) renderPrivacyScore(pr.privacy);
      else renderPrivacyScore(null);
      if (typeof renderBlockedReport === 'function') {
        renderBlockedReport(br && br.ok ? br.snapshot : null);
      }

      const sumEl = document.getElementById('summary');
      if (sumEl) {
        sumEl.textContent =
          'Recarregue o popup após mudar de separador. Opções: about:addons → esta extensão → Preferências.';
      }
    })
    .catch(() => {
      renderThirdParty(null);
      renderCookieLoad(null);
      renderSupercookieHeuristic(null);
      renderPageStorage(null);
      renderCookieSync(null);
      renderHijackSignals(null);
      renderCanvasFingerprint(null);
      renderPrivacyScore(null);
      if (typeof renderBlockedReport === 'function') renderBlockedReport(null);
    });
}

document.addEventListener('DOMContentLoaded', loadState);
