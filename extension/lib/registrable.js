'use strict';

(function () {
  const MULTI_PUBLIC_SUFFIXES = new Set(
    (
      'ac.cn ac.jp ac.nz ac.uk ad.jp ah.cn ar.com asn.au alt.za ' +
      'av.tr bbs.tr bel.tr bj.cn biz.tr br.com club.tw co.cr co.id co.il co.in co.jp ' +
      'co.kr co.nz co.uk co.ve co.za com.ar com.au com.br com.cn com.co com.cy com.ec ' +
      'com.eg com.hk com.mx com.my com.pe com.ph com.pk com.pl com.py com.ru com.sg ' +
      'com.tr com.tw com.ua com.uy com.ve com.vn cq.cn dr.tr edu.au edu.cn edu.hk ' +
      'edu.my edu.ph edu.pl edu.sg edu.tr edu.tw es.kr firm.in fj.cn game.tw gb.com ' +
      'gb.net gd.cn gen.in gen.tr geek.nz go.jp go.kr go.th gob.ar gob.mx gov.au gov.br ' +
      'gov.cn gov.hk gov.in gov.my gov.ph gov.sg gov.tr gov.tw gov.uk gov.za gr.jp ' +
      'gs.cn gx.cn gz.cn ha.cn hb.cn he.cn hi.cn hk.com hk.org hl.cn hn.cn hu.com ' +
      'id.au idn.sg idv.tw in.ua ind.in info.tr int.ar iwi.nz jl.cn js.cn jpn.com ' +
      'jx.cn kg.kr k12.tr kiwi.nz kr.com law.za lg.cn lg.jp lg.kr ln.cn ltd.uk maori.nz ' +
      'me.uk mil.ac mil.ar mil.br mil.co mil.kr mil.nz mil.ph mil.pl mil.tr mil.uk ' +
      'mil.za mo.cn ms.kr mx.tc ne.jp ne.kr net.au net.br net.cn net.co net.hk net.in ' +
      'net.jp net.kr net.my net.nz net.ph net.pl net.sg net.th net.tr net.tw net.uk ' +
      'net.za nic.in nic.za nm.cn no.com nom.co nom.za nor.br noreserve.jp ' +
      'nsw.edu.au nsw.gov.au ngo.za nhs.uk nm.cn or.at or.jp or.kr or.th org.au org.br ' +
      'org.cn org.hk org.in org.my org.nz org.ph org.pl org.sg org.tr org.tw org.uk ' +
      'org.za parliament.nz pe.kr per.sg plc.uk police.uk pol.tr pp.ru priv.at ' +
      'pro.br qld.edu.au qld.gov.au qh.cn re.kr res.in sa.com sc.cn sch.uk school.nz ' +
      'se.com se.net sn.cn or.za org.za tm.za web.za ' +
      'sh.cn sk.uk st.br store.ro tas.edu.au tas.gov.au tel.tr tm.za tur.br ' +
      'uk.com uk.net us.com uy.com vic.edu.au vic.gov.au web.ve web.za ' +
      'xj.cn xz.cn yn.cn za.com za.net za.org zj.cn ' +
      'github.io blogspot.com appspot.com'
    )
      .trim()
      .split(/\s+/)
  );

  function getRegistrableDomain(hostname) {
    if (!hostname || typeof hostname !== 'string') return '';
    const h = hostname.replace(/^\[+|\]+$/g, '').toLowerCase();
    if (!h || h === 'localhost') return h;
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) return h;
    if (h.includes(':')) return h;

    const labels = h.split('.').filter(Boolean);
    if (labels.length === 0) return '';
    if (labels.length === 1) return labels[0];

    let suffixLen = 1;
    const max = Math.min(labels.length, 12);
    for (let len = 2; len <= max; len++) {
      const suffix = labels.slice(-len).join('.');
      if (MULTI_PUBLIC_SUFFIXES.has(suffix)) suffixLen = len;
    }

    const take = suffixLen + 1;
    if (take > labels.length) return labels.join('.');
    return labels.slice(-take).join('.');
  }

  globalThis.getRegistrableDomain = getRegistrableDomain;
}());
