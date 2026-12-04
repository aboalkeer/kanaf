/* كَنَف — بوابة المنصات (نموذج تجريبي تفاعلي)
   كل البيانات وهمية وتعيش في المتصفح فقط. لا يتم أي دفع أو إصدار فعلي. */

const ORG = { name: 'تيكت سو', letter: 'ت', kind: 'منصة تذاكر وفعاليات' };
const TICKET = 700;                       // قيمة الحجز في المعاينة (تذكرتان)
const EVENT = { name: 'معرض ملهم', meta: 'تذكرتان · 14 ديسمبر · الرياض' };

/* شركات التأمين: هي من تحدد السعر ومدة الصرف، وكَنَف لا تسعّر */
const INSURERS = {
  mg: { name: 'ميدغلف', short: 'ميدغلف', sub: 'شركة تأمين مرخّصة', logo: 'assets/medgulf.png', rate: 2.9, hours: 4, speed: '4 ساعات', color: '#0B2B23' },
  b:  { name: 'شركة تأمين «ب»', short: '«ب»', sub: 'مرخّصة · تأمين عام', letter: 'ب', rate: 3.4, hours: 24, speed: '24 ساعة', color: '#3DDC84' }
};
const RULES = [
  { id: 'price', t: 'أفضل سعر للزائر', s: 'أقل قسط بين الشركات المفعّلة' },
  { id: 'speed', t: 'أسرع تعويض', s: 'الشركة الأقصر في مدة الصرف' },
  { id: 'split', t: 'توزيع متوازن', s: 'تقسيم الوثائق بين الشركات' }
];
const REASONS = [
  { id: 'sick', t: 'مرض قبل الحضور', doc: 'التقرير الطبي' },
  { id: 'injury', t: 'إصابة', doc: 'التقرير الطبي' },
  { id: 'death', t: 'وفاة قريب', doc: 'شهادة الوفاة' }
];
const COLORS = ['#FF2D78', '#6C4CF1', '#0E7C86', '#F28C28'];
const PERIODS = { 7: 'آخر 7 أيام', 30: 'آخر 30 يومًا', 90: 'آخر 90 يومًا' };
const PERIOD_X = { 7: 0.23, 30: 1, 90: 2.9 };

const state = {
  page: 'overview',
  pvOpen: window.innerWidth >= 1280,
  pvTab: 'buy', buyStep: 'checkout', claimStep: 'form',
  tier: 'basic', color: '#FF2D78', on: { mg: true, b: false }, rule: 'price',
  period: 30, env: 'test', menu: null,
  hooks: { 'policy.issued': true, 'claim.paid': true, 'inventory.released': true },
  log: [],
  products: [
    { id: 'basic', name: 'أساسي', cover: 'تعذّر الحضور: مرض، إصابة، وفاة قريب، رفض التأشيرة', factor: 1, by: null },
    { id: 'full', name: 'شامل', cover: 'الأساسي + تكاليف السفر المرتبطة بالفعالية', factor: 1.65, by: null }
  ],
  policies: [
    { id: 'KN-48120', booking: 'تذكرتا معرض · ملهم', tier: 'شامل', prem: 35, ins: 'mg', status: 'ok' },
    { id: 'KN-48119', booking: 'حفل · الرياض', tier: 'أساسي', prem: 27, ins: 'b', status: 'ok' },
    { id: 'KN-48102', booking: 'مهرجان · العُلا', tier: 'أساسي', prem: 18, ins: 'mg', status: 'paid' }
  ],
  claims: [
    { id: 'KN-48102', who: 'سارة م.', reason: 'مرض قبل الحضور', ev: 'تذكرتا معرض ملهم', amt: 700, ins: 'mg', status: 'paid', step: 6, hrs: 3 },
    { id: 'KN-47988', who: 'خالد ع.', reason: 'رفض التأشيرة', ev: 'حفل الرياض', amt: 900, ins: 'mg', status: 'paid', step: 6, hrs: 4 },
    { id: 'KN-47960', who: 'ليلى ح.', reason: 'وفاة قريب', ev: 'مهرجان العُلا', amt: 1200, ins: 'b', status: 'chk', step: 2 },
    { id: 'KN-47911', who: 'عمر ك.', reason: 'إصابة قبل الحضور', ev: 'معرض ملهم', amt: 350, ins: 'mg', status: 'doc', step: 1 }
  ],
  sel: 'KN-48102',
  live: { rev: 0, pol: 0, mg: 0, b: 0, claims: 0, resold: 0, resoldVal: 0, week: 0 },
  mine: null,            // آخر حجز محمي للزائر في المعاينة
  reason: 'sick', file: null, claimErr: false, seq: 48121, split: 0,
  tour: { open: false, done: new Set() }
};

/* ---------- أدوات ---------- */
const $ = (s, r = document) => r.querySelector(s);
const fmt = n => Math.round(n).toLocaleString('en-US');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400);
}
function now() { const d = new Date(); return d.toTimeString().slice(0, 8); }
function emit(ev, data) {
  if (!state.hooks[ev]) return;
  state.log.unshift({ tm: now(), ev, data });
  state.log = state.log.slice(0, 12);
}
function markTour(id) { if (!state.tour.done.has(id)) { state.tour.done.add(id); renderTour(); } }

