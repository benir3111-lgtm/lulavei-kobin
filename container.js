// כמה נכנס במכולה: לפי מידות המכולה והקרטון, או לפי משטחים. מידות הקרטון נשמרות בענן, כדי שלא ימלאו אותן כל פעם
(function () {
  'use strict';
  const App = window.LazyApp, h = App.helpers, { esc } = h;
  // מידות פנים מקובלות בס״מ: אורך, רוחב, גובה. בקירור הגובה הוא עד קו הטעינה. המספר האחרון: כמה משטחים של 100 על 120 נכנסים בדרך כלל על הרצפה
  const BOX = { '20': ['20 רגל', 589, 235, 239, 10], '40': ['40 רגל', 1203, 235, 239, 20], hc: ['40 רגל גבוהה', 1203, 235, 269, 20], rf: ['40 רגל קירור', 1158, 229, 240, 20], my: ['מידה אחרת', 0, 0, 0, ''] };
  const num = v => Math.max(0, parseFloat(String(v ?? '').replace(/[^\d.]/g, '')) || 0), fmt = n => Math.floor(n).toLocaleString('en-US');
  const def = { type: '40', mode: 'free' };
  let S = null, saving = 0;
  const st = () => S || (S = { ...def, ...JSON.parse(JSON.stringify(h.settings.container || {})) });
  const size = () => { const s = st(); return s.type === 'my' ? [num(s.cl), num(s.cw), num(s.ch)] : BOX[s.type].slice(1, 4); };
  // כמה מלבנים נכנסים ברצפה: חלק מהאורך בכיוון אחד, והשאר בכיוון השני
  function floor(A, B, a, b) {
    let best = 0;
    for (const [L, W] of [[A, B], [B, A]]) for (const [x, y] of [[a, b], [b, a]]) for (let i = 0; i <= Math.floor(L / x); i++) best = Math.max(best, i * Math.floor(W / y) + Math.floor((L - i * x) / y) * Math.floor(W / x));
    return best;
  }
  function fit([L, W, H], [a, b, c], side) {
    if (![L, W, H, a, b, c].every(x => x > 0) || Math.min(a, b, c) < 5) return 0; // פחות מ־5 ס״מ זו טעות הקלדה
    return Math.max(...(side ? [[a, b, c], [a, c, b], [b, c, a]] : [[a, b, c]]).map(([x, y, z]) => Math.floor(H / z) * floor(L, W, x, y)));
  }
  App.containerFit = fit;
  const pallets = () => { const s = st(); return s['pn_' + s.type] ?? BOX[s.type][4]; };
  // תכנון בשתי קומות: שורות של משטחים בכל קומה, ומי ממלא כמה מהמכולה. הנתונים בענן בלבד, לא בקוד
  const plan = () => { const s = st(); return s.plan || (s.plan = { rows: [{ f: 'd', t: '', n: '', c: '' }, { f: 'u', t: '', n: '', c: '' }], who: [{ t: '', c: '' }], len: '', a: '', b: '' }); };
  const sums = f => plan().rows.filter(r => !f || r.f === f).reduce((a, r) => [a[0] + Math.floor(num(r.n)), a[1] + Math.floor(num(r.n)) * Math.floor(num(r.c))], [0, 0]);
  const pin = (path, label, v, text) => `<label class="mini"><span>${label}</span><input data-plan="${path}" ${text ? 'maxlength="60"' : 'inputmode="decimal" dir="ltr" maxlength="6"'} autocomplete="off" value="${esc(v ?? '')}"></label>`;
  const cut = (list, i) => `<button type="button" class="btn btn--ghost btn--sm" data-plan-cut="${list}.${i}" aria-label="הסרה" title="הסרה">×</button>`;
  const floorCard = (f, title) => `<section class="card set"><h3>${title}</h3>${plan().rows.map((r, i) => r.f !== f ? '' : `<div class="planrow f">${pin(`rows.${i}.t`, 'איזה משטח', r.t, 1)}${pin(`rows.${i}.n`, 'משטחים', r.n)}${pin(`rows.${i}.c`, 'קרטונים', r.c)}${cut('rows', i)}</div>`).join('')}
    <button type="button" class="btn btn--ghost btn--sm" data-plan-add="${f}">${h.icon('plus')}<span>עוד סוג משטח</span></button><p data-floor="${f}">${floorSum(f)}</p></section>`;
  const floorSum = f => { const [n, c] = sums(f); return `סה״כ בקומה: <b>${fmt(n)}</b> משטחים, <b>${fmt(c)}</b> קרטונים`; };
  const planCards = () => { const p = plan(); return `${floorCard('d', 'קומה תחתונה')}${floorCard('u', 'קומה עליונה')}
    <section class="card set"><h3>מי ממלא את המכולה</h3>${p.who.map((w, i) => `<div class="planrow planrow--who f">${pin(`who.${i}.t`, 'לקוח', w.t, 1)}${pin(`who.${i}.c`, 'קרטונים', w.c)}${cut('who', i)}</div>`).join('')}<button type="button" class="btn btn--ghost btn--sm" data-plan-add="who">${h.icon('plus')}<span>עוד לקוח</span></button></section>
    <section class="card set"><h3>בדיקת אורך, במטרים</h3><div class="f"><div class="r3">${pin('len', 'מכולה', p.len)}${pin('a', 'משטח רגיל', p.a)}${pin('b', 'משטח ארוך', p.b)}</div></div><div data-len>${lenText()}</div></section>`; };
  function lenText() {
    const p = plan(), L = num(p.len), one = (v, t) => { const x = num(v); if (!L || !x) return ''; const n = Math.floor(L / x + 1e-9); return `<p>${t}: נכנסים <b>${n}</b> בשורה, ונשארים <b><bdi dir="ltr">${(L - n * x).toFixed(2)}</bdi></b> מטר</p>`; };
    return one(p.a, 'רגילים') + one(p.b, 'ארוכים') || '<p class="muted">כותבים את האורך הפנימי ואת אורך המשטח.</p>';
  }
  // ציור המכולה מלמעלה, כמו בגיליון: בכל קומה שתי שורות. הסוג הראשון ממלא שורה אחת, והשאר בשורה השנייה
  const INK = { d: [['#d3def0', '#14213d'], ['#8a4210', '#fff'], ['#35a3ee', '#0b1b33'], ['#fad5b3', '#14213d']], u: [['#d3def0', '#14213d'], ['#123c66', '#fff'], ['#b8480f', '#fff'], ['#fad5b3', '#14213d']] };
  function drawing() {
    const p = plan(), row = num(p.len) && num(p.a) ? Math.floor(num(p.len) / num(p.a) + 1e-9) : 0;
    const level = (f, title) => {
      const kinds = p.rows.filter(r => r.f === f && num(r.n) && num(r.c)).map((r, i) => ({ t: r.t, n: Math.floor(num(r.n)), c: Math.floor(num(r.c)), ink: INK[f][i % 4] }));
      const all = kinds.reduce((a, k) => a + k.n, 0); if (!all) return '';
      if (all > 60) return `<p class="muted">${title}: יותר מדי משטחים לציור.</p>`;
      const [first, ...rest] = kinds, one = Math.min(first.n, row || Math.ceil(all / 2)), box = (k, n) => Array(n).fill(`<i style="background:${k.ink[0]};color:${k.ink[1]}">${k.c}</i>`).join('');
      const line = html => `<div class="boxmap__row">${html}</div>`;
      return `<h4>${title}</h4><div class="boxmap" role="img" aria-label="${title}: ${all} משטחים">${line(box(first, one))}${all > one ? line(rest.map(k => box(k, k.n)).join('') + box(first, first.n - one)) : ''}</div>
        <ul class="boxkey">${kinds.map(k => `<li><i style="background:${k.ink[0]}"></i><span>${esc(k.t || 'משטח')}: ${k.n} × ${k.c}</span></li>`).join('')}</ul>`;
    };
    const html = level('d', 'קומה תחתונה') + level('u', 'קומה עליונה');
    return html ? `${html}<p class="muted">מבט מלמעלה. כל ריבוע הוא משטח, והמספר הוא כמה קרטונים יש עליו. הדלת בצד שמאל.</p>` : '<p class="muted">הציור מופיע כשכותבים כמה משטחים יש.</p>';
  }
  function planResult() {
    const [n, c] = sums(), per = num(st().per), p = plan(), who = p.who.filter(w => num(w.c)), used = who.reduce((a, w) => a + num(w.c), 0), left = c - used, top = f => num(p.rows.find(r => r.f === f && num(r.c))?.c), spot = top('d') + top('u');
    if (!c) return '<p class="muted">כותבים כמה משטחים יש בכל קומה וכמה קרטונים על כל אחד, והתוצאה מופיעה כאן.</p>';
    return `<div class="kpis one"><div class="kpi"><b class="ltr">${fmt(c)}</b><span>קרטונים במכולה</span></div><div class="kpi"><b class="ltr">${fmt(n)}</b><span>משטחים במכולה</span></div>${per ? `<div class="kpi"><b class="ltr">${fmt(c * per)}</b><span>לולבים במכולה</span></div>` : ''}</div>
      ${who.length ? `<table class="sumt"><thead><tr><th scope="col">לקוח</th><th scope="col">קרטונים</th></tr></thead><tbody>${who.map(w => `<tr><th scope="row">${esc(w.t || 'בלי שם')}</th><td>${fmt(num(w.c))}</td></tr>`).join('')}<tr class="all"><th scope="row">${left < 0 ? 'יותר מדי' : 'נשאר פנוי'}</th><td><b>${fmt(Math.abs(left))}</b></td></tr></tbody></table>${left < 0 ? `<p class="miss">חולקו ${fmt(-left)} קרטונים יותר ממה שנכנס.</p>` : spot ? `<p class="muted">המקום הפנוי הוא בערך <bdi dir="ltr">${(left / spot).toFixed(1)}</bdi> עמדות. בעמדה אחת יש משטח תחתון ומשטח עליון, ביחד ${fmt(spot)} קרטונים.</p>` : ''}` : ''}
      <p class="muted">זה חישוב לפי מספרים שהוקלדו, בלי משקל.</p>`;
  }
  const inp = (k, label, v) => `<label class="mini"><span>${label}</span><input data-box="${k}" inputmode="decimal" dir="ltr" maxlength="6" autocomplete="off" value="${esc(v ?? '')}"></label>`;
  const pills = (name, list, v) => `<div class="pills">${list.map(([k, t]) => `<label><input type="radio" name="${name}" value="${k}" ${k === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
  function result() {
    if (st().mode === 'plan') return planResult();
    const s = st(), C = size(), dims = [num(s.l), num(s.w), num(s.h)], per = num(s.per), free = s.mode === 'free';
    const n = free ? fit(C, dims, s.side) : Math.floor(num(pallets())) * Math.floor(num(s.pc));
    if (!n) return `<p class="muted">${!free ? 'כותבים כמה קרטונים יש על משטח, והתוצאה מופיעה כאן.' : C.some(x => !x) ? 'כותבים את מידות המכולה.' : dims.some(x => !x) ? 'כותבים אורך, רוחב וגובה של קרטון, והתוצאה מופיעה כאן.' : 'הקרטון לא נכנס במכולה. כדאי לבדוק שהמידות בס״מ.'}</p>`;
    const full = free ? Math.round(n * dims[0] * dims[1] * dims[2] / (C[0] * C[1] * C[2]) * 100) : 0;
    const packs = (h.rows.grades || []).filter(g => num(g.pack));
    const wait = (h.rows.orders || []).filter(o => ['אושרה', 'באריזה', 'מוכנה'].includes(o.status) && o.delivery === 'משלוח לחו״ל').reduce((a, o) => a + (o.lines || []).reduce((x, l) => x + App.kit.unitsOf(l), 0), 0);
    return `<div class="kpis one"><div class="kpi"><b class="ltr">${fmt(n)}</b><span>קרטונים במכולה</span></div>${per ? `<div class="kpi"><b class="ltr">${fmt(n * per)}</b><span>לולבים במכולה</span></div>` : ''}</div>
      ${full ? `<p class="muted">הקרטונים ממלאים ${full}% מנפח המכולה.</p>` : ''}
      ${!per && packs.length ? `<table class="sumt"><thead><tr><th scope="col">סוג</th><th scope="col">בקרטון</th><th scope="col">לולבים במכולה</th></tr></thead><tbody>${packs.map(g => `<tr><th scope="row">${esc(g.name)}</th><td>${fmt(num(g.pack))}</td><td><b class="ltr">${fmt(n * num(g.pack))}</b></td></tr>`).join('')}</tbody></table>` : ''}
      ${per && wait ? `<p>בהזמנות לחו״ל שאושרו ועוד לא יצאו יש <b>${fmt(wait)}</b> לולבים. זה ${Math.ceil(wait / per) > n ? `יותר ממכולה אחת: צריך <b>${Math.ceil(Math.ceil(wait / per) / n)}</b> מכולות` : `<b>${Math.max(1, Math.round(Math.ceil(wait / per) / n * 100))}%</b> ממכולה`}.</p>` : ''}
      <p class="muted">זה חישוב לפי מידות, בלי משקל. בפועל נכנס קצת פחות, בגלל מרווחים וסידור.</p>`;
  }
  App.view('container', () => {
    const s = st(), C = size();
    return `${h.top('כמה נכנס במכולה', '', '#/more')}<div class="boxpage">
      ${s.mode === 'plan' ? '' : `<section class="card set"><h3>איזו מכולה</h3>${pills('boxtype', Object.entries(BOX).map(([k, v]) => [k, v[0]]), s.type)}
        ${s.type === 'my' ? `<div class="f"><div class="r3">${inp('cl', 'אורך', s.cl)}${inp('cw', 'רוחב', s.cw)}${inp('ch', 'גובה', s.ch)}</div></div>` : `<p class="muted">מידות פנים מקובלות: ${C.join(' × ')} ס״מ. אצל חברת השילוח זה יכול להיות מעט שונה.</p>`}</section>`}
      <section class="card set"><h3>איך מעמיסים</h3>${pills('boxmode', [['free', 'קרטונים בלי משטחים'], ['pal', 'על משטחים'], ['plan', 'תכנון בשתי קומות']], s.mode)}
        ${s.mode === 'free' ? `<div class="f"><span>מידות הקרטון בס״מ</span><div class="r3">${inp('l', 'אורך', s.l)}${inp('w', 'רוחב', s.w)}${inp('h', 'גובה', s.h)}</div></div>
          <div class="f"><label class="switch">אפשר להשכיב את הקרטון על הצד<input type="checkbox" name="boxside" ${s.side ? 'checked' : ''}></label></div>`
    : s.mode === 'plan' ? '' : `<div class="f"><div class="r2">${inp('pn', 'משטחים במכולה', pallets())}${inp('pc', 'קרטונים על משטח', s.pc)}</div></div>`}
        <div class="f"><div class="r2">${inp('per', 'לולבים בקרטון', s.per)}</div></div></section>
      <section class="card set boxres${s.mode === 'plan' ? '' : ' boxwide'}"><h3>מה נכנס</h3><div data-fit aria-live="polite">${result()}</div></section>
      ${s.mode === 'plan' ? `<section class="card set boxwide"><h3>ציור המכולה</h3><div data-map>${drawing()}</div></section>${planCards()}` : ''}</div>`;
  });
  const keep = () => { clearTimeout(saving); saving = setTimeout(() => { saving = 0; h.saveSettings({ container: S }).catch(() => h.toast('המידות לא נשמרו. נסה שוב')); }, 900); };
  document.addEventListener('input', e => {
    const k = e.target.dataset?.box; if (!k) return;
    st()[k === 'pn' ? 'pn_' + S.type : k] = e.target.value.trim(); document.querySelector('[data-fit]').innerHTML = result(); keep();
  });
  const paint = () => { const q = x => document.querySelector(x); q('[data-fit]').innerHTML = result(); q('[data-len]').innerHTML = lenText(); q('[data-map]').innerHTML = drawing(); ['d', 'u'].forEach(f => { q(`[data-floor=${f}]`).innerHTML = floorSum(f); }); };
  document.addEventListener('input', e => {
    const at = e.target.dataset?.plan; if (!at) return;
    const k = at.split('.'), last = k.pop(); k.reduce((o, x) => o[x], plan())[last] = e.target.value; paint(); keep();
  });
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-plan-add],[data-plan-cut]'); if (!b) return;
    const p = plan(), add = b.dataset.planAdd;
    if (add) add === 'who' ? p.who.push({ t: '', c: '' }) : p.rows.push({ f: add, t: '', n: '', c: '' });
    else { const [l, i] = b.dataset.planCut.split('.'); p[l].splice(+i, 1); }
    const y = scrollY; h.render(); scrollTo(0, y); keep();
  });
  document.addEventListener('change', e => {
    const n = e.target.name; if (!['boxtype', 'boxmode', 'boxside'].includes(n)) return;
    if (n === 'boxside') st().side = e.target.checked; else st()[n === 'boxtype' ? 'type' : 'mode'] = e.target.value;
    const y = scrollY; h.render(); scrollTo(0, y); keep();
  });
  // המידות של איש הצוות השני מופיעות כשנכנסים שוב למסך
  addEventListener('hashchange', () => { if (!/^#\/x\/container/.test(location.hash) && !saving) S = null; });
})();
