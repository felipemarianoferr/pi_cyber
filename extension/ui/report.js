// Relatório na interface dos rastreadores bloqueados durante a navegação;
'use strict';

function renderBlockedReport(snapshot) {
  const root = document.getElementById('blocked-report');
  if (!root) return;

  let summary = document.getElementById('br-summary');
  let breakdown = document.getElementById('br-breakdown');
  let advTitle = document.getElementById('br-adv-title');
  let advList = document.getElementById('br-adv-lists');
  let hostsCaption = document.getElementById('br-hosts-caption');
  let list = document.getElementById('br-hosts');
  if (!summary) {
    summary = document.createElement('p');
    summary.id = 'br-summary';
    root.appendChild(summary);
  }
  if (!breakdown) {
    breakdown = document.createElement('p');
    breakdown.id = 'br-breakdown';
    breakdown.className = 'br-meta';
    root.appendChild(breakdown);
  }
  if (!advTitle) {
    advTitle = document.createElement('p');
    advTitle.id = 'br-adv-title';
    advTitle.className = 'br-sub';
    root.appendChild(advTitle);
  }
  if (!advList) {
    advList = document.createElement('ul');
    advList.id = 'br-adv-lists';
    root.appendChild(advList);
  }
  if (!hostsCaption) {
    hostsCaption = document.createElement('p');
    hostsCaption.id = 'br-hosts-caption';
    hostsCaption.className = 'br-sub';
    root.appendChild(hostsCaption);
  }
  if (!list) {
    list = document.createElement('ul');
    list.id = 'br-hosts';
    root.appendChild(list);
  }

  if (!snapshot) {
    summary.textContent = 'Sem dados de bloqueio nesta aba.';
    breakdown.textContent = '';
    advTitle.textContent = '';
    advList.replaceChildren();
    hostsCaption.textContent = '';
    list.replaceChildren();
    return;
  }

  const total = snapshot.totalBlocked ?? 0;
  summary.textContent =
    'Total bloqueado (aba ativa): ' +
    String(total) +
    (snapshot.truncated ? ' · lista de hosts truncada' : '') +
    (total === 0
      ? ' Ative o bloqueio nas opções e recarregue esta página para ver pedidos cancelados.'
      : '');

  const src = snapshot.bySource;
  if (src) {
    breakdown.textContent =
      'Por origem — EasyList (3ª parte): ' +
      String(src.easylistThird ?? 0) +
      ' · Lista rápida: ' +
      String(src.userQuick ?? 0) +
      ' · Listas avançadas: ' +
      String(src.userAdvanced ?? 0) +
      '.';
  } else {
    breakdown.textContent = '';
  }

  const advRows = snapshot.advancedByList || [];
  if (advRows.length) {
    advTitle.textContent =
      'Por lista nomeada (um pedido pode contar em mais do que uma lista, se o host estiver em várias):';
    advList.replaceChildren();
    for (let i = 0; i < advRows.length; i++) {
      const row = advRows[i];
      const li = document.createElement('li');
      li.textContent = String(row.count) + '× ' + String(row.name || 'Lista');
      advList.appendChild(li);
    }
  } else {
    advTitle.textContent = '';
    advList.replaceChildren();
  }

  const rows = snapshot.byHost || [];
  if (rows.length) {
    hostsCaption.textContent = 'Hosts mais bloqueados (nesta aba):';
  } else {
    hostsCaption.textContent = '';
  }

  list.replaceChildren();
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j];
    const li = document.createElement('li');
    li.textContent = String(row.count) + '× ' + row.host;
    list.appendChild(li);
  }
}