/* محاكاة لواجهة كَنَف: تختار الشركة حسب قاعدة التوجيه، وتأخذ السعر منها */
const kanafApi = {
  route() {
    const act = Object.keys(INSURERS).filter(k => state.on[k]);
    if (!act.length) return null;
    if (act.length === 1) return act[0];
    if (state.rule === 'price') return act.sort((a, b) => INSURERS[a].rate - INSURERS[b].rate)[0];
    if (state.rule === 'speed') return act.sort((a, b) => INSURERS[a].hours - INSURERS[b].hours)[0];
    return act[state.split % act.length];
  },
  quote(product, ins) {
    if (!ins || product.factor == null) return null;
    return Math.ceil(TICKET * INSURERS[ins].rate * product.factor / 100);
  }
};
const offerable = () => state.products.filter(p => p.factor != null);

/* ---------- أيقونات ---------- */
const I = {
  grid: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
  shield: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/></svg>',
  loop: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/></svg>',
  code: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 7L4 12l5 5M15 7l5 5-5 5"/></svg>',
  phone: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M11 18h2"/></svg>',
  flag: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 21V4h11l-2 4 2 4H5"/></svg>',
  chev: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9CC0B1" stroke-width="2" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
  x: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="3" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
  pshield: c => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.2" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>`,
  bigok: '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#0B6B62" stroke-width="2.6" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>'
};
const PAGES = [
  { id: 'overview', t: 'نظرة عامة', i: I.grid },
  { id: 'insurers', t: 'شركات التأمين والمنتجات', i: I.shield },
  { id: 'claims', t: 'المطالبات والاسترداد', i: I.loop },
  { id: 'connect', t: 'الربط والـ API', i: I.code }
];

/* ---------- الشريط الجانبي ---------- */
function renderSide() {
  $('#side').innerHTML = `
    <div class="brand"><img src="assets/logo-light.svg" alt="شعار كنف"><div><b>كَنَف</b><small>بوابة المنصات</small></div></div>
    <div class="org">
      <button class="org-btn" data-act="menu" data-v="org" aria-haspopup="true">
        <span class="av" style="background:${state.color}">${ORG.letter}</span>
        <span class="org-txt"><b>${ORG.name}</b><small>${ORG.kind}</small></span>${I.chev}
      </button>
      ${state.menu === 'org' ? `<div class="menu">
        <button data-act="menu" data-v=""><span class="av" style="background:${state.color};width:28px;height:28px;font-size:13px">${ORG.letter}</span>${ORG.name}<span class="ck">✓</span></button>
        <button data-act="newOrg">+ ربط منصة أخرى</button></div>` : ''}
    </div>
    <nav class="nav">${PAGES.map(p => `<button class="${state.page === p.id ? 'on' : ''}" data-act="go" data-v="${p.id}" title="${p.t}">${p.i}<span class="lbl">${p.t}</span></button>`).join('')}</nav>
    <div class="side-foot">
      <button class="tour-open" data-act="tour" title="الجولة السريعة">${I.flag}<span class="lbl">الجولة السريعة</span></button>
      <div class="note">الخطر تتحمّله شركات تأمين مرخّصة. كَنَف وسيط رقمي، والمنصة نقطة بيع.</div>
    </div>`;
}

function header(t, sub, right) {
  return `<header class="hd"><div><h1>${t}</h1><p>${sub}</p></div><div class="hd-act">${right}
    <button class="btn pv-t ${state.pvOpen ? 'on' : ''}" data-act="pv">${I.phone}معاينة الزائر</button></div></header>`;
}

