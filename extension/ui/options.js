// Interface simples para configurar listas e opções da extensão;
'use strict';

const KEY_BLOCK = 'blockingEnabled';
const KEY_USER = 'userBlockDomainsText';

function formatMeta(meta) {
  if (!meta) return 'Estado da EasyList indisponível.';
  const when =
    meta.lastLoadAt && typeof meta.lastLoadAt === 'number'
      ? new Date(meta.lastLoadAt).toLocaleString()
      : '—';
  let s =
    'Fonte: ' +
    (meta.url || '—') +
    ' · Domínios extraídos: ' +
    String(meta.domainRuleCount != null ? meta.domainRuleCount : '—') +
    ' · Última carga: ' +
    when;
  if (meta.loadError) s += ' · Último erro: ' + meta.loadError;
  return s;
}

function showEasyListMeta() {
  const el = document.getElementById('easylist-meta');
  if (!el) return;
  el.textContent = 'A carregar…';
  browser.runtime
    .sendMessage({ type: 'getEasyListMeta' })
    .then(function (res) {
      if (res && res.ok && res.meta) el.textContent = formatMeta(res.meta);
      else el.textContent = 'Não foi possível ler a EasyList.';
    })
    .catch(function () {
      el.textContent = 'Não foi possível ler a EasyList.';
    });
}

function collectAdvancedFromDom() {
  const root = document.getElementById('advanced-lists-root');
  if (!root) return { version: 1, lists: [] };
  const wraps = root.querySelectorAll('.advanced-item');
  const lists = [];
  for (let i = 0; i < wraps.length; i++) {
    const wrap = wraps[i];
    const idEl = wrap.querySelector('.adv-id');
    const nameEl = wrap.querySelector('.adv-name');
    const textEl = wrap.querySelector('.adv-text');
    let id = idEl ? String(idEl.value || '').trim() : '';
    if (!id && typeof ListsAdvancedModule !== 'undefined' && ListsAdvancedModule.newId) {
      id = ListsAdvancedModule.newId();
    }
    lists.push({
      id: id || 'l-' + String(Date.now()) + '-' + i,
      name: nameEl ? nameEl.value : 'Lista',
      text: textEl ? textEl.value : '',
    });
  }
  return { version: 1, lists: lists };
}

function updateAdvancedEmptyVisibility() {
  const root = document.getElementById('advanced-lists-root');
  const empty = document.getElementById('advanced-empty');
  if (!root || !empty) return;
  const n = root.querySelectorAll('.advanced-item').length;
  empty.hidden = n > 0;
}

function renderAdvancedLists(snapshot) {
  const root = document.getElementById('advanced-lists-root');
  if (!root) return;
  root.textContent = '';
  const lists = snapshot && Array.isArray(snapshot.lists) ? snapshot.lists : [];
  for (let i = 0; i < lists.length; i++) {
    const e = lists[i];
    const id = String(e.id || '').trim() || (ListsAdvancedModule && ListsAdvancedModule.newId ? ListsAdvancedModule.newId() : 'l-' + Date.now());
    const name = String(e.name != null ? e.name : 'Lista');
    const text = typeof e.text === 'string' ? e.text : '';

    const fieldset = document.createElement('fieldset');
    fieldset.className = 'advanced-item';
    const leg = document.createElement('legend');
    leg.textContent = 'Lista ' + String(i + 1);
    fieldset.appendChild(leg);

    const head = document.createElement('div');
    head.className = 'advanced-item-head';

    const idInput = document.createElement('input');
    idInput.type = 'hidden';
    idInput.className = 'adv-id';
    idInput.value = id;
    fieldset.appendChild(idInput);

    const nameLabel = document.createElement('label');
    nameLabel.textContent = 'Nome';
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'adv-name';
    nameInput.value = name;
    nameLabel.appendChild(nameInput);
    head.appendChild(nameLabel);

    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'btn-remove';
    rm.textContent = 'Remover lista';
    rm.addEventListener('click', function () {
      fieldset.remove();
      updateAdvancedEmptyVisibility();
    });
    head.appendChild(rm);

    fieldset.appendChild(head);

    const textId = 'adv-text-' + i + '-' + String(Math.random()).slice(2, 8);
    const taLabel = document.createElement('label');
    taLabel.className = 'sr-only';
    taLabel.setAttribute('for', textId);
    taLabel.textContent = 'Domínios';
    const ta = document.createElement('textarea');
    ta.id = textId;
    ta.className = 'adv-text';
    ta.rows = 8;
    ta.spellcheck = false;
    ta.value = text;
    fieldset.appendChild(taLabel);
    fieldset.appendChild(ta);

    root.appendChild(fieldset);
  }
  updateAdvancedEmptyVisibility();
}

