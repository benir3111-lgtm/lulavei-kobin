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
  // תיעוד בצילום: כל תמונה נשמרת עם הזמן שבו נוספה
  const pics = r => Array.isArray(r?.photos) ? r.photos.filter(x => x?.p) : [];
  const stamp = at => at ? new Date(at).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  App.over['harvest/extra'] = r => pics(r).length ? `<section class="card set"><h3>תיעוד בצילום</h3><div class="ph ph--when">${pics(r).map(x => `<div>${App.flow.photos('seen', [x.p], false)}<small>${esc(stamp(x.at))}</small></div>`).join('')}</div></section>` : '';
  const formOf = () => document.querySelector('[data-form="harvest"]'), rendered = App.after;
  App.after = el => {
    const f = formOf(), at = f?.querySelector('[data-f="notes"]');
    if (at && !f.querySelector('.ph')) at.insertAdjacentHTML('beforebegin', `<div class="f"><span>תיעוד בצילום</span>${App.flow.photos('plot', pics(rows('harvest').find(r => r.id === f.dataset.id)).map(x => x.p))}</div>`);
    rendered(el);
  };
  App.view('plots', () => {
    const list = plots(), Y = season(), sum = list.reduce((a, p) => a + p.exp, 0);
    const add = (q = '') => `#/t/harvest/new${q}`;
    // טבלה לרוחב: כל סבב הוא עמודה, וכל שנה וכל צפי הם שורה
    const wide = p => {
      const cols = R.filter(i => p.all.some(r => num(r['r' + i]))), at = i => p.rounds.find(x => x.i === i);
      const line = (t, f, c) => `<tr class="${c}"><th scope="row">${t}</th>${cols.map(i => at(i) ? cell(f(at(i).avg)) : '<td></td>').join('')}${cell(f(p.exp))}</tr>`;
      return `<div class="plotw" tabindex="0" role="region" aria-label="${esc(p.name)}"><table class="sumt"><thead><tr><th scope="col">שנה</th>${cols.map(i => `<th scope="col">סבב ${i}${p.n && at(i) && at(i).times < p.n ? `<small>${at(i).times} מתוך ${p.n} שנים</small>` : ''}</th>`).join('')}<th scope="col">סה״כ</th></tr></thead>
        <tbody>${p.all.map(r => `<tr><th scope="row"><a href="#/t/harvest/${esc(r.id)}">${esc(r.year)}</a></th>${cols.map(i => num(r['r' + i]) ? cell(num(r['r' + i])) : '<td></td>').join('')}${cell(total(r))}</tr>`).join('')}${p.n ? line('צפי', x => x, 'exp') + line('לרעה', low, 'bad') + line('לטובה', high, 'good') : ''}</tbody></table></div>`;
    };
    const card = p => `<section class="card set plot"><h3>${esc(p.name)}</h3>
      ${wide(p)}
      <p class="muted">${p.n ? `${p.n === 1 ? 'לפי שנה אחת בלבד' : `ממוצע של ${p.n} שנים`}.` : 'עוד אין שנה קודמת, ולכן אין צפי.'}</p>
      ${p.came ? `<p>הגיע במשאיות ב־${Y}: <b>${fmt(p.came)}</b>${p.n ? `. נשאר לפי הצפי: <b>${fmt(Math.max(0, p.exp - p.came))}</b>` : ''}</p>` : ''}
      <details data-plot="${esc(p.k)}" ${open.has(p.k) ? 'open' : ''}><summary>הערות, תמונות ועריכה (${p.all.length})</summary><ul class="yrs">${p.all.map((r, i) => { const t = total(r), b = p.all[i + 1] && total(p.all[i + 1]), c = b ? Math.round((t / b - 1) * 100) : null; return `<li><a href="#/t/harvest/${esc(r.id)}"><b>${esc(r.year)}</b><span>${[r.notes ? esc(r.notes) : '', r.created_at ? `נרשם ${esc(App.moment(r))}` : ''].filter(Boolean).join('<br>')}</span><strong>${fmt(t)}${c === null ? '' : `<small class="${c < 0 ? 'neg' : ''}"><bdi dir="ltr">${c > 0 ? '+' : ''}${c}%</bdi></small>`}</strong>${icon('edit')}</a>${pics(r).length ? App.flow.photos('seen', pics(r).map(x => x.p), false) : ''}</li>`; }).join('')}</ul></details>
      <a class="btn btn--ghost btn--sm" href="${add(`?plot=${encodeURIComponent(p.name)}`)}">${icon('plus')}<span>עוד שנה</span></a></section>`;
    return `${h.top('חלקות וצפי קטיף', '', '#/more')}
      ${list.some(p => p.n) ? `<section class="card set plottop"><h3>צפי לעונת ${Y}</h3><div class="kpis"><div class="kpi exp"><b class="ltr">${fmt(sum)}</b><span>מכל החלקות</span></div><div class="kpi bad"><b class="ltr">${fmt(low(sum))}</b><span>לרעה</span></div><div class="kpi good"><b class="ltr">${fmt(high(sum))}</b><span>לטובה</span></div></div>
        <div class="f"><span>סטייה לטובה ולרעה</span><div class="pills">${[10, 15].map(x => `<label><input type="radio" name="plotpct" value="${x}" ${x === pct ? 'checked' : ''}><span>${x}%</span></label>`).join('')}</div></div></section>` : ''}
      ${list.length ? `<div class="plotgrid">${list.map(card).join('')}</div>` : '<div class="empty"><b>עוד לא נרשמו חלקות</b>רושמים לכל חלקה כמה יצא ממנה בכל סבב קטיף בשנה קודמת, והמערכת מחשבת את הצפי.</div>'}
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
    const f = formOf();
    if (f) {
      if (f.querySelector('.ph .wait')) return 'תמונה עוד עולה. רגע...';
      if (f.querySelector('.ph .fail')) return 'יש תמונה שלא עלתה. לחץ עליה לניסיון נוסף';
      const was = pics(r), now = new Date().toISOString(), list = App.flow.paths(f, 'plot');
      if (list.length || was.length) r.photos = list.map(p => was.find(x => x.p === p) || { p, at: now });
    }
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
