// חיפוש כללי בדף הבית: הזמנות, לקוחות, ספקים, משאיות, משטחים, תשלומים וכל השאר
(function () {
  'use strict';
  const App = window.LazyApp, h = App.helpers, { esc, icon } = h, BP = window.BLUEPRINT, root = document.getElementById('app');
  const clean = s => String(s ?? '').toLowerCase().replace(/[\u0591-\u05c7"'׳״`’”.,()\-–·|]/g, ' ').replace(/\s+/g, ' ').trim();
  const SCREEN = { returns: '#/x/returns', harvest: '#/x/plots', notes: '#/x/notes' }, SHOW = 6;
  let q = '', all = '';
  // כל המילים של הרשומה: השדות שלה, וגם השורות שבתוכה (סוגים, חלקות, למי מיועד)
  function words(t, r) {
    const inner = [...(r.lines || []), ...(r.items || [])].map(l => [l.x, l.g && h.titleOf(h.table('grades'), (h.rows.grades || []).find(g => g.id === l.g)), l.who, l.len, l.prod, l.plot, l.state, l.state === 'ישן' && 'מוקדם'].join(' '));
    return clean([h.titleOf(t, r), ...t.fields.filter(f => f.type !== 'photo' && f.type !== 'lines').map(f => h.display(t, f, r[f.id], r)), ...inner].join(' '));
  }
  function find() {
    const parts = clean(q).split(' ').filter(Boolean), num = q.replace(/\D/g, ''), tel = /^[\d\s+\-()]+$/.test(q.trim()) && num.length >= 4 ? num.replace(/^(972|0)/, '') : '';
    if (!parts.length) return [];
    const hit = (t, r) => { const w = words(t, r); return parts.every(p => w.includes(p)) || (tel && t.fields.some(f => f.type === 'phone' && String(r[f.id] || '').replace(/\D/g, '').includes(tel))); };
    const groups = BP.tables.map(t => ({ id: t.id, label: t.label, t, rows: h.sortRows(t, (h.rows[t.id] || []).filter(r => hit(t, r))) }));
    const screens = [...BP.nav, ...BP.more].filter((n, i, a) => n.key !== 'home' && a.findIndex(x => x.label === n.label) === i && parts.every(p => clean(n.label).includes(p)));
    if (screens.length) groups.push({ id: 'screens', label: 'מסכים', rows: screens });
    return groups.filter(g => g.rows.length);
  }
  const line = (g, r) => !g.t ? `<a class="item" href="${r.href || '#/x/' + r.view}"><span class="item__av">${icon(r.icon || 'list')}</span><span class="item__main"><b>${esc(r.label)}</b></span></a>`
    : SCREEN[g.id] ? h.itemHtml(g.t, r).replace(/href="[^"]*"/, `href="${SCREEN[g.id]}"`) : h.itemHtml(g.t, r);
  function results() {
    if (!clean(q)) return '';
    const g = find();
    if (!g.length) return '<div class="empty"><b>לא נמצא</b>נסה מילה אחרת, שם, מספר או טלפון.</div>';
    return g.map(x => `<section class="section"><div class="section__head"><h2>${esc(x.label)}</h2><span class="muted">${x.rows.length}</span></div><div class="list">${(all === x.id ? x.rows.slice(0, 200) : x.rows.slice(0, SHOW)).map(r => line(x, r)).join('')}</div>${x.rows.length > SHOW && all !== x.id ? `<button class="btn btn--ghost findmore" type="button" data-findall="${x.id}"><span>עוד ${x.rows.length - SHOW}</span></button>` : ''}</section>`).join('');
  }
  App.homeTop = () => `<div class="search find">${icon('search')}<input type="search" data-find value="${esc(q)}" placeholder="חיפוש בכל המערכת" aria-label="חיפוש בכל המערכת" autocomplete="off" enterkeyhint="search"></div><div class="found" data-found aria-live="polite">${results()}</div>`;
  const draw = () => { const b = root.querySelector('[data-found]'); if (b) b.innerHTML = results(); };
  root.addEventListener('input', e => { if (e.target.matches('[data-find]')) { q = e.target.value; all = ''; draw(); } });
  root.addEventListener('keydown', e => { if (e.target.matches('[data-find]') && e.key === 'Enter') e.target.blur(); });
  root.addEventListener('click', e => { const b = e.target.closest('[data-findall]'); if (b) { all = b.dataset.findall; draw(); } });
})();