/* ---------- نظرة عامة ---------- */
function pageOverview() {
  const x = PERIOD_X[state.period], L = state.live;
  const rev = 86640 * x + L.rev, pol = 4812 * x + L.pol;
  const mg = 3272 * x + L.mg, b = 1540 * x + L.b, tot = mg + b;
  const pm = Math.round(mg / tot * 100), pb = 100 - pm;
  const resold = Math.round(31 * x) + L.resold, paid = Math.round(37 * x) + L.claims;
  const weeks = [14200, 15800, 17100, 16000, 18300, 24180 + L.week];
  const mx = Math.max(...weeks);
  return header('نظرة عامة', `أداء «احمِ حجزك» داخل منصة ${ORG.name}`, `
      <span class="chip live">● مباشر</span>
      <div class="dd"><button class="btn" data-act="menu" data-v="period">${PERIODS[state.period]} ▾</button>
        ${state.menu === 'period' ? `<div class="menu">${Object.keys(PERIODS).map(k => `<button data-act="period" data-v="${k}">${PERIODS[k]}${+k === state.period ? '<span class="ck">✓</span>' : ''}</button>`).join('')}</div>` : ''}</div>
      <button class="btn dark" data-act="newProduct">+ منتج جديد</button>`) + `
    <section class="kpis">
      <div class="card kpi dk"><div class="l">الإيراد الجديد للمنصة</div><div class="v num">${fmt(rev)} <small>ر.س</small></div><div class="s">▲ 12% عن الفترة السابقة</div></div>
      <div class="card kpi"><div class="l">وثائق صادرة</div><div class="v num">${fmt(pol)}</div><div class="s" style="color:#0B6B62">▲ 9%</div></div>
      <div class="card kpi"><div class="l">نسبة الإقبال عند الدفع</div><div class="v num">18.4%</div><div class="bar"><i style="width:18.4%"></i></div></div>
      <div class="card kpi"><div class="l">تذاكر عادت للبيع</div><div class="v num">${fmt(resold)}</div><div class="s">من ${fmt(paid)} مطالبة مدفوعة</div></div>
    </section>
    <section class="row">
      <div class="card" style="flex:1.6 1 360px">
        <div style="display:flex;justify-content:space-between"><h2>الإيراد الأسبوعي من الحماية</h2><small style="color:var(--muted)">ر.س</small></div>
        <div class="chart">${weeks.map((w, i) => `<div class="c ${i === 5 ? 'now' : ''}">${i === 5 ? `<b class="num">${fmt(w)}</b>` : ''}<i style="height:${w / mx * 100}%"></i></div>`).join('')}</div>
        <div class="chart-x">${['أ1', 'أ2', 'أ3', 'أ4', 'أ5', 'هذا الأسبوع'].map(s => `<span>${s}</span>`).join('')}</div>
      </div>
      <div class="card" style="flex:1 1 280px;display:flex;flex-direction:column">
        <h2>توزيع الوثائق على الشركات</h2>
        <div class="dist"><i style="width:${pm}%;background:#0B2B23"></i><i style="width:${pb}%;background:#3DDC84"></i></div>
        <div class="leg" style="--c:#0B2B23"><span>ميدغلف</span><b class="num">${pm}%</b></div>
        <div class="leg" style="--c:#3DDC84"><span>شركة تأمين «ب»</span><b class="num">${pb}%</b></div>
        <div class="hint" style="margin-top:auto">كَنَف توجّه كل حجز حسب قاعدة التوجيه: <b>${RULES.find(r => r.id === state.rule).t}</b>. <button class="link" data-act="go" data-v="insurers">تغيير</button></div>
      </div>
    </section>
    <section class="card">
      <div style="display:flex;justify-content:space-between;align-items:center"><h2>آخر الوثائق</h2><button class="link" data-act="go" data-v="claims">عرض المطالبات ←</button></div>
      <div class="tbl-wrap"><table>
        <thead><tr><th>الوثيقة</th><th>الحجز</th><th>المستوى</th><th>القسط</th><th>الشركة</th><th>الحالة</th></tr></thead>
        <tbody>${state.policies.slice(0, 6).map(p => `<tr class="${p.fresh ? 'flash' : ''}"><td class="mono" style="font-size:13px">${p.id}</td><td>${esc(p.booking)}</td><td>${p.tier}</td><td class="num">${p.prem} ر.س</td><td>${INSURERS[p.ins].short}</td><td>${p.status === 'paid' ? '<span class="st paid">عُوِّضت</span>' : p.status === 'claim' ? '<span class="st chk">مطالبة</span>' : '<span class="st ok">سارية</span>'}</td></tr>`).join('')}</tbody>
      </table></div>
    </section>`;
}

/* ---------- شركات التأمين والمنتجات ---------- */
function pageInsurers() {
  const n = Object.values(state.on).filter(Boolean).length;
  const routed = kanafApi.route();
  return header('شركات التأمين والمنتجات', 'اختر الشركات التي تعمل معها، وكَنَف توجّه كل حجز لأفضل عرض', `<span style="font-size:13px;color:var(--muted)">${n === 1 ? 'شركة واحدة مفعّلة' : n === 0 ? 'لا توجد شركة مفعّلة' : n + ' شركات مفعّلة'}</span>`) + `
    <section class="card">
      <h2>شبكة شركات التأمين</h2>
      <p class="sub">كلها مرخّصة من هيئة التأمين، وهي من تحدد السعر وتتحمّل الخطر بالكامل.</p>
      <div class="ins-grid">${Object.entries(INSURERS).map(([k, x]) => `
        <div class="ins ${state.on[k] ? 'on' : ''}">
          <div class="ins-top">
            <div class="ins-id"><div class="tile ${x.logo ? '' : 'dk'}">${x.logo ? `<img src="${x.logo}" alt="${x.name}">` : x.letter}</div><div><b>${x.name}</b><small>${x.sub}</small></div></div>
            <button class="sw ${state.on[k] ? 'on' : ''}" data-act="toggleIns" data-v="${k}" role="switch" aria-checked="${state.on[k]}" aria-label="تفعيل ${x.name}"><span></span></button>
          </div>
          <div class="stats"><div><small>سعر الأساسي</small><b class="num">${x.rate}%</b></div><div><small>مدة الصرف</small><b>${x.speed}</b></div></div>
        </div>`).join('')}</div>
      ${n === 0 ? '<div class="wg-off" style="margin-top:14px">لا توجد شركة مفعّلة، لذلك لن يظهر خيار «احمِ حجزك» للزائر.</div>' : ''}
    </section>
    <section class="row">
      <div class="card stack" style="flex:1 1 300px">
        <h2>قاعدة التوجيه</h2>
        <p class="sub" style="margin:0">كيف تختار كَنَف الشركة لكل حجز؟</p>
        ${RULES.map(r => `<button class="opt ${state.rule === r.id ? 'on' : ''}" data-act="rule" data-v="${r.id}"><span class="dot"></span><span><b>${r.t}</b><small>${r.s}</small></span></button>`).join('')}
        <div class="hint" style="margin:0">الحجز القادم سيذهب إلى: <b>${routed ? INSURERS[routed].name : 'لا أحد'}</b></div>
      </div>
      <div class="card" style="flex:2 1 460px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h2>مستويات الحماية التي تظهر للزائر</h2><button class="btn" data-act="newProduct">+ اطلب منتجًا</button></div>
        <div class="tbl-wrap"><table>
          <thead><tr><th>المستوى</th><th>يغطي</th><th>السعر من الحجز</th><th>حصة المنصة</th></tr></thead>
          <tbody>${state.products.map(p => `<tr class="${p.fresh ? 'flash' : ''}"><td style="font-weight:700">${esc(p.name)}</td><td>${esc(p.cover)}</td><td class="num">${p.factor == null ? '<span class="st pend">بانتظار تسعير الشركة</span>' : routed ? (INSURERS[routed].rate * p.factor).toFixed(1) + '% · ' + INSURERS[routed].short : '—'}</td><td>[حسب الاتفاق]</td></tr>`).join('')}</tbody>
        </table></div>
        <p class="hint">السعر تحدده شركة التأمين، ويُعتمد حسب تنظيم هيئة التأمين. الأسعار هنا توضيحية.</p>
      </div>
    </section>`;
}