function load() {
  return ListsAdvancedModule.reloadFromStorage()
    .catch(function () {})
    .then(function () {
      renderAdvancedLists(ListsAdvancedModule.getSnapshot());
      return browser.storage.local.get([KEY_BLOCK, KEY_USER]);
    })
    .then(function (obj) {
      const cb = document.getElementById('blocking-enabled');
      const ta = document.getElementById('user-block-domains');
      if (cb) cb.checked = obj[KEY_BLOCK] !== false;
      if (ta) ta.value = obj[KEY_USER] || '';
    });
}

function save() {
  const cb = document.getElementById('blocking-enabled');
  const ta = document.getElementById('user-block-domains');
  const st = document.getElementById('save-status');
  const advSt = document.getElementById('advanced-status');
  const payload = {};
  payload[KEY_BLOCK] = cb ? cb.checked : true;
  payload[KEY_USER] = ta ? ta.value : '';
  const snap = collectAdvancedFromDom();
  return ListsAdvancedModule.saveSnapshot(snap)
    .then(function () {
      return browser.storage.local.set(payload);
    })
    .then(function () {
      if (st) st.textContent = 'Guardado.';
      if (advSt) advSt.textContent = '';
      setTimeout(function () {
        if (st) st.textContent = '';
      }, 2500);
    });
}

function refreshEasyListUi() {
  const st = document.getElementById('refresh-status');
  if (st) st.textContent = 'A atualizar…';
  browser.runtime
    .sendMessage({ type: 'refreshEasyListNow' })
    .then(function (res) {
      if (st) st.textContent = res && res.ok ? 'Lista atualizada.' : 'Atualizado com aviso.';
      setTimeout(function () {
        if (st) st.textContent = '';
      }, 2500);
      showEasyListMeta();
    })
    .catch(function () {
      if (st) st.textContent = 'Falha ao atualizar.';
      showEasyListMeta();
    });
}

function exportAdvancedJson() {
  const snap = collectAdvancedFromDom();
  const text = JSON.stringify(snap, null, 2);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }));
  a.download = 'advanced-block-lists.json';
  a.click();
  URL.revokeObjectURL(a.href);
  const advSt = document.getElementById('advanced-status');
  if (advSt) {
    advSt.textContent = 'Exportação iniciada.';
    setTimeout(function () {
      advSt.textContent = '';
    }, 2000);
  }
}

function runImportFile(file) {
  const advSt = document.getElementById('advanced-status');
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function () {
    const text = String(reader.result || '');
    try {
      ListsAdvancedModule.importJsonString(text)
        .then(function () {
          renderAdvancedLists(ListsAdvancedModule.getSnapshot());
          if (advSt) advSt.textContent = 'Importado e guardado no armazenamento.';
          setTimeout(function () {
            if (advSt) advSt.textContent = '';
          }, 3000);
        })
        .catch(function () {
          if (advSt) advSt.textContent = 'Erro ao guardar listas importadas.';
        });
    } catch (err) {
      if (advSt) advSt.textContent = 'JSON inválido.';
    }
  };
  reader.onerror = function () {
    if (advSt) advSt.textContent = 'Não foi possível ler o ficheiro.';
  };
  reader.readAsText(file, 'UTF-8');
}

document.addEventListener('DOMContentLoaded', function () {
  load().catch(function () {});
  showEasyListMeta();

  const btn = document.getElementById('save-options');
  if (btn) btn.addEventListener('click', function () { save().catch(function () {}); });

  const ref = document.getElementById('refresh-easylist');
  if (ref) ref.addEventListener('click', function () { refreshEasyListUi(); });

  const addBtn = document.getElementById('advanced-add');
  if (addBtn) {
    addBtn.addEventListener('click', function () {
      const snap = collectAdvancedFromDom();
      const nid = ListsAdvancedModule.newId();
      snap.lists.push({ id: nid, name: 'Nova lista', text: '' });
      renderAdvancedLists(snap);
      const advSt = document.getElementById('advanced-status');
      if (advSt) advSt.textContent = '';
    });
  }

  const exBtn = document.getElementById('advanced-export');
  if (exBtn) exBtn.addEventListener('click', function () { exportAdvancedJson(); });

  const fileInput = document.getElementById('advanced-import-file');
  const importBtn = document.getElementById('advanced-import-btn');
  if (importBtn && fileInput) {
    importBtn.addEventListener('click', function () {
      fileInput.value = '';
      fileInput.click();
    });
    fileInput.addEventListener('change', function () {
      const f = fileInput.files && fileInput.files[0];
      runImportFile(f);
    });
  }
});
