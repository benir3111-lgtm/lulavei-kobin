// חלקות: כמה יצא מכל חלקה בשנים קודמות, לפי סבב קטיף, וכמה אפשר לצפות ממנה בעונה הבאה. בכל שנה יש סטייה של 10 עד 15 אחוז
(function () {
  'use strict';
  const App = window.LazyApp, h = App.helpers, { esc, icon } = h, R = [1, 2, 3, 4, 5, 6];
  const rows = t => h.rows[t] || [], num = v => Math.max(0, parseFloat(v) || 0), fmt = n => Math.round(n).toLocaleString('en-US');
  const key = s => String(s || '').toLowerCase().replace(/[^\u05d0-\u05eaa-z0-9]+/g, ' ').trim();
  const total = r => R.reduce((a, i) => a + num(r['r' + i]), 0);
  const season = () => { const d = new Date(); return d.getFullYear() + (d.getMonth() >= 10 ? 1 : 0); }; // מנובמבר מסתכלים כבר על העונה הבאה
  let pct = 15, open = new Set();

  function plots() {
    const Y = season(), by = {};
    rows('harvest').forEach(r => { const k = key(r.plot); if (k) (by[k] = by[k] || []).push(r); });
    return Object.entries(by).map(([k, all]) => {
      all.sort((a, b) => num(b.year) - num(a.year));
      const past = all.filter(r => num(r.year) < Y), n = past.length;
      const rounds = R.map(i => ({ i, avg: n ? past.reduce((a, r) => a + num(r['r' + i]), 0) / n : 0, times: past.filter(r => num(r['r' + i])).length })).filter(x => x.times);
      const came = rows('loads').reduce((a, l) => a + (l.items || []).filter(x => key(x.plot) === k && +String(x.cut || l.date || '').slice(0, 4) === Y).reduce((b, x) => b + num(x.qty) - num(x.ret), 0), 0);
      return { k, name: all[0].plot, all, n, rounds, exp: rounds.reduce((a, x) => a + x.avg, 0), came };
    }).sort((a, b) => a.name.localeCompare(b.name, 'he'));
  }
  const low = x => x * (1 - pct / 100), high = x => x * (1 + pct / 100), cell = x => `<td><bdi dir="ltr">${fmt(x)}</bdi></td>`;
  App.view('plots', () => {
    const list = plots(), Y = season(), sum = list.reduce((a, p) => a + p.exp, 0);
    const add = (q = '') => `#/t/harvest/new${q}`;
    const card = p => `<section class="card set plot"><h3>${esc(p.name)}</h3>
      ${p.n ? `<table class="sumt"><thead><tr><th scope="col">סבב</th><th scope="col">צפי</th><th scope="col">לרעה</th><th scope="col">לטובה</th></tr></thead><tbody>${p.rounds.map(x => `<tr><th scope="row">סבב ${x.i}${x.times < p.n ? `<small>היה ב־${x.times} מתוך ${p.n} שנים</small>` : ''}</th>${cell(x.avg)}${cell(low(x.avg))}${cell(high(x.avg))}</tr>`).join('')}<tr class="all"><th scope="row">כל העונה</th>${cell(p.exp)}${cell(low(p.exp))}${cell(high(p.exp))}</tr></tbody></table>
        <p class="muted">${p.n === 1 ? 'לפי שנה אחת בלבד' : `ממוצע של ${p.n} שנים`}.</p>` : '<p class="muted">עוד אין שנה קודמת, ולכן אין צפי.</p>'}
      ${p.came ? `<p>הגיע במשאיות ב־${Y}: <b>${fmt(p.came)}</b>${p.n ? `. נשאר לפי הצפי: <b>${fmt(Math.max(0, p.exp - p.came))}</b>` : ''}</p>` : ''}
      <details data-plot="${esc(p.k)}" ${open.has(p.k) ? 'open' : ''}><summary>שנים קודמות (${p.all.length})</summary><ul class="yrs">${p.all.map((r, i) => { const t = total(r), b = p.all[i + 1] && total(p.all[i + 1]), c = b ? Math.round((t / b - 1) * 100) : null; return `<li><a href="#/t/harvest/${esc(r.id)}"><b>${esc(r.year)}</b><span>${R.filter(j => num(r['r' + j])).map(j => `סבב ${j}: ${fmt(num(r['r' + j]))}`).join(' · ')}${r.notes ? `<br>${esc(r.notes)}` : ''}</span><strong>${fmt(t)}${c === null ? '' : `<small class="${c < 0 ? 'neg' : ''}"><bdi dir="ltr">${c > 0 ? '+' : ''}${c}%</bdi></small>`}</strong>${icon('edit')}</a></li>`; }).join('')}</ul></details>
      <a class="btn btn--ghost btn--sm" href="${add(`?plot=${encodeURIComponent(p.name)}`)}">${icon('plus')}<span>עוד שנה</span></a></section>`;
    return `${h.top('חלקות וצפי קטיף', '', '#/more')}
      ${list.some(p => p.n) ? `<section class="card set"><h3>צפי לעונת ${Y}</h3><div class="due plot__sum"><span>מכל החלקות</span><b>${fmt(sum)}</b></div><p>בין <b>${fmt(low(sum))}</b> ל־<b>${fmt(high(sum))}</b> לולבים</p>
        <div class="f"><span>סטייה לטובה ולרעה</span><div class="pills">${[10, 15].map(x => `<label><input type="radio" name="plotpct" value="${x}" ${x === pct ? 'checked' : ''}><span>${x}%</span></label>`).join('')}</div></div></section>` : ''}
      ${list.map(card).join('') || '<div class="empty"><b>עוד לא נרשמו חלקות</b>רושמים לכל חלקה כמה יצא ממנה בכל סבב קטיף בשנה קודמת, והמערכת מחשבת את הצפי.</div>'}
      <a class="btn btn--primary plotadd" href="${add()}">${icon('plus')}<span>רישום חלקה ושנה</span></a>`;
  });
  App.plotsSheet = () => ['חלקות', { head: ['מגדל וחלקה', 'שנה', ...R.map(i => 'סבב ' + i), 'סה״כ'], data: plots().flatMap(p => { const line = (t, f) => [p.name, t, ...R.map(i => { const x = p.rounds.find(y => y.i === i); return x ? Math.round(f(x.avg)) : ''; }), Math.round(f(p.exp))]; return [...p.all.map(r => [p.name, num(r.year), ...R.map(i => num(r['r' + i]) || ''), total(r)]), ...(p.n ? [line(`צפי ${season()}`, x => x), line('צפי פחות 15%', x => x * 0.85), line('צפי ועוד 15%', x => x * 1.15)] : [])]; }) }];

  const before = App.check;
  let saved = 0;
  App.check = (t, r) => {
    if (t !== 'harvest') return before ? before(t, r) : '';
    r.plot = String(r.plot || '').trim(); r.year = Math.round(num(r.year));
    if (r.year < 2000 || r.year > new Date().getFullYear() + 1) return 'השנה צריכה להיות בארבע ספרות, למשל 2025';
    if (!total(r)) return 'צריך למלא כמה יצא לפחות בסבב אחד';
    if (rows('harvest').some(x => x.id !== r.id && key(x.plot) === key(r.plot) && num(x.year) === r.year)) return `${r.plot} בשנת ${r.year} כבר רשומה. אפשר לערוך אותה במסך החלקות`;
    saved = Date.now();
    return '';
  };
  document.addEventListener('change', e => { if (e.target.name === 'plotpct') { pct = +e.target.value; const y = scrollY; h.render(); scrollTo(0, y); } });
  document.addEventListener('toggle', e => { const k = e.target.dataset?.plot; if (k) e.target.open ? open.add(k) : open.delete(k); }, true);
  // אחרי שמירה, מחיקה או ביטול חוזרים למסך החלקות
  const home = () => {
    const at = location.hash;
    if (at === '#/t/harvest' || (saved && Date.now() - saved < 20000 && /^#\/t\/harvest\/(?!new)[^/?]+$/.test(at))) { saved = 0; location.replace('#/x/plots'); }
  };
  addEventListener('hashchange', home); home();
})();