/* ---------- المطالبات والاسترداد ---------- */
const STEPS = c => [
  ['طلب الزائر من التطبيق', `السبب: ${c.reason} · رفع مستندًا واحدًا`],
  ['تحقق آلي من المستند', 'أصالة المستند، وتطابق الاسم والتواريخ'],
  ['بوابة الفعالية', 'لم تُمسح التذاكر في موعد الدخول'],
  [`قرار ${INSURERS[c.ins].name}`, 'موافقة ضمن شروط الوثيقة'],
  ['صرف التعويض', `${fmt(c.amt)} ر.س إلى حساب الزائر`],
  ['حلقة الاسترداد', `التذاكر أُعيدت للبيع في ${ORG.name}`]
];
const ST_LABEL = { paid: ['ok', 'صُرفت'], chk: ['chk', 'قيد التحقق'], doc: ['doc', 'تحتاج مستندًا'], asked: ['pend', 'طُلب المستند'] };
function timeline(c, cls = '') {
  return `<div class="tl ${cls}">${STEPS(c).map(([t, s], i) => {
    const k = i < c.step ? 'done' : i === c.step && c.status !== 'paid' ? 'cur' : '';
    return `<div class="ts ${k}"><div class="m"><div class="k">${k === 'done' ? I.check : ''}</div>${i < 5 ? '<div class="ln"></div>' : ''}</div><div class="t"><b>${t}</b><small>${s}</small></div></div>`;
  }).join('')}</div>`;
}
function pageClaims() {
  const L = state.live;
  const c = state.claims.find(x => x.id === state.sel) || state.claims[0];
  const [cls, lab] = ST_LABEL[c.status];
  return header('المطالبات والاسترداد', 'كل مطالبة تُعالج آليًا، وكل تذكرة غير مستخدمة تعود للبيع', '<span class="chip live">متوسط الصرف: 3 ساعات</span>') + `
    <section class="kpis">
      <div class="card kpi"><div class="l">مطالبات هذا الشهر</div><div class="v num">${42 + L.claims}</div></div>
      <div class="card kpi"><div class="l">صُرفت آليًا بلا مراجعة يدوية</div><div class="v num">81%</div></div>
      <div class="card kpi dk"><div class="l">قيمة التذاكر المستردة وأعيد بيعها</div><div class="v num">${fmt(46200 + L.resoldVal)} <small>ر.س</small></div></div>
    </section>
    <section class="row">
      <div class="card stack" style="flex:1 1 300px;gap:10px">
        <h2>أحدث المطالبات</h2>
        ${state.claims.map(x => { const [k, l] = ST_LABEL[x.status]; return `<button class="cl ${x.id === c.id ? 'on' : ''} ${x.fresh ? 'flash' : ''}" data-act="sel" data-v="${x.id}">
          <span class="w"><b>${esc(x.who)} · <span class="mono" style="font-size:13px">${x.id}</span></b><small>${x.reason} · ${x.ev}</small></span>
          <span class="a"><b class="num" style="font-size:14px">${fmt(x.amt)} ر.س</b><span class="st ${k}">${l}</span></span></button>`; }).join('')}
      </div>
      <div class="card" style="flex:1.4 1 340px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <h2>مطالبة <span class="mono">${c.id}</span></h2>
          <span class="st ${cls}">${c.status === 'paid' ? `صُرفت خلال ${c.hrs < 1 ? 'دقائق' : c.hrs + ' ساعات'}` : lab}</span>
        </div>
        ${timeline(c)}
        ${c.status === 'doc' ? `<button class="btn mint" data-act="askDoc" data-v="${c.id}">اطلب المستند من الزائر</button>` : ''}
        ${c.status === 'chk' ? `<div class="hint">بانتظار تأكيد بوابة الفعالية. يكتمل التحقق تلقائيًا.</div>` : ''}
        ${c.status === 'asked' ? `<div class="hint">أُرسل للزائر إشعار برفع المستند.</div>` : ''}
      </div>
    </section>`;
}

