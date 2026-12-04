/* كَنَف · نموذج تجريبي
   كل شيء يعمل داخل المتصفح. "واجهة كَنَف" هنا محاكاة بسيطة لما سيفعله الـ API الحقيقي. */

const TICKET = 700;

// ما يحدث لو كانت هذه منصة حقيقية
const kanafApi = {
  quote(price, insurer) {               // POST /quote  →  سعر شركة التأمين (كَنَف لا تسعّر)
    const rate = insurer === 'medgulf' ? 0.03 : 0.034;
    return Math.round(price * rate);
  },
  issuePolicy(insurer) {                // POST /policies
    return 'KN-' + (24000 + Math.floor(Math.random() * 900)) + '-' + (insurer === 'medgulf' ? 'MG' : 'B');
  },
  verifyClaim() {                       // POST /claims  →  تحقق آلي
    return ['ok', 'ok', 'ok', 'ok'];
  }
};

const state = {
  step: 0,
  insurers: { medgulf: true, b: false },
  rule: 'price',
  tier: 'basic',
  policy: null,
  uploaded: false,
  claimed: false,
  resold: false
};

const ROLES = {
  1: ['console', 'أنت الآن: مدير منصة «مَوسم» داخل لوحة كَنَف'],
  2: ['console', 'أنت الآن: مدير منصة «مَوسم» داخل لوحة كَنَف'],
  3: ['visitor', 'أنت الآن: زائر يشتري تذكرة من موقع «مَوسم»'],
  4: ['console', 'أنت الآن: مدير منصة «مَوسم» داخل لوحة كَنَف'],
  5: ['visitor', 'أنت الآن: الزائر نفسه، تعذّر حضوره'],
  6: ['console', 'أنت الآن: مدير منصة «مَوسم» داخل لوحة كَنَف']
};

