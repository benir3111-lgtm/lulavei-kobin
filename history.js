// מה כל לקוח הזמין בעונות קודמות (מהאקסל), והזמנה חדשה שמתמלאת לפי זה. ההיסטוריה לא נספרת במלאי, בגביה ובסיכום של העונה
(function () {
  'use strict';
  const App = window.LazyApp, h = App.helpers, { esc, icon, money } = h;
  const rows = t => h.rows[t] || [], fmt = n => Number(n).toLocaleString('en-US');
  const cust = id => rows('customers').find(c => c.id === id), years = c => (Array.isArray(c?.past) ? c.past : []).filter(x => x?.lines?.length).sort((a, b) => b.y - a.y);
  const gradeId = name => rows('grades').find(g => String(g.name || '').trim() === name)?.id;
  const goodOf = t => (App.goods || []).find(x => String(t || '').startsWith(x)), keyOf = l => gradeId(l.t) || goodOf(l.t); // רמה, או מוצר כמו נרתיקים
  const want = l => l.q || l.h || 0, cur = c => c.currency || 'שקל';
  const kindOf = l => [l.l && l.l !== 'רגיל' ? l.l : '', l.f].filter(Boolean).join(' '), more = l => [kindOf(l), l.d, l.n].filter(Boolean).join(' · ');
  const ship = l => /^(משלוח|מונית|מודעות)/.test(l.t);

  // המחירים של הלקוח על רמה, מהשנה האחרונה שיש בה מחיר
  const prices = (c, gid) => { for (const y of years(c)) { const p = [...new Set(y.lines.filter(l => l.p && keyOf(l) === gid).map(l => l.p))]; if (p.length) return { y: y.y, p }; } return null; };
  // מחיר אחד: משתמשים בו. כמה מחירים: לא מנחשים, השדה נשאר ריק והם מוצגים מתחת ללקוח. בלי מחיר: undefined
  App.pastPrice = (cid, gid, money) => { const c = cust(cid), x = c && cur(c) === money && prices(c, gid); return !x ? undefined : x.p.length === 1 ? x.p[0] : ''; };
  const like = (c, y) => {
    const by = {}, rest = [];
    y.lines.filter(l => want(l) && !ship(l)).forEach(l => { const g = keyOf(l); if (g) (by[g] = by[g] || []).push(l); else rest.push(l); });
    // בהזמנה יש שורה אחת לכל רמה. כל מה שלא נכנס בה (ארוך, מוקדם, סוג אריזה, נרתיקים) נכתב בהערה לאריזה
    const text = l => `${l.t}${kindOf(l) ? ' ' + kindOf(l) : ''}${l.d ? ` (${l.d})` : ''}: ${fmt(want(l))}`;
    const notes = [...Object.values(by).filter(ls => ls.length > 1 || ls[0].d || (ls[0].l && ls[0].l !== 'רגיל') || ls[0].f === 'מוקדם' || (goodOf(ls[0].t) || ls[0].t) !== ls[0].t).flat(), ...rest].map(text);
    return { customer: c.id, status: 'חדשה', lines: Object.entries(by).map(([g, ls]) => ({ ...(goodOf(g) ? { g: '', x: g } : { g }), c: 0, u: ls.reduce((a, l) => a + want(l), 0), p: App.pastPrice(c.id, g, cur(c)) ?? '' })), packNote: notes.join('\n') };
  };
  App.likeOrder = params => { const c = cust(params.get('customer')), y = years(c).find(x => String(x.y) === params.get('like')); return y ? like(c, y) : null; };
  const usable = y => y.lines.some(l => want(l) && !ship(l) && keyOf(l));
  const link = (c, y) => `#/t/orders/new?customer=${encodeURIComponent(c.id)}&like=${y.y}`;
  const many = c => [...rows('grades'), ...(App.goods || []).map(name => ({ id: name, name }))].map(g => ({ g, x: prices(c, g.id) })).filter(a => a.x?.p.length > 1).map(a => `<li>${esc(a.g.name)} ב־${a.x.y}: <bdi dir="ltr">${a.x.p.map(p => esc(money(p, cur(c)))).join(' / ')}</bdi></li>`).join('');
  App.pastHint = cid => { const c = cust(cid), y = years(c).find(usable), m = c ? many(c) : ''; return (y ? `<a class="chip-btn" href="${link(c, y)}">${icon('list')}<span>מילוי לפי ${y.y}</span></a>` : '') + (m ? `<div class="pastp"><b>היה יותר ממחיר אחד, כדאי לבחור:</b><ul>${m}</ul></div>` : ''); };

  const table = (c, y, first) => `<details ${first ? 'open' : ''}><summary>עונת ${y.y}</summary><table class="sumt hist"><thead><tr><th scope="col">סוג</th><th scope="col">הזמין</th><th scope="col">הוכן</th><th scope="col">מחיר</th></tr></thead>
    <tbody>${y.lines.map(l => `<tr><th scope="row">${esc(l.t)}${more(l) ? `<small>${esc(more(l))}</small>` : ''}</th><td>${l.q ? fmt(l.q) : '–'}</td><td>${l.h ? fmt(l.h) : '–'}</td><td>${l.p ? `<bdi dir="ltr">${esc(money(l.p, cur(c)))}</bdi>` : '–'}</td></tr>`).join('')}</tbody></table>
    ${usable(y) ? `<a class="btn btn--primary btn--sm" href="${link(c, y)}">${icon('plus')}<span>הזמנה חדשה לפי ${y.y}</span></a>` : ''}</details>`;
  const before = App.over['customers/extra'];
  App.over['customers/extra'] = c => (years(c).length ? `<section class="card set"><h3>עונות קודמות</h3>${years(c).map((y, i) => table(c, y, !i)).join('')}<p class="muted">מתוך קובץ האקסל. לא נספר במלאי ובגביה.</p></section>` : '') + (before ? before(c) : '');
})();