/* ---------- الربط والـ API ---------- */
function widget(compact) {
  const ins = kanafApi.route();
  if (!ins) return `<div class="wg"><div class="wg-off">لا توجد شركة تأمين مفعّلة، فالمكوّن مخفي.</div></div>`;
  const list = offerable();
  if (!list.find(p => p.id === state.tier)) state.tier = list[0].id;
  return `<div class="wg" style="--wc:${state.color}">
      <div class="wg-h">${I.pshield(state.color)}احمِ حجزك</div>
      ${list.map(p => `<button class="wg-o ${state.tier === p.id ? 'on' : ''}" data-act="tier" data-v="${p.id}"><span class="r"></span><span class="x"><b>${esc(p.name)}</b><small>${esc(p.cover.length > 34 ? p.cover.slice(0, 34) + '…' : p.cover)}</small></span><b class="num">+${kanafApi.quote(p, ins)} ر.س</b></button>`).join('')}
      ${compact ? `<button class="wg-o ${state.tier === 'none' ? 'on' : ''}" data-act="tier" data-v="none"><span class="r"></span><span class="x"><b>بدون حماية</b></span></button>` : ''}
      <div class="wg-f">مدعوم من كَنَف · تأمين من ${INSURERS[ins].name}</div>
    </div>`;
}
function pageConnect() {
  const pre = state.env === 'test' ? 'kn_test_' : 'kn_live_';
  return header('الربط والـ API', 'ثلاث خطوات، وتظهر «احمِ حجزك» في صفحة الدفع',
    `<button class="chip ${state.env === 'test' ? 'warn' : 'live'}" data-act="env">${state.env === 'test' ? 'البيئة التجريبية' : 'بيئة الإنتاج'} ⇄</button>`) + `
    <section class="row">
      <div class="stack" style="flex:1.3 1 440px;gap:16px">
        <div class="card"><div class="stp"><span class="n">1</span><div><h2>مفتاح الربط</h2><small>مفتاح خاص بمنصتك، لا تشاركه</small></div></div>
          <div class="key"><div class="f mono" dir="ltr">${pre}••••••••••••••••7Kd2</div><button class="btn" data-act="copyKey">نسخ</button></div></div>
        <div class="card"><div class="stp"><span class="n">2</span><div><h2>أضف المكوّن إلى صفحة الدفع</h2><small>سطران، والمكوّن يأخذ ألوان منصتك</small></div></div>
          <div class="code-wrap"><pre class="code mono" dir="ltr"><span class="c">&lt;!-- checkout page --&gt;</span>
<span class="g">&lt;script</span> src="https://js.kanaf.sa/v1/widget.js"<span class="g">&gt;&lt;/script&gt;</span>
<span class="g">&lt;kanaf-protect</span>
  booking-id="BK-20931"
  amount="${TICKET}" currency="SAR"
  starts="2026-12-14" theme="${state.color}"<span class="g">&gt;&lt;/kanaf-protect&gt;</span></pre><button class="btn" data-act="copyCode">نسخ</button></div></div>
        <div class="card"><div class="stp"><span class="n">3</span><div><h2>استقبل الأحداث</h2><small>تعرف فورًا متى صدرت وثيقة أو صُرف تعويض</small></div></div>
          <div style="margin-top:10px">${[['policy.issued', 'صدرت وثيقة مع الحجز'], ['claim.paid', 'صُرف تعويض للزائر'], ['inventory.released', 'أعيدت تذكرة للبيع']].map(([e, d]) => `
            <div class="hook"><span class="e mono" dir="ltr">${e}</span><span class="d">${d}</span><button class="${state.hooks[e] ? '' : 'off'}" data-act="hook" data-v="${e}">${state.hooks[e] ? '● يعمل' : '○ متوقف'}</button></div>`).join('')}</div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;gap:10px;flex-wrap:wrap"><span class="lbl">سجل الأحداث</span><button class="btn" data-act="testHook">أرسل حدثًا تجريبيًا</button></div>
          <div class="log mono">${state.log.length ? state.log.map(l => `<div><span class="tm">${l.tm}</span><span class="ev">${l.ev}</span><span>${l.data}</span></div>`).join('') : '<div class="empty">لا أحداث بعد. جرّب الشراء من معاينة الزائر.</div>'}</div>
        </div>
      </div>
      <div class="card stack" style="flex:1 1 320px;gap:14px;align-self:flex-start">
        <h2>معاينة المكوّن بهوية منصتك</h2>
        ${widget(false)}
        <div class="swatches"><span style="color:var(--muted)">لون المنصة</span>${COLORS.map(c => `<button class="${state.color === c ? 'on' : ''}" style="background:${c}" data-act="color" data-v="${c}" aria-label="اللون ${c}"></button>`).join('')}<span class="mono" dir="ltr" style="font-size:13px">${state.color}</span></div>
        <button class="btn" data-act="tryVisitor">${I.phone}جرّبه كزائر</button>
        <button class="btn mint" data-act="go" data-v="insurers" style="justify-content:center;padding:14px">التالي: اختر شركات التأمين</button>
      </div>
    </section>`;
}