const BTS = {
  1: 'المنصة لا تحتاج ترخيص تأمين ولا فريق مطالبات. سطران من الكود فقط.',
  2: 'شركات التأمين المرخّصة تتحمّل الخطر. كَنَف تختار لكل حجز العرض الأفضل حسب القاعدة.',
  3: 'السعر تحدده شركة التأمين، وكَنَف تعرضه للزائر لحظيًا وتصدر الوثيقة باسم الشركة، والزائر لا يغادر صفحة الدفع.',
  4: 'كل وثيقة تظهر للمنصة فورًا، ومعها حصتها من الإيراد.',
  5: 'كَنَف تتحقق من المطالبة من بيانات موثّقة: الحجز، وموعد الفعالية، واستخدام التذكرة.',
  6: 'التعويض يُصرف خلال ساعات، والتذكرة غير المستخدمة ترجع للبيع فتقلّ تكلفة المطالبة.'
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

function go(step) {
  state.step = step;
  $$('.screen').forEach(s => s.classList.toggle('active', +s.dataset.step === step));
  const bar = $('#rolebar');
  const bts = $('#bts');
  if (step === 0) {
    bar.hidden = true; bts.hidden = true; document.body.classList.remove('has-bar');
  } else {
    bar.hidden = false; document.body.classList.add('has-bar');
    const [kind, text] = ROLES[step];
    bar.classList.toggle('visitor', kind === 'visitor');
    $('#roleText').textContent = text;
    $('#stepText').textContent = 'الخطوة ' + step + ' من 6';
    $('#stepBar').style.width = (step / 6 * 100) + '%';
    bts.hidden = false; $('#btsText').textContent = BTS[step];
  }
  window.scrollTo({ top: 0 });
  if (location.hash !== '#' + step) history.replaceState(null, '', '#' + step);
  enter[step] && enter[step]();
}

const enter = {
  1() {
    const st = $('#connStatus'), btn = $('#toInsurers');
    if (st.classList.contains('ok')) return;
    setTimeout(() => {
      st.classList.add('ok');
      st.lastChild.textContent = 'تم الربط. مكوّن «احمِ حجزك» يظهر الآن في صفحة الدفع.';
      btn.disabled = false;
    }, 1400);
  },
  3() { renderCheckout(); },
  4() { renderPolicies(); },
  5() { $('#claimPol').textContent = state.policy || ''; },
  6() { $('#clPol').textContent = 'مطالبة على الوثيقة ' + (state.policy || ''); }
};

function activeInsurer() {
  const on = Object.keys(state.insurers).filter(k => state.insurers[k]);
  if (!on.length) return null;
  if (on.length === 1) return on[0];
  return state.rule === 'speed' ? 'medgulf' : 'medgulf';   // في هذا المثال ميدغلف الأفضل سعرًا وسرعة
}

/* الخطوة 2: شركات التأمين */
$$('.ins').forEach(card => {
  const tgl = $('.tgl', card);
  tgl.addEventListener('click', () => {
    const k = card.dataset.ins;
    state.insurers[k] = !state.insurers[k];
    card.classList.toggle('on', state.insurers[k]);
    tgl.setAttribute('aria-checked', state.insurers[k]);
    const none = !activeInsurer();
    $('#toCheckout').disabled = none;
    $('#insHint').classList.toggle('show', none);
  });
});
$$('input[name="rule"]').forEach(r => r.addEventListener('change', () => state.rule = r.value));

/* الخطوة 3: صفحة الدفع */
function renderCheckout() {
  const ins = activeInsurer();
  const fee = kanafApi.quote(TICKET, ins);
  $('#tierPrice').textContent = '+' + fee + ' ر.س';
  $('#insName').textContent = ins === 'medgulf' ? 'ميدغلف' : 'شركة تأمين «ب»';
  updateTotal();
}
function updateTotal() {
  const fee = kanafApi.quote(TICKET, activeInsurer());
  const prot = state.tier === 'basic' ? fee : 0;
  $('#protRow').style.display = prot ? '' : 'none';
  $('#protRow b').textContent = prot + ' ر.س';
  $('#total').textContent = (TICKET + prot) + ' ر.س';
  $('#payBtn').textContent = 'ادفع ' + (TICKET + prot) + ' ر.س';
}
$$('input[name="tier"]').forEach(r => r.addEventListener('change', () => {
  state.tier = r.value;
  $$('.tier').forEach(t => t.classList.toggle('sel', $('input', t).checked));
  updateTotal();
}));
$('#payBtn').addEventListener('click', () => {
  if (state.tier === 'none') {
    state.policy = null;
    $('#paidText').innerHTML = 'تذكرتك جاهزة، لكن حجزك <b>غير محمي</b>. للتجربة الكاملة اختر «محمي».';
    $('#paid').hidden = false;
    $('#paid .btn').textContent = 'ارجع واختر الحماية';
    $('#paid .btn').onclick = (e) => { e.stopPropagation(); $('#paid').hidden = true; };
    return;
  }
  state.policy = kanafApi.issuePolicy(activeInsurer());
  $('#paidText').innerHTML = 'تذكرتك جاهزة، وحجزك محمي. رقم الوثيقة <b>' + state.policy + '</b>';
  $('#paid .btn').textContent = 'التالي: وش صار في لوحة المنصة؟';
  $('#paid .btn').onclick = null;
  $('#paid').hidden = false;
});

/* الخطوة 4: الوثائق */
function renderPolicies() {
  const ins = activeInsurer() === 'medgulf' ? 'ميدغلف' : 'شركة «ب»';
  const fee = kanafApi.quote(TICKET, activeInsurer());
  const rows = [
    state.policy ? `<tr class="new"><td dir="ltr" style="text-align:right">${state.policy}</td><td>معرض التقنية 2026</td><td>${ins}</td><td>${fee} ر.س</td><td><span class="pill new">جديدة</span></td></tr>` : '',
    `<tr><td dir="ltr" style="text-align:right">KN-23981-MG</td><td>حفل موسيقي</td><td>ميدغلف</td><td>12 ر.س</td><td><span class="pill ok">سارية</span></td></tr>`,
    `<tr><td dir="ltr" style="text-align:right">KN-23977-MG</td><td>مباراة كرة قدم</td><td>ميدغلف</td><td>9 ر.س</td><td><span class="pill ok">سارية</span></td></tr>`,
    `<tr><td dir="ltr" style="text-align:right">KN-23970-MG</td><td>عرض مسرحي</td><td>ميدغلف</td><td>15 ر.س</td><td><span class="pill">منتهية</span></td></tr>`
  ];
  $('#polRows').innerHTML = rows.join('');
  $('#kpiPol').textContent = state.policy ? '1,248' : '1,247';
}

/* الخطوة 5: المطالبة */
$$('input[name="rsn"]').forEach(r => r.addEventListener('change', () => {
  $$('.rsn').forEach(t => t.classList.toggle('sel', $('input', t).checked));
  const other = r.value === 'other' && r.checked;
  $('#notCovered').hidden = !other;
  $('#submitClaim').disabled = other || !state.uploaded;
}));
$('#uploadBtn').addEventListener('click', () => {
  state.uploaded = true;
  $('#uploadBtn').classList.add('ok');
  $('#upText').textContent = 'تقرير_طبي.pdf · تم الإرفاق';
  $('.up-ic').textContent = '✓';
  const other = $('input[name="rsn"]:checked').value === 'other';
  $('#submitClaim').disabled = other;
});
$('#submitClaim').addEventListener('click', () => {
  if (state.claimed) return;
  state.claimed = true;
  $('#submitClaim').disabled = true;
  $('#verify').hidden = false;
  const items = $$('#vList li');
  const res = kanafApi.verifyClaim();
  items.forEach((li, i) => {
    setTimeout(() => li.classList.add('run'), i * 750);
    setTimeout(() => { li.classList.remove('run'); li.classList.add(res[i]); }, i * 750 + 650);
  });
  setTimeout(() => { $('#approved').hidden = false; $('#approved').scrollIntoView({ behavior: 'smooth', block: 'center' }); }, items.length * 750 + 300);
});

/* الخطوة 6: التعويض وإعادة البيع */
$('#resaleBtn').addEventListener('click', () => {
  if (state.resold) return;
  state.resold = true;
  $('#tlPay').classList.add('done');
  setTimeout(() => {
    $('#tlResale').classList.add('done');
    $('#resaleBtn').hidden = true;
    $('#endCard').hidden = false;
    $('#endCard').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, 700);
});

/* التنقل */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-go]');
  if (b && !b.disabled) go(+b.dataset.go);
});
$('#homeBtn').addEventListener('click', () => go(0));
$('#copyKey').addEventListener('click', () => { $('#copyKey').textContent = 'تم النسخ'; });
$('#restart').addEventListener('click', () => location.replace(location.pathname));

const start = parseInt(location.hash.slice(1), 10);
go(Number.isInteger(start) && start >= 0 && start <= 6 ? start : 0);