/* ---------- معاينة الزائر ---------- */
function phoneTop(sub) {
  return `<div class="ph-top"><span class="av">${ORG.letter}</span><div><b>${ORG.name}</b><small>${sub}</small></div></div>`;
}
function pvBuy() {
  const ins = kanafApi.route();
  if (state.buyStep === 'done' && state.mine) {
    const m = state.mine;
    return phoneTop('تم الحجز') + `<div class="ph-body">
      <div class="center"><div class="ok-ic">${I.bigok}</div><h3>تم الحجز</h3><p>${EVENT.name} · ${EVENT.meta}</p></div>
      ${m.policy ? `<div class="pol"><div><span>الحماية</span><b>${m.tier}</b></div><div><span>رقم الوثيقة</span><b class="mono">${m.policy}</b></div><div><span>شركة التأمين</span><b>${INSURERS[m.ins].name}</b></div></div>
      <p style="font-size:12px;color:var(--muted);text-align:center;margin:0">إذا تعذّر حضورك لسبب موثّق، تقدر تطلب التعويض من هنا.</p>
      <button class="pay" data-act="toClaim">ما أقدر أحضر</button>` : `<div class="pol"><div><span>الحماية</span><b>بدون</b></div></div>`}
      <button class="pay alt" data-act="newBooking" style="${m.policy ? 'margin-top:0' : ''}">حجز جديد</button></div>`;
  }
  const p = state.products.find(x => x.id === state.tier);
  const prem = p && ins ? kanafApi.quote(p, ins) : 0;
  return phoneTop('صفحة الدفع') + `<div class="ph-body">
    <div class="ev-card"><div class="ev-img">م</div><div><b>${EVENT.name}</b><small>${EVENT.meta}</small></div></div>
    ${widget(true)}
    <div class="sum"><div><span>التذاكر</span><span class="num">${TICKET} ر.س</span></div>
      ${prem ? `<div><span>الحماية (${p.name})</span><span class="num">${prem} ر.س</span></div>` : ''}
      <div class="t"><span>الإجمالي</span><span class="num">${TICKET + prem} ر.س</span></div></div>
    <button class="pay" data-act="pay">ادفع ${TICKET + prem} ر.س</button></div>`;
}
function pvClaim() {
  const m = state.mine;
  if (!m || !m.policy) {
    return phoneTop('طلب تعويض') + `<div class="ph-body"><div class="center" style="margin-top:30px"><div class="ok-ic" style="background:var(--bg)">${I.pshield('#5F6587')}</div><h3>ما عندك حجز محمي</h3><p>احجز وأضف «احمِ حجزك» أولًا، بعدها تقدر تطلب التعويض.</p></div><button class="pay" data-act="tab" data-v="buy">احجز الآن</button></div>`;
  }
  const c = state.claims.find(x => x.id === m.policy);
  if (state.claimStep === 'form') {
    const r = REASONS.find(x => x.id === state.reason);
    return phoneTop('طلب تعويض') + `<div class="ph-body">
      <div class="pol"><div><span>الحجز</span><b>${EVENT.name}</b></div><div><span>الوثيقة</span><b class="mono">${m.policy}</b></div><div><span>التعويض المتوقع</span><b class="num">${TICKET} ر.س</b></div></div>
      <span class="lbl">سبب عدم الحضور</span>
      <div class="rsn" style="--wc:${state.color}">${REASONS.map(x => `<button class="wg-o ${state.reason === x.id ? 'on' : ''}" data-act="reason" data-v="${x.id}"><span class="r"></span><span class="x"><b>${x.t}</b></span></button>`).join('')}</div>
      <label class="up ${state.file ? 'ok' : ''}"><input type="file" accept="image/*,application/pdf" data-act="file">${state.file ? '✓ ' + esc(state.file) : `ارفع ${r.doc} (صورة أو PDF)`}</label>
      ${state.file ? '' : `<button class="link" data-act="sampleFile" style="align-self:center;font-size:13px">أو استخدم مستندًا تجريبيًا</button>`}
      ${state.claimErr ? '<div class="err">ارفع المستند أولًا</div>' : ''}
      <button class="pay" data-act="submitClaim">أرسل الطلب</button></div>`;
  }
  if (state.claimStep === 'progress' && c) {
    return phoneTop('طلبك قيد المعالجة') + `<div class="ph-body"><div class="center"><h3>نعالج طلبك</h3><p>تقدر تقفل الصفحة، بنبلغك أول ما يُصرف.</p></div>${timeline(c, 'mini-tl')}</div>`;
  }
  return phoneTop('تم التعويض') + `<div class="ph-body">
    <div class="center" style="margin-top:10px"><div class="ok-ic">${I.bigok}</div><h3>وصلك التعويض</h3><p><b class="num" style="font-size:22px;color:var(--ink)">${TICKET} ر.س</b><br>حُوّل إلى حسابك من ${INSURERS[m.ins].name}</p></div>
    <div class="pol"><div><span>الوثيقة</span><b class="mono">${m.policy}</b></div><div><span>مدة المعالجة</span><b>دقائق</b></div><div><span>تذاكرك</span><b>أُعيدت للبيع</b></div></div>
    <button class="pay alt" data-act="go" data-v="claims" style="margin-top:0">شوف المطالبة في لوحة المنصة</button>
    <button class="pay" data-act="newBooking" style="margin-top:0">حجز جديد</button></div>`;
}
function renderPv() {
  $('#pv').innerHTML = `
    <div class="pv-hd"><div><h2>معاينة الزائر</h2><small>كما يراها زائر ${ORG.name} على جواله</small></div><button class="x-btn" data-act="pv" aria-label="إغلاق المعاينة">${I.x}</button></div>
    <div class="tabs"><button class="${state.pvTab === 'buy' ? 'on' : ''}" data-act="tab" data-v="buy">الشراء</button><button class="${state.pvTab === 'claim' ? 'on' : ''}" data-act="tab" data-v="claim">طلب التعويض</button></div>
    <div class="phone-area"><div class="phone" style="--wc:${state.color}">${state.pvTab === 'buy' ? pvBuy() : pvClaim()}</div></div>`;
}

/* ---------- الجولة (اختيارية) ---------- */
const TOUR = [
  { id: 'connect', t: 'اربط منصتك', s: 'انسخ المفتاح أو كود المكوّن', who: 'المنصة', go: () => nav('connect') },
  { id: 'insurers', t: 'اختر شركات التأمين', s: 'فعّل شركة أو غيّر قاعدة التوجيه', who: 'المنصة', go: () => nav('insurers') },
  { id: 'buy', t: 'اشترِ تذكرة مع الحماية', s: 'من معاينة الزائر', who: 'الزائر', go: () => openPv('buy') },
  { id: 'policy', t: 'شاهد الوثيقة الجديدة', s: 'في نظرة عامة', who: 'المنصة', go: () => nav('overview') },
  { id: 'claim', t: 'اطلب التعويض', s: 'من معاينة الزائر', who: 'الزائر', go: () => openPv('claim') },
  { id: 'resale', t: 'التعويض وإعادة البيع', s: 'في المطالبات والاسترداد', who: 'المنصة', go: () => nav('claims') }
];
function renderTour() {
  const el = $('#tour');
  if (state.tour.hidden) { el.innerHTML = ''; return; }
  const d = state.tour.done, next = TOUR.find(x => !d.has(x.id));
  el.innerHTML = `
    ${state.tour.open ? `<div class="tour-box"><h3>جولة سريعة <button class="tour-close" data-act="tourHide">إخفاء ✕</button></h3>
      <p>اختيارية. تنقّل بحرية، والخطوات تنعلّم تلقائيًا.</p>
      <ol>${TOUR.map((x, i) => `<li class="${d.has(x.id) ? 'done' : next === x ? 'next' : ''}"><button data-act="tourGo" data-v="${i}"><span class="k">${d.has(x.id) ? '✓' : i + 1}</span><span><b style="font-size:14px">${x.t}</b><small>${x.s}</small></span><span class="who ${x.who === 'الزائر' ? 'v' : ''}">${x.who}</span></button></li>`).join('')}</ol></div>` : ''}
    <button class="tour-pill" data-act="tourToggle"><span class="c">${d.size}/${TOUR.length}</span><span class="t">${next ? 'التالي: ' + next.t : 'اكتملت الجولة 🎉'}</span></button>`;
}

/* ---------- التنقل والعرض ---------- */
function render() {
  renderSide();
  const m = $('#main');
  m.innerHTML = { overview: pageOverview, insurers: pageInsurers, claims: pageClaims, connect: pageConnect }[state.page]();
  renderPv();
  $('#app').classList.toggle('pv-on', state.pvOpen);
  renderTour();
  state.policies.forEach(p => delete p.fresh); state.claims.forEach(c => delete c.fresh); state.products.forEach(p => delete p.fresh);
}
function nav(p) {
  state.page = p; state.menu = null;
  if (p === 'insurers') markTour('insurers');
  if (p === 'overview' && state.mine && state.mine.policy) markTour('policy');
  if (p === 'claims' && state.claimStep === 'paid') markTour('resale');
  if (window.innerWidth < 1280) state.pvOpen = false;
  history.replaceState(null, '', '#' + p);
  render(); window.scrollTo(0, 0);
}
function openPv(tab) { state.pvOpen = true; if (tab) state.pvTab = tab; state.menu = null; render(); }

/* ---------- الإجراءات ---------- */
const A = {
  go: v => nav(v),
  pv: () => { state.pvOpen = !state.pvOpen; render(); },
  tab: v => { state.pvTab = v; render(); },
  menu: v => { state.menu = state.menu === v || !v ? null : v; render(); },
  newOrg: () => { toast('ربط منصة جديدة يبدأ بمفتاح ربط خاص بها'); nav('connect'); },
  period: v => { state.period = +v; state.menu = null; render(); },
  tour: () => { state.tour.hidden = false; state.tour.open = true; renderTour(); },
  tourToggle: () => { state.tour.open = !state.tour.open; renderTour(); },
  tourHide: () => { state.tour.hidden = true; renderTour(); toast('تقدر ترجع للجولة من الشريط الجانبي'); },
  tourGo: v => { state.tour.open = false; TOUR[+v].go(); },
  toggleIns: k => {
    state.on[k] = !state.on[k]; markTour('insurers');
    toast(state.on[k] ? `فُعّلت ${INSURERS[k].name}` : `أُوقفت ${INSURERS[k].name}`); render();
  },
  rule: v => { state.rule = v; markTour('insurers'); render(); },
  sel: v => { state.sel = v; render(); },
  askDoc: v => { const c = state.claims.find(x => x.id === v); c.status = 'asked'; toast('أُرسل للزائر طلب المستند'); render(); },
  env: () => { state.env = state.env === 'test' ? 'live' : 'test'; toast(state.env === 'live' ? 'تحوّلت إلى بيئة الإنتاج' : 'تحوّلت إلى البيئة التجريبية'); render(); },
  copyKey: () => copy((state.env === 'test' ? 'kn_test_' : 'kn_live_') + 'demo_4f9a2c7e1b8d7Kd2', 'نُسخ مفتاح الربط'),
  copyCode: () => copy(`<script src="https://js.kanaf.sa/v1/widget.js"></script>\n<kanaf-protect booking-id="BK-20931" amount="${TICKET}" currency="SAR" starts="2026-12-14" theme="${state.color}"></kanaf-protect>`, 'نُسخ كود المكوّن'),
  hook: v => { state.hooks[v] = !state.hooks[v]; render(); },
  testHook: () => { state.log.unshift({ tm: now(), ev: 'ping', data: 'test event · 200 OK' }); render(); },
  color: v => { state.color = v; render(); },
  tryVisitor: () => openPv('buy'),
  tier: v => { state.tier = v; render(); },
  newProduct: () => openModal(),
  pay: () => {
    const ins = kanafApi.route();
    const p = state.products.find(x => x.id === state.tier);
    const prem = ins && p ? kanafApi.quote(p, ins) : 0;
    if (state.rule === 'split') state.split++;
    let policy = null;
    if (prem) {
      policy = 'KN-' + state.seq++;
      state.policies.unshift({ id: policy, booking: 'تذكرتا معرض · ملهم', tier: p.name, prem, ins, status: 'ok', fresh: true });
      const share = prem * 0.3;
      Object.assign(state.live, { rev: state.live.rev + share, week: state.live.week + share, pol: state.live.pol + 1, [ins]: state.live[ins] + 1 });
      emit('policy.issued', policy + ' · ' + prem + ' SAR');
      markTour('buy');
      toast(`صدرت وثيقة ${policy} من ${INSURERS[ins].name}`);
    } else toast('تم الحجز بدون حماية');
    state.mine = { policy, ins, tier: p ? p.name : '', prem };
    state.buyStep = 'done'; state.claimStep = 'form'; state.file = null; state.claimErr = false;
    render();
  },
  newBooking: () => { state.buyStep = 'checkout'; state.pvTab = 'buy'; state.claimStep = 'form'; state.file = null; render(); },
  toClaim: () => { state.pvTab = 'claim'; render(); },
  reason: v => { state.reason = v; render(); },
  sampleFile: () => { state.file = 'تقرير-طبي.pdf'; state.claimErr = false; render(); },
  submitClaim: () => {
    if (!state.file) { state.claimErr = true; render(); return; }
    const m = state.mine, r = REASONS.find(x => x.id === state.reason);
    const c = { id: m.policy, who: 'أنت (المعاينة)', reason: r.t, ev: 'تذكرتا ' + EVENT.name, amt: TICKET, ins: m.ins, status: 'chk', step: 1, hrs: 0, fresh: true };
    state.claims = [c, ...state.claims.filter(x => x.id !== c.id)];
    state.sel = c.id; state.claimStep = 'progress';
    const pol = state.policies.find(x => x.id === m.policy); if (pol) pol.status = 'claim';
    markTour('claim'); render();
    const tick = () => {
      c.step++;
      if (c.step === 5) {
        c.status = 'paid'; if (pol) pol.status = 'paid';
        Object.assign(state.live, { claims: state.live.claims + 1 });
        emit('claim.paid', c.id + ' · ' + TICKET + ' SAR');
      }
      if (c.step >= 6) {
        c.step = 6; state.claimStep = 'paid';
        Object.assign(state.live, { resold: state.live.resold + 2, resoldVal: state.live.resoldVal + TICKET });
        emit('inventory.released', 'BK-20931 · 2 tickets');
        toast('صُرف التعويض وعادت التذكرتان للبيع');
        if (state.page === 'claims') markTour('resale');
        render(); return;
      }
      render(); setTimeout(tick, 900);
    };
    setTimeout(tick, 900);
  }
};
function copy(text, msg) {
  const done = () => { toast(msg); markTour('connect'); };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, done); else done();
}

/* نافذة طلب منتج جديد: الشركة هي من تسعّره */
function openModal() {
  state.menu = null;
  const act = Object.keys(INSURERS).filter(k => state.on[k]);
  const m = $('#modal');
  m.innerHTML = `<form class="dlg" id="pf">
    <h2>طلب منتج حماية جديد</h2>
    <p>تحدد التغطية، وشركة التأمين هي من تسعّره وتعتمده.</p>
    <label>اسم المستوى<input name="n" required value="حماية المؤتمرات" maxlength="30"></label>
    <label>يغطي<input name="c" required value="تعذّر حضور المؤتمر لسبب موثّق" maxlength="60"></label>
    <label>يُرسل إلى<select name="i">${(act.length ? act : Object.keys(INSURERS)).map(k => `<option value="${k}">${INSURERS[k].name}</option>`).join('')}</select></label>
    <div class="acts"><button class="btn dark" type="submit">أرسل للتسعير</button><button class="btn" type="button" data-act="closeModal">إلغاء</button></div>
  </form>`;
  m.hidden = false;
  $('#pf').onsubmit = e => {
    e.preventDefault();
    const f = new FormData(e.target), ins = f.get('i');
    const p = { id: 'p' + Date.now(), name: f.get('n'), cover: f.get('c'), factor: null, fresh: true };
    state.products.push(p); m.hidden = true;
    if (state.page !== 'insurers') nav('insurers'); else render();
    toast(`أُرسل الطلب إلى ${INSURERS[ins].name}`);
    setTimeout(() => { p.factor = 0.8; p.fresh = true; toast(`سعّرت ${INSURERS[ins].name} «${p.name}»، وصار يظهر للزائر`); render(); }, 2600);
  };
}
A.closeModal = () => { $('#modal').hidden = true; };

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (e.target.id === 'scrim') { state.pvOpen = false; render(); return; }
  if (e.target.id === 'modal') { A.closeModal(); return; }
  if (!b) { if (state.menu) { state.menu = null; render(); } return; }
  if (b.tagName === 'INPUT') return;
  const fn = A[b.dataset.act];
  if (fn) { e.preventDefault(); fn(b.dataset.v); }
});
document.addEventListener('change', e => {
  if (e.target.dataset.act === 'file' && e.target.files[0]) { state.file = e.target.files[0].name; state.claimErr = false; render(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { state.menu = null; $('#modal').hidden = true; render(); } });
window.addEventListener('resize', () => { const w = window.innerWidth >= 1280; if (w && !state.pvOpen) { /* اترك اختيار المستخدم */ } });

const start = location.hash.slice(1);
if (PAGES.some(p => p.id === start)) state.page = start;
render();
